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
  for (const [ext, mime] of Object.entries(VIDEO_EXTENSION_TO_MIME)) {
    if (name.endsWith(ext)) return mime;
  }
  return '';
}

function isImageFile(file: File): boolean {
  const mime = inferMimeType(file);
  if (mime.startsWith('image/')) return true;
  return IMAGE_EXTENSIONS.test(file.name || '');
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let objectUrl = '';

    const cleanup = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = '';
      }
    };

    const loadViaFileReader = () => {
      const reader = new FileReader();
      reader.onload = () => {
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Unable to decode image "${file.name}". Please use JPG, PNG, or WebP.`));
        img.src = String(reader.result || '');
      };
      reader.onerror = () => reject(new Error(`Unable to read image "${file.name}".`));
      reader.readAsDataURL(file);
    };

    try {
      objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        cleanup();
        resolve(img);
      };
      img.onerror = () => {
        cleanup();
        loadViaFileReader();
      };
      img.src = objectUrl;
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
  const qualities = [0.86, 0.78, 0.7, 0.6, 0.5, 0.4];
  let bestCandidate = '';

  for (let pass = 0; pass < 4; pass++) {
    const targetW = Math.max(120, Math.round(naturalW * scale));
    const targetH = Math.max(80, Math.round(naturalH * scale));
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
        if (webpUrl.startsWith('data:image/webp') && webpUrl.length < jpegUrl.length) {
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

    scale *= 0.78;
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
        message: 'Image file is too large. Please select an image under 20MB.',
      };
    }

    const maxWidth = options.maxWidth ?? 1280;
    const maxHeight = options.maxHeight ?? 1280;
    const maxDataUrlChars = options.maxDataUrlChars ?? 220_000;

    try {
      const img = await loadImageElement(file);
      const dataUrl = encodeCanvasUnderBudget(img, maxWidth, maxHeight, maxDataUrlChars);
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        return {
          ok: false,
          message: `Could not optimize "${file.name}". Try converting to JPG or PNG.`,
        };
      }
      if (dataUrl.length > maxDataUrlChars + 40_000) {
        return {
          ok: false,
          message: `"${file.name}" is too detailed to fit within storage limits. Please try a smaller image.`,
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
    if (isImageFile(file)) {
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
