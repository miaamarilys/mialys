const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { firestoreSaveDoc, firestoreList } = require("./firestoreRest.cjs");
const { resolveSessionUser, isStaffRole } = require("./customerAuth.cjs");

loadEnvFile();

const STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "whatsapp-conversations.json")
  : path.join(__dirname, "..", ".data", "whatsapp-conversations.json");

function loadEnvFile() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

function getConfig() {
  const token = (process.env.WHATSAPP_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  return {
    token,
    phoneNumberId,
    wabaId: (process.env.WHATSAPP_WABA_ID || "").trim(),
    graphVersion: (process.env.WHATSAPP_GRAPH_VERSION || "v21.0").trim(),
    verifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || "mialys-webhook").trim(),
    appSecret: (process.env.WHATSAPP_APP_SECRET || "").trim(),
    configured: Boolean(token && phoneNumberId),
  };
}

function toE164(phone) {
  const raw = String(phone || "").trim();
  if (raw.startsWith("google:")) return raw.toLowerCase();
  if (raw.includes("@")) return `google:${raw.toLowerCase()}`;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("593")) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `593${digits.slice(1)}`;
  if (digits.length === 9) return `593${digits}`;
  return digits;
}

function ensureStoreDir() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readConversations() {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeConversations(list) {
  ensureStoreDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(list, null, 2), "utf8");
}

async function mergeRemoteConversations() {
  const remote = await firestoreList("chats");
  if (!remote.length) return readConversations();
  const map = new Map();
  [...remote, ...readConversations()].forEach((convo) => {
    if (!convo?.phone) return;
    const current = map.get(convo.phone);
    if (!current) {
      map.set(convo.phone, convo);
      return;
    }
    const messages = [...(current.messages || []), ...(convo.messages || [])];
    const seen = new Set();
    map.set(convo.phone, {
      ...current,
      ...convo,
      messages: messages.filter((msg) => {
        const key = msg.id || `${msg.direction}|${msg.text}|${msg.at}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    });
  });
  const merged = [...map.values()].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  ensureStoreDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(merged, null, 2), "utf8");
  return merged;
}

function sanitizeChatImage(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^https:\/\/[^\s]+$/i.test(value) && value.length <= 1500) return value;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length <= 260000) return value;
  return "";
}

async function upsertMessage({ phone, name, text, image = "", direction, source, avatar }) {
  const id = toE164(phone);
  const cleanText = String(text || "").trim().slice(0, 2000);
  const cleanImage = sanitizeChatImage(image);
  if (!id || (!cleanText && !cleanImage)) return null;
  const list = await mergeRemoteConversations();
  const now = new Date().toISOString();
  let convo = list.find((c) => c.phone === id);
  if (!convo) {
    convo = { phone: id, name: name || id, messages: [], updatedAt: now, source: source || "web" };
    list.unshift(convo);
  }
  if (name) convo.name = name;
  if (avatar) convo.avatar = avatar;
  convo.updatedAt = now;
  if (direction === "in") convo.unread = Number(convo.unread || 0) + 1;
  if (direction === "out") convo.unread = 0;
  const msgEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    direction,
    text: cleanText,
    at: now,
    source: source || "web",
  };
  if (cleanImage) msgEntry.image = cleanImage;
  convo.messages.push(msgEntry);
  list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  writeConversations(list);
  await firestoreSaveDoc("chats", id, convo).catch(() => {});
  return convo;
}

async function sendCloudMessage({ to, text }) {
  const cfg = getConfig();
  if (!cfg.configured) {
    return { ok: false, reason: "not_configured", error: "Falta WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID en .env" };
  }
  const phone = toE164(to);
  if (!phone || phone.startsWith("google:")) return { ok: false, reason: "bad_phone", error: "Número de destino inválido" };
  if (!String(text || "").trim()) return { ok: false, reason: "empty", error: "El mensaje está vacío" };

  const url = `https://graph.facebook.com/${cfg.graphVersion}/${cfg.phoneNumberId}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone,
      type: "text",
      text: { preview_url: false, body: String(text).trim() },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiError = data?.error?.message || "WhatsApp Cloud API rechazó el envío";
    return { ok: false, reason: "api_error", error: apiError, details: data?.error || data };
  }
  return { ok: true, id: data?.messages?.[0]?.id || null, phone };
}

function parseIncoming(body) {
  const messages = [];
  const entries = body?.entry || [];
  for (const entry of entries) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      for (const msg of value.messages || []) {
        const contact = (value.contacts || []).find((c) => c.wa_id === msg.from) || {};
        messages.push({
          phone: msg.from,
          name: contact.profile?.name || msg.from,
          text: msg.text?.body || msg.button?.text || msg.interactive?.button_reply?.title || `[${msg.type}]`,
          waMessageId: msg.id,
        });
      }
    }
  }
  return messages;
}

function verifyWebhookSignature(req, rawBody) {
  const secret = getConfig().appSecret;
  if (!secret) return true;
  const sigHeader = String(req.headers["x-hub-signature-256"] || "");
  if (!sigHeader.startsWith("sha256=")) return false;
  const provided = sigHeader.slice(7);
  const expected = crypto.createHmac("sha256", secret).update(rawBody || "").digest("hex");
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function readRawAndJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    const raw = JSON.stringify(req.body);
    return Promise.resolve({ raw, json: req.body });
  }
  if (typeof req.body === "string") {
    try {
      return Promise.resolve({ raw: req.body, json: JSON.parse(req.body || "{}") });
    } catch {
      return Promise.resolve({ raw: req.body, json: {} });
    }
  }
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 256000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve({ raw, json: JSON.parse(raw || "{}") });
      } catch {
        resolve({ raw, json: {} });
      }
    });
  });
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function allowedCustomerChatIds(actor) {
  if (!actor) return new Set();
  const ids = new Set();
  if (actor.phone) ids.add(toE164(actor.phone));
  if (actor.email) ids.add(`google:${String(actor.email).toLowerCase()}`);
  return ids;
}

