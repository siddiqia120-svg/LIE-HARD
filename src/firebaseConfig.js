import { initializeApp, getApps } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const STORAGE_KEY = 'lie_hard_firebase_config_v1';

const DEFAULT_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBN8CdcTI0HZctoM-Pd9eyraHjpo2b7ysE',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'lie-hard-ec50b.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://lie-hard-ec50b-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'lie-hard-ec50b',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'lie-hard-ec50b.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '686300308833',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:686300308833:web:a67faffafb6634e9681120'
};

export function getSavedFirebaseConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.databaseURL && parsed.apiKey) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors and fall back to default config
  }
  if (DEFAULT_CONFIG.databaseURL && DEFAULT_CONFIG.apiKey) {
    return DEFAULT_CONFIG;
  }
  return null;
}

export function saveFirebaseConfig(configObj) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(configObj));
}

export function clearFirebaseConfig() {
  localStorage.removeItem(STORAGE_KEY);
}

export function isFirebaseConfigured() {
  return Boolean(getSavedFirebaseConfig());
}

export function getFirebaseDb() {
  const cfg = getSavedFirebaseConfig();
  if (!cfg) return null;
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  return getDatabase(app);
}
