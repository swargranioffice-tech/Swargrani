import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SocialVideoItem, SocialVideoPlatform } from '../types/store';

function toMs(val: unknown): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return typeof val === 'number' ? val : Date.now();
}

function mapSocialVideoDoc(id: string, data: Record<string, unknown>): SocialVideoItem {
  const platform: SocialVideoPlatform =
    data.platform === 'facebook' ? 'facebook' : 'instagram';
  return {
    id,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    platform,
    videoUrl: String(data.videoUrl ?? ''),
    embedKind: data.embedKind === 'post' ? 'post' : 'video',
    featured: Boolean(data.featured),
    published: data.published !== false,
    sortOrder: Number(data.sortOrder ?? 0),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function sortSocialVideos(items: SocialVideoItem[]): SocialVideoItem[] {
  return [...items].sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      a.sortOrder - b.sortOrder ||
      (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
  );
}

export const socialVideoService = {
  subscribePublishedVideos(onData: (videos: SocialVideoItem[]) => void) {
    const path = 'socialVideos';
    const q = query(collection(db, path), where('published', '==', true));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) =>
          mapSocialVideoDoc(d.id, d.data() as Record<string, unknown>)
        );
        onData(sortSocialVideos(list));
      },
      () => {
        onData([]);
      }
    );
  },

  subscribeAllVideosAdmin(onData: (videos: SocialVideoItem[]) => void) {
    const path = 'socialVideos';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list = snapshot.docs.map((d) =>
          mapSocialVideoDoc(d.id, d.data() as Record<string, unknown>)
        );
        onData(sortSocialVideos(list));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async upsertSocialVideo(
    input: {
      id?: string;
      title: string;
      description: string;
      platform: SocialVideoPlatform;
      videoUrl: string;
      embedKind?: 'video' | 'post';
      featured: boolean;
      published: boolean;
      sortOrder: number;
    },
    isNew: boolean
  ): Promise<string> {
    const id = input.id || `vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `socialVideos/${id}`;
    try {
      const payload: Record<string, unknown> = {
        title: input.title.trim().slice(0, 140),
        description: input.description.trim().slice(0, 500),
        platform: input.platform,
        videoUrl: input.videoUrl.trim().slice(0, 500),
        embedKind: input.embedKind === 'post' ? 'post' : 'video',
        featured: Boolean(input.featured),
        published: Boolean(input.published),
        sortOrder: Math.max(0, Math.min(9999, Math.round(Number(input.sortOrder) || 0))),
        updatedAt: serverTimestamp(),
      };

      if (isNew) {
        payload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'socialVideos', id), payload);
      } else {
        await updateDoc(doc(db, 'socialVideos', id), payload);
      }
      return id;
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  },

  async togglePublished(videoId: string, published: boolean): Promise<void> {
    const path = `socialVideos/${videoId}`;
    try {
      await updateDoc(doc(db, 'socialVideos', videoId), {
        published: Boolean(published),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async setFeaturedVideo(
    videoId: string,
    featured: boolean,
    allVideos: SocialVideoItem[]
  ): Promise<void> {
    const path = `socialVideos/${videoId}`;
    try {
      const batch = writeBatch(db);
      if (featured) {
        for (const v of allVideos) {
          if (v.id !== videoId && v.featured) {
            batch.update(doc(db, 'socialVideos', v.id), {
              featured: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      batch.update(doc(db, 'socialVideos', videoId), {
        featured: Boolean(featured),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteSocialVideo(videoId: string): Promise<void> {
    const path = `socialVideos/${videoId}`;
    try {
      await deleteDoc(doc(db, 'socialVideos', videoId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
