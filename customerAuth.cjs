const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const STORE_PATH = process.env.VERCEL
  ? path.join("/tmp", "mialys-customers.json")
  : path.join(__dirname, ".data", "customers.json");

function ensureDir() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readLocalUsers() {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function firebaseProject() {
  return (process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "").trim();
}

function firebaseKey() {
  return (process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || "").trim();
}

function customerDocId(user) {
  if (user?.email) return `e_${String(user.email).toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
  if (user?.googleId) return `g_${user.googleId}`;
  if (user?.phone) return `p_${user.phone}`;
  return String(user?.id || `cus-${Date.now()}`);
}

function toFirestoreFields(obj) {
  const fields = {};
  Object.entries(obj || {}).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (value === "" && ["phone", "salt", "passHash"].includes(key)) return;
    if (typeof value === "boolean") fields[key] = { booleanValue: value };
    else fields[key] = { stringValue: String(value) };
  });
  return { fields };
}

function fromFirestoreDoc(doc) {
  const out = {};
  Object.entries(doc.fields || {}).forEach(([key, value]) => {
    out[key] = value.stringValue ?? (value.booleanValue !== undefined ? value.booleanValue : "");
  });
  return out;
}

function mergeUserLists(...lists) {
  const map = new Map();
  lists.flat().forEach((user) => {
    if (!user) return;
    const key =
      (user.email && String(user.email).toLowerCase()) ||
      user.googleId ||
      user.phone ||
      user.id;
    if (!key) return;
    const current = map.get(key);
    if (!current) {
      map.set(key, { ...user });
      return;
    }
    map.set(key, {
      ...current,
      ...user,
      phone: user.phone || current.phone,
      passHash: user.passHash || current.passHash,
      salt: user.salt || current.salt,
      picture: user.picture || current.picture,
      googleId: user.googleId || current.googleId,
      name: user.name || current.name,
    });
  });
  return [...map.values()];
}

async function firestoreListCustomers() {
  const project = firebaseProject();
  const key = firebaseKey();
  if (!project || !key) return [];
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/customers?key=${encodeURIComponent(key)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.documents || []).map(fromFirestoreDoc).filter((user) => user.email || user.phone || user.id);
  } catch {
    return [];
  }
}

async function firestoreSaveUser(user) {
  const project = firebaseProject();
  const key = firebaseKey();
  if (!project || !key || !user) return;
  const id = customerDocId(user);
  try {
    await fetch(
      `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/customers/${id}?key=${encodeURIComponent(key)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          toFirestoreFields({
            id: user.id || id,
            name: user.name || "",
            phone: user.phone || "",
            email: user.email || "",
            picture: user.picture || "",
            googleId: user.googleId || "",
            salt: user.salt || "",
            passHash: user.passHash || "",
            role: normalizeRole(user.role),
            createdAt: user.createdAt || new Date().toISOString(),
          })
        ),
      }
    );
  } catch {}
}

async function readUsers() {
  const local = readLocalUsers();
  const remote = await firestoreListCustomers();
  return mergeUserLists(local, remote);
}

async function writeUsers(list) {
  ensureDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(list, null, 2), "utf8");
  await Promise.all((list || []).map((user) => firestoreSaveUser(user)));
}

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("593")) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `593${digits.slice(1)}`;
  if (digits.length === 9) return `593${digits}`;
  return digits;
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(String(password), salt, 12000, 32, "sha256").toString("hex");
}

function normalizeRole(role) {
  const value = String(role || "customer").trim().toLowerCase();
  if (value === "super_admin" || value === "admin") return value;
  return "customer";
}

function findUserByEmail(users, email) {
  const value = String(email || "").trim().toLowerCase();
  if (!value) return null;
  return users.find((entry) => String(entry.email || "").toLowerCase() === value) || null;
}

function actorRole(users, email) {
  return normalizeRole(findUserByEmail(users, email)?.role);
}

function isStaffRole(role) {
  return role === "admin" || role === "super_admin";
}

function superAdminCount(users) {
  return users.filter((entry) => normalizeRole(entry.role) === "super_admin").length;
}

