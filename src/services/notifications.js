import { getToken, onMessage } from 'firebase/messaging';
import { getFirebaseMessaging, isFirebaseConfigured } from '../config/firebase';

export async function requestPushPermission() {
  if (!('Notification' in window)) {
    return { granted: false, reason: 'Browser notifications are not supported.' };
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { granted: false, reason: 'Notification permission denied.' };
  }
  if (!isFirebaseConfigured) {
    return { granted: true, token: null, mode: 'demo' };
  }
  try {
    const messaging = await getFirebaseMessaging();
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!messaging || !vapidKey) {
      return { granted: true, token: null, mode: 'local' };
    }
    const token = await getToken(messaging, { vapidKey });
    return { granted: true, token, mode: 'fcm' };
  } catch (err) {
    return { granted: true, token: null, error: err.message };
  }
}

export async function subscribeForegroundMessages(handler) {
  if (!isFirebaseConfigured) return () => {};
  const messaging = await getFirebaseMessaging();
  if (!messaging) return () => {};
  return onMessage(messaging, handler);
}
