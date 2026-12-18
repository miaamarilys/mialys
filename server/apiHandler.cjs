const fs = require("fs");
const os = require("os");
const path = require("path");
const { handleWhatsApp } = require("./whatsappCloud.cjs");
const { handlePayments } = require("./payphone.cjs");
const { handleCustomerAuth, resolveSessionUser, isStaffRole, normalizePhone } = require("./customerAuth.cjs");
const { handleVisits } = require("./visits.cjs");
const { clientIp, checkRateLimit } = require("./sessionAuth.cjs");
const {
  firestoreGetDoc,
  firestoreSaveDoc,
  firestorePatchFields,
  firestoreDeleteDoc,
  firestoreList,
} = require("./firestoreRest.cjs");

const DEFAULT_SHIPPING = {
  standardShipping: 3.5,
  outsideQuitoExtra: 2.5,
  freeShippingMin: 35,
  storeName: "Mialys Skin",
  city: "Ecuador",
  whatsapp: "0998444418",
  ruc: "",
  legalEmail: "",
};

const DEFAULT_COUPONS = [
  { code: "BIENVENIDA10", description: "10% de descuento en tu compra", type: "percent", value: 10, minSubtotal: 0, active: true },
  { code: "ENVIOGRATIS", description: "Envío gratis garantizado", type: "free_shipping", value: 0, minSubtotal: 0, active: true },
  { code: "MIALYS5", description: "$5.00 de descuento en compras mayores a $20", type: "fixed", value: 5, minSubtotal: 20, active: true },
];

const DEFAULT_PROMOS = [
  {
    id: "envio",
    kind: "product",
    title: "Envío gratis desde $35",
    text: "En productos del catálogo, a todo el país.",
    href: "/catalogo",
    active: true,
  },
  {
    id: "bienvenida",
    kind: "coupon",
    title: "10% con BIENVENIDA10",
    text: "Cupón para tu primera compra en la tienda.",
    href: "/catalogo",
    active: true,
  },
  {
    id: "exfolia",
    kind: "treatment",
    title: "Exfoliación en promoción",
    text: "Reserva el tratamiento; te confirmamos el horario.",
    href: "#reservas",
    active: true,
  },
];

let cachedDefaultProducts = null;
function loadDefaultProducts() {
  if (cachedDefaultProducts) return cachedDefaultProducts;
  try {
    const text = fs.readFileSync(path.join(__dirname, "..", "src", "data", "products.js"), "utf8");
    const marker = "export const products =";
    const start = text.indexOf(marker);
    if (start < 0) return [];
    const slice = text.slice(start + marker.length);
    const end = slice.indexOf("\n];");
    const source = slice.slice(0, end + 3);
    const parsed = Function(`"use strict"; return ${source}`)();
    cachedDefaultProducts = Array.isArray(parsed) ? parsed : [];
    return cachedDefaultProducts;
  } catch {
    return [];
  }
}

function dataPath(name) {
  const dir = process.env.VERCEL ? os.tmpdir() : path.join(__dirname, "..", ".data");
  return path.join(dir, name);
}

