import { collection, deleteDoc, doc, getDocs, onSnapshot, setDoc } from "firebase/firestore";
import { db, isFirebaseConfigured, storage } from "../config/firebase.js";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";

function clean(data) {
  const next = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    if (value !== undefined) next[key] = value;
  });
  return next;
}

export function hasFirebase() {
  return Boolean(isFirebaseConfigured && db);
}

export async function listCollection(name) {
  if (!hasFirebase()) return null;
  const snap = await getDocs(collection(db, name));
  return snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

export function listenCollection(name, onData) {
  if (!hasFirebase()) return () => {};
  return onSnapshot(
    collection(db, name),
    (snap) => {
      onData(snap.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    () => {}
  );
}

export async function saveDoc(name, id, data) {
  if (!hasFirebase() || !id) return false;
  await setDoc(doc(db, name, String(id)), clean({ ...data, id: String(id) }), { merge: true });
  return true;
}

export async function removeDoc(name, id) {
  if (!hasFirebase() || !id) return false;
  await deleteDoc(doc(db, name, String(id)));
  return true;
}

export async function uploadFile(path, file) {
  if (!hasFirebase() || !storage) return "";
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}