function publicUser(user) {
  const phone = user.phone || "";
  return {
    id: user.id,
    name: user.name,
    phone,
    email: user.email || "",
    picture: user.picture || "",
    role: normalizeRole(user.role),
    needsPhone: !phone,
    canLoginWithPhone: Boolean(phone && user.passHash),
  };
}

function readBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === "string") {
    try {
      return Promise.resolve(JSON.parse(req.body || "{}"));
    } catch {
      return Promise.resolve({});
    }
  }
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

async function handleCustomerAuth(req, res, url) {
  const pathName = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;

  if (pathName === "/api/auth/register" && method === "POST") {
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    const phone = normalizePhone(body.phone);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!name || !phone || password.length < 4) {
      json(res, 400, { ok: false, error: "Nombre, teléfono y una clave de al menos 4 caracteres." });
      return true;
    }
    const users = await readUsers();
    if (users.some((u) => u.phone === phone || (email && u.email === email))) {
      json(res, 409, { ok: false, error: "Ya existe una cuenta con ese teléfono o correo. Inicia sesión." });
      return true;
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const user = {
      id: `cus-${Date.now().toString(36)}`,
      name,
      phone,
      email,
      salt,
      passHash: hashPassword(password, salt),
      createdAt: new Date().toISOString(),
      role: "customer",
    };
    users.push(user);
    await writeUsers(users);
    json(res, 200, { ok: true, user: publicUser(user) });
    return true;
  }

  if (pathName === "/api/auth/link-phone" && method === "POST") {
    const body = await readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const phone = normalizePhone(body.phone);
    const password = String(body.password || "");
    if (!email || !phone || password.length < 4) {
      json(res, 400, { ok: false, error: "Necesitas teléfono y una clave de al menos 4 caracteres." });
      return true;
    }
    const users = await readUsers();
    const user = findUserByEmail(users, email);
    if (!user) {
      json(res, 404, { ok: false, error: "No se encontró esa cuenta de Google." });
      return true;
    }
    const taken = users.find((entry) => entry.id !== user.id && entry.phone === phone);
    if (taken) {
      json(res, 409, { ok: false, error: "Ese teléfono ya está en otra cuenta." });
      return true;
    }
    user.phone = phone;
    user.salt = crypto.randomBytes(16).toString("hex");
    user.passHash = hashPassword(password, user.salt);
    await writeUsers(users);
    json(res, 200, { ok: true, user: publicUser(user) });
    return true;
  }

  if (pathName === "/api/auth/google-client" && method === "GET") {
    const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    json(res, 200, { clientId, enabled: Boolean(clientId) });
    return true;
  }

  if (pathName === "/api/auth/google" && method === "POST") {
    const body = await readBody(req);
    const credential = String(body.credential || "");
    const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId) {
      json(res, 400, { ok: false, error: "Google no está configurado. Usa teléfono o agrega VITE_GOOGLE_CLIENT_ID." });
      return true;
    }
    if (!credential) {
      json(res, 400, { ok: false, error: "No llegó la sesión de Google." });
      return true;
    }
    try {
      const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      const payload = await verifyRes.json();
      if (!verifyRes.ok || payload.aud !== clientId || !payload.email) {
        json(res, 401, { ok: false, error: "Google no validó esta cuenta." });
        return true;
      }
      const email = String(payload.email).toLowerCase();
      const name = String(payload.name || email.split("@")[0]).trim();
      const picture = String(payload.picture || "").trim();
      const users = await readUsers();
      let user = users.find((u) => u.googleId === payload.sub || (u.email && u.email === email));
      if (!user) {
        user = {
          id: `cus-${Date.now().toString(36)}`,
          name,
          phone: "",
          email,
          picture,
          googleId: payload.sub,
          salt: "",
          passHash: "",
          createdAt: new Date().toISOString(),
          role: "customer",
        };
        users.push(user);
        await writeUsers(users);
      } else {
        let changed = false;
        if (!user.googleId) {
          user.googleId = payload.sub;
          changed = true;
        }
        if (!user.name) {
          user.name = name;
          changed = true;
        }
        if (picture && user.picture !== picture) {
          user.picture = picture;
          changed = true;
        }
        if (!user.role) {
          user.role = "customer";
          changed = true;
        }
        if (changed) await writeUsers(users);
      }
      json(res, 200, { ok: true, user: publicUser(user) });
    } catch {
      json(res, 500, { ok: false, error: "No se pudo conectar con Google." });
    }
    return true;
  }

  if (pathName === "/api/auth/login" && method === "POST") {
    const body = await readBody(req);
    const login = String(body.login || body.email || body.phone || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = normalizePhone(body.login || body.phone || "");
    const users = await readUsers();
    const user = users.find(
      (u) =>
        (phone && u.phone === phone) ||
        (login && u.email && u.email === login) ||
        (login && u.phone === normalizePhone(login))
    );
    if (!user) {
      json(res, 401, { ok: false, error: "Teléfono/correo o clave incorrectos." });
      return true;
    }
    if (user.googleId && !user.passHash) {
      json(res, 401, {
        ok: false,
        error: "Esta cuenta se creó con Google. Entra con Google y registra tu teléfono para usarlo la próxima vez.",
      });
      return true;
    }
    if (!user.salt || hashPassword(password, user.salt) !== user.passHash) {
      json(res, 401, { ok: false, error: "Teléfono/correo o clave incorrectos." });
      return true;
    }
    json(res, 200, { ok: true, user: publicUser(user) });
    return true;
  }

  if (pathName === "/api/auth/accounts" && method === "GET") {
    const users = await readUsers();
    const actorEmail = String(url.searchParams.get("actorEmail") || "").trim().toLowerCase();
    if (!isStaffRole(actorRole(users, actorEmail))) {
      json(res, 403, { ok: false, error: "No tienes acceso a las cuentas." });
      return true;
    }
    json(res, 200, {
      ok: true,
      users: users.map((user) => ({
        ...publicUser(user),
        createdAt: user.createdAt || "",
        googleId: Boolean(user.googleId),
      })),
    });
    return true;
  }

  if (pathName === "/api/auth/accounts" && method === "PATCH") {
    const body = await readBody(req);
    const users = await readUsers();
    const actorEmail = String(body.actorEmail || "").trim().toLowerCase();
    if (actorRole(users, actorEmail) !== "super_admin") {
      json(res, 403, { ok: false, error: "Solo la super administradora puede editar cuentas." });
      return true;
    }
    const userId = String(body.userId || "").trim();
    const user = users.find((entry) => entry.id === userId);
    if (!user) {
      json(res, 404, { ok: false, error: "No se encontró esa cuenta." });
      return true;
    }
    const nextRole = body.role !== undefined ? normalizeRole(body.role) : normalizeRole(user.role);
    if (normalizeRole(user.role) === "super_admin" && nextRole !== "super_admin" && superAdminCount(users) <= 1) {
      json(res, 403, { ok: false, error: "Debe quedar al menos una super administradora." });
      return true;
    }
    if (body.name !== undefined) user.name = String(body.name || "").trim() || user.name;
    if (body.email !== undefined) user.email = String(body.email || "").trim().toLowerCase();
    if (body.phone !== undefined) user.phone = normalizePhone(body.phone);
    user.role = nextRole;
    await writeUsers(users);
    json(res, 200, { ok: true, user: publicUser(user) });
    return true;
  }

  if (pathName === "/api/auth/accounts" && method === "DELETE") {
    const body = await readBody(req);
    const users = await readUsers();
    const actorEmail = String(body.actorEmail || "").trim().toLowerCase();
    if (actorRole(users, actorEmail) !== "super_admin") {
      json(res, 403, { ok: false, error: "Solo la super administradora puede eliminar cuentas." });
      return true;
    }
    const userId = String(body.userId || "").trim();
    const user = users.find((entry) => entry.id === userId);
    if (!user) {
      json(res, 404, { ok: false, error: "No se encontró esa cuenta." });
      return true;
    }
    if (String(user.email || "").toLowerCase() === actorEmail) {
      json(res, 403, { ok: false, error: "No puedes eliminar tu propia cuenta." });
      return true;
    }
    if (normalizeRole(user.role) === "super_admin" && superAdminCount(users) <= 1) {
      json(res, 403, { ok: false, error: "Debe quedar al menos una super administradora." });
      return true;
    }
    await writeUsers(users.filter((entry) => entry.id !== userId));
    json(res, 200, { ok: true });
    return true;
  }

  return false;
}

module.exports = { handleCustomerAuth, normalizePhone };
