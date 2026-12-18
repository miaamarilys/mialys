const crypto = require("crypto");

let cachedToken = { accessToken: "", expiresAt: 0 };

function firebaseProject() {
  return (process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "").trim();
}

function firebaseKey() {
  return (process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || "").trim();
}

function getServiceAccount() {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson) {
    try {
      const decoded = rawJson.startsWith("{") ? rawJson : Buffer.from(rawJson, "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: String(parsed.client_email).trim(),
          privateKey: String(parsed.private_key).replace(/\\n/g, "\n"),
          projectId: String(parsed.project_id || "").trim(),
        };
      }
    } catch {}
  }
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").trim().replace(/\\n/g, "\n");
  if (clientEmail && privateKey) {
    return { clientEmail, privateKey, projectId: firebaseProject() };
  }
  return null;
}

function hasServiceAccount() {
  return Boolean(getServiceAccount());
}

function base64Url(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getAdminAccessToken() {
  const sa = getServiceAccount();
  if (!sa) return "";
  if (cachedToken.accessToken && Date.now() < cachedToken.expiresAt - 120000) {
    return cachedToken.accessToken;
  }
  try {
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = base64Url(
      JSON.stringify({
        iss: sa.clientEmail,
        scope: "https://www.googleapis.com/auth/datastore",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      })
    );
    const unsigned = `${header}.${claims}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    const signature = signer
      .sign(sa.privateKey, "base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }).toString(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) return "";
    cachedToken = {
      accessToken: data.access_token,
      expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
    };
    return cachedToken.accessToken;
  } catch {
    return "";
  }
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
  const fields = decodeFields(doc.fields || {});
  if (!fields.id && doc.name) {
    fields.id = String(doc.name).split("/").pop();
  }
  return fields;
}

async function authHeadersAndQuery() {
  const token = await getAdminAccessToken();
  if (token) {
    return { headers: { Authorization: `Bearer ${token}` }, keyParam: "" };
  }
  const key = firebaseKey();
  return { headers: {}, keyParam: key ? `key=${encodeURIComponent(key)}` : "" };
}

function buildUrl(base, queryParts) {
  const q = queryParts.filter(Boolean).join("&");
  return q ? `${base}?${q}` : base;
}

function docBaseUrl(collection, id) {
  const sa = getServiceAccount();
  const project = firebaseProject() || sa?.projectId || "";
  if (!project || !collection || !id) return "";
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}/${encodeURIComponent(
    String(id)
  )}`;
}

function collectionBaseUrl(collection) {
  const sa = getServiceAccount();
  const project = firebaseProject() || sa?.projectId || "";
  if (!project || !collection) return "";
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}`;
}

async function firestoreGetDoc(collection, id) {
  const base = docBaseUrl(collection, id);
  if (!base) return null;
  const { headers, keyParam } = await authHeadersAndQuery();
  if (!headers.Authorization && !keyParam) return null;
  try {
    const res = await fetch(buildUrl(base, [keyParam]), { headers });
    if (!res.ok) return null;
    const data = await res.json();
    return decodeDocument(data);
  } catch {
    return null;
  }
}

async function firestoreSaveDoc(collection, id, data) {
  const base = docBaseUrl(collection, id);
  if (!base) return { ok: false, error: "Firebase no configurado" };
  const { headers, keyParam } = await authHeadersAndQuery();
  if (!headers.Authorization && !keyParam) return { ok: false, error: "Firebase sin credenciales" };
  const payload = { ...data, id: String(id) };
  const res = await fetch(buildUrl(base, [keyParam]), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(encodeDocument(payload)),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, status: res.status, error: body.error?.message || res.statusText };
  return { ok: true };
}

async function firestorePatchFields(collection, id, fields) {
  const base = docBaseUrl(collection, id);
  if (!base) return { ok: false, error: "Firebase no configurado" };
  const { headers, keyParam } = await authHeadersAndQuery();
  if (!headers.Authorization && !keyParam) return { ok: false, error: "Firebase sin credenciales" };
  const cleanFields = {};
  Object.entries(fields || {}).forEach(([k, v]) => {
    if (v !== undefined) cleanFields[k] = v;
  });
  const keys = Object.keys(cleanFields);
  if (!keys.length) return { ok: true };
  const maskParams = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`);
  const res = await fetch(buildUrl(base, [...maskParams, keyParam]), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(encodeDocument(cleanFields)),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, status: res.status, error: body.error?.message || res.statusText };
  return { ok: true };
}

async function firestoreDeleteDoc(collection, id) {
  const base = docBaseUrl(collection, id);
  if (!base) return { ok: false, error: "Firebase no configurado" };
  const { headers, keyParam } = await authHeadersAndQuery();
  if (!headers.Authorization && !keyParam) return { ok: false, error: "Firebase sin credenciales" };
  const res = await fetch(buildUrl(base, [keyParam]), {
    method: "DELETE",
    headers,
  });
  if (!res.ok && res.status !== 404) {
    const body = await res.json().catch(() => ({}));
    return { ok: false, status: res.status, error: body.error?.message || res.statusText };
  }
  return { ok: true };
}

async function firestoreList(collection, maxPages = 10) {
  const base = collectionBaseUrl(collection);
  if (!base) return [];
  const { headers, keyParam } = await authHeadersAndQuery();
  if (!headers.Authorization && !keyParam) return [];
  const all = [];
  let pageToken = "";
  try {
    for (let page = 0; page < maxPages; page += 1) {
      const params = ["pageSize=300", keyParam];
      if (pageToken) params.push(`pageToken=${encodeURIComponent(pageToken)}`);
      const res = await fetch(buildUrl(base, params), { headers });
      if (!res.ok) break;
      const data = await res.json();
      const docs = (data.documents || []).map((doc) => decodeDocument(doc));
      all.push(...docs);
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }
    return all;
  } catch {
    return all;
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
  hasServiceAccount,
  firestoreGetDoc,
  firestoreSaveDoc,
  firestorePatchFields,
  firestoreDeleteDoc,
  firestoreList,
  safeId,
};