function readJson(name, fallback) {
  try {
    const file = dataPath(name);
    if (!fs.existsSync(file)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonLocal(name, data) {
  try {
    const file = dataPath(name);
    const dir = path.dirname(file);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
  } catch {}
}

function readListLocal(name) {
  const parsed = readJson(name, []);
  return Array.isArray(parsed) ? parsed : [];
}

function mergeByKey(primary, secondary, key = "id") {
  const map = new Map();
  [...(secondary || []), ...(primary || [])].forEach((item) => {
    if (!item || item[key] === undefined || item[key] === null) return;
    map.set(String(item[key]), item);
  });
  return [...map.values()];
}

async function listCollectionMerged(collection, localFile, key = "id") {
  const remote = await firestoreList(collection);
  const local = readListLocal(localFile);
  if (remote.length) {
    const merged = mergeByKey(remote, local, key);
    writeJsonLocal(localFile, merged);
    return merged;
  }
  return local;
}

async function getSettingsMerged() {
  const remote = await firestoreGetDoc("settings", "default");
  const local = readJson("settings.json", {});
  const merged = { ...DEFAULT_SHIPPING, ...(local || {}), ...(remote || {}) };
  return merged;
}

async function listProductsMerged() {
  const remote = await firestoreList("products");
  const local = readListLocal("products.json");
  const defaults = loadDefaultProducts();
  if (remote.length) return mergeByKey(remote, local, "id");
  if (local.length) return local;
  return defaults;
}

async function listCouponsMerged() {
  const merged = await listCollectionMerged("coupons", "coupons.json", "code");
  return merged.length ? merged : DEFAULT_COUPONS;
}

async function listPromosMerged() {
  const merged = await listCollectionMerged("promos", "promos.json", "id");
  return merged.length ? merged : DEFAULT_PROMOS;
}

async function getOrderById(id) {
  if (!id) return null;
  const remote = await firestoreGetDoc("orders", String(id));
  if (remote) return remote;
  return readListLocal("orders.json").find((entry) => String(entry.id) === String(id)) || null;
}

async function generateUniqueOrderId() {
  const existing = await listCollectionMerged("orders", "orders.json", "id");
  let maxNum = existing.reduce((acc, row) => {
    const digits = String(row?.id || "").replace(/\D/g, "");
    const num = digits ? parseInt(digits, 10) : 0;
    return Number.isFinite(num) && num < 900000 ? Math.max(acc, num) : acc;
  }, 0);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    maxNum += 1;
    const candidate = String(maxNum).padStart(4, "0");
    const takenLocal = existing.some((row) => String(row.id) === candidate);
    if (takenLocal) continue;
    const takenRemote = await firestoreGetDoc("orders", candidate);
    if (!takenRemote) return candidate;
  }
  return String(Date.now()).slice(-6);
}

async function calculateServerOrderTotal({ items = [], couponCode = "", shippingZone = "quito" }) {
  const catalog = await listProductsMerged();
  const byId = new Map(catalog.map((p) => [String(p.id), p]));
  const normalizedItems = [];

  for (const raw of Array.isArray(items) ? items : []) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(raw?.qty || 1))));
    const catalogItem = raw?.id ? byId.get(String(raw.id)) : null;
    if (!catalogItem) continue;
    const unitPrice = Number(catalogItem.price || 0);
    normalizedItems.push({
      id: String(catalogItem.id),
      name: String(raw.name || catalogItem.name || "Producto"),
      qty,
      price: unitPrice,
    });
  }

  if (!normalizedItems.length) {
    return { ok: false, error: "El carrito no tiene productos válidos.", total: 0 };
  }

  const subtotal = Number(
    normalizedItems.reduce((sum, item) => sum + item.price * item.qty, 0).toFixed(2)
  );

  const settings = await getSettingsMerged();
  const standard = Number(settings.standardShipping ?? DEFAULT_SHIPPING.standardShipping);
  const extraOutside = Number(settings.outsideQuitoExtra ?? DEFAULT_SHIPPING.outsideQuitoExtra);
  const freeMin = Number(settings.freeShippingMin ?? DEFAULT_SHIPPING.freeShippingMin);

  const coupons = await listCouponsMerged();
  const cleanCode = String(couponCode || "").trim().toUpperCase();
  const coupon = cleanCode
    ? coupons.find((c) => String(c.code || "").toUpperCase() === cleanCode && c.active !== false)
    : null;

  let discount = 0;
  let couponApplied = null;
  if (coupon && subtotal >= Number(coupon.minSubtotal || 0)) {
    couponApplied = coupon;
    if (coupon.type === "percent") {
      discount = Number(((subtotal * Number(coupon.value || 0)) / 100).toFixed(2));
    } else if (coupon.type === "fixed") {
      discount = Math.min(Number(coupon.value || 0), subtotal);
    }
  }

  const outside = String(shippingZone || "").toLowerCase() === "fuera";
  const isFree = (subtotal >= freeMin || couponApplied?.type === "free_shipping") && subtotal > 0;
  const shipping = isFree ? 0 : Number((standard + (outside ? extraOutside : 0)).toFixed(2));
  const total = Math.max(0, Number((subtotal - discount + shipping).toFixed(2)));

  return {
    ok: true,
    items: normalizedItems,
    subtotal,
    discount,
    shipping,
    total,
    zone: outside ? "fuera" : "quito",
    couponCode: couponApplied?.code || "",
  };
}

