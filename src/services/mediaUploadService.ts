import { auth } from '../lib/firebase';

export interface MediaUploadResult {
  ok: boolean;
  url?: string;
  mediaType?: 'image' | 'video';
  sizeBytes?: number;
  message?: string;
}

export interface PersistentImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxDataUrlChars?: number;
}

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;
const HEIC_PATTERN = /\.(heic|heif)$/i;
const VIDEO_EXTENSION_TO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

function inferMimeType(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw === 'image/jpg') return 'image/jpeg';
  if (raw) return raw;
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.avif')) return 'image/avif';
  if (name.endsWith('.bmp')) return 'image/bmp';
  if (name.endsWith('.heic')) return 'image/heic';
  if (name.endsWith('.heif')) return 'image/heif';
  for (const [ext, mime] of Object.entries(VIDEO_EXTENSION_TO_MIME)) {
    if (name.endsWith(ext)) return mime;
  }
  return '';
}

function isHeicFile(file: File): boolean {
  const mime = inferMimeType(file);
  return mime === 'image/heic' || mime === 'image/heif' || HEIC_PATTERN.test(file.name || '');
}

function isImageFile(file: File): boolean {
  const mime = inferMimeType(file);
  if (mime === 'image/svg+xml') return false;
  if (mime.startsWith('image/')) return true;
  return IMAGE_EXTENSIONS.test(file.name || '');
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    let objectUrl = '';
    let settled = false;

    const cleanup = () => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore revoke failures
        }
        objectUrl = '';
      }
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const succeed = (img: HTMLImageElement) => {
      if (settled) return;
      if ((img.naturalWidth || img.width) <= 0 || (img.naturalHeight || img.height) <= 0) {
        fail(`"${file.name}" appears to be empty or corrupted. Please try a JPG or PNG copy.`);
        return;
      }
      settled = true;
      cleanup();
      resolve(img);
    };

    const unsupportedMessage = isHeicFile(file)
      ? `"${file.name}" is in HEIC/HEIF format which this browser cannot decode. Please convert or save it as JPG or PNG and upload again.`
      : `Unable to decode image "${file.name}". Please use a valid JPG, PNG, or WebP photo.`;

    const loadViaFileReader = () => {
      const reader = new FileReader();
      reader.onload = () => {
        const fallbackImg = new Image();
        fallbackImg.onload = () => succeed(fallbackImg);
        fallbackImg.onerror = () => fail(unsupportedMessage);
        fallbackImg.src = String(reader.result || '');
      };
      reader.onerror = () => fail(`Unable to read image "${file.name}".`);
      reader.readAsDataURL(file);
    };

    try {
      objectUrl = URL.createObjectURL(file);
      const primaryImg = new Image();
      primaryImg.onload = () => succeed(primaryImg);
      primaryImg.onerror = () => {
        cleanup();
        loadViaFileReader();
      };
      primaryImg.src = objectUrl;
    } catch {
      loadViaFileReader();
    }
  });
}

function encodeCanvasUnderBudget(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  maxDataUrlChars: number
): string {
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;

  let scale = Math.min(1, maxWidth / naturalW, maxHeight / naturalH);
  const qualities = [0.84, 0.76, 0.68, 0.58, 0.48, 0.38, 0.3];
  let bestCandidate = '';

  for (let pass = 0; pass < 7; pass++) {
    const targetW = Math.max(96, Math.round(naturalW * scale));
    const targetH = Math.max(64, Math.round(naturalH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser image processor is unavailable.');
    }

    // Fill warm ivory canvas background so transparent PNGs never get black mattes when converted to JPEG
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const q of qualities) {
      const jpegUrl = canvas.toDataURL('image/jpeg', q);
      let candidate = jpegUrl;

      // Prefer WebP when browser supports encoding it and it produces a smaller payload
      try {
        const webpUrl = canvas.toDataURL('image/webp', q);
        if (webpUrl.startsWith('data:image/webp;base64,') && webpUrl.length < jpegUrl.length) {
          candidate = webpUrl;
        }
      } catch {
        // Ignore if browser does not support WebP canvas encoding
      }

      if (!bestCandidate || candidate.length < bestCandidate.length) {
        bestCandidate = candidate;
      }
      if (candidate.length <= maxDataUrlChars) {
        return candidate;
      }
    }

    if (targetW <= 96 && targetH <= 64) {
      break;
    }
    scale *= 0.74;
  }

  return bestCandidate;
}

