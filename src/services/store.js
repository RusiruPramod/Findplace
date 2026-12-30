import {
  collection,
  doc,
  setDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, isFirebaseConfigured } from '../config/firebase';
import { DEFAULT_PLATFORM_SETTINGS, DEFAULT_SUBSCRIPTION_PLANS, DEFAULT_PREMIUM_SERVICES } from '../config/brand';
import {
  SEED_USERS,
  SEED_PROPERTIES,
  SEED_BOOKINGS,
  SEED_REVIEWS,
  SEED_CONVERSATIONS,
  SEED_NOTIFICATIONS,
  SEED_REPORTS,
  SEED_AUDIT_LOGS,
  SEED_POSTS,
  SEED_FOLLOWING,
} from '../data/seedData';

const STORAGE_KEY = 'findplace_state_v3';

export function buildInitialState() {
  return {
    users: SEED_USERS,
    properties: SEED_PROPERTIES,
    bookings: SEED_BOOKINGS,
    reviews: SEED_REVIEWS,
    conversations: SEED_CONVERSATIONS,
    notifications: SEED_NOTIFICATIONS,
    reports: SEED_REPORTS,
    auditLogs: SEED_AUDIT_LOGS,
    posts: SEED_POSTS,
    followingUsers: SEED_FOLLOWING,
    favourites: {
      'user-customer-1': ['prop-1', 'prop-3'],
      __guest__: [],
    },
    followedProperties: {
      'user-customer-1': ['prop-6'],
    },
    subscriptionPlans: DEFAULT_SUBSCRIPTION_PLANS,
    premiumServices: DEFAULT_PREMIUM_SERVICES,
    purchasedServices: [],
    settings: DEFAULT_PLATFORM_SETTINGS,
  };
}

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = buildInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return { ...buildInitialState(), ...parsed };
  } catch {
    return buildInitialState();
  }
}

export function saveLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues cleanly in demo mode
  }
}

export async function uploadPropertyMedia(ownerId, propertyId, file) {
  if (isFirebaseConfigured && storage) {
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const storageRef = ref(storage, `properties/${ownerId}/${propertyId}/${safeName}`);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Firestore helpers used automatically when VITE_FIREBASE_* keys are present.
 */
export async function syncCollectionIfConfigured(collectionName, docId, payload) {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, collectionName, docId), payload, { merge: true });
  } catch (err) {
    console.warn(`[Findplace] Firestore sync skipped for ${collectionName}/${docId}:`, err.message);
  }
}

export async function updateDocIfConfigured(collectionName, docId, patch) {
  if (!isFirebaseConfigured || !db) return;
  try {
    await updateDoc(doc(db, collectionName, docId), patch);
  } catch (err) {
    console.warn(`[Findplace] Firestore update skipped for ${collectionName}/${docId}:`, err.message);
  }
}

export async function deleteDocIfConfigured(collectionName, docId) {
  if (!isFirebaseConfigured || !db) return;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (err) {
    console.warn(`[Findplace] Firestore delete skipped for ${collectionName}/${docId}:`, err.message);
  }
}

export async function fetchRemoteCollection(collectionName) {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const snap = await getDocs(collection(db, collectionName));
    if (snap.empty) return null;
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    return null;
  }
}

export function subscribeConversationMessages(conversationId, onMessages) {
  if (!isFirebaseConfigured || !db) return () => {};
  try {
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    return onSnapshot(messagesRef, (snap) => {
      const msgs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      onMessages(msgs);
    });
  } catch {
    return () => {};
  }
}
