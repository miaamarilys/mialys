import { getFirebaseDb, getFirebaseStorage, isFirebaseConfigured } from "../config/firebase.js";

function clean(data) {
  const next = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    if (value !== undefined) next[key] = value;
  });
  return next;
}

export function hasFirebase() {
  return Boolean(isFirebaseConfigured);
}

export async function listCollection(name) {
  if (!hasFirebase()) return null;
  const [db, { collection, getDocs }] = await Promise.all([getFirebaseDb(), import("firebase/firestore")]);
  if (!db) return null;
  const snap = await getDocs(collection(db, name));
  return snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

export function listenCollection(name, onData) {
  if (!hasFirebase()) return () => {};
  let stopped = false;
  let unsubscribe = null;
  Promise.all([getFirebaseDb(), import("firebase/firestore")])
    .then(([db, { collection, onSnapshot }]) => {
      if (stopped || !db) return;
      unsubscribe = onSnapshot(
        collection(db, name),
        (snap) => {
          if (!stopped) onData(snap.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
        },
        () => {}
      );
    })
    .catch(() => {});
  return () => {
    stopped = true;
    if (typeof unsubscribe === "function") unsubscribe();
  };
}

export async function saveDoc(name, id, data) {
  if (!hasFirebase() || !id) return false;
  const [db, { doc, setDoc }] = await Promise.all([getFirebaseDb(), import("firebase/firestore")]);
  if (!db) return false;
  await setDoc(doc(db, name, String(id)), clean({ ...data, id: String(id) }), { merge: true });
  return true;
}

export async function removeDoc(name, id) {
  if (!hasFirebase() || !id) return false;
  const [db, { doc, deleteDoc }] = await Promise.all([getFirebaseDb(), import("firebase/firestore")]);
  if (!db) return false;
  await deleteDoc(doc(db, name, String(id)));
  return true;
}

export async function uploadFile(path, file) {
  if (!hasFirebase()) return "";
  const [storage, { getDownloadURL, ref, uploadBytes }] = await Promise.all([
    getFirebaseStorage(),
    import("firebase/storage"),
  ]);
  if (!storage) return "";
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}
