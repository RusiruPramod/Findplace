import {
  collection,
  doc,
  setDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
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

const STORAGE_KEY = 'findplace_state_v4';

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

/**
 * Real-time Firestore listener for Service Provider boardingListings.
 * Automatically updates maps & search results whenever a provider adds, moves, edits, or deletes a listing.
 */
export function subscribeBoardingListings(onUpdate) {
  if (!isFirebaseConfigured || !db) return () => {};
  try {
    return onSnapshot(
      collection(db, 'boardingListings'),
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          const createdIso = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt || new Date().toISOString();
          const updatedIso = data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt || createdIso;
          return {
            id: d.id,
            slug: data.slug || d.id,
            name: data.boardingName || data.name || 'Boarding Place',
            ownerId: data.providerId || data.ownerId || '',
            ownerName: data.ownerName || 'FindPlace Provider',
            ownerVerified: Boolean(data.ownerVerified),
            platformVerified: data.approvalStatus === 'approved',
            source: 'findplace_firebase',
            gender: data.boardingType === 'mixed' ? 'both' : data.boardingType || data.gender || 'both',
            propertyType: data.propertyType || 'room',
            occupancy: data.occupancy || 'two',
            district: data.district || 'Colombo',
            city: data.city || data.address || 'Colombo',
            addressLabel: data.address || data.addressLabel || '',
            lat: Number(data.latitude ?? data.lat ?? 6.9061),
            lng: Number(data.longitude ?? data.lng ?? 79.8608),
            googlePlaceId: data.googlePlaceId || '',
            monthlyPrice: Number(data.monthlyPrice || 15000),
            dailyPrice: Number(data.dailyPrice || 0),
            depositAmount: Number(data.depositAmount ?? data.monthlyPrice ?? 15000),
            availableRooms: Number(data.availableRooms ?? 1),
            availableBeds: Number(data.availablePersons ?? data.availableBeds ?? 1),
            availablePersons: Number(data.availablePersons ?? data.availableBeds ?? 1),
            totalRooms: Number(data.totalRooms ?? 2),
            availability: data.availability || 'available',
            waterStatus: data.waterStatus || 'available',
            instantBooking: Boolean(data.instantBooking),
            featured: Boolean(data.featured),
            approvalStatus: data.approvalStatus || 'approved',
            rating: Number(data.rating || 0),
            reviewCount: Number(data.reviewCount || 0),
            views: Number(data.views || 0),
            facilities: Array.isArray(data.facilities) ? data.facilities : ['wifi'],
            images: Array.isArray(data.images) ? data.images : [],
            videoUrl: data.videoUrl || '',
            description: data.description || '',
            rules: Array.isArray(data.rules) ? data.rules : [],
            rooms: Array.isArray(data.rooms) ? data.rooms : [],
            contactPhone: data.contactPhone || '',
            whatsapp: data.whatsapp || '',
            priceHistory: Array.isArray(data.priceHistory) ? data.priceHistory : [],
            createdAt: createdIso,
            updatedAt: updatedIso,
          };
        });
        onUpdate(items);
      },
      (err) => {
        console.warn('[Findplace] boardingListings snapshot warning:', err.message);
      }
    );
  } catch {
    return () => {};
  }
}

export async function saveBoardingListingToFirestore(listingId, data, isNew = false) {
  if (!isFirebaseConfigured || !db) return;
  try {
    const payload = {
      id: listingId,
      providerId: data.ownerId,
      ownerName: data.ownerName,
      ownerVerified: Boolean(data.ownerVerified),
      boardingName: data.name,
      slug: data.slug,
      address: data.addressLabel || data.city,
      city: data.city,
      district: data.district,
      latitude: Number(data.lat),
      longitude: Number(data.lng),
      googlePlaceId: data.googlePlaceId || '',
      availability: data.availability || 'available',
      availablePersons: Number(data.availablePersons ?? data.availableBeds ?? 1),
      availableRooms: Number(data.availableRooms ?? 1),
      boardingType: data.gender === 'both' ? 'mixed' : data.gender || 'mixed',
      waterStatus: data.waterStatus || 'available',
      monthlyPrice: Number(data.monthlyPrice),
      propertyType: data.propertyType || 'room',
      facilities: data.facilities || [],
      images: data.images || [],
      videoUrl: data.videoUrl || '',
      description: data.description || '',
      contactPhone: data.contactPhone || '',
      whatsapp: data.whatsapp || '',
      approvalStatus: data.approvalStatus || 'approved',
      updatedAt: serverTimestamp(),
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
    };
    await setDoc(doc(db, 'boardingListings', listingId), payload, { merge: true });
  } catch (err) {
    console.warn('[Findplace] saveBoardingListingToFirestore skipped:', err.message);
  }
}
