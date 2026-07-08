// ─── Auth Service ─────────────────────────────────────────────────────────────
// Firebase Auth handles credential management. This service handles:
//   - Syncing Firebase Auth users into Firestore on first login
//   - Profile retrieval
// Token issuance/verification is fully delegated to Firebase.

import { auth, db } from '../../config/firebase';
import { createLogger } from '../../shared/logger';
import { NotFoundError } from '../../shared/errors';
import type { SafeUser } from '../../shared/types';

const logger = createLogger('auth.service');

const USERS_COLLECTION = 'users';

// ─── Sync or fetch user profile from Firestore ────────────────────────────────

export const syncUser = async (uid: string): Promise<SafeUser> => {
  const docRef = db.collection(USERS_COLLECTION).doc(uid);
  const doc = await docRef.get();

  if (doc.exists) {
    return doc.data() as SafeUser;
  }

  // First login — fetch from Firebase Auth and create Firestore profile
  const firebaseUser = await auth.getUser(uid);

  const newUser: SafeUser = {
    id: uid,
    email: firebaseUser.email ?? '',
    fullName: firebaseUser.displayName ?? 'User',
    avatarUrl: firebaseUser.photoURL ?? null,
    languagePreference: 'en',
    timezone: 'Asia/Kolkata',
    role: 'user',
    createdAt: new Date(),
  };

  await docRef.set(newUser);
  logger.info('New user profile created in Firestore', { uid });

  return newUser;
};

// ─── Get user profile ─────────────────────────────────────────────────────────

export const getProfile = async (uid: string): Promise<SafeUser> => {
  const doc = await db.collection(USERS_COLLECTION).doc(uid).get();

  if (!doc.exists) {
    throw new NotFoundError('User');
  }

  return doc.data() as SafeUser;
};

// ─── Update user profile ──────────────────────────────────────────────────────

export const updateProfile = async (
  uid: string,
  updates: Partial<Pick<SafeUser, 'fullName' | 'avatarUrl' | 'languagePreference' | 'timezone'>>,
): Promise<SafeUser> => {
  const docRef = db.collection(USERS_COLLECTION).doc(uid);
  await docRef.update({ ...updates, updatedAt: new Date() });

  const updated = await docRef.get();
  return updated.data() as SafeUser;
};
