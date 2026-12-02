import { initializeApp } from 'firebase/app';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { ASSETS } from './data/zunoData';
import { CommentItem, VideoPost } from './types';
import {
  getVideoBlob,
  saveVideoBlob,
  shrinkThumbnailForFirestore,
} from './utils/videoStorage';

export const PRIMARY_OWNER_EMAIL = 'asifrn0041@gmail.com';
const CHUNK_BYTE_SIZE = 550_000;
export const MAX_FIRESTORE_VIDEO_BYTES = 14_000_000;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('public_profile');
facebookProvider.addScope('email');

let activeRecaptchaVerifier: RecaptchaVerifier | null = null;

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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface PublicProfileDoc {
  uid: string;
  zunoId?: string;
  displayName: string;
  photoUrl: string;
  role: 'owner' | 'creator';
  blueTickActive: boolean;
  followersCount: number;
  bio?: string;
  isVisible: boolean;
  lastBlueTickPaymentId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FollowRelationDoc {
  id: string;
  followerUid: string;
  targetUid: string;
  createdAt?: Timestamp | null;
}

export interface DirectThreadDoc {
  id: string;
  participantUids: [string, string];
  lastMessageText: string;
  lastSenderUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DirectMessageDoc {
  id: string;
  threadId: string;
  participantUids: [string, string];
  senderUid: string;
  senderName: string;
  text: string;
  imageData?: string;
  createdAt?: Timestamp | null;
}

export interface PrivateUserDoc {
  uid: string;
  zunoId?: string;
  email: string;
  phoneNumber?: string;
  authProvider?: string;
  displayName: string;
  role: 'owner' | 'creator';
  walletPkr: number;
  coins: number;
  blueTickActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const ZUNO_MEMBER_COUNTER_DOC = 'zunoMemberId';
const STARTING_ZUNO_MEMBER_ID = 100501;

export function deriveFallbackZunoId(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 899999;
  }
  return String(STARTING_ZUNO_MEMBER_ID + Math.abs(hash));
}

async function allocateUniqueZunoId(uid: string): Promise<string> {
  const counterRef = doc(db, 'counters', ZUNO_MEMBER_COUNTER_DOC);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      if (!snap.exists()) {
        const assigned = STARTING_ZUNO_MEMBER_ID;
        tx.set(counterRef, {
          nextId: assigned + 1,
          updatedAt: serverTimestamp(),
        });
        return String(assigned);
      }
      const currentNext = Number(snap.data()?.nextId);
      const assigned =
        Number.isInteger(currentNext) && currentNext >= STARTING_ZUNO_MEMBER_ID
          ? currentNext
          : STARTING_ZUNO_MEMBER_ID;
      tx.update(counterRef, {
        nextId: assigned + 1,
        updatedAt: serverTimestamp(),
      });
      return String(assigned);
    });
  } catch (error) {
    console.error('Counter allocation fallback for ZUNO ID:', error);
    return deriveFallbackZunoId(uid);
  }
}

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithFacebookPopup(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, facebookProvider);
  return result.user;
}

export async function signUpWithEmailPassword(
  name: string,
  email: string,
  password: string
): Promise<FirebaseUser> {
  const cleanName = name.trim().slice(0, 80) || 'ZUNO Creator';
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(result.user, { displayName: cleanName });
  return result.user;
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<FirebaseUser> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function sendEmailPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export function normalizePhoneNumber(rawPhone: string): string {
  const stripped = rawPhone.replace(/[\s()-]/g, '').trim();
  if (!stripped) return '';
  if (stripped.startsWith('+')) return stripped;
  if (stripped.startsWith('00')) return `+${stripped.slice(2)}`;
  if (/^03\d{9}$/.test(stripped)) return `+92${stripped.slice(1)}`;
  if (/^923\d{9}$/.test(stripped)) return `+${stripped}`;
  return `+${stripped}`;
}

export function clearPhoneRecaptcha(): void {
  if (activeRecaptchaVerifier) {
    try {
      activeRecaptchaVerifier.clear();
    } catch {
      // Ignore clear errors cleanly
    }
    activeRecaptchaVerifier = null;
  }
}

export async function sendPhoneOtpCode(
  rawPhone: string,
  containerId: string
): Promise<ConfirmationResult> {
  const normalized = normalizePhoneNumber(rawPhone);
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error('Enter a valid mobile number with country code (e.g. +923001234567 or 03001234567).');
  }
  clearPhoneRecaptcha();
  activeRecaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
    size: 'invisible',
  });
  return signInWithPhoneNumber(auth, normalized, activeRecaptchaVerifier);
}

