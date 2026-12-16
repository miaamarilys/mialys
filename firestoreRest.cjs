function firebaseProject() {
  return (process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "").trim();
}

function firebaseKey() {
  return (process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || "").trim();
}

function encodeValue(value) {
  if (value === undefined) return null;
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map(encodeValue).filter(Boolean),
      },
    };
  }
  if (typeof value === "object") {
    const fields = {};
    Object.entries(value).forEach(([key, nested]) => {
      const encoded = encodeValue(nested);
      if (encoded) fields[key] = encoded;
    });
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function encodeDocument(data) {
  const fields = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    if (value === undefined) return;
    const encoded = encodeValue(value);
    if (encoded) fields[key] = encoded;
  });
  return { fields };
}

function decodeValue(value) {
  if (!value || typeof value !== "object") return "";
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.booleanValue !== undefined) return value.booleanValue;
  if (value.integerValue !== undefined) return Number(value.integerValue);
  if (value.doubleValue !== undefined) return Number(value.doubleValue);
  if (value.nullValue !== undefined) return null;
  if (value.arrayValue) return (value.arrayValue.values || []).map(decodeValue);
  if (value.mapValue) return decodeFields(value.mapValue.fields || {});
  return "";
}

function decodeFields(fields) {
  const out = {};
  Object.entries(fields || {}).forEach(([key, value]) => {
    out[key] = decodeValue(value);
  });
  return out;
}

function decodeDocument(doc) {
  return decodeFields(doc.fields || {});
}

function docUrl(collection, id) {
  const project = firebaseProject();
  const key = firebaseKey();
  if (!project || !key || !collection || !id) return "";
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}/${encodeURIComponent(
    String(id)
  )}?key=${encodeURIComponent(key)}`;
}

function collectionUrl(collection) {
  const project = firebaseProject();
  const key = firebaseKey();
  if (!project || !key || !collection) return "";
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}?pageSize=300&key=${encodeURIComponent(
    key
  )}`;
}

async function firestoreSaveDoc(collection, id, data) {
  const url = docUrl(collection, id);
  if (!url) return { ok: false, error: "Firebase no configurado" };
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(encodeDocument({ ...data, id: String(id) })),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, status: res.status, error: body.error?.message || res.statusText };
  return { ok: true };
}

async function firestoreList(collection) {
  const url = collectionUrl(collection);
  if (!url) return [];
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.documents || []).map((doc) => decodeDocument(doc));
  } catch {
    return [];
  }
}

function safeId(value, prefix = "id") {
  const raw = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return raw ? `${prefix}_${raw}`.slice(0, 140) : `${prefix}_${Date.now()}`;
}

module.exports = {
  firebaseProject,
  firebaseKey,
  firestoreSaveDoc,
  firestoreList,
  safeId,
};
