const fs = require("fs");
const os = require("os");
const path = require("path");
const { firestoreGetDoc, firestoreSaveDoc } = require("./firestoreRest.cjs");
const { resolveSessionUser } = require("./customerAuth.cjs");

loadEnvFile();

const STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "mialys-payments.json")
  : path.join(__dirname, "..", ".data", "mialys-payments.json");

const CREDS_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "mialys-payphone.json")
  : path.join(__dirname, "..", ".data", "payphone.json");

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

function readSavedCredentials() {
  try {
    if (!fs.existsSync(CREDS_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(CREDS_PATH, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function saveCredentials({ token, storeId }) {
  ensureStoreDir();
  const current = readSavedCredentials();
  const next = {
    token: String(token || current.token || "").trim(),
    storeId: String(storeId || current.storeId || "").trim(),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CREDS_PATH, JSON.stringify(next, null, 2), "utf8");
  await firestoreSaveDoc("private_settings", "payphone", next).catch(() => {});
  return next;
}

function getConfig() {
  const saved = readSavedCredentials();
  const token = (process.env.PAYPHONE_TOKEN || saved.token || "").trim();
  const storeId = (process.env.PAYPHONE_STORE_ID || saved.storeId || "").trim();
  const apiBase = (process.env.PAYPHONE_API_URL || "https://pay.payphonetodoesposible.com").replace(/\/$/, "");
  return {
    token,
    storeId,
    apiBase,
    configured: Boolean(token && storeId),
  };
}

async function getConfigAsync() {
  const base = getConfig();
  if (base.configured) return base;
  const remote = await firestoreGetDoc("private_settings", "payphone");
  if (!remote) return base;
  const token = (process.env.PAYPHONE_TOKEN || remote.token || base.token || "").trim();
  const storeId = (process.env.PAYPHONE_STORE_ID || remote.storeId || base.storeId || "").trim();
  return {
    token,
    storeId,
    apiBase: base.apiBase,
    configured: Boolean(token && storeId),
  };
}

function publicUrl(req) {
  const proto = req.headers["x-forwarded-proto"] || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:5173";
  const fromRequest = `${proto}://${host}`.replace(/\/$/, "");
  if (/localhost|127\.0\.0\.1/i.test(host)) return fromRequest;
  const forced = (process.env.PAY_PUBLIC_URL || process.env.STORE_URL || "").replace(/\/$/, "");
  return forced || fromRequest;
}

function ecuadorPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("593")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.length >= 9 ? `+593${digits}` : "";
}

function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

function splitName(full) {
  const parts = String(full || "Cliente Mialys").trim().split(/\s+/);
  return { firstName: parts[0] || "Cliente", lastName: parts.slice(1).join(" ") || "Mialys" };
}

function ensureStoreDir() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readPayments() {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePayments(list) {
  ensureStoreDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(list, null, 2), "utf8");
}

async function upsertPayment(entry) {
  const list = readPayments();
  const idx = list.findIndex((p) => p.orderId === entry.orderId || p.clientTxId === entry.clientTxId);
  if (idx >= 0) list[idx] = { ...list[idx], ...entry };
  else list.unshift(entry);
  writePayments(list);
  if (entry.orderId) {
    await firestoreSaveDoc("payments", String(entry.orderId), list[idx >= 0 ? idx : 0]).catch(() => {});
  }
  return entry;
}

async function findPayment(clientTxId) {
  const local = readPayments().find((p) => p.clientTxId === clientTxId || p.orderId === clientTxId);
  if (local) return local;
  if (!clientTxId) return null;
  return firestoreGetDoc("payments", String(clientTxId));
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
      if (raw.length > 64000) req.destroy();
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

function redirect(res, location) {
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.end();
}

async function payphoneFetch(pathname, body) {
  const cfg = await getConfigAsync();
  const res = await fetch(`${cfg.apiBase}${pathname}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function computeAuthoritativeAmount(orderId, payload) {
  // Prefer the already-validated order total stored on the server/Firestore
  const { getOrderById, calculateServerOrderTotal } = require("./apiHandler.cjs");
  if (typeof getOrderById === "function" && orderId) {
    const existing = await getOrderById(orderId);
    if (existing && Number(existing.total) > 0) {
      return Number(existing.total);
    }
  }
  // Fallback: recalculate directly from server catalog + shipping + coupon
  if (typeof calculateServerOrderTotal === "function" && Array.isArray(payload.items) && payload.items.length) {
    const calc = await calculateServerOrderTotal({
      items: payload.items,
      couponCode: payload.couponCode || "",
      shippingZone: payload.shippingZone || (String(payload.customer?.city || "").toLowerCase().includes("quito") ? "quito" : "fuera"),
    });
    if (calc.ok && calc.total > 0) return calc.total;
  }
  return 0;
}

async function preparePayment(req, payload) {
  const cfg = await getConfigAsync();
  if (!cfg.configured) {
    return { ok: false, error: "Falta PAYPHONE_TOKEN o PAYPHONE_STORE_ID en .env o Configuración" };
  }

  const orderId = String(payload.orderId || "").slice(0, 50);
  const authoritativeTotal = await computeAuthoritativeAmount(orderId, payload);
  const amount = toCents(authoritativeTotal);
  if (!orderId || amount < 1) {
    return { ok: false, error: "Pedido o monto inválido (no se pudo verificar el total en el servidor)" };
  }

  const origin = publicUrl(req);
  const customer = payload.customer || {};
  const { firstName, lastName } = splitName(customer.name);
  const phone = ecuadorPhone(customer.phone);
  const email = String(customer.email || "").trim() || null;
  const items = Array.isArray(payload.items) ? payload.items : [];
  const itemNames = items
    .map((item) => `${item.qty || 1}x ${item.name || "Producto"}`)
    .join(", ")
    .slice(0, 80);

  const body = {
    amount,
    amountWithoutTax: amount,
    amountWithTax: 0,
    tax: 0,
    service: 0,
    tip: 0,
    clientTransactionId: orderId,
    reference: `Pedido ${orderId} Mialys Skin`,
    storeId: cfg.storeId,
    currency: "USD",
    responseUrl: `${origin}/api/payments/callback`,
    cancellationUrl: `${origin}/?pago=cancel&order=${encodeURIComponent(orderId)}`,
    timeZone: -5,
    email,
    phoneNumber: phone || null,
    optionalParameter: customer.name || "",
    order: {
      billTo: {
        address1: String(customer.address || "Ecuador").slice(0, 120),
        country: "EC",
        locality: customer.city || "Quito",
        firstName,
        lastName,
        phoneNumber: phone,
        email: email || "",
      },
      lineItems: [
        {
          productName: `Pedido ${orderId}`.slice(0, 80),
          unitPrice: amount,
          quantity: 1,
          totalAmount: amount,
          taxAmount: 0,
          productSKU: String(orderId).slice(0, 40),
          productDescription: itemNames || "Mialys Skin",
        },
      ],
    },
  };

  const result = await payphoneFetch("/api/button/Prepare", body);
  if (!result.ok || !result.data?.payWithCard) {
    const message =
      result.data?.message ||
      result.data?.errors?.[0]?.errorDescriptions?.[0] ||
      "PayPhone no pudo preparar el cobro";
    return { ok: false, error: message, details: result.data };
  }

  await upsertPayment({
    orderId,
    clientTxId: orderId,
    paymentId: result.data.paymentId,
    amount,
    status: "pending",
    createdAt: new Date().toISOString(),
  });

  return {
    ok: true,
    paymentId: result.data.paymentId,
    payWithCard: result.data.payWithCard,
    payWithPayPhone: result.data.payWithPayPhone,
    orderId,
    verifiedTotal: authoritativeTotal,
  };
}

async function confirmPayment(id, clientTxId) {
  const cfg = await getConfigAsync();
  if (!cfg.configured) return { ok: false, approved: false, error: "PayPhone no configurado" };

  const rawId = String(id || "").trim();
  const result = await payphoneFetch("/api/button/V2/Confirm", {
    id: /^\d+$/.test(rawId) ? Number(rawId) : rawId,
    clientTxId: String(clientTxId || ""),
  });

  const data = result.data || {};
  const approved = data.transactionStatus === "Approved" || data.statusCode === 3;
  const orderId = data.clientTransactionId || clientTxId;
  const paymentMethod = "Tarjeta PayPhone";

  await upsertPayment({
    orderId,
    clientTxId: orderId,
    status: approved ? "approved" : "canceled",
    transactionId: data.transactionId ? String(data.transactionId) : "",
    confirmedAt: new Date().toISOString(),
  });

  if (approved && orderId) {
    await markOrderPaid(orderId, paymentMethod);
  }

  return {
    ok: result.ok,
    approved,
    orderId,
    paymentMethod,
    transactionStatus: data.transactionStatus || "Canceled",
    error: approved ? "" : data.message || "El pago no fue aprobado",
  };
}

async function markOrderPaid(orderId, paymentMethod) {
  try {
    const { markOrderPaid: savePaid } = require("./apiHandler.cjs");
    if (typeof savePaid === "function") {
      await savePaid(orderId, paymentMethod);
    }
  } catch {}
}

async function handlePayments(req, res, url) {
  const pathName = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;

  if (pathName === "/api/payments/status" && method === "GET") {
    const cfg = await getConfigAsync();
    json(res, 200, {
      configured: cfg.configured,
      provider: "payphone",
      hasToken: Boolean(cfg.token),
      hasStoreId: Boolean(cfg.storeId),
    });
    return true;
  }

  if (pathName === "/api/payments/credentials" && method === "POST") {
    const actor = await resolveSessionUser(req);
    if (!actor || actor.role !== "super_admin") {
      json(res, actor ? 403 : 401, { ok: false, error: "Solo la super administradora puede guardar credenciales de PayPhone." });
      return true;
    }
    const body = await readBody(req);
    const token = String(body.token || "").trim();
    const storeId = String(body.storeId || "").trim();
    if (!token || !storeId) {
      json(res, 400, { ok: false, error: "Pega el Token y el Store ID de Payphone Developer." });
      return true;
    }
    await saveCredentials({ token, storeId });
    json(res, 200, { ok: true, configured: true, hasToken: true, hasStoreId: true });
    return true;
  }

  if (pathName === "/api/payments/prepare" && method === "POST") {
    const body = await readBody(req);
    const result = await preparePayment(req, body);
    json(res, result.ok ? 200 : 400, result);
    return true;
  }

  if (pathName === "/api/payments/confirm" && method === "POST") {
    const body = await readBody(req);
    const result = await confirmPayment(body.id, body.clientTxId || body.clientTransactionId);
    json(res, 200, result);
    return true;
  }

  if (pathName === "/api/payments/result" && method === "GET") {
    const orderId = url.searchParams.get("order") || url.searchParams.get("clientTxId") || "";
    const found = await findPayment(orderId);
    json(res, 200, {
      orderId,
      approved: found?.status === "approved",
      pending: found?.status === "pending",
    });
    return true;
  }

  if (pathName === "/api/payments/callback" && method === "GET") {
    const id = url.searchParams.get("id");
    const clientTxId = url.searchParams.get("clientTransactionId") || url.searchParams.get("clientTxId");
    const origin = publicUrl(req);
    const result = await confirmPayment(id, clientTxId);
    const orderId = result.orderId || clientTxId || "";
    if (result.approved) {
      redirect(res, `${origin}/?pago=ok&order=${encodeURIComponent(orderId)}`);
    } else {
      redirect(res, `${origin}/?pago=fail&order=${encodeURIComponent(orderId)}`);
    }
    return true;
  }

  return false;
}

module.exports = { handlePayments, getConfig, getConfigAsync };