export async function verifyPhoneOtpCode(
  confirmation: ConfirmationResult,
  otpCode: string,
  displayName?: string
): Promise<FirebaseUser> {
  const cleanOtp = otpCode.trim();
  if (!/^\d{4,8}$/.test(cleanOtp)) {
    throw new Error('Enter the verification code sent to your phone.');
  }
  const result = await confirmation.confirm(cleanOtp);
  const cleanName = (displayName || '').trim().slice(0, 80);
  if (cleanName && !result.user.displayName) {
    await updateProfile(result.user, { displayName: cleanName });
  }
  clearPhoneRecaptcha();
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  clearPhoneRecaptcha();
  await signOut(auth);
}

export async function syncUserProfileToFirestore(
  firebaseUser: FirebaseUser
): Promise<{ publicProfile: PublicProfileDoc; privateUser: PrivateUserDoc }> {
  const uid = firebaseUser.uid;
  const email = (firebaseUser.email || '').trim().slice(0, 200);
  const phoneNumber = (firebaseUser.phoneNumber || '').trim().slice(0, 40);
  const rawProvider = firebaseUser.providerData?.[0]?.providerId || 'google.com';
  const authProvider =
    rawProvider === 'facebook.com'
      ? 'facebook'
      : rawProvider === 'phone'
      ? 'phone'
      : rawProvider === 'password'
      ? 'email'
      : 'google';
  const isOwner = Boolean(
    email &&
      email.toLowerCase() === PRIMARY_OWNER_EMAIL &&
      firebaseUser.emailVerified
  );
  const fallbackName = isOwner
    ? 'Muhammad Asif'
    : (
        firebaseUser.displayName ||
        (email ? email.split('@')[0] : '') ||
        phoneNumber ||
        'ZUNO Creator'
      ).slice(0, 80);
  const photoUrl = await shrinkThumbnailForFirestore(
    firebaseUser.photoURL || ASSETS.creatorAvatar,
    75_000
  );

  const publicRef = doc(db, 'publicProfiles', uid);
  const privateRef = doc(db, 'users', uid);

  let existingPublic: PublicProfileDoc | null = null;
  try {
    const pubSnap = await getDoc(publicRef);
    if (pubSnap.exists()) {
      existingPublic = pubSnap.data() as PublicProfileDoc;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `publicProfiles/${uid}`);
  }

  let existingPrivate: PrivateUserDoc | null = null;
  try {
    const privSnap = await getDoc(privateRef);
    if (privSnap.exists()) {
      existingPrivate = privSnap.data() as PrivateUserDoc;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  const resolvedName = (
    existingPublic?.displayName ||
    existingPrivate?.displayName ||
    fallbackName
  ).slice(0, 80);

  const existingValidZunoId =
    existingPublic?.zunoId && /^\d{5,10}$/.test(existingPublic.zunoId)
      ? existingPublic.zunoId
      : existingPrivate?.zunoId && /^\d{5,10}$/.test(existingPrivate.zunoId)
      ? existingPrivate.zunoId
      : null;

  const resolvedZunoId = existingValidZunoId || (await allocateUniqueZunoId(uid));

  if (!existingPublic) {
    try {
      await setDoc(publicRef, {
        uid,
        zunoId: resolvedZunoId,
        displayName: resolvedName,
        photoUrl,
        role: isOwner ? 'owner' : 'creator',
        blueTickActive: isOwner,
        followersCount: 0,
        bio: '',
        isVisible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `publicProfiles/${uid}`);
    }
  } else {
    try {
      const pubPatch: Record<string, unknown> = {
        displayName: resolvedName,
        photoUrl: existingPublic.photoUrl || photoUrl,
        updatedAt: serverTimestamp(),
      };
      if (!existingPublic.zunoId) {
        pubPatch.zunoId = resolvedZunoId;
      }
      await updateDoc(publicRef, pubPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
    }
  }

  if (!existingPrivate) {
    try {
      const privPayload: Record<string, unknown> = {
        uid,
        zunoId: resolvedZunoId,
        email,
        authProvider,
        displayName: resolvedName,
        role: isOwner ? 'owner' : 'creator',
        walletPkr: 0,
        coins: 0,
        blueTickActive: isOwner,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (phoneNumber) {
        privPayload.phoneNumber = phoneNumber;
      }
      await setDoc(privateRef, privPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  } else {
    try {
      const privPatch: Record<string, unknown> = {
        displayName: resolvedName,
        updatedAt: serverTimestamp(),
      };
      if (!existingPrivate.zunoId) {
        privPatch.zunoId = resolvedZunoId;
      }
      await updateDoc(privateRef, privPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

  return {
    publicProfile: existingPublic
      ? { ...existingPublic, zunoId: existingPublic.zunoId || resolvedZunoId }
      : {
          uid,
          zunoId: resolvedZunoId,
          displayName: resolvedName,
          photoUrl,
          role: isOwner ? 'owner' : 'creator',
          blueTickActive: isOwner,
          followersCount: 0,
          bio: '',
          isVisible: true,
        },
    privateUser: existingPrivate
      ? { ...existingPrivate, zunoId: existingPrivate.zunoId || resolvedZunoId }
      : {
          uid,
          zunoId: resolvedZunoId,
          email,
          phoneNumber: phoneNumber || undefined,
          authProvider,
          displayName: resolvedName,
          role: isOwner ? 'owner' : 'creator',
          walletPkr: 0,
          coins: 0,
          blueTickActive: isOwner,
        },
  };
}

export async function updatePublicProfileInFirestore(
  uid: string,
  patch: { displayName?: string; bio?: string; photoUrl?: string }
): Promise<void> {
  const cleanName = patch.displayName?.trim().slice(0, 80);
  const cleanBio = patch.bio !== undefined ? patch.bio.trim().slice(0, 160) : undefined;
  const cleanPhoto =
    patch.photoUrl !== undefined
      ? await shrinkThumbnailForFirestore(patch.photoUrl, 75_000)
      : undefined;

  const pubPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (cleanName) pubPayload.displayName = cleanName;
  if (cleanBio !== undefined) pubPayload.bio = cleanBio;
  if (cleanPhoto) pubPayload.photoUrl = cleanPhoto;

  try {
    await updateDoc(doc(db, 'publicProfiles', uid), pubPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }

  if (cleanName) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }
}

export async function publishVideoToFirestore(
  post: VideoPost,
  videoBlob: Blob | null,
  creatorUid: string
): Promise<{ chunkCount: number; mimeType: string; thumbnail: string }> {
  const safeId = post.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeThumb = await shrinkThumbnailForFirestore(post.thumbnail || '', 220_000);
  const mimeType = (videoBlob?.type || (post.mediaType === 'photo' ? 'image/jpeg' : 'video/webm')).slice(0, 80);

  let chunks: Uint8Array[] = [];
  if (post.mediaType === 'video' && videoBlob) {
    if (videoBlob.size > MAX_FIRESTORE_VIDEO_BYTES) {
      throw new Error('Video is larger than 14 MB. Record or upload a shorter clip.');
    }
    const buffer = await videoBlob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTE_SIZE) {
      chunks.push(bytes.slice(offset, offset + CHUNK_BYTE_SIZE));
    }
  }

  const safeAvatar = await shrinkThumbnailForFirestore(
    post.creatorAvatar || ASSETS.creatorAvatar,
    75_000
  );

  const videoPayload: Record<string, unknown> = {
    id: safeId,
    creatorUid,
    creatorName: (post.creatorName || 'ZUNO Creator').slice(0, 80),
    creatorAvatar: safeAvatar || ASSETS.creatorAvatar,
    title: (post.title || '').slice(0, 160),
    caption: (post.caption || '').slice(0, 500),
    thumbnail: safeThumb,
    mediaType: post.mediaType,
    durationSec: Math.max(1, Math.min(600, Math.round(post.durationSec || 1))),
    audioLabel: (post.audioLabel || '').slice(0, 80),
    mimeType,
    chunkCount: chunks.length,
    likesCount: 0,
    viewsCount: 0,
    commentsCount: 0,
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  if (post.audioTrackId) {
    videoPayload.audioTrackId = post.audioTrackId.slice(0, 80);
  }
  if (post.filterStyle) {
    videoPayload.filterStyle = post.filterStyle.slice(0, 200);
  }
  if (post.filterTint) {
    videoPayload.filterTint = post.filterTint.slice(0, 80);
  }

  try {
    await setDoc(doc(db, 'videos', safeId), videoPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `videos/${safeId}`);
  }

  // Upload chunks in parallel batches of 4 so shared videos appear fast across devices
  const CHUNK_UPLOAD_CONCURRENCY = 4;
  for (let start = 0; start < chunks.length; start += CHUNK_UPLOAD_CONCURRENCY) {
    const slice = chunks.slice(start, start + CHUNK_UPLOAD_CONCURRENCY);
    await Promise.all(
      slice.map(async (chunkBytes, offset) => {
        const idx = start + offset;
        const chunkId = `chunk_${idx}`;
        try {
          await setDoc(doc(db, 'videos', safeId, 'chunks', chunkId), {
            index: idx,
            videoId: safeId,
            creatorUid,
            data: Bytes.fromUint8Array(chunkBytes),
          });
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `videos/${safeId}/chunks/${chunkId}`
          );
        }
      })
    );
  }

  return { chunkCount: chunks.length, mimeType, thumbnail: safeThumb };
}

export async function fetchVideoBlobFromFirestore(
  videoId: string,
  expectedChunkCount: number,
  mimeType = 'video/webm'
): Promise<Blob | null> {
  const cached = await getVideoBlob(videoId);
  if (cached) return cached;
  if (!expectedChunkCount || expectedChunkCount <= 0) return null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const q = query(
        collection(db, 'videos', videoId, 'chunks'),
        where('videoId', '==', videoId)
      );
      const snap = await getDocs(q);
      if (snap.docs.length < expectedChunkCount && attempt < 2) {
        await new Promise((r) => window.setTimeout(r, 250));
        continue;
      }
      if (snap.empty) return null;

      const sorted = snap.docs
        .map((d) => d.data() as { index: number; data: Bytes })
        .sort((a, b) => a.index - b.index);

      const parts = sorted.map((item) => new Uint8Array(item.data.toUint8Array()));
      const blob = new Blob(parts, { type: mimeType || 'video/webm' });
      void saveVideoBlob(videoId, blob);
      return blob;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `videos/${videoId}/chunks`);
    }
  }
  return null;
}

export async function fetchUserLikedVideoIds(
  uid: string,
  videoIds: string[]
): Promise<Set<string>> {
  const liked = new Set<string>();
  const slice = videoIds.slice(0, 100);
  await Promise.all(
    slice.map(async (videoId) => {
      try {
        const snap = await getDoc(doc(db, 'videos', videoId, 'likes', uid));
        if (snap.exists()) liked.add(videoId);
      } catch {
        // Ignore individual read error cleanly
      }
    })
  );
  return liked;
}

export async function toggleLikeInFirestore(
  videoId: string,
  uid: string
): Promise<boolean> {
  const videoRef = doc(db, 'videos', videoId);
  const likeRef = doc(db, 'videos', videoId, 'likes', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const [videoSnap, likeSnap] = await Promise.all([
        tx.get(videoRef),
        tx.get(likeRef),
      ]);
      if (!videoSnap.exists()) return false;
      const currentLikes = Number(videoSnap.data().likesCount) || 0;

      if (likeSnap.exists()) {
        tx.delete(likeRef);
        tx.update(videoRef, { likesCount: Math.max(0, currentLikes - 1) });
        return false;
      } else {
        tx.set(likeRef, {
          uid,
          videoId,
          createdAt: serverTimestamp(),
        });
        tx.update(videoRef, { likesCount: currentLikes + 1 });
        return true;
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `videos/${videoId}/likes/${uid}`);
  }
}

export async function recordUniqueViewInFirestore(
  videoId: string,
  uid: string,
  creatorUid?: string
): Promise<boolean> {
  if (!uid || !videoId || creatorUid === uid) return false;

  const videoRef = doc(db, 'videos', videoId);
  const viewRef = doc(db, 'videos', videoId, 'views', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const [videoSnap, viewSnap] = await Promise.all([
        tx.get(videoRef),
        tx.get(viewRef),
      ]);
      if (!videoSnap.exists()) return false;
      if (videoSnap.data().creatorUid === uid) return false;
      if (viewSnap.exists()) return false;

      const currentViews = Number(videoSnap.data().viewsCount) || 0;
      tx.set(viewRef, {
        uid,
        videoId,
        createdAt: serverTimestamp(),
      });
      tx.update(videoRef, { viewsCount: currentViews + 1 });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `videos/${videoId}/views/${uid}`);
  }
}

export async function addCommentInFirestore(
  videoId: string,
  authorUid: string,
  authorName: string,
  text: string
): Promise<CommentItem> {
  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = (authorName || 'ZUNO User').slice(0, 80);
  const cleanText = text.trim().slice(0, 400);

  const videoRef = doc(db, 'videos', videoId);
  const commentRef = doc(db, 'videos', videoId, 'comments', commentId);

  try {
    await runTransaction(db, async (tx) => {
      const videoSnap = await tx.get(videoRef);
      if (!videoSnap.exists()) {
        throw new Error('Video not found.');
      }
      const currentCount = Number(videoSnap.data().commentsCount) || 0;
      tx.set(commentRef, {
        id: commentId,
        videoId,
        authorUid,
        authorName: cleanName,
        text: cleanText,
        createdAt: serverTimestamp(),
      });
      tx.update(videoRef, {
        commentsCount: currentCount + 1,
        lastCommentId: commentId,
      });
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `videos/${videoId}/comments/${commentId}`
    );
  }

  return {
    id: commentId,
    author: cleanName,
    handle: cleanName,
    text: cleanText,
    timeAgo: 'Just now',
  };
}

export async function fetchVideoCommentsFromFirestore(
  videoId: string
): Promise<CommentItem[]> {
  try {
    const q = query(
      collection(db, 'videos', videoId, 'comments'),
      where('videoId', '==', videoId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as {
          id: string;
          authorName: string;
          text: string;
          createdAt?: Timestamp | null;
        };
        const ms = data.createdAt ? data.createdAt.toMillis() : Date.now();
        return {
          ms,
          item: {
            id: data.id,
            author: data.authorName,
            handle: data.authorName,
            text: data.text,
            timeAgo: data.createdAt
              ? data.createdAt.toDate().toLocaleDateString()
              : 'Just now',
          },
        };
      })
      .sort((a, b) => b.ms - a.ms)
      .map((entry) => entry.item);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `videos/${videoId}/comments`);
  }
}

export function subscribeVideoCommentsInFirestore(
  videoId: string,
  onComments: (comments: CommentItem[]) => void
): () => void {
  const q = query(
    collection(db, 'videos', videoId, 'comments'),
    where('videoId', '==', videoId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data() as {
            id: string;
            authorName: string;
            text: string;
            createdAt?: Timestamp | null;
          };
          const ms = data.createdAt ? data.createdAt.toMillis() : Date.now();
          return {
            ms,
            item: {
              id: data.id,
              author: data.authorName,
              handle: data.authorName,
              text: data.text,
              timeAgo: data.createdAt
                ? data.createdAt.toDate().toLocaleDateString()
                : 'Just now',
            },
          };
        })
        .sort((a, b) => b.ms - a.ms)
        .map((entry) => entry.item);
      onComments(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `videos/${videoId}/comments`);
    }
  );
}

export async function deleteVideoInFirestore(
  videoId: string,
  chunkCount = 0
): Promise<void> {
  // Delete chunks first while parent video doc still exists for Master Gate verification
  if (chunkCount > 0) {
    try {
      const q = query(
        collection(db, 'videos', videoId, 'chunks'),
        where('videoId', '==', videoId)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `videos/${videoId}/chunks`);
    }
  }

  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `videos/${videoId}`);
  }
}

export async function setBlueTickInFirestore(
  targetUid: string,
  active: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'publicProfiles', targetUid), {
      blueTickActive: active,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', targetUid), {
      blueTickActive: active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${targetUid}`);
  }
}

export async function activateOwnBlueTickInFirestore(
  uid: string,
  amountPkr: number,
  method: string
): Promise<string> {
  const paymentId = `btpay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanMethod = (method || 'ZUNO Wallet').trim().slice(0, 40) || 'ZUNO Wallet';
  const safeAmount = Math.max(1000, Math.min(50000, Math.round(Number(amountPkr) || 1000)));

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'blueTickPayments', paymentId), {
      id: paymentId,
      uid,
      amountPkr: safeAmount,
      method: cleanMethod,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', uid), {
      blueTickActive: true,
      lastBlueTickPaymentId: paymentId,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      blueTickActive: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return paymentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}

export function buildDmThreadId(uidA: string, uidB: string): string {
  const [first, second] = [uidA, uidB].sort();
  const safeFirst = first.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
  const safeSecond = second.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
  return `dm_${safeFirst}_${safeSecond}`;
}

export function subscribeUserDmThreadsInFirestore(
  uid: string,
  onThreads: (threads: DirectThreadDoc[]) => void
): () => void {
  const q = query(
    collection(db, 'dmThreads'),
    where('participantUids', 'array-contains', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as DirectThreadDoc)
        .sort((a, b) => {
          const aMs = a.updatedAt instanceof Timestamp ? a.updatedAt.toMillis() : 0;
          const bMs = b.updatedAt instanceof Timestamp ? b.updatedAt.toMillis() : 0;
          return bMs - aMs;
        });
      onThreads(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'dmThreads');
    }
  );
}