async function deductOrderStock(items) {
  const qtyById = {};
  for (const item of items || []) {
    if (!item?.id) continue;
    qtyById[String(item.id)] = (qtyById[String(item.id)] || 0) + Math.max(1, Number(item.qty || 1));
  }
  const ids = Object.keys(qtyById);
  if (!ids.length) return;

  const catalog = await listProductsMerged();
  const updated = catalog.map((p) => {
    const used = qtyById[String(p.id)];
    if (!used) return p;
    return { ...p, stock: Math.max(0, Number(p.stock ?? 0) - used) };
  });
  writeJsonLocal("products.json", updated);

  await Promise.all(
    ids.map(async (id) => {
      const target = updated.find((p) => String(p.id) === id);
      if (!target) return;
      const existingRemote = await firestoreGetDoc("products", id);
      if (existingRemote) {
        await firestorePatchFields("products", id, { stock: target.stock }).catch(() => {});
      } else {
        await firestoreSaveDoc("products", id, target).catch(() => {});
      }
    })
  );
}

async function markOrderPaid(id, paymentMethod) {
  const orderId = String(id || "");
  if (!orderId) return;
  const existing = await getOrderById(orderId);
  const now = new Date().toISOString();
  const updates = {
    status: "Pagado",
    payment_method: paymentMethod || "Tarjeta PayPhone",
    paid_at: now,
    updated_at: now,
  };

  if (existing && !existing.stock_deducted && Array.isArray(existing.items) && existing.items.length) {
    await deductOrderStock(existing.items);
    updates.stock_deducted = true;
  }

  const list = readListLocal("orders.json");
  const idx = list.findIndex((o) => String(o.id) === orderId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updates };
  } else if (existing) {
    list.unshift({ ...existing, ...updates });
  }
  writeJsonLocal("orders.json", list);

  if (existing) {
    await firestorePatchFields("orders", orderId, updates).catch(async () => {
      await firestoreSaveDoc("orders", orderId, { ...existing, ...updates }).catch(() => {});
    });
  }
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
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 256000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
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

function requestUrl(req) {
  const raw = String(req.url || "/");
  const host = String(req.headers?.host || "localhost").split(",")[0].trim() || "localhost";
  try {
    return new URL(raw, `https://${host}`);
  } catch {
    return new URL(`https://localhost${raw.startsWith("/") ? raw : `/${raw}`}`);
  }
}

function normalizeStorePath(pathName) {
  return pathName.startsWith("/api/store/") ? pathName.replace("/api/store/", "/api/") : pathName;
}

async function requireStaff(req, res) {
  const actor = await resolveSessionUser(req);
  if (!actor || !isStaffRole(actor.role)) {
    json(res, actor ? 403 : 401, { ok: false, error: "Acceso restringido al equipo de la tienda." });
    return null;
  }
  return actor;
}

function matchesCustomerOrder(order, actor) {
  if (!order || !actor) return false;
  if (order.customer_id && actor.id && String(order.customer_id) === String(actor.id)) return true;
  if (order.customer_email && actor.email && String(order.customer_email).toLowerCase() === String(actor.email).toLowerCase()) {
    return true;
  }
  const orderPhone = normalizePhone(order.customer_phone);
  const actorPhone = normalizePhone(actor.phone);
  if (orderPhone && actorPhone && orderPhone === actorPhone) return true;
  return false;
}

