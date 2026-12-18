const crypto = require("crypto");

const COOKIE_NAME = "mialys_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days
const rateBuckets = new Map();

function sessionSecret() {
  const explicit = (process.env.SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  const fallbackSeed =
    (process.env.GOOGLE_CLIENT_SECRET || "").trim() ||
    (process.env.VITE_FIREBASE_API_KEY || "").trim() ||
    "mialys-local-dev-secret";
  return crypto.createHash("sha256").update(`mialys-skin-session:${fallbackSeed}`).digest("hex");
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(input) {
  const normalized = String(input || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64").toString("utf8");
}

function signToken(payload) {
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", sessionSecret())
    .update(body)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;
  const expected = crypto
    .createHmac("sha256", sessionSecret())
    .update(body)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = String(req?.headers?.cookie || "");
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function isSecureRequest(req) {
  const proto = String(req?.headers?.["x-forwarded-proto"] || "").toLowerCase();
  return proto === "https" || Boolean(process.env.VERCEL);
}

function appendSetCookie(res, cookieValue) {
  const existing = res.getHeader("Set-Cookie");
  if (!existing) {
    res.setHeader("Set-Cookie", cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader("Set-Cookie", [...existing, cookieValue]);
  } else {
    res.setHeader("Set-Cookie", [String(existing), cookieValue]);
  }
}

function setSessionCookie(req, res, user) {
  if (!user) return;
  const payload = {
    id: String(user.id || ""),
    email: String(user.email || "").toLowerCase(),
    phone: String(user.phone || ""),
    name: String(user.name || ""),
    role: String(user.role || "customer").toLowerCase(),
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const token = signToken(payload);
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecureRequest(req)) attrs.push("Secure");
  appendSetCookie(res, attrs.join("; "));
}

function clearSessionCookie(req, res) {
  const attrs = [`${COOKIE_NAME}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (isSecureRequest(req)) attrs.push("Secure");
  appendSetCookie(res, attrs.join("; "));
}

function getSession(req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  return verifyToken(token);
}

function isStaffSession(session) {
  return Boolean(session && (session.role === "admin" || session.role === "super_admin"));
}

function isSuperAdminSession(session) {
  return Boolean(session && session.role === "super_admin");
}

function clientIp(req) {
  const forwarded = String(req?.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || req?.socket?.remoteAddress || "local";
}

function checkRateLimit(key, maxAttempts = 15, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const bucket = rateBuckets.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  return {
    allowed: bucket.count <= maxAttempts,
    remaining: Math.max(0, maxAttempts - bucket.count),
    retryAfterSec: Math.ceil(Math.max(0, bucket.resetAt - now) / 1000),
  };
}

module.exports = {
  COOKIE_NAME,
  signToken,
  verifyToken,
  setSessionCookie,
  clearSessionCookie,
  getSession,
  isStaffSession,
  isSuperAdminSession,
  clientIp,
  checkRateLimit,
};