export function subscribeDmMessagesInFirestore(
  threadId: string,
  myUid: string,
  onMessages: (messages: DirectMessageDoc[]) => void
): () => void {
  const q = query(
    collection(db, 'dmThreads', threadId, 'messages'),
    where('participantUids', 'array-contains', myUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as DirectMessageDoc)
        .sort((a, b) => {
          const aMs = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : Date.now();
          const bMs = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : Date.now();
          return aMs - bMs;
        });
      onMessages(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `dmThreads/${threadId}/messages`);
    }
  );
}

export async function sendDirectMessageInFirestore(params: {
  threadId: string;
  participantUids: [string, string];
  threadExists: boolean;
  senderUid: string;
  senderName: string;
  text: string;
  imageData?: string;
}): Promise<void> {
  const { threadId, participantUids, threadExists, senderUid } = params;
  const sortedUids = [...participantUids].sort() as [string, string];
  const cleanText = (params.text || '').trim().slice(0, 500);
  const cleanSenderName =
    (params.senderName || 'ZUNO Creator').trim().slice(0, 80) || 'ZUNO Creator';
  const safeImage = params.imageData
    ? await shrinkThumbnailForFirestore(params.imageData, 220_000)
    : '';

  if (!cleanText && !safeImage) {
    throw new Error('Cannot send an empty message.');
  }

  const messageId = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const threadRef = doc(db, 'dmThreads', threadId);
  const msgRef = doc(db, 'dmThreads', threadId, 'messages', messageId);
  const previewText = (cleanText || '[Safe Photo]').slice(0, 500);

  const msgPayload: Record<string, unknown> = {
    id: messageId,
    threadId,
    participantUids: sortedUids,
    senderUid,
    senderName: cleanSenderName,
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  if (safeImage) {
    msgPayload.imageData = safeImage;
  }

  try {
    const batch = writeBatch(db);
    if (threadExists) {
      batch.update(threadRef, {
        lastMessageText: previewText,
        lastSenderUid: senderUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(threadRef, {
        id: threadId,
        participantUids: sortedUids,
        lastMessageText: previewText,
        lastSenderUid: senderUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(msgRef, msgPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `dmThreads/${threadId}/messages/${messageId}`);
  }
}

export async function grantCoinsInFirestore(
  targetUid: string,
  nextCoins: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      coins: Math.max(0, Math.floor(nextCoins)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function toggleFollowInFirestore(
  followerUid: string,
  targetUid: string
): Promise<boolean> {
  if (!followerUid || !targetUid || followerUid === targetUid) {
    return false;
  }
  const safeFollower = followerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeTarget = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeFollower || !safeTarget || safeFollower === safeTarget) {
    return false;
  }
  const followId = `${safeFollower}_${safeTarget}`;
  const followRef = doc(db, 'follows', followId);
  const targetProfileRef = doc(db, 'publicProfiles', safeTarget);

  try {
    return await runTransaction(db, async (tx) => {
      const [followSnap, targetSnap] = await Promise.all([
        tx.get(followRef),
        tx.get(targetProfileRef),
      ]);
      if (!targetSnap.exists()) {
        return false;
      }
      const currentFollowers = Math.max(
        0,
        Number(targetSnap.data()?.followersCount) || 0
      );

      if (followSnap.exists()) {
        tx.delete(followRef);
        tx.update(targetProfileRef, {
          followersCount: Math.max(0, currentFollowers - 1),
          updatedAt: serverTimestamp(),
        });
        return false;
      }

      tx.set(followRef, {
        id: followId,
        followerUid: safeFollower,
        targetUid: safeTarget,
        createdAt: serverTimestamp(),
      });
      tx.update(targetProfileRef, {
        followersCount: currentFollowers + 1,
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${followId}`);
  }
}

export function subscribeFollowingInFirestore(
  uid: string,
  onUids: (targetUids: string[]) => void
): () => void {
  const q = query(collection(db, 'follows'), where('followerUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const uids = snap.docs
        .map((d) => d.data() as FollowRelationDoc)
        .sort((a, b) => {
          const aMs = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : Date.now();
          const bMs = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : Date.now();
          return bMs - aMs;
        })
        .map((item) => item.targetUid)
        .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
      onUids(uids);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'follows');
    }
  );
}

export function subscribeFollowersInFirestore(
  uid: string,
  onUids: (followerUids: string[]) => void
): () => void {
  const q = query(collection(db, 'follows'), where('targetUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const uids = snap.docs
        .map((d) => d.data() as FollowRelationDoc)
        .sort((a, b) => {
          const aMs = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : Date.now();
          const bMs = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : Date.now();
          return bMs - aMs;
        })
        .map((item) => item.followerUid)
        .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
      onUids(uids);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'follows');
    }
  );
}