async function handleWhatsApp(req, res, url) {
  const pathName = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;

  if (pathName === "/api/whatsapp/status" && method === "GET") {
    const cfg = getConfig();
    json(res, 200, {
      configured: cfg.configured,
      phoneNumberId: cfg.phoneNumberId ? `${cfg.phoneNumberId.slice(0, 6)}…` : "",
      hasToken: Boolean(cfg.token),
      graphVersion: cfg.graphVersion,
    });
    return true;
  }

  if (pathName === "/api/whatsapp/conversations" && method === "GET") {
    const actor = await resolveSessionUser(req);
    const all = await mergeRemoteConversations();
    if (actor && isStaffRole(actor.role)) {
      json(res, 200, { conversations: all });
      return true;
    }
    const requestedPhone = toE164(url.searchParams.get("phone") || "");
    if (actor) {
      const ownIds = allowedCustomerChatIds(actor);
      const filtered = all.filter((convo) => ownIds.has(toE164(convo.phone)));
      json(res, 200, { conversations: filtered });
      return true;
    }
    // Guest visitor can only query their own explicit phone thread, never dump all chats
    if (requestedPhone) {
      const one = all.filter((convo) => toE164(convo.phone) === requestedPhone);
      json(res, 200, { conversations: one });
      return true;
    }
    json(res, 401, { ok: false, error: "Inicia sesión para ver conversaciones.", conversations: [] });
    return true;
  }

  if (pathName === "/api/whatsapp/send" && method === "POST") {
    const actor = await resolveSessionUser(req);
    if (!actor || !isStaffRole(actor.role)) {
      json(res, actor ? 403 : 401, { ok: false, error: "Solo el equipo de la tienda puede responder como asesora." });
      return true;
    }
    const { json: body } = await readRawAndJsonBody(req);
    const convo = await upsertMessage({
      phone: body.to,
      name: body.name,
      text: body.text,
      image: body.image,
      direction: "out",
      source: body.source || "portal",
      avatar: body.avatar,
    });
    if (!convo) {
      json(res, 400, { ok: false, error: "Falta el mensaje o una imagen válida." });
      return true;
    }
    let cloud = null;
    if (getConfig().configured && body.source !== "tienda_only" && body.text) {
      cloud = await sendCloudMessage({ to: body.to, text: body.text }).catch(() => null);
    }
    json(res, 200, { ok: true, local: !cloud?.ok, cloudSent: Boolean(cloud?.ok), conversation: convo });
    return true;
  }

  if (pathName === "/api/whatsapp/inbound" && method === "POST") {
    const { json: body } = await readRawAndJsonBody(req);
    const convo = await upsertMessage({
      phone: body.to || body.phone,
      name: body.name,
      text: body.text,
      image: body.image,
      direction: "in",
      source: body.source || "tienda",
      avatar: body.avatar,
    });
    if (!convo) {
      json(res, 400, { ok: false, error: "Falta el teléfono, el mensaje o una imagen válida" });
      return true;
    }
    json(res, 200, { ok: true, local: true, conversation: convo });
    return true;
  }

  if (pathName === "/api/whatsapp/read" && method === "POST") {
    const actor = await resolveSessionUser(req);
    if (!actor || !isStaffRole(actor.role)) {
      json(res, actor ? 403 : 401, { ok: false, error: "Solo el equipo de la tienda puede marcar conversaciones leídas." });
      return true;
    }
    const { json: body } = await readRawAndJsonBody(req);
    const id = toE164(body.phone);
    const list = await mergeRemoteConversations();
    const convo = list.find((c) => c.phone === id);
    if (convo) {
      const inbound = [...(convo.messages || [])].reverse().find((msg) => msg.direction === "in");
      convo.unread = 0;
      convo.lastReadAt = body.lastReadAt || inbound?.at || new Date().toISOString();
      writeConversations(list);
      await firestoreSaveDoc("chats", id, convo).catch(() => {});
    }
    json(res, 200, { ok: true, conversation: convo || null });
    return true;
  }

  if (pathName === "/api/whatsapp/webhook" && method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const cfg = getConfig();
    if (mode === "subscribe" && token === cfg.verifyToken) {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain");
      res.end(challenge || "");
      return true;
    }
    res.statusCode = 403;
    res.end("Forbidden");
    return true;
  }

  if (pathName === "/api/whatsapp/flow" && method === "POST") {
    const actor = await resolveSessionUser(req);
    if (!actor || !isStaffRole(actor.role)) {
      json(res, actor ? 403 : 401, { ok: false, error: "Solo el equipo de la tienda puede probar flujos." });
      return true;
    }
    const { json: body } = await readRawAndJsonBody(req);
    const base = String(process.env.ELIZMEY_BOT_API_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
    const key = String(process.env.ELIZMEY_BOT_API_KEY || "").trim();
    if (!key) {
      json(res, 503, { ok: false, configured: false, error: "Falta la clave de la API de nodos en el servidor de Mialys." });
      return true;
    }
    try {
      const response = await fetch(`${base}/api/v1/bots/execute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          channel: "whatsapp",
          dryRun: true,
          text: body.text || "hola",
          session: body.session || null,
          flow: body.flow,
        }),
      });
      const data = await response.json().catch(() => ({}));
      json(res, response.ok ? 200 : response.status, { ok: response.ok, configured: true, ...data });
    } catch (error) {
      json(res, 502, { ok: false, configured: true, error: error.message || "No se pudo llamar a la API de nodos." });
    }
    return true;
  }

  if (pathName === "/api/whatsapp/webhook" && method === "POST") {
    const { raw, json: body } = await readRawAndJsonBody(req);
    if (!verifyWebhookSignature(req, raw)) {
      json(res, 401, { ok: false, error: "Firma de webhook inválida" });
      return true;
    }
    const incoming = parseIncoming(body);
    for (const msg of incoming) {
      await upsertMessage({
        phone: msg.phone,
        name: msg.name,
        text: msg.text,
        direction: "in",
        source: "whatsapp",
      });
    }
    json(res, 200, { received: incoming.length });
    return true;
  }

  return false;
}

module.exports = {
  handleWhatsApp,
  getConfig,
  sendCloudMessage,
  toE164,
};
