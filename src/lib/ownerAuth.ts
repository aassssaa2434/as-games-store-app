import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const OWNER_EMAIL = 'chcpashrafe1990@gmail.com';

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
