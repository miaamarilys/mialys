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

function readUsers() {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUsers(list) {
  ensureDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(list, null, 2), "utf8");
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

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email || "",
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
    const users = readUsers();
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
    };
    users.push(user);
    writeUsers(users);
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
      const users = readUsers();
      let user = users.find((u) => u.googleId === payload.sub || (u.email && u.email === email));
      if (!user) {
        user = {
          id: `cus-${Date.now().toString(36)}`,
          name,
          phone: "",
          email,
          googleId: payload.sub,
          salt: "",
          passHash: "",
          createdAt: new Date().toISOString(),
        };
        users.push(user);
        writeUsers(users);
      } else if (!user.googleId) {
        user.googleId = payload.sub;
        if (!user.name) user.name = name;
        writeUsers(users);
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
    const users = readUsers();
    const user = users.find(
      (u) =>
        (phone && u.phone === phone) ||
        (login && u.email && u.email === login) ||
        (login && u.phone === normalizePhone(login))
    );
    if (!user || hashPassword(password, user.salt) !== user.passHash) {
      json(res, 401, { ok: false, error: "Teléfono/correo o clave incorrectos." });
      return true;
    }
    json(res, 200, { ok: true, user: publicUser(user) });
    return true;
  }

  return false;
}

module.exports = { handleCustomerAuth, normalizePhone };
