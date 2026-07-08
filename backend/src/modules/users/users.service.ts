// ─── Users Service ────────────────────────────────────────────────────────────
// Firebase Auth handles passwords. This service manages Firestore user profiles.

import { auth, db } from '../../config/firebase';
import { createLogger } from '../../shared/logger';
import { NotFoundError } from '../../shared/errors';
import type { SafeUser } from '../../shared/types';
import type { UpdateProfileInput } from './users.schema';

const logger = createLogger('users.service');
const USERS_COLLECTION = 'users';

// ─── Get Profile ──────────────────────────────────────────────────────────────

export const getProfile = async (userId: string): Promise<SafeUser> => {
  const doc = await db.collection(USERS_COLLECTION).doc(userId).get();

  if (!doc.exists) {
    throw new NotFoundError('User');
  }

  return doc.data() as SafeUser;
};

// ─── Update Profile ───────────────────────────────────────────────────────────

export const updateProfile = async (
  userId: string,
  input: UpdateProfileInput,
): Promise<SafeUser> => {
  const docRef = db.collection(USERS_COLLECTION).doc(userId);
  const doc = await docRef.get();

  if (!doc.exists) {
    throw new NotFoundError('User');
  }

  const updates: Partial<SafeUser> & { updatedAt: Date } = { updatedAt: new Date() };
  if (input.fullName !== undefined) updates.fullName = input.fullName;
  if (input.avatarUrl !== undefined) updates.avatarUrl = input.avatarUrl;
  if (input.languagePreference !== undefined) updates.languagePreference = input.languagePreference;
  if (input.timezone !== undefined) updates.timezone = input.timezone;

  await docRef.update(updates);

  // Sync display name in Firebase Auth if fullName changed
  if (input.fullName) {
    await auth.updateUser(userId, { displayName: input.fullName });
  }

  logger.info('User profile updated', { userId });

  const updated = await docRef.get();
  return updated.data() as SafeUser;
};

// ─── Delete Account ───────────────────────────────────────────────────────────

export const deleteAccount = async (userId: string): Promise<void> => {
  const docRef = db.collection(USERS_COLLECTION).doc(userId);
  const doc = await docRef.get();

  if (!doc.exists) {
    throw new NotFoundError('User');
  }

  // Delete from Firebase Auth + anonymise Firestore record
  await auth.deleteUser(userId);
  await docRef.update({
    isActive: false,
    deletedAt: new Date(),
    email: `deleted_${userId}@mindbridge.invalid`,
    fullName: 'Deleted User',
    avatarUrl: null,
  });

  logger.info('User account deleted', { userId });
};
