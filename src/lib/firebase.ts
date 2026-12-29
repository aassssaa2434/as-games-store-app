import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const OWNER_EMAIL = 'chcpashrafe1990@gmail.com';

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

export function isVerifiedOwner(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );
}

export function subscribeOwnerAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (currentUser) => {
    if (currentUser && !isVerifiedOwner(currentUser)) {
      firebaseSignOut(auth).catch(() => {});
      callback(null);
      return;
    }
    callback(currentUser);
  });
}

export type OwnerSignInResult =
  | { ok: true; user: User }
  | { ok: false; reason: 'unauthorized' | 'cancelled' };

export async function signInAsOwner(): Promise<OwnerSignInResult> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (!isVerifiedOwner(result.user)) {
      await firebaseSignOut(auth);
      return { ok: false, reason: 'unauthorized' };
    }
    return { ok: true, user: result.user };
  } catch {
    return { ok: false, reason: 'cancelled' };
  }
}

export async function signOutOwner(): Promise<void> {
  await firebaseSignOut(auth);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function formatFriendlyFirestoreError(err: unknown): string {
  const fallback = 'Unable to save right now. Please try again.';
  if (!(err instanceof Error)) return fallback;
  const msg = err.message;
  if (msg.includes('Quota exceeded')) {
    return 'Daily database quota exceeded. Please try again after midnight Pacific.';
  }
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return 'Permission denied. Please sign in with the verified owner Google account.';
  }
  try {
    const parsed = JSON.parse(msg) as { error?: string };
    if (parsed.error?.includes('Quota exceeded')) {
      return 'Daily database quota exceeded. Please try again after midnight Pacific.';
    }
    if (parsed.error?.includes('Missing or insufficient permissions')) {
      return 'Permission denied. Make sure you are signed in with the owner Google account.';
    }
  } catch {
    // Plain error message
  }
  return fallback;
}
