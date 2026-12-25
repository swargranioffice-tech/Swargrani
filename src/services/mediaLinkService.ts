import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { MediaLinkFolder, MediaLinkRecord } from '../types/store';
import { mediaUploadService } from './mediaUploadService';

export type ImageLinkQuality = 'standard' | 'hd';

function buildFullUrl(id: string): { relativeUrl: string; fullUrl: string } {
  const relativeUrl = `/api/media/link/${encodeURIComponent(id)}`;
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://swargrani.com';
  return {
    relativeUrl,
    fullUrl: `${origin}${relativeUrl}`,
  };
}

function createLinkId(): string {
  const timePart = Date.now().toString(36);
  const randBytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randBytes);
  } else {
    for (let i = 0; i < randBytes.length; i++) {
      randBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const randPart = Array.from(randBytes)
    .map((b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10);
  return `img_${timePart}_${randPart}`;
}

function toMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function measureDataUrlDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: Math.max(1, Math.min(4000, img.naturalWidth || img.width || 800)),
        height: Math.max(1, Math.min(4000, img.naturalHeight || img.height || 800)),
      });
    img.onerror = () => resolve({ width: 800, height: 800 });
    img.src = dataUrl;
  });
}

function extractMimeType(
  dataUrl: string
): 'image/jpeg' | 'image/webp' | 'image/png' | 'image/gif' {
  const match = /^data:(image\/(?:jpeg|webp|png|gif));base64,/i.exec(dataUrl);
  const raw = (match?.[1] || 'image/jpeg').toLowerCase();
  if (raw === 'image/webp') return 'image/webp';
  if (raw === 'image/png') return 'image/png';
  if (raw === 'image/gif') return 'image/gif';
  return 'image/jpeg';
}

function estimateBase64Bytes(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(1, Math.floor((b64.length * 3) / 4) - padding);
}

function mapMediaLinkDoc(id: string, data: Record<string, unknown>): MediaLinkRecord {
  const { relativeUrl, fullUrl } = buildFullUrl(id);
  const dataUrl = String(data.dataUrl ?? '');
  return {
    id,
    fileName: String(data.fileName ?? 'image.jpg'),
    mimeType: extractMimeType(String(data.mimeType || dataUrl)),
    dataUrl,
    sizeBytes: Number(data.sizeBytes ?? estimateBase64Bytes(dataUrl)),
    width: Number(data.width ?? 800),
    height: Number(data.height ?? 800),
    folder: (['Products', 'Banners', 'Catalogues', 'Blogs', 'General'].includes(
      String(data.folder)
    )
      ? data.folder
      : 'General') as MediaLinkFolder,
    createdByEmail: String(data.createdByEmail ?? ''),
    createdAtMs: toMs(data.createdAt),
    relativeUrl,
    fullUrl,
  };
}

export const mediaLinkService = {
  subscribeMediaLinks(
    callback: (items: MediaLinkRecord[]) => void,
    onError?: (err: unknown) => void
  ): () => void {
    const q = query(
      collection(db, 'mediaLinks'),
      orderBy('createdAt', 'desc'),
      limit(80)
    );
    return onSnapshot(
      q,
      (snap) => {
        callback(
          snap.docs.map((d) => mapMediaLinkDoc(d.id, d.data() as Record<string, unknown>))
        );
      },
      (error) => {
        console.error('mediaLinks subscription error:', error);
        onError?.(error);
      }
    );
  },

  async uploadAndGenerateLink(
    file: File,
    folder: MediaLinkFolder,
    actorEmail: string,
    quality: ImageLinkQuality = 'standard'
  ): Promise<MediaLinkRecord> {
    const options =
      quality === 'hd'
        ? { maxWidth: 1600, maxHeight: 1600, maxDataUrlChars: 480_000 }
        : { maxWidth: 1200, maxHeight: 1200, maxDataUrlChars: 220_000 };

    const uploadRes = await mediaUploadService.uploadPersistentImage(file, options);
    if (!uploadRes.ok || !uploadRes.url) {
      throw new Error(uploadRes.message || `Could not process "${file.name}".`);
    }

    const dataUrl = uploadRes.url.trim();
    if (
      dataUrl.length > 780_000 ||
      !/^data:image\/(jpeg|webp|png|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
    ) {
      throw new Error(
        `"${file.name}" could not be converted into a compact image link. Please try a JPG or WebP photo.`
      );
    }

    const dims = await measureDataUrlDimensions(dataUrl);
    const mimeType = extractMimeType(dataUrl);
    const sizeBytes = Math.min(780_000, Math.max(1, estimateBase64Bytes(dataUrl)));
    const safeName = (file.name || 'image.jpg').trim().slice(0, 160) || 'image.jpg';
    const safeEmail = (actorEmail || 'admin@swargrani.com').trim().slice(0, 160);
    const id = createLinkId();
    const path = `mediaLinks/${id}`;

    try {
      await setDoc(doc(db, 'mediaLinks', id), {
        fileName: safeName,
        mimeType,
        dataUrl,
        sizeBytes,
        width: dims.width,
        height: dims.height,
        folder,
        createdByEmail: safeEmail,
        createdAt: serverTimestamp(),
      });
      const { relativeUrl, fullUrl } = buildFullUrl(id);
      return {
        id,
        fileName: safeName,
        mimeType,
        dataUrl,
        sizeBytes,
        width: dims.width,
        height: dims.height,
        folder,
        createdByEmail: safeEmail,
        createdAtMs: Date.now(),
        relativeUrl,
        fullUrl,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteMediaLink(id: string): Promise<void> {
    const path = `mediaLinks/${id}`;
    try {
      await deleteDoc(doc(db, 'mediaLinks', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
