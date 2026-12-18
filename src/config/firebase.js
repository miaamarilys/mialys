const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let appPromise = null;
let dbPromise = null;
let storagePromise = null;

export async function getFirebaseApp() {
  if (!isFirebaseConfigured) return null;
  if (!appPromise) {
    appPromise = import("firebase/app").then(({ initializeApp, getApps }) => {
      return getApps()[0] || initializeApp(firebaseConfig);
    });
  }
  return appPromise;
}

export async function getFirebaseDb() {
  if (!isFirebaseConfigured) return null;
  if (!dbPromise) {
    dbPromise = Promise.all([getFirebaseApp(), import("firebase/firestore")]).then(([app, fs]) => {
      return app ? fs.getFirestore(app) : null;
    });
  }
  return dbPromise;
}

export async function getFirebaseStorage() {
  if (!isFirebaseConfigured) return null;
  if (!storagePromise) {
    storagePromise = Promise.all([getFirebaseApp(), import("firebase/storage")]).then(([app, st]) => {
      return app ? st.getStorage(app) : null;
    });
  }
  return storagePromise;
}
