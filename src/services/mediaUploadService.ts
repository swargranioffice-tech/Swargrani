import { auth } from '../lib/firebase';

export interface MediaUploadResult {
  ok: boolean;
  url?: string;
  mediaType?: 'image' | 'video';
  sizeBytes?: number;
  message?: string;
}

export const mediaUploadService = {
  async uploadRealMediaFile(file: File): Promise<MediaUploadResult> {
    const allowedMimes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime',
    ]);

    const mime = (file.type || '').toLowerCase();
    if (!allowedMimes.has(mime)) {
      return {
        ok: false,
        message: 'Unsupported file format. Please upload JPG, PNG, WebP photos or MP4, WebM, MOV videos.',
      };
    }

    const isVideo = mime.startsWith('video/');
    const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        ok: false,
        message: `File is too large. Maximum size is ${isVideo ? '50MB for videos' : '10MB for images'}.`,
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