export const mediaUploadService = {
  /**
   * Optimizes and encodes an uploaded image as a compact Firestore-persistent Data URL.
   * This ensures banners, product photos, and blog covers never break across Cloud Run
   * restarts, deployments, or Dev/Shared environments.
   */
  async uploadPersistentImage(
    file: File,
    options: PersistentImageOptions = {}
  ): Promise<MediaUploadResult> {
    if (!file || file.size === 0) {
      return {
        ok: false,
        message: `"${file?.name || 'File'}" is empty. Please choose a valid image.`,
      };
    }

    const mime = inferMimeType(file);
    if (mime === 'image/svg+xml') {
      return {
        ok: false,
        message: 'SVG files are not supported for product or banner photos. Please use JPG, PNG, or WebP.',
      };
    }

    if (!isImageFile(file)) {
      return {
        ok: false,
        message: 'Unsupported image format. Please choose a JPG, PNG, WebP, or GIF image.',
      };
    }

    const maxSourceBytes = 20 * 1024 * 1024;
    if (file.size > maxSourceBytes) {
      return {
        ok: false,
        message: `"${file.name}" is larger than 20MB. Please choose a smaller image.`,
      };
    }

    const maxWidth = options.maxWidth ?? 1280;
    const maxHeight = options.maxHeight ?? 1280;
    const maxDataUrlChars = Math.max(20_000, options.maxDataUrlChars ?? 220_000);

    try {
      const img = await loadImageElement(file);
      const dataUrl = encodeCanvasUnderBudget(img, maxWidth, maxHeight, maxDataUrlChars);
      if (!/^data:image\/(jpeg|webp);base64,/i.test(dataUrl)) {
        return {
          ok: false,
          message: `Could not optimize "${file.name}". Try converting to JPG or PNG.`,
        };
      }
      if (dataUrl.length > maxDataUrlChars + 15_000) {
        return {
          ok: false,
          message: `"${file.name}" is too detailed to fit within storage limits. Please upload a smaller or cropped JPG/WebP photo.`,
        };
      }
      return {
        ok: true,
        url: dataUrl,
        mediaType: 'image',
        sizeBytes: dataUrl.length,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : `Unable to process image "${file.name}".`,
      };
    }
  },

  async uploadRealMediaFile(
    file: File,
    imageOptions?: PersistentImageOptions
  ): Promise<MediaUploadResult> {
    // Route all images to Firestore-persistent optimized encoding so they never 404 on container restart
    if (isImageFile(file) || inferMimeType(file) === 'image/svg+xml') {
      return this.uploadPersistentImage(file, imageOptions);
    }

    const allowedVideoMimes = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
    const mime = inferMimeType(file);
    if (!allowedVideoMimes.has(mime)) {
      return {
        ok: false,
        message:
          'Unsupported file format. Please upload JPG, PNG, WebP photos or MP4, WebM, MOV videos.',
      };
    }

    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        ok: false,
        message: 'File is too large. Maximum size is 50MB for videos.',
      };
    }

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      return {
        ok: false,
        message: 'Please sign in as an Admin to upload real product media.',
      };
    }

    try {
      const response = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': mime,
        },
        body: file,
      });

      const data = (await response.json()) as MediaUploadResult;
      if (!response.ok || !data.ok || !data.url) {
        return {
          ok: false,
          message: data.message || `Upload failed (HTTP ${response.status}).`,
        };
      }
      return data;
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Network error while uploading media.',
      };
    }
  },
};
