import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../config/firebase';
import { TRANSLATIONS } from '../i18n/translations';
import {
  loadLocalState,
  saveLocalState,
  syncCollectionIfConfigured,
  updateDocIfConfigured,
  deleteDocIfConfigured,
  fetchRemoteCollection,
  subscribeBoardingListings,
  saveBoardingListingToFirestore,
} from '../services/store';
import { createPropertySlug, encodeGeohash, getBrowserLocation } from '../services/geo';
import { categorizeListing } from '../services/categorizer';

const AppContext = createContext(null);
const CURRENT_USER_KEY = 'findplace_current_user_v2';
const LANGUAGE_KEY = 'findplace_lang_v1';
const AUTO_LOC_KEY = 'findplace_auto_loc_v1';
const GUEST_CONTACT_KEY = 'findplace_guest_contact_v1';

export function AppProvider({ children }) {
  const [state, setState] = useState(() => loadLocalState());
  const [currentUserId, setCurrentUserId] = useState(() => {
    try {
      const saved = localStorage.getItem(CURRENT_USER_KEY);
      if (!saved || saved === 'user-customer-1') return null;
      return saved;
    } catch {
      return null;
    }
  });
  const [language, setLanguageState] = useState(() => {
    try {
      return localStorage.getItem(LANGUAGE_KEY) || 'en';
    } catch {
      return 'en';
    }
  });
  const [toast, setToast] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login');
  const [autoLocationEnabled, setAutoLocationEnabledState] = useState(() => {
    try {
      return localStorage.getItem(AUTO_LOC_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [userLocation, setUserLocation] = useState(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [aiProperties, setAiProperties] = useState([]);
  const [guestUnlockedPropertyId, setGuestUnlockedPropertyId] = useState(() => {
    try {
      return localStorage.getItem(GUEST_CONTACT_KEY) || '';
    } catch {
      return '';
    }
  });

  const unlockGuestContact = useCallback((propertyId) => {
    setGuestUnlockedPropertyId((prev) => {
      if (prev) return prev;
      try {
        localStorage.setItem(GUEST_CONTACT_KEY, propertyId);
      } catch {
        // Ignore
      }
      return propertyId;
    });
  }, []);

  const addDiscoveredProperties = useCallback((items) => {
    if (!Array.isArray(items) || items.length === 0) return;
    setAiProperties((prev) => {
      const map = new Map(prev.map((p) => [p.id, p]));
      items.forEach((item) => map.set(item.id, item));
      return Array.from(map.values());
    });
  }, []);

  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  useEffect(() => {
    try {
      if (currentUserId) localStorage.setItem(CURRENT_USER_KEY, currentUserId);
      else localStorage.removeItem(CURRENT_USER_KEY);
    } catch {
      // Ignore storage error
    }
  }, [currentUserId]);

  // Hydrate from Firestore automatically when configured
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let active = true;
    (async () => {
      const [remoteProps, remoteBookings, remoteReviews] = await Promise.all([
        fetchRemoteCollection('properties'),
        fetchRemoteCollection('bookings'),
        fetchRemoteCollection('reviews'),
      ]);
      if (!active) return;
      setState((prev) => ({
        ...prev,
        ...(remoteProps ? { properties: remoteProps } : {}),
        ...(remoteBookings ? { bookings: remoteBookings } : {}),
        ...(remoteReviews ? { reviews: remoteReviews } : {}),
      }));
    })();

    const unsubListings = subscribeBoardingListings((remoteListings) => {
      if (!active || !remoteListings || remoteListings.length === 0) return;
      setState((prev) => {
        const mergedMap = new Map(prev.properties.map((p) => [p.id, p]));
        remoteListings.forEach((item) => mergedMap.set(item.id, item));
        return { ...prev, properties: Array.from(mergedMap.values()) };
      });
    });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setState((prev) => {
          const exists = prev.users.find((u) => u.id === fbUser.uid);
          if (exists) return prev;
          const profile = {
            id: fbUser.uid,
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Findplace User',
            email: fbUser.email || '',
            phone: fbUser.phoneNumber || '',
            role: 'customer',
            verified: true,
            createdAt: new Date().toISOString(),
          };
          syncCollectionIfConfigured('users', fbUser.uid, profile);
          return { ...prev, users: [...prev.users, profile] };
        });
        setCurrentUserId(fbUser.uid);
      }
    });

    return () => {
      active = false;
      unsubListings();
      unsub();
    };
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3400);
  }, []);

  const setLanguage = useCallback((lang) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // Ignore
    }
  }, []);

  const detectUserLocation = useCallback(
    async ({ silent = false } = {}) => {
      setLocatingUser(true);
      try {
        const coords = await getBrowserLocation();
        const loc = { lat: coords.lat, lng: coords.lng, label: 'Current Location', source: 'gps' };
        setUserLocation(loc);
        if (!silent) showToast('Location detected automatically');
        return loc;
      } catch {
        const fallback = { lat: 6.9061, lng: 79.8608, label: 'Colombo 07 (Default)', source: 'fallback' };
        setUserLocation(fallback);
        if (!silent) showToast('Could not access GPS — using Colombo 07. Allow location permission in your browser.', 'info');
        return fallback;
      } finally {
        setLocatingUser(false);
      }
    },
    [showToast]
  );

  const toggleAutoLocation = useCallback(
    async (forceValue) => {
      const next = typeof forceValue === 'boolean' ? forceValue : !autoLocationEnabled;
      setAutoLocationEnabledState(next);
      try {
        localStorage.setItem(AUTO_LOC_KEY, String(next));
      } catch {
        // Ignore
      }
      if (next) {
        await detectUserLocation({ silent: false });
      } else {
        setUserLocation(null);
        showToast('Auto location turned off', 'info');
      }
    },
    [autoLocationEnabled, detectUserLocation, showToast]
  );

  useEffect(() => {
    if (autoLocationEnabled && !userLocation) {
      detectUserLocation({ silent: true });
    }
  }, [autoLocationEnabled, userLocation, detectUserLocation]);

  const t = useMemo(() => TRANSLATIONS[language] || TRANSLATIONS.en, [language]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) || null,
    [state.users, currentUserId]
  );

  const userFavourites = useMemo(
    () => state.favourites[currentUser ? currentUser.id : '__guest__'] || [],
    [state.favourites, currentUser]
  );

  const userFollowing = useMemo(
    () => (currentUser ? state.followingUsers?.[currentUser.id] || [] : []),
    [state.followingUsers, currentUser]
  );

  const userFollowed = useMemo(
    () => (currentUser ? state.followedProperties[currentUser.id] || [] : []),
    [state.followedProperties, currentUser]
  );

  const userNotifications = useMemo(
    () =>
      currentUser
        ? state.notifications
            .filter((n) => n.userId === currentUser.id)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        : [],
    [state.notifications, currentUser]
  );

  const unreadNotificationsCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications]
  );

  const openAuthModal = useCallback((tab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const addNotification = useCallback((userId, title, body, link = '/') => {
    const notif = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      title,
      body,
      link,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      notifications: [notif, ...prev.notifications],
    }));
    syncCollectionIfConfigured('notifications', notif.id, notif);
  }, []);

  const addAuditLog = useCallback((actor, action, target) => {
    const entry = {
      id: `log-${Date.now()}`,
      actor,
      action,
      target,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, auditLogs: [entry, ...prev.auditLogs] }));
    syncCollectionIfConfigured('auditLogs', entry.id, entry);
  }, []);

  const switchDemoRole = useCallback(
    (role) => {
      const targetUser = state.users.find((u) => u.role === role);
      if (targetUser) {
        setCurrentUserId(targetUser.id);
        showToast(`Switched view to ${targetUser.name} (${role})`);
      }
    },
    [state.users, showToast]
  );

  const login = useCallback(
    async ({ email, password }) => {
      if (isFirebaseConfigured && auth) {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        setCurrentUserId(cred.user.uid);
        showToast('Signed in successfully');
        setAuthModalOpen(false);
        return cred.user;
      }
      const match = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (match) {
        setCurrentUserId(match.id);
        showToast(`Welcome back, ${match.name}!`);
        setAuthModalOpen(false);
        return match;
      }
      throw new Error('Invalid email or password.');
    },
    [state.users, showToast]
  );

  const register = useCallback(
    async ({ name, email, phone, password, role = 'customer', nic = '', address = '' }) => {
      const safeRole = role === 'owner' ? 'owner' : 'customer';
      const createdAt = new Date().toISOString();
      if (isFirebaseConfigured && auth) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const profile = {
          id: cred.user.uid,
          name,
          email,
          phone,
          role: safeRole,
          nic,
          address,
          verified: true,
          ownerVerified: false,
          subscriptionPlan: 'free',
          trustScore: 80,
          createdAt,
        };
        setState((prev) => ({ ...prev, users: [...prev.users, profile] }));
        await syncCollectionIfConfigured('users', profile.id, profile);
        setCurrentUserId(profile.id);
        showToast(`Welcome to Findplace, ${name}!`);
        setAuthModalOpen(false);
        return profile;
      }
      const existing = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (existing) throw new Error('An account with this email already exists.');
      const newUser = {
        id: `user-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: safeRole,
        nic,
        address,
        verified: true,
        ownerVerified: false,
        subscriptionPlan: safeRole === 'owner' ? 'free' : undefined,
        trustScore: safeRole === 'owner' ? 80 : undefined,
        createdAt,
      };
      setState((prev) => ({ ...prev, users: [...prev.users, newUser] }));
      setCurrentUserId(newUser.id);
      showToast(`Account created for ${newUser.name}`);
      setAuthModalOpen(false);
      return newUser;
    },
    [state.users, showToast]
  );

  const loginWithGoogle = useCallback(async () => {
    if (isFirebaseConfigured && auth && googleProvider) {
      const cred = await signInWithPopup(auth, googleProvider);
      setCurrentUserId(cred.user.uid);
      showToast('Signed in with Google');
      setAuthModalOpen(false);
      return cred.user;
    }
    throw new Error('Google sign-in requires Firebase Authentication to be configured.');
  }, [showToast]);

  const logout = useCallback(async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    setCurrentUserId(null);
    showToast('Signed out', 'info');
  }, [showToast]);

  const updateProfile = useCallback(
    (patch) => {
      if (!currentUser) return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...patch } : u)),
      }));
      updateDocIfConfigured('users', currentUser.id, patch);
      showToast('Profile updated');
    },
    [currentUser, showToast]
  );

  const toggleFavourite = useCallback(
    (propertyId) => {
      const bucket = currentUser ? currentUser.id : '__guest__';
      setState((prev) => {
        const list = prev.favourites[bucket] || [];
        const exists = list.includes(propertyId);
        const nextList = exists ? list.filter((id) => id !== propertyId) : [...list, propertyId];
        showToast(
          exists
            ? 'Removed from saved places'
            : currentUser
              ? 'Saved to favourites'
              : 'Saved locally — sign in free to sync across devices',
          exists ? 'info' : 'success'
        );
        return {
          ...prev,
          favourites: { ...prev.favourites, [bucket]: nextList },
        };
      });
    },
    [currentUser, showToast]
  );

  const toggleFollowUser = useCallback(
    (targetUserId) => {
      if (!currentUser) {
        openAuthModal('login');
        return;
      }
      if (targetUserId === currentUser.id) return;
      setState((prev) => {
        const list = prev.followingUsers?.[currentUser.id] || [];
        const exists = list.includes(targetUserId);
        const nextList = exists ? list.filter((id) => id !== targetUserId) : [...list, targetUserId];
        if (!exists) {
          addNotification(targetUserId, 'New follower', `${currentUser.name} started following you.`, '/community');
        }
        showToast(exists ? 'Unfollowed user' : 'Following!', exists ? 'info' : 'success');
        return {
          ...prev,
          followingUsers: { ...(prev.followingUsers || {}), [currentUser.id]: nextList },
        };
      });
    },
    [currentUser, openAuthModal, addNotification, showToast]
  );

  const getFollowerCount = useCallback(
    (userId) =>
      Object.values(state.followingUsers || {}).filter((list) => Array.isArray(list) && list.includes(userId)).length,
    [state.followingUsers]
  );

  const createPost = useCallback(
    ({ text, image = '', propertyId = '' }) => {
      if (!currentUser) {
        openAuthModal('login');
        return null;
      }
      if (!text.trim() && !image) return null;
      const prop = propertyId ? state.properties.find((p) => p.id === propertyId) : null;
      const post = {
        id: `post-${Date.now()}`,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        authorVerified: Boolean(currentUser.ownerVerified),
        propertyId: prop?.id || '',
        propertySlug: prop?.slug || '',
        propertyName: prop?.name || '',
        text: text.trim(),
        image,
        likes: [],
        comments: [],
        shares: 0,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, posts: [post, ...(prev.posts || [])] }));
      syncCollectionIfConfigured('posts', post.id, post);
      showToast('Post published to Findplace feed!');
      return post;
    },
    [currentUser, openAuthModal, state.properties, showToast]
  );

  const togglePostLike = useCallback(
    (postId) => {
      if (!currentUser) {
        openAuthModal('login');
        return;
      }
      setState((prev) => ({
        ...prev,
        posts: (prev.posts || []).map((p) => {
          if (p.id !== postId) return p;
          const liked = p.likes.includes(currentUser.id);
          if (!liked && p.authorId !== currentUser.id) {
            addNotification(p.authorId, 'New like on your post', `${currentUser.name} liked your post.`, '/community');
          }
          return {
            ...p,
            likes: liked ? p.likes.filter((id) => id !== currentUser.id) : [...p.likes, currentUser.id],
          };
        }),
      }));
    },
    [currentUser, openAuthModal, addNotification]
  );

  const addPostComment = useCallback(
    (postId, text) => {
      if (!currentUser) {
        openAuthModal('login');
        return;
      }
      if (!text.trim()) return;
      const comment = {
        id: `pc-${Date.now()}`,
        authorId: currentUser.id,
        authorName: currentUser.name,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        posts: (prev.posts || []).map((p) => {
          if (p.id !== postId) return p;
          if (p.authorId !== currentUser.id) {
            addNotification(p.authorId, 'New comment on your post', `${currentUser.name} commented: "${text.trim().slice(0, 60)}"`, '/community');
          }
          return { ...p, comments: [...(p.comments || []), comment] };
        }),
      }));
      showToast('Comment posted');
    },
    [currentUser, openAuthModal, addNotification, showToast]
  );

  const sharePost = useCallback(
    async (postId) => {
      setState((prev) => ({
        ...prev,
        posts: (prev.posts || []).map((p) => (p.id === postId ? { ...p, shares: (p.shares || 0) + 1 } : p)),
      }));
      try {
        await navigator.clipboard.writeText(`${window.location.origin}/community#${postId}`);
      } catch {
        // Ignore clipboard errors cleanly
      }
      showToast('Post link copied & shared!');
    },
    [showToast]
  );

  const purchasePremiumService = useCallback(
    (serviceId) => {
      if (!currentUser) return;
      const service = (state.premiumServices || []).find((s) => s.id === serviceId);
      if (!service) return;
      const order = {
        id: `ord-${Date.now()}`,
        ownerId: currentUser.id,
        serviceId: service.id,
        serviceName: service.name,
        priceLkr: service.priceLkr,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        purchasedServices: [order, ...(prev.purchasedServices || [])],
      }));
      addAuditLog(currentUser.name, 'Purchased premium service', `${service.name} (Rs. ${service.priceLkr})`);
      showToast(`Activated: ${service.name}`);
    },
    [currentUser, state.premiumServices, addAuditLog, showToast]
  );

  const updatePremiumService = useCallback(
    (serviceId, patch) => {
      setState((prev) => ({
        ...prev,
        premiumServices: (prev.premiumServices || []).map((s) => (s.id === serviceId ? { ...s, ...patch } : s)),
      }));
      showToast('Premium service updated');
    },
    [showToast]
  );

  const toggleFollowProperty = useCallback(
    (propertyId) => {
      if (!currentUser) {
        openAuthModal('login');
        return;
      }
      setState((prev) => {
        const list = prev.followedProperties[currentUser.id] || [];
        const exists = list.includes(propertyId);
        const nextList = exists ? list.filter((id) => id !== propertyId) : [...list, propertyId];
        showToast(
          exists ? 'Unfollowed availability alerts' : 'You will be notified when a bed opens up',
          exists ? 'info' : 'success'
        );
        return {
          ...prev,
          followedProperties: { ...prev.followedProperties, [currentUser.id]: nextList },
        };
      });
    },
    [currentUser, openAuthModal, showToast]
  );

  const createProperty = useCallback(
    (payload) => {
      if (!currentUser) {
        openAuthModal('login');
        return null;
      }
      const id = `prop-${Date.now()}`;
      const now = new Date().toISOString();
      const approvalStatus = state.settings.requireApprovalForNewListings ? 'pending' : 'approved';
      const newProperty = categorizeListing({
        ...payload,
        id,
        slug: `${createPropertySlug(payload.name)}-${id.slice(-4)}`,
        geohash: encodeGeohash(payload.lat, payload.lng),
        ownerId: currentUser.id,
        ownerName: currentUser.name,
        ownerVerified: Boolean(currentUser.ownerVerified),
        platformVerified: approvalStatus === 'approved',
        approvalStatus,
        source: 'owner',
        rating: 0,
        reviewCount: 0,
        views: 0,
        featured: false,
        priceHistory: [{ price: Number(payload.monthlyPrice), updatedAt: now, note: 'Initial listing price' }],
        createdAt: now,
        updatedAt: now,
      });
      setState((prev) => ({
        ...prev,
        properties: [newProperty, ...prev.properties],
      }));
      syncCollectionIfConfigured('properties', id, newProperty);
      saveBoardingListingToFirestore(id, newProperty, true);
      addNotification(
        'user-admin-1',
        'New property awaiting approval',
        `${newProperty.name} (${newProperty.city}) submitted by ${currentUser.name}.`,
        '/admin'
      );
      addAuditLog(currentUser.name, 'Submitted new listing', newProperty.name);
      showToast(
        approvalStatus === 'pending'
          ? 'Property submitted! It will appear publicly once approved.'
          : 'Property published live!'
      );
      return newProperty;
    },
    [currentUser, state.settings.requireApprovalForNewListings, openAuthModal, addNotification, addAuditLog, showToast]
  );

  const updateProperty = useCallback(
    (propertyId, patch, priceNote = 'Owner updated pricing') => {
      const now = new Date().toISOString();
      setState((prev) => {
        const existing = prev.properties.find((p) => p.id === propertyId);
        if (!existing) return prev;
        let priceHistory = existing.priceHistory || [];
        const newPrice = patch.monthlyPrice != null ? Number(patch.monthlyPrice) : existing.monthlyPrice;
        if (newPrice !== existing.monthlyPrice) {
          priceHistory = [...priceHistory, { price: newPrice, updatedAt: now, note: priceNote }];
          // Notify users who saved this property if price dropped
          if (newPrice < existing.monthlyPrice) {
            const diff = existing.monthlyPrice - newPrice;
            Object.entries(prev.favourites).forEach(([uid, favIds]) => {
              if (favIds.includes(propertyId)) {
                addNotification(
                  uid,
                  `Price dropped by Rs. ${diff.toLocaleString('en-LK')}`,
                  `${existing.name} is now Rs. ${newPrice.toLocaleString('en-LK')}/mo.`,
                  `/property/${existing.slug}`
                );
              }
            });
          }
        }
        // Availability alert for followers
        if (existing.availability === 'occupied' && patch.availability === 'available') {
          Object.entries(prev.followedProperties).forEach(([uid, ids]) => {
            if (ids.includes(propertyId)) {
              addNotification(
                uid,
                'Room now available!',
                `${existing.name} has open beds again.`,
                `/property/${existing.slug}`
              );
            }
          });
        }
        const updated = {
          ...existing,
          ...patch,
          monthlyPrice: newPrice,
          priceHistory,
          updatedAt: now,
        };
        updateDocIfConfigured('properties', propertyId, { ...patch, monthlyPrice: newPrice, priceHistory, updatedAt: now });
        saveBoardingListingToFirestore(propertyId, updated, false);
        return {
          ...prev,
          properties: prev.properties.map((p) => (p.id === propertyId ? updated : p)),
        };
      });
      showToast('Property updated');
    },
    [addNotification, showToast]
  );

  const deleteProperty = useCallback(
    (propertyId) => {
      setState((prev) => ({
        ...prev,
        properties: prev.properties.filter((p) => p.id !== propertyId),
      }));
      deleteDocIfConfigured('properties', propertyId);
      deleteDocIfConfigured('boardingListings', propertyId);
      showToast('Listing removed', 'info');
    },
    [showToast]
  );

  const approveProperty = useCallback(
    (propertyId) => {
      const target = state.properties.find((p) => p.id === propertyId);
      if (!target) return;
      updateProperty(propertyId, { approvalStatus: 'approved', platformVerified: true });
      addNotification(target.ownerId, 'Listing approved!', `${target.name} is now live on Findplace.`, `/property/${target.slug}`);
      addAuditLog(currentUser?.name || 'Admin', 'Approved listing', target.name);
    },
    [state.properties, updateProperty, addNotification, addAuditLog, currentUser]
  );

  const rejectProperty = useCallback(
    (propertyId, reason = 'Incomplete property verification details') => {
      const target = state.properties.find((p) => p.id === propertyId);
      if (!target) return;
      updateProperty(propertyId, { approvalStatus: 'rejected', platformVerified: false, rejectionReason: reason });
      addNotification(target.ownerId, 'Listing rejected', `${target.name}: ${reason}`, '/owner');
      addAuditLog(currentUser?.name || 'Admin', 'Rejected listing', `${target.name} (${reason})`);
    },
    [state.properties, updateProperty, addNotification, addAuditLog, currentUser]
  );

  const createBooking = useCallback(
    ({ property, room, moveInDate, stayType, durationMonths, notes }) => {
      if (!currentUser) {
        openAuthModal('login');
        return null;
      }
      if (room && room.availableBeds <= 0) {
        showToast('Selected room has no available beds right now.', 'error');
        return null;
      }
      const id = `bk-${Date.now()}`;
      const reference = `FP-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const rate = stayType === 'daily' ? property.dailyPrice || Math.round(property.monthlyPrice / 20) : room?.price || property.monthlyPrice;
      const commissionAmount = Math.round((rate * (state.settings.commissionPercent || 5)) / 100);
      const isInstant = Boolean(property.instantBooking);
      const now = new Date().toISOString();
      const holdExpiresAt = new Date(Date.now() + (state.settings.holdExpiryHours || 24) * 3600 * 1000).toISOString();

      const booking = {
        id,
        reference,
        propertyId: property.id,
        propertyName: property.name,
        propertyCity: property.city,
        propertyImage: property.images?.[0] || '',
        roomId: room?.id || 'default',
        roomLabel: room?.label || 'Standard Room',
        customerId: currentUser.id,
        customerName: currentUser.name,
        customerPhone: currentUser.phone || '+94 77 000 0000',
        ownerId: property.ownerId,
        ownerName: property.ownerName,
        moveInDate,
        stayType,
        durationMonths: Number(durationMonths || 1),
        monthlyRate: rate,
        depositAmount: stayType === 'monthly' ? property.depositAmount || rate : 0,
        commissionAmount,
        totalDue: rate + commissionAmount,
        status: isInstant ? 'awaiting_payment' : 'pending',
        paymentStatus: 'unpaid',
        holdExpiresAt,
        notes: notes || '',
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        bookings: [booking, ...prev.bookings],
      }));
      syncCollectionIfConfigured('bookings', id, booking);
      addNotification(
        property.ownerId,
        isInstant ? 'Instant booking hold created' : 'New booking request',
        `${currentUser.name} requested ${booking.roomLabel} at ${property.name} (${reference}).`,
        '/owner'
      );
      showToast(
        isInstant
          ? `Reservation hold ${reference} created! Complete payment to confirm.`
          : `Booking request ${reference} sent to owner!`
      );
      return booking;
    },
    [currentUser, openAuthModal, state.settings, addNotification, showToast]
  );

  const updateBookingStatus = useCallback(
    (bookingId, newStatus, extra = {}) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.bookings.find((b) => b.id === bookingId);
        if (!target) return prev;
        const updatedBooking = { ...target, status: newStatus, updatedAt: now, ...extra };
        let nextProperties = prev.properties;

        // Atomic bed availability update on confirmation (prevents double booking)
        if (newStatus === 'confirmed' && target.status !== 'confirmed') {
          nextProperties = prev.properties.map((p) => {
            if (p.id !== target.propertyId) return p;
            const nextRooms = (p.rooms || []).map((r) =>
              r.id === target.roomId ? { ...r, availableBeds: Math.max(0, (r.availableBeds || 0) - 1) } : r
            );
            const totalBeds = nextRooms.reduce((sum, r) => sum + (r.availableBeds || 0), 0);
            return {
              ...p,
              rooms: nextRooms,
              availableBeds: totalBeds,
              availability: totalBeds > 0 ? 'available' : 'occupied',
              updatedAt: now,
            };
          });
        }

        // Restore bed availability on cancellation after confirmation
        if (newStatus === 'cancelled' && target.status === 'confirmed') {
          nextProperties = prev.properties.map((p) => {
            if (p.id !== target.propertyId) return p;
            const nextRooms = (p.rooms || []).map((r) =>
              r.id === target.roomId ? { ...r, availableBeds: Math.min(r.beds || 1, (r.availableBeds || 0) + 1) } : r
            );
            const totalBeds = nextRooms.reduce((sum, r) => sum + (r.availableBeds || 0), 0);
            return {
              ...p,
              rooms: nextRooms,
              availableBeds: totalBeds,
              availability: totalBeds > 0 ? 'available' : 'occupied',
              updatedAt: now,
            };
          });
        }

        updateDocIfConfigured('bookings', bookingId, { status: newStatus, updatedAt: now, ...extra });
        addNotification(
          target.customerId,
          `Booking ${target.reference} ${newStatus.replace('_', ' ')}`,
          `${target.propertyName} — ${target.roomLabel}`,
          '/bookings'
        );

        return {
          ...prev,
          properties: nextProperties,
          bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
        };
      });
      showToast(`Booking marked as ${newStatus.replace('_', ' ')}`);
    },
    [addNotification, showToast]
  );

  const addReview = useCallback(
    ({ propertyId, rating, categories, comment }) => {
      if (!currentUser) {
        openAuthModal('login');
        return null;
      }
      const hasCompletedStay = state.bookings.some(
        (b) => b.propertyId === propertyId && b.customerId === currentUser.id && ['completed', 'confirmed'].includes(b.status)
      );
      const review = {
        id: `rev-${Date.now()}`,
        propertyId,
        userId: currentUser.id,
        userName: currentUser.name,
        verifiedStay: hasCompletedStay,
        rating: Number(rating),
        categories,
        comment: comment.trim(),
        likes: [],
        replies: [],
        flagged: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => {
        const nextReviews = [review, ...prev.reviews];
        const propReviews = nextReviews.filter((r) => r.propertyId === propertyId);
        const avg = propReviews.reduce((sum, r) => sum + r.rating, 0) / propReviews.length;
        const prop = prev.properties.find((p) => p.id === propertyId);
        if (prop) {
          addNotification(prop.ownerId, 'New review received', `${currentUser.name} rated ${prop.name} ${rating}/5.`, `/property/${prop.slug}`);
        }
        return {
          ...prev,
          reviews: nextReviews,
          properties: prev.properties.map((p) =>
            p.id === propertyId ? { ...p, rating: Math.round(avg * 10) / 10, reviewCount: propReviews.length } : p
          ),
        };
      });
      syncCollectionIfConfigured('reviews', review.id, review);
      showToast(hasCompletedStay ? 'Verified stay review posted!' : 'Comment posted!');
      return review;
    },
    [currentUser, openAuthModal, state.bookings, addNotification, showToast]
  );

  const toggleReviewLike = useCallback(
    (reviewId) => {
      if (!currentUser) {
        openAuthModal('login');
        return;
      }
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) => {
          if (r.id !== reviewId) return r;
          const liked = r.likes.includes(currentUser.id);
          return {
            ...r,
            likes: liked ? r.likes.filter((id) => id !== currentUser.id) : [...r.likes, currentUser.id],
          };
        }),
      }));
    },
    [currentUser, openAuthModal]
  );

  const addReviewReply = useCallback(
    (reviewId, text, isOwner = false) => {
      if (!currentUser || !text.trim()) return;
      const reply = {
        id: `rep-${Date.now()}`,
        userId: currentUser.id,
        userName: isOwner ? `${currentUser.name} (Owner)` : currentUser.name,
        isOwner,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) => (r.id === reviewId ? { ...r, replies: [...(r.replies || []), reply] } : r)),
      }));
      showToast('Reply added');
    },
    [currentUser, showToast]
  );

  const flagReview = useCallback(
    (reviewId, reason = 'Inappropriate content') => {
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) => (r.id === reviewId ? { ...r, flagged: true } : r)),
        reports: [
          {
            id: `rep-${Date.now()}`,
            targetType: 'review',
            targetId: reviewId,
            targetName: `Review #${reviewId.slice(-4)}`,
            reason,
            reporterName: currentUser?.name || 'Anonymous',
            status: 'open',
            createdAt: new Date().toISOString(),
          },
          ...prev.reports,
        ],
      }));
      showToast('Review reported for moderation', 'info');
    },
    [currentUser, showToast]
  );

  const startConversation = useCallback(
    (property) => {
      if (!currentUser) {
        openAuthModal('login');
        return null;
      }
      const existing = state.conversations.find(
        (c) => c.propertyId === property.id && c.participants.includes(currentUser.id)
      );
      if (existing) return existing;
      const conv = {
        id: `conv-${Date.now()}`,
        propertyId: property.id,
        propertyName: property.name,
        participants: [currentUser.id, property.ownerId],
        participantNames: {
          [currentUser.id]: currentUser.name,
          [property.ownerId]: property.ownerName,
        },
        lastMessage: 'Started a conversation',
        lastMessageAt: new Date().toISOString(),
        messages: [],
      };
      setState((prev) => ({ ...prev, conversations: [conv, ...prev.conversations] }));
      syncCollectionIfConfigured('conversations', conv.id, conv);
      return conv;
    },
    [currentUser, openAuthModal, state.conversations]
  );

  const sendMessage = useCallback(
    (conversationId, text, image = '') => {
      if (!currentUser) return false;
      const cleaned = String(text || '').trim();
      if (!cleaned && !image) return false;
      // Enforce no-numbers policy in chat (blocks ASCII & Unicode digits)
      if (state.settings.chatNumbersBlocked && /\p{N}/u.test(cleaned)) {
        showToast('Numbers are not allowed in chat. Send text or photos only.', 'error');
        return false;
      }
      const msg = {
        id: `m-${Date.now()}`,
        senderId: currentUser.id,
        senderName: currentUser.name,
        text: cleaned,
        image: image || '',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          const otherId = c.participants.find((id) => id !== currentUser.id);
          if (otherId) {
            addNotification(
              otherId,
              `Message from ${currentUser.name}`,
              image && !cleaned ? 'Sent a photo' : cleaned.slice(0, 80),
              '/messages'
            );
          }
          return {
            ...c,
            messages: [...(c.messages || []), msg],
            lastMessage: image && !cleaned ? '📷 Photo' : msg.text,
            lastMessageAt: msg.createdAt,
          };
        }),
      }));
      syncCollectionIfConfigured(`conversations/${conversationId}/messages`, msg.id, msg);
      updateDocIfConfigured('conversations', conversationId, {
        lastMessage: image && !cleaned ? '📷 Photo' : msg.text,
        lastMessageAt: msg.createdAt,
      });
      return true;
    },
    [currentUser, state.settings.chatNumbersBlocked, addNotification, showToast]
  );

  const submitReport = useCallback(
    ({ targetType, targetId, targetName, reason }) => {
      const report = {
        id: `rep-${Date.now()}`,
        targetType,
        targetId,
        targetName,
        reason,
        reporterName: currentUser?.name || 'Guest',
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, reports: [report, ...prev.reports] }));
      syncCollectionIfConfigured('reports', report.id, report);
      showToast('Report submitted. Our moderation team will review it.');
    },
    [currentUser, showToast]
  );

  const resolveReport = useCallback(
    (reportId, status = 'resolved') => {
      setState((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => (r.id === reportId ? { ...r, status } : r)),
      }));
      addAuditLog(currentUser?.name || 'Admin', `Marked report ${status}`, reportId);
      showToast(`Report ${status}`);
    },
    [addAuditLog, currentUser, showToast]
  );

  const markNotificationRead = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.userId === currentUser.id ? { ...n, read: true } : n)),
    }));
  }, [currentUser]);

  const verifyOwner = useCallback(
    (ownerId, verified = true) => {
      const target = state.users.find((u) => u.id === ownerId);
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === ownerId ? { ...u, ownerVerified: verified } : u)),
        properties: prev.properties.map((p) => (p.ownerId === ownerId ? { ...p, ownerVerified: verified } : p)),
      }));
      addAuditLog(currentUser?.name || 'Admin', verified ? 'Verified owner' : 'Unverified owner', target?.name || ownerId);
      showToast(verified ? 'Owner verified!' : 'Verification removed', 'info');
    },
    [state.users, addAuditLog, currentUser, showToast]
  );

  const updateSubscription = useCallback(
    (ownerId, planId) => {
      const expiry = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === ownerId ? { ...u, subscriptionPlan: planId, subscriptionExpiry: planId === 'free' ? null : expiry } : u
        ),
      }));
      addAuditLog(currentUser?.name || 'Owner', 'Updated subscription', `${planId.toUpperCase()} plan`);
      showToast(`Subscription updated to ${planId.toUpperCase()} plan`);
    },
    [addAuditLog, currentUser, showToast]
  );

  const importApifyDataset = useCallback(
    async (datasetUrl) => {
      const url = String(datasetUrl || '').trim();
      if (!url) throw new Error('Please paste an Apify dataset JSON URL.');
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Apify fetch failed (HTTP ${res.status})`);
      const data = await res.json();
      const rawItems = Array.isArray(data) ? data : data.value || [];
      const mapped = rawItems
        .filter((x) => x && x.location && x.location.lat && x.location.lng && !x.permanentlyClosed)
        .map((x, i) => {
          const id = `apify-${x.placeId || Date.now() + '-' + i}`;
          const titleLower = (x.title || '').toLowerCase();
          const gender =
            titleLower.includes('girl') || titleLower.includes('ladies') || titleLower.includes('female')
              ? 'female'
              : titleLower.includes('boy') || titleLower.includes('gent') || titleLower.includes('male')
                ? 'male'
                : 'both';
          const cityLabel = x.neighborhood ? `${x.city} (${x.neighborhood})` : x.city || 'Sri Lanka';
          const now = x.scrapedAt || new Date().toISOString();
          return {
            id,
            slug: id.toLowerCase(),
            name: x.title || 'Boarding Place',
            ownerId: 'user-owner-1',
            ownerName: 'Google Maps Listing',
            ownerVerified: !x.claimThisBusiness,
            platformVerified: true,
            source: 'apify_google_maps',
            gender,
            propertyType: (x.categoryName || '').toLowerCase().includes('hostel') ? 'shared' : 'room',
            occupancy: 'two',
            district: x.city || 'Colombo',
            city: cityLabel,
            addressLabel: x.address || cityLabel,
            lat: Number(Number(x.location.lat).toFixed(6)),
            lng: Number(Number(x.location.lng).toFixed(6)),
            monthlyPrice: 15000,
            dailyPrice: 0,
            depositAmount: 15000,
            availableRooms: 2,
            availableBeds: 2,
            totalRooms: 4,
            availability: 'available',
            instantBooking: false,
            featured: false,
            approvalStatus: 'approved',
            rating: x.totalScore ? Number(x.totalScore) : 0,
            reviewCount: x.reviewsCount ? Number(x.reviewsCount) : 0,
            views: Math.max(20, (x.reviewsCount || 1) * 12),
            facilities: ['wifi', 'study_desk'],
            images: x.imageUrl ? [x.imageUrl] : [],
            videoUrl: '',
            description:
              x.description ||
              x.ownerDescription ||
              `${x.categoryName || 'Boarding house'} located at ${x.address || cityLabel}.`,
            rules: ['Imported from Google Maps via Apify. Confirm monthly rate & room availability with owner.'],
            rooms: [{ id: `${id}-r1`, label: 'Standard Room', beds: 1, availableBeds: 1, price: 15000, occupancy: 'single' }],
            contactPhone: x.phone || '',
            whatsapp: x.phoneUnformatted ? x.phoneUnformatted.replace(/[^0-9]/g, '') : '',
            googleMapsUrl: x.url || '',
            website: x.website || '',
            priceHistory: [{ price: 15000, updatedAt: now, note: 'Estimated listing rate — confirm with owner' }],
            updatedAt: now,
            createdAt: now,
          };
        });

      if (mapped.length === 0) {
        throw new Error('No valid boarding locations with coordinates found in that dataset.');
      }

      setState((prev) => {
        const existingMap = new Map(prev.properties.map((p) => [p.id, p]));
        mapped.forEach((p) => existingMap.set(p.id, p));
        return { ...prev, properties: Array.from(existingMap.values()) };
      });
      mapped.forEach((p) => syncCollectionIfConfigured('properties', p.id, p));
      addAuditLog(currentUser?.name || 'Admin', 'Imported Apify dataset', `${mapped.length} locations`);
      showToast(`Imported ${mapped.length} boarding locations from Apify!`);
      return mapped.length;
    },
    [addAuditLog, currentUser, showToast]
  );

  const syncAllPropertiesToFirestore = useCallback(async () => {
    if (!isFirebaseConfigured) {
      showToast('Firebase is not configured in .env', 'error');
      return 0;
    }
    const list = state.properties;
    await Promise.all(list.map((p) => syncCollectionIfConfigured('properties', p.id, p)));
    showToast(`Synced ${list.length} properties to Firestore!`);
    return list.length;
  }, [state.properties, showToast]);

  const updatePlatformSettings = useCallback(
    (patch) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
      addAuditLog(currentUser?.name || 'Admin', 'Updated platform settings', Object.keys(patch).join(', '));
      showToast('Platform settings saved');
    },
    [addAuditLog, currentUser, showToast]
  );

  const updateSubscriptionPlan = useCallback(
    (planId, patch) => {
      setState((prev) => ({
        ...prev,
        subscriptionPlans: prev.subscriptionPlans.map((p) => (p.id === planId ? { ...p, ...patch } : p)),
      }));
      showToast('Plan configuration updated');
    },
    [showToast]
  );

  // --- FindPlace ALL-LISTINGS Time-Limited Access Pass ---
  const getActiveAccessPass = useCallback(() => {
    if (!currentUser) return null;
    const passes = Array.isArray(state.accessPasses) ? state.accessPasses : [];
    const now = Date.now();
    return (
      passes.find((pass) => {
        if (pass.userId !== currentUser.id || !pass.verified) return false;
        if (pass.expiresAt && new Date(pass.expiresAt).getTime() <= now) return false;
        return true;
      }) || null
    );
  }, [currentUser, state.accessPasses]);

  const hasUnlockedProperty = useCallback(
    (propertyId) => {
      if (!propertyId) return false;
      if (!currentUser) return false;
      if (currentUser.role === 'admin') return true;
      const prop = state.properties.find((p) => p.id === propertyId);
      if (prop && prop.ownerId === currentUser.id) return true;

      // Check account-wide active Access Pass (one unlock grants access to ANY listing!)
      const activePass = getActiveAccessPass();
      if (activePass) {
        const maxListings = Number(activePass.maxListings ?? state.settings?.unlockAccessMaxListings ?? 0);
        const viewed = Array.isArray(activePass.viewedPropertyIds) ? activePass.viewedPropertyIds : [];
        if (maxListings <= 0 || viewed.includes(propertyId) || viewed.length < maxListings) {
          return true;
        }
      }

      // Legacy per-listing unlock fallback
      const unlocks = Array.isArray(state.detailUnlocks) ? state.detailUnlocks : [];
      return unlocks.some((u) => u.userId === currentUser.id && u.propertyId === propertyId && u.verified);
    },
    [currentUser, state.properties, state.detailUnlocks, state.settings, getActiveAccessPass]
  );

  const verifyAndRecordUnlockPayment = useCallback(
    async ({ propertyId, orderId, amountLkr, method = 'payhere', paymentId = '', status = 'success' }) => {
      const userId = currentUser?.id || 'guest';
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const durationHours = Number(state.settings?.unlockAccessDurationHours ?? 24);
      const maxListings = Number(state.settings?.unlockAccessMaxListings ?? 0);
      const expiresAt = durationHours > 0 ? new Date(nowMs + durationHours * 3600 * 1000).toISOString() : null;

      const paymentRecord = {
        id: orderId || `pay-${nowMs}`,
        orderId: orderId || `pay-${nowMs}`,
        paymentId: paymentId || '',
        userId,
        userName: currentUser?.name || 'User',
        userEmail: currentUser?.email || '',
        propertyId,
        purpose: 'detail_unlock',
        method,
        amountLkr: Number(amountLkr ?? state.settings?.detailUnlockFeeLkr ?? 20),
        currency: 'LKR',
        status,
        durationHours,
        maxListings,
        expiresAt,
        createdAt: nowIso,
        verifiedAt: status === 'success' ? nowIso : null,
      };

      const passRecord = {
        id: `pass_${userId}`,
        userId,
        orderId: paymentRecord.orderId,
        amountLkr: paymentRecord.amountLkr,
        durationHours,
        maxListings,
        viewedPropertyIds: propertyId ? [propertyId] : [],
        verified: status === 'success',
        unlockedAt: nowIso,
        expiresAt,
      };

      setState((prev) => {
        const payments = Array.isArray(prev.payments) ? prev.payments : [];
        const unlocks = Array.isArray(prev.detailUnlocks) ? prev.detailUnlocks : [];
        const passes = Array.isArray(prev.accessPasses) ? prev.accessPasses : [];
        const nextUnlocks =
          status === 'success'
            ? [
                ...unlocks.filter((u) => !(u.userId === userId && u.propertyId === propertyId)),
                { id: `${userId}_${propertyId}`, userId, propertyId, orderId: paymentRecord.orderId, amountLkr: paymentRecord.amountLkr, verified: true, unlockedAt: nowIso, expiresAt },
              ]
            : unlocks;
        const nextPasses =
          status === 'success'
            ? [passRecord, ...passes.filter((p) => p.userId !== userId)]
            : passes;
        return {
          ...prev,
          payments: [paymentRecord, ...payments],
          detailUnlocks: nextUnlocks,
          accessPasses: nextPasses,
        };
      });

      await syncCollectionIfConfigured('payments', paymentRecord.id, paymentRecord);
      if (status === 'success') {
        await syncCollectionIfConfigured('accessPasses', passRecord.id, passRecord);
        await syncCollectionIfConfigured('detailUnlocks', `${userId}_${propertyId}`, {
          userId,
          propertyId,
          orderId: paymentRecord.orderId,
          amountLkr: paymentRecord.amountLkr,
          verified: true,
          unlockedAt: nowIso,
          expiresAt,
        });
        showToast(
          durationHours > 0
            ? `Access Pass active! You can view all boarding details for ${durationHours} hour(s).`
            : 'Access Pass active! Unlimited boarding details unlocked.'
        );
      }
      return paymentRecord;
    },
    [currentUser, state.settings, showToast]
  );

  const recordOwnerPayment = useCallback(
    async ({ propertyId, amountLkr, method, receiptUrl = '', orderId = '', status = 'pending_verification' }) => {
      const nowIso = new Date().toISOString();
      const paymentRecord = {
        id: orderId || `owner-pay-${Date.now()}`,
        orderId: orderId || `owner-pay-${Date.now()}`,
        userId: currentUser?.id || 'owner',
        userName: currentUser?.name || 'Owner',
        userEmail: currentUser?.email || '',
        propertyId,
        purpose: 'owner_listing',
        method,
        receiptUrl,
        amountLkr: Number(amountLkr ?? state.settings?.ownerListingFeeLkr ?? 500),
        currency: 'LKR',
        status,
        createdAt: nowIso,
        verifiedAt: status === 'success' ? nowIso : null,
      };
      const listingPatch = {
        paymentStatus: status === 'success' ? 'paid' : status,
        paymentMethod: method,
        paymentReceiptUrl: receiptUrl || undefined,
        approvalStatus: status === 'success' ? 'pending' : 'pending_payment',
        updatedAt: nowIso,
      };
      setState((prev) => {
        const payments = Array.isArray(prev.payments) ? prev.payments : [];
        return {
          ...prev,
          payments: [paymentRecord, ...payments],
          properties: prev.properties.map((p) => (p.id === propertyId ? { ...p, ...listingPatch } : p)),
        };
      });
      await syncCollectionIfConfigured('payments', paymentRecord.id, paymentRecord);
      await updateDocIfConfigured('properties', propertyId, listingPatch);
      return paymentRecord;
    },
    [currentUser, state.settings]
  );

  const verifyOwnerPayment = useCallback(
    async (paymentId, approve = true) => {
      const nowIso = new Date().toISOString();
      const target = (Array.isArray(state.payments) ? state.payments : []).find((p) => p.id === paymentId);
      if (!target) return;
      const newStatus = approve ? 'success' : 'rejected';
      setState((prev) => ({
        ...prev,
        payments: (prev.payments || []).map((p) =>
          p.id === paymentId ? { ...p, status: newStatus, verifiedAt: nowIso, verifiedBy: currentUser?.id || 'admin' } : p
        ),
        properties:
          target.propertyId && target.purpose === 'owner_listing'
            ? prev.properties.map((prop) =>
                prop.id === target.propertyId
                  ? {
                      ...prop,
                      paymentStatus: approve ? 'paid' : 'rejected',
                      approvalStatus: approve ? 'pending' : 'rejected',
                      updatedAt: nowIso,
                    }
                  : prop
              )
            : prev.properties,
      }));
      await updateDocIfConfigured('payments', paymentId, { status: newStatus, verifiedAt: nowIso });
      if (target.propertyId && target.purpose === 'owner_listing') {
        await updateDocIfConfigured('properties', target.propertyId, {
          paymentStatus: approve ? 'paid' : 'rejected',
          approvalStatus: approve ? 'pending' : 'rejected',
        });
      }
      showToast(approve ? 'Receipt verified! Listing sent for approval.' : 'Payment receipt rejected.');
    },
    [state.payments, currentUser, showToast]
  );

  // --- Follow FindPlace Platform ---
  const [isFollowingPlatform, setIsFollowingPlatform] = useState(() => {
    try {
      return localStorage.getItem('findplace_following_platform_v1') === 'true';
    } catch {
      return false;
    }
  });

  const toggleFollowPlatform = useCallback(() => {
    setIsFollowingPlatform((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('findplace_following_platform_v1', String(next));
      } catch {
        // Ignore
      }
      const actorId = currentUser?.id || `visitor-${Date.now()}`;
      setState((s) => {
        const list = Array.isArray(s.platformFollowers) ? s.platformFollowers : [];
        const updated = next
          ? Array.from(new Set([...list, actorId]))
          : list.filter((id) => id !== actorId && !id.startsWith('visitor-'));
        return { ...s, platformFollowers: updated };
      });
      showToast(next ? 'You are now following FindPlace!' : 'Unfollowed FindPlace.');
      return next;
    });
  }, [currentUser, showToast]);

  const recordListingView = useCallback(
    (propertyId) => {
      if (!propertyId) return;
      const viewerId = currentUser?.id || 'anon';
      setState((prev) => {
        const nextProperties = prev.properties.map((p) => {
          if (p.id !== propertyId) return p;
          const uniqueViewers = Array.isArray(p.uniqueViewers) ? p.uniqueViewers : [];
          return {
            ...p,
            viewCount: (p.viewCount || 0) + 1,
            uniqueViewers: uniqueViewers.includes(viewerId) ? uniqueViewers : [...uniqueViewers, viewerId],
          };
        });
        const nextPasses = (Array.isArray(prev.accessPasses) ? prev.accessPasses : []).map((pass) => {
          if (pass.userId !== viewerId || !pass.verified) return pass;
          const viewed = Array.isArray(pass.viewedPropertyIds) ? pass.viewedPropertyIds : [];
          if (viewed.includes(propertyId)) return pass;
          return { ...pass, viewedPropertyIds: [...viewed, propertyId] };
        });
        return {
          ...prev,
          properties: nextProperties,
          accessPasses: nextPasses,
        };
      });
    },
    [currentUser]
  );

  const platformFollowerCount = (Array.isArray(state.platformFollowers) ? state.platformFollowers.length : 0) + (state.follows?.length || 0);

  const value = {
    state,
    currentUser,
    isAuthenticated: Boolean(currentUser),
    language,
    setLanguage,
    t,
    autoLocationEnabled,
    userLocation,
    locatingUser,
    toggleAutoLocation,
    detectUserLocation,
    aiProperties,
    addDiscoveredProperties,
    guestUnlockedPropertyId,
    unlockGuestContact,
    hasUnlockedProperty,
    verifyAndRecordUnlockPayment,
    recordOwnerPayment,
    verifyOwnerPayment,
    isFollowingPlatform,
    toggleFollowPlatform,
    platformFollowerCount,
    recordListingView,
    toast,
    showToast,
    authModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    userFavourites,
    userFollowing,
    userFollowed,
    userNotifications,
    unreadNotificationsCount,
    login,
    register,
    loginWithGoogle,
    logout,
    switchDemoRole,
    updateProfile,
    toggleFavourite,
    toggleFollowUser,
    getFollowerCount,
    toggleFollowProperty,
    createPost,
    togglePostLike,
    addPostComment,
    sharePost,
    purchasePremiumService,
    updatePremiumService,
    createProperty,
    updateProperty,
    deleteProperty,
    approveProperty,
    rejectProperty,
    createBooking,
    updateBookingStatus,
    addReview,
    toggleReviewLike,
    addReviewReply,
    flagReview,
    startConversation,
    sendMessage,
    submitReport,
    resolveReport,
    markNotificationRead,
    markAllNotificationsRead,
    verifyOwner,
    updateSubscription,
    updatePlatformSettings,
    importApifyDataset,
    syncAllPropertiesToFirestore,
    updateSubscriptionPlan,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
