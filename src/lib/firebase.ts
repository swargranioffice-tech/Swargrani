import { initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.useDeviceLanguage();

export const authPopupRedirectResolver = browserPopupRedirectResolver;

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirestoreErrorMessage(
  error: unknown,
  fallback = 'Unable to save changes right now. Please try again.'
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let message = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string | null };
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      message = parsed.error.trim();
    }
  } catch {
    // Plain error message
  }

  const lower = message.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Permission denied by Firestore security rules. Please confirm you are signed in with a verified Super Admin or Product Manager account and that all product fields are valid.';
  }
  if (lower.includes('maximum size') || lower.includes('exceeds the maximum') || lower.includes('1,048,576') || lower.includes('1048576')) {
    return 'This product is too large to save in one document. Please remove a photo or re-upload smaller JPG/WebP images.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Network connection interrupted while reaching Firestore. Please check your connection and try again.';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota')) {
    return 'Storage quota or write rate limit reached. Please wait a moment and try again.';
  }
  if (lower.includes('invalid argument') || lower.includes('invalid-argument')) {
    return 'One or more product fields contain invalid data. Please review prices, dates, photos, and SKU.';
  }
  return message.trim() || fallback;
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'coupons', 'SWARGRANI10'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}