async function handleApiRequest(req, res) {
  const url = requestUrl(req);
  const rawPath = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;

  res.setHeader("Content-Type", "application/json");

  if (rawPath.startsWith("/api/whatsapp")) {
    const handledWa = await handleWhatsApp(req, res, url);
    if (handledWa) return true;
  }

  if (rawPath.startsWith("/api/payments")) {
    const handledPay = await handlePayments(req, res, url);
    if (handledPay) return true;
  }

  if (rawPath.startsWith("/api/auth")) {
    const handledAuth = await handleCustomerAuth(req, res, url);
    if (handledAuth) return true;
  }

  if (rawPath.startsWith("/api/visits")) {
    const handledVisits = await handleVisits(req, res, url);
    if (handledVisits) return true;
  }

  const pathName = normalizeStorePath(rawPath);

  try {
    // --- PRODUCTS ---
    if (pathName === "/api/products" && method === "GET") {
      const includePaused = url.searchParams.get("includePaused") === "1";
      const actor = includePaused ? await resolveSessionUser(req) : null;
      const list = await listProductsMerged();
      const filtered = includePaused && actor && isStaffRole(actor.role) ? list : list.filter((p) => !p.paused);
      json(res, 200, filtered);
      return true;
    }

    if (pathName === "/api/products" && method === "POST") {
      if (!(await requireStaff(req, res))) return true;
      const p = await readBody(req);
      const id = String(p.id || `prod-${Date.now()}`);
      const next = {
        ...p,
        id,
        price: Number(p.price ?? 0),
        stock: Number(p.stock ?? 0),
        paused: Boolean(p.paused),
        featured: Boolean(p.featured),
        updated_at: new Date().toISOString(),
        created_at: p.created_at || new Date().toISOString(),
      };
      const list = await listProductsMerged();
      const idx = list.findIndex((item) => String(item.id) === id);
      if (idx >= 0) list[idx] = { ...list[idx], ...next };
      else list.unshift(next);
      writeJsonLocal("products.json", list);
      await firestoreSaveDoc("products", id, idx >= 0 ? list[idx] : next).catch(() => {});
      json(res, 200, { ok: true, success: true, product: idx >= 0 ? list[idx] : next });
      return true;
    }

    if (pathName.startsWith("/api/products/") && method === "PUT") {
      if (!(await requireStaff(req, res))) return true;
      const id = decodeURIComponent(pathName.replace("/api/products/", ""));
      const updates = await readBody(req);
      const cleanUpdates = { ...updates, updated_at: new Date().toISOString() };
      const list = await listProductsMerged();
      const idx = list.findIndex((item) => String(item.id) === id);
      const merged = idx >= 0 ? { ...list[idx], ...cleanUpdates, id } : { id, ...cleanUpdates };
      if (idx >= 0) list[idx] = merged;
      else list.unshift(merged);
      writeJsonLocal("products.json", list);
      const existingRemote = await firestoreGetDoc("products", id);
      if (existingRemote) {
        await firestorePatchFields("products", id, cleanUpdates).catch(() => {});
      } else {
        await firestoreSaveDoc("products", id, merged).catch(() => {});
      }
      json(res, 200, { ok: true, success: true, product: merged });
      return true;
    }

    if (pathName.startsWith("/api/products/") && method === "DELETE") {
      if (!(await requireStaff(req, res))) return true;
      const id = decodeURIComponent(pathName.replace("/api/products/", ""));
      const list = (await listProductsMerged()).filter((entry) => String(entry.id) !== id);
      writeJsonLocal("products.json", list);
      await firestoreDeleteDoc("products", id).catch(() => {});
      json(res, 200, { ok: true, success: true });
      return true;
    }

    // --- ORDERS ---
    if (pathName === "/api/orders/mine" && method === "GET") {
      const actor = await resolveSessionUser(req);
      if (!actor) {
        json(res, 401, { ok: false, error: "Inicia sesión para ver tus pedidos.", orders: [] });
        return true;
      }
      const all = await listCollectionMerged("orders", "orders.json", "id");
      const mine = all
        .filter((order) => matchesCustomerOrder(order, actor))
        .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
      json(res, 200, { ok: true, orders: mine });
      return true;
    }

    if (pathName === "/api/orders" && method === "GET") {
      if (!(await requireStaff(req, res))) return true;
      const all = await listCollectionMerged("orders", "orders.json", "id");
      const sorted = [...all].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
      const pageParam = Number(url.searchParams.get("page") || 0);
      const limitParam = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 25)));
      if (pageParam > 0) {
        const total = sorted.length;
        const totalPages = Math.max(1, Math.ceil(total / limitParam));
        const page = Math.min(pageParam, totalPages);
        const start = (page - 1) * limitParam;
        json(res, 200, {
          ok: true,
          orders: sorted.slice(start, start + limitParam),
          page,
          limit: limitParam,
          total,
          totalPages,
        });
        return true;
      }
      json(res, 200, sorted);
      return true;
    }

    if (pathName === "/api/orders" && method === "POST") {
      const limit = checkRateLimit(`order:${clientIp(req)}`, 20, 15 * 60 * 1000);
      if (!limit.allowed) {
        json(res, 429, { ok: false, error: "Demasiados pedidos seguidos. Intenta en unos minutos." });
        return true;
      }
      const o = await readBody(req);
      const actor = await resolveSessionUser(req);
      const calc = await calculateServerOrderTotal({
        items: o.items,
        couponCode: o.coupon_code || o.couponCode || "",
        shippingZone: o.shipping_zone || o.shippingZone || (String(o.customer_address || o.city || "").toLowerCase().includes("quito") ? "quito" : "fuera"),
      });
      if (!calc.ok) {
        json(res, 400, { ok: false, error: calc.error });
        return true;
      }

      const id = await generateUniqueOrderId();
      const rawStatus = String(o.status || "Pendiente de comprobante");
      const allowedInitial = ["Pendiente de pago", "Pendiente de comprobante"];
      const safeStatus =
        actor && isStaffRole(actor.role)
          ? rawStatus
          : allowedInitial.includes(rawStatus)
            ? rawStatus
            : "Pendiente de comprobante";

      const isCardPending = safeStatus === "Pendiente de pago";
      const now = new Date().toISOString();
      const newOrder = {
        id,
        customer_id: actor?.id || "",
        customer_name: String(o.customer_name || o.customerName || actor?.name || "Cliente Web").trim().slice(0, 120),
        customer_phone: String(o.customer_phone || o.customerPhone || actor?.phone || "No especificado").trim().slice(0, 40),
        customer_email: String(o.customer_email || o.customerEmail || actor?.email || "").trim().toLowerCase().slice(0, 120),
        customer_address: String(o.customer_address || o.customerAddress || "Retiro en local / Por coordinar").trim().slice(0, 240),
        customer_tax_id: String(o.customer_tax_id || o.customerTaxId || "").replace(/\D/g, "").slice(0, 13),
        items: calc.items,
        subtotal: calc.subtotal,
        discount: calc.discount,
        coupon_code: calc.couponCode,
        shipping: calc.shipping,
        shipping_zone: calc.zone,
        total: calc.total,
        city: String(o.city || (calc.zone === "quito" ? "Quito" : "Fuera de Quito")).slice(0, 80),
        payment_method: String(o.payment_method || o.paymentMethod || "Transferencia Deuna").slice(0, 80),
        status: safeStatus,
        shipping_date: "",
        tracking_number: "",
        carrier: "",
        notes: String(o.notes || "").slice(0, 500),
        stock_deducted: !isCardPending,
        created_at: now,
        updated_at: now,
      };

      const existingLocal = readListLocal("orders.json");
      writeJsonLocal("orders.json", [newOrder, ...existingLocal]);
      await firestoreSaveDoc("orders", id, newOrder).catch(() => {});

      // Deduct stock immediately only for Deuna/transfer orders; card orders deduct on PayPhone approval
      if (!isCardPending) {
        await deductOrderStock(calc.items);
      }

      json(res, 200, { ok: true, success: true, order: newOrder });
      return true;
    }

    if (pathName.startsWith("/api/orders/") && pathName.endsWith("/receipt") && method === "POST") {
      const limit = checkRateLimit(`receipt:${clientIp(req)}`, 10, 15 * 60 * 1000);
      if (!limit.allowed) {
        json(res, 429, { ok: false, error: "Demasiados intentos. Espera unos minutos." });
        return true;
      }
      const id = decodeURIComponent(pathName.slice("/api/orders/".length, -"/receipt".length));
      const body = await readBody(req);
      const existing = await getOrderById(id);
      if (!existing) {
        json(res, 404, { ok: false, error: "Pedido no encontrado." });
        return true;
      }
      const actor = await resolveSessionUser(req);
      const staff = Boolean(actor && isStaffRole(actor.role));
      const phoneProvided = normalizePhone(body.phone || "");
      const orderPhone = normalizePhone(existing.customer_phone || "");
      const phoneMatches = Boolean(phoneProvided && orderPhone && phoneProvided.slice(-9) === orderPhone.slice(-9));
      if (!staff && !matchesCustomerOrder(existing, actor) && !phoneMatches) {
        json(res, 403, { ok: false, error: "No autorizado para adjuntar comprobante a este pedido." });
        return true;
      }
      const receiptUrl = String(body.receiptUrl || "").trim();
      const validDataUrl = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(receiptUrl) && receiptUrl.length <= 260000;
      const validHttpsUrl = /^https:\/\/[^\s]+$/i.test(receiptUrl) && receiptUrl.length <= 1500;
      if (!validDataUrl && !validHttpsUrl) {
        json(res, 400, { ok: false, error: "Formato o tamaño de comprobante inválido (usa una imagen JPG, PNG o WebP)." });
        return true;
      }
      const now = new Date().toISOString();
      const nextStatus = existing.status === "Pendiente de comprobante" ? "Comprobante recibido" : existing.status;
      const updates = {
        receipt_url: receiptUrl,
        receipt_uploaded_at: now,
        status: nextStatus,
        updated_at: now,
      };
      const merged = { ...existing, ...updates };
      const list = readListLocal("orders.json");
      const idx = list.findIndex((entry) => String(entry.id) === id);
      if (idx >= 0) list[idx] = merged;
      else list.unshift(merged);
      writeJsonLocal("orders.json", list);
      await firestorePatchFields("orders", id, updates).catch(async () => {
        await firestoreSaveDoc("orders", id, merged).catch(() => {});
      });
      json(res, 200, { ok: true, order: merged });
      return true;
    }

    if (pathName.startsWith("/api/orders/") && method === "PUT") {
      if (!(await requireStaff(req, res))) return true;
      const id = decodeURIComponent(pathName.replace("/api/orders/", ""));
      const updates = await readBody(req);
      const cleanUpdates = { ...updates, updated_at: new Date().toISOString() };
      delete cleanUpdates.id;

      const existing = await getOrderById(id);
      const merged = existing ? { ...existing, ...cleanUpdates, id } : { id, ...cleanUpdates };
      const list = readListLocal("orders.json");
      const idx = list.findIndex((entry) => String(entry.id) === id);
      if (idx >= 0) list[idx] = merged;
      else list.unshift(merged);
      writeJsonLocal("orders.json", list);

      if (existing) {
        await firestorePatchFields("orders", id, cleanUpdates).catch(async () => {
          await firestoreSaveDoc("orders", id, merged).catch(() => {});
        });
      } else {
        await firestoreSaveDoc("orders", id, merged).catch(() => {});
      }
      json(res, 200, { ok: true, success: true, order: merged });
      return true;
    }

    // --- COUPONS ---
    if (pathName === "/api/coupons" && method === "GET") {
      const actor = await resolveSessionUser(req);
      const all = await listCouponsMerged();
      const visible = actor && isStaffRole(actor.role) ? all : all.filter((c) => c.active !== false);
      json(res, 200, visible);
      return true;
    }

    if (pathName === "/api/coupons" && method === "POST") {
      if (!(await requireStaff(req, res))) return true;
      const body = await readBody(req);
      if (Array.isArray(body.coupons)) {
        const normalized = body.coupons
          .map((cp) => ({
            code: String(cp.code || "").trim().toUpperCase(),
            type: cp.type || "percent",
            value: Number(cp.value || 0),
            description: String(cp.description || ""),
            minSubtotal: Number(cp.minSubtotal || 0),
            active: cp.active !== false,
          }))
          .filter((cp) => cp.code);
        writeJsonLocal("coupons.json", normalized);
        await Promise.all(normalized.map((cp) => firestoreSaveDoc("coupons", cp.code, cp).catch(() => {})));
        json(res, 200, { ok: true, success: true, coupons: normalized });
        return true;
      }
      const code = String(body.code || "").trim().toUpperCase();
      if (!code) {
        json(res, 400, { ok: false, error: "Código de cupón inválido." });
        return true;
      }
      const item = {
        code,
        type: body.type || "percent",
        value: Number(body.value || 0),
        description: String(body.description || ""),
        minSubtotal: Number(body.minSubtotal || 0),
        active: body.active !== false,
      };
      const all = await listCouponsMerged();
      const idx = all.findIndex((c) => String(c.code).toUpperCase() === code);
      if (idx >= 0) all[idx] = item;
      else all.unshift(item);
      writeJsonLocal("coupons.json", all);
      await firestoreSaveDoc("coupons", code, item).catch(() => {});
      json(res, 200, { ok: true, success: true, coupon: item });
      return true;
    }

    if (pathName.startsWith("/api/coupons/") && method === "DELETE") {
      if (!(await requireStaff(req, res))) return true;
      const code = decodeURIComponent(pathName.replace("/api/coupons/", "")).toUpperCase();
      const remaining = (await listCouponsMerged()).filter((entry) => String(entry.code).toUpperCase() !== code);
      writeJsonLocal("coupons.json", remaining);
      await firestoreDeleteDoc("coupons", code).catch(() => {});
      json(res, 200, { ok: true, success: true });
      return true;
    }

    // --- PROMOS ---
    if (pathName === "/api/promos" && method === "GET") {
      const actor = await resolveSessionUser(req);
      const all = await listPromosMerged();
      const visible = actor && isStaffRole(actor.role) ? all : all.filter((p) => p.active !== false);
      json(res, 200, visible);
      return true;
    }

    if (pathName === "/api/promos" && (method === "POST" || method === "PUT")) {
      if (!(await requireStaff(req, res))) return true;
      const body = await readBody(req);
      const rawList = Array.isArray(body) ? body : Array.isArray(body.promos) ? body.promos : [];
      const existing = await listPromosMerged();
      const normalized = rawList
        .map((p) => ({
          id: String(p.id || `p_${Date.now()}`),
          kind: p.kind === "treatment" || p.kind === "coupon" ? p.kind : "product",
          title: String(p.title || "").trim(),
          text: String(p.text || "").trim(),
          href: String(p.href || (p.kind === "treatment" ? "#reservas" : "/catalogo")),
          active: p.active !== false,
        }))
        .filter((p) => p.title);
      writeJsonLocal("promos.json", normalized);
      const nextIds = new Set(normalized.map((p) => p.id));
      await Promise.all([
        ...normalized.map((p) => firestoreSaveDoc("promos", p.id, p).catch(() => {})),
        ...existing.filter((p) => !nextIds.has(String(p.id))).map((p) => firestoreDeleteDoc("promos", String(p.id)).catch(() => {})),
      ]);
      json(res, 200, { ok: true, promos: normalized });
      return true;
    }

    // --- BOOKINGS ---
    if (pathName === "/api/bookings" && method === "GET") {
      if (!(await requireStaff(req, res))) return true;
      const all = await listCollectionMerged("bookings", "bookings.json", "id");
      const sorted = [...all].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      json(res, 200, sorted);
      return true;
    }

    if (pathName === "/api/bookings" && method === "POST") {
      const limit = checkRateLimit(`booking:${clientIp(req)}`, 15, 15 * 60 * 1000);
      if (!limit.allowed) {
        json(res, 429, { ok: false, error: "Demasiadas reservas seguidas. Intenta en unos minutos." });
        return true;
      }
      const input = await readBody(req);
      const name = String(input.name || "").trim().slice(0, 120);
      const phone = String(input.phone || "").trim().slice(0, 40);
      if (!name || !phone) {
        json(res, 400, { ok: false, error: "Nombre y teléfono son obligatorios para reservar." });
        return true;
      }
      const booking = {
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        treatmentId: String(input.treatmentId || "").slice(0, 60),
        treatmentTitle: String(input.treatmentTitle || "Tratamiento").slice(0, 120),
        name,
        phone,
        date: String(input.date || "").slice(0, 30),
        time: String(input.time || "").slice(0, 30),
        notes: String(input.notes || "").trim().slice(0, 400),
        status: "Pendiente",
        createdAt: new Date().toISOString(),
      };
      const local = readListLocal("bookings.json");
      writeJsonLocal("bookings.json", [booking, ...local]);
      await firestoreSaveDoc("bookings", booking.id, booking).catch(() => {});
      json(res, 200, { ok: true, booking });
      return true;
    }

    if (pathName.startsWith("/api/bookings/") && method === "PUT") {
      if (!(await requireStaff(req, res))) return true;
      const id = decodeURIComponent(pathName.replace("/api/bookings/", ""));
      const body = await readBody(req);
      const allowed = ["Pendiente", "Confirmada", "Hecha", "Cancelada"];
      if (!allowed.includes(body.status)) {
        json(res, 400, { ok: false, error: "Estado de reserva no válido." });
        return true;
      }
      const local = readListLocal("bookings.json").map((b) => (b.id === id ? { ...b, status: body.status } : b));
      writeJsonLocal("bookings.json", local);
      await firestorePatchFields("bookings", id, { status: body.status }).catch(() => {});
      json(res, 200, { ok: true });
      return true;
    }

    // --- REVIEWS ---
    if (pathName === "/api/reviews" && method === "GET") {
      const all = await listCollectionMerged("reviews", "reviews.json", "id");
      const sorted = [...all].sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
      json(res, 200, sorted);
      return true;
    }

    if (pathName === "/api/reviews" && method === "POST") {
      const limit = checkRateLimit(`review:${clientIp(req)}`, 10, 15 * 60 * 1000);
      if (!limit.allowed) {
        json(res, 429, { ok: false, error: "Demasiadas reseñas seguidas." });
        return true;
      }
      const body = await readBody(req);
      const productId = String(body.productId || "").trim().slice(0, 60);
      if (!productId) {
        json(res, 400, { ok: false, error: "Producto no especificado." });
        return true;
      }
      const review = {
        id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        productId,
        name: (String(body.name || "Cliente").trim() || "Cliente").slice(0, 80),
        rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
        text: String(body.text || "").trim().slice(0, 600),
        at: new Date().toISOString(),
      };
      const local = readListLocal("reviews.json");
      writeJsonLocal("reviews.json", [review, ...local]);
      await firestoreSaveDoc("reviews", review.id, review).catch(() => {});
      json(res, 200, { ok: true, review });
      return true;
    }

    // --- PHOTOS ---
    if (pathName === "/api/photos" && method === "GET") {
      const rows = await listCollectionMerged("photos", "photos.json", "id");
      json(res, 200, rows);
      return true;
    }

    if (pathName === "/api/photos" && method === "POST") {
      if (!(await requireStaff(req, res))) return true;
      const body = await readBody(req);
      const id = String(body.id || "").trim();
      const urlVal = String(body.url || "").trim();
      if (!id || !urlVal) {
        json(res, 400, { ok: false, error: "Falta id o url de la foto." });
        return true;
      }
      const record = {
        id,
        url: urlVal,
        file_name: String(body.file_name || ""),
        updated_at: new Date().toISOString(),
      };
      const list = readListLocal("photos.json").filter((p) => String(p.id) !== id);
      writeJsonLocal("photos.json", [record, ...list]);
      await firestoreSaveDoc("photos", id, record).catch(() => {});
      json(res, 200, { ok: true, photo: record });
      return true;
    }

    // --- CONTACTS ---
    if (pathName === "/api/contacts" && method === "GET") {
      if (!(await requireStaff(req, res))) return true;
      const all = await listCollectionMerged("contacts", "contacts.json", "id");
      json(res, 200, all);
      return true;
    }

    if (pathName === "/api/contacts" && method === "POST") {
      const c = await readBody(req);
      const id = String(c.id || `cnt_${Date.now()}`);
      const record = { ...c, id, updated_at: new Date().toISOString(), created_at: c.created_at || new Date().toISOString() };
      const list = readListLocal("contacts.json").filter((x) => String(x.id) !== id);
      writeJsonLocal("contacts.json", [record, ...list]);
      await firestoreSaveDoc("contacts", id, record).catch(() => {});
      json(res, 200, { ok: true, success: true, contact: record });
      return true;
    }

    // --- SETTINGS ---
    if (pathName === "/api/settings" && method === "GET") {
      const settings = await getSettingsMerged();
      json(res, 200, settings);
      return true;
    }

    if (pathName === "/api/settings" && method === "POST") {
      if (!(await requireStaff(req, res))) return true;
      const s = await readBody(req);
      const current = await getSettingsMerged();
      const next = {
        ...current,
        storeName: s.storeName !== undefined ? String(s.storeName).trim() : current.storeName,
        city: s.city !== undefined ? String(s.city).trim() : current.city,
        whatsapp: s.whatsapp !== undefined ? String(s.whatsapp).trim() : current.whatsapp,
        ruc: s.ruc !== undefined ? String(s.ruc).trim() : current.ruc,
        legalEmail: s.legalEmail !== undefined ? String(s.legalEmail).trim() : current.legalEmail,
        standardShipping: s.standardShipping !== undefined ? Number(s.standardShipping) : current.standardShipping,
        outsideQuitoExtra: s.outsideQuitoExtra !== undefined ? Number(s.outsideQuitoExtra) : current.outsideQuitoExtra,
        freeShippingMin: s.freeShippingMin !== undefined ? Number(s.freeShippingMin) : current.freeShippingMin,
        id: "default",
        updated_at: new Date().toISOString(),
      };
      writeJsonLocal("settings.json", next);
      await firestoreSaveDoc("settings", "default", next).catch(() => {});
      json(res, 200, { ok: true, success: true, settings: next });
      return true;
    }
  } catch (err) {
    json(res, 500, { ok: false, error: err.message });
    return true;
  }

  return false;
}

module.exports = {
  handleApiRequest,
  markOrderPaid,
  getOrderById,
  calculateServerOrderTotal,
};
