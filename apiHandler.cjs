const fs = require("fs");
const path = require("path");
const { handleWhatsApp } = require("./whatsappCloud.cjs");
const { handlePayments } = require("./payphone.cjs");
const { handleCustomerAuth } = require("./customerAuth.cjs");
const { handleVisits } = require("./visits.cjs");
const { firestoreSaveDoc, firestoreList } = require("./firestoreRest.cjs");

function dataPath(name) {
  const dir = process.env.VERCEL ? path.join("/tmp") : path.join(__dirname, ".data");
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

function writeJson(name, data) {
  const file = dataPath(name);
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
  persistJsonToFirestore(name, data).catch(() => {});
}

function collectionForFile(name) {
  if (name === "products.json") return "products";
  if (name === "orders.json") return "orders";
  if (name === "contacts.json") return "contacts";
  if (name === "coupons.json") return "coupons";
  if (name === "settings.json") return "settings";
  return "";
}

async function persistJsonToFirestore(name, data) {
  const collection = collectionForFile(name);
  if (!collection) return;
  if (collection === "settings") {
    await firestoreSaveDoc("settings", "default", data && typeof data === "object" ? data : {});
    return;
  }
  const list = Array.isArray(data) ? data : [];
  await Promise.all(
    list.map((item) => {
      const id = item.id || item.code || item.phone;
      if (!id) return Promise.resolve();
      return firestoreSaveDoc(collection, String(id), item);
    })
  );
}

function readList(name) {
  const parsed = readJson(name, []);
  return Array.isArray(parsed) ? parsed : [];
}

function upsertById(name, item, idKey = "id") {
  const list = readList(name);
  const id = String(item[idKey]);
  const idx = list.findIndex((entry) => String(entry[idKey]) === id);
  const next = { ...item, updated_at: new Date().toISOString() };
  if (idx >= 0) list[idx] = { ...list[idx], ...next };
  else list.unshift({ ...next, created_at: item.created_at || new Date().toISOString() });
  writeJson(name, list);
  return list[idx >= 0 ? idx : 0];
}

function patchById(name, id, updates, idKey = "id") {
  const list = readList(name);
  const idx = list.findIndex((entry) => String(entry[idKey]) === String(id));
  if (idx < 0) {
    const created = { [idKey]: id, ...updates, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    list.unshift(created);
    writeJson(name, list);
    return created;
  }
  list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
  writeJson(name, list);
  return list[idx];
}

function readLocalOrders() {
  return readList("orders.json");
}

function upsertLocalOrder(order) {
  return upsertById("orders.json", order);
}

function patchLocalOrder(id, updates) {
  return patchById("orders.json", id, updates);
}

function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
      resolve(req.body);
      return;
    }
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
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

function requestUrl(req) {
  const raw = String(req.url || "/");
  const host = String(req.headers?.host || "localhost").split(",")[0].trim() || "localhost";
  try {
    return new URL(raw, `https://${host}`);
  } catch {
    return new URL(`https://localhost${raw.startsWith("/") ? raw : `/${raw}`}`);
  }
}

async function handleApiRequest(req, res) {
  const url = requestUrl(req);
  const pathName = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;

  res.setHeader("Content-Type", "application/json");

  if (pathName.startsWith("/api/whatsapp")) {
    const handledWa = await handleWhatsApp(req, res, url);
    if (handledWa) return true;
  }

  if (pathName.startsWith("/api/payments")) {
    const handledPay = await handlePayments(req, res, url);
    if (handledPay) return true;
  }

  if (pathName.startsWith("/api/auth")) {
    const handledAuth = await handleCustomerAuth(req, res, url);
    if (handledAuth) return true;
  }

  if (pathName.startsWith("/api/visits")) {
    const handledVisits = await handleVisits(req, res, url);
    if (handledVisits) return true;
  }

  try {
    if (pathName === "/api/products" && method === "GET") {
      res.end(JSON.stringify(readList("products.json")));
      return true;
    }

    if (pathName === "/api/products" && method === "POST") {
      const p = await readBody(req);
      const saved = upsertById("products.json", p);
      res.end(JSON.stringify({ success: true, product: saved }));
      return true;
    }

    if (pathName.startsWith("/api/products/") && method === "PUT") {
      const id = pathName.replace("/api/products/", "");
      const updates = await readBody(req);
      patchById("products.json", id, updates);
      res.end(JSON.stringify({ success: true }));
      return true;
    }

    if (pathName.startsWith("/api/products/") && method === "DELETE") {
      const id = pathName.replace("/api/products/", "");
      writeJson(
        "products.json",
        readList("products.json").filter((entry) => String(entry.id) !== String(id))
      );
      res.end(JSON.stringify({ success: true }));
      return true;
    }

    if (pathName === "/api/orders" && method === "GET") {
      res.end(JSON.stringify(readLocalOrders()));
      return true;
    }

    if (pathName === "/api/orders" && method === "POST") {
      const o = await readBody(req);
      const saved = upsertLocalOrder(o);
      res.end(JSON.stringify({ success: true, order: saved }));
      return true;
    }

    if (pathName.startsWith("/api/orders/") && method === "PUT") {
      const id = pathName.replace("/api/orders/", "");
      const updates = await readBody(req);
      patchLocalOrder(id, updates);
      res.end(JSON.stringify({ success: true }));
      return true;
    }

    if (pathName === "/api/contacts" && method === "GET") {
      res.end(JSON.stringify(readList("contacts.json")));
      return true;
    }

    if (pathName === "/api/contacts" && method === "POST") {
      const c = await readBody(req);
      const saved = upsertById("contacts.json", c);
      res.end(JSON.stringify({ success: true, contact: saved }));
      return true;
    }

    if (pathName === "/api/coupons" && method === "GET") {
      res.end(JSON.stringify(readList("coupons.json")));
      return true;
    }

    if (pathName === "/api/coupons" && method === "POST") {
      const cp = await readBody(req);
      upsertById("coupons.json", { ...cp, id: cp.code }, "code");
      res.end(JSON.stringify({ success: true }));
      return true;
    }

    if (pathName.startsWith("/api/coupons/") && method === "DELETE") {
      const code = decodeURIComponent(pathName.replace("/api/coupons/", ""));
      writeJson(
        "coupons.json",
        readList("coupons.json").filter((entry) => String(entry.code) !== String(code))
      );
      res.end(JSON.stringify({ success: true }));
      return true;
    }

    if (pathName === "/api/settings" && method === "GET") {
      res.end(JSON.stringify(readJson("settings.json", {})));
      return true;
    }

    if (pathName === "/api/settings" && method === "POST") {
      const s = await readBody(req);
      writeJson("settings.json", { ...readJson("settings.json", {}), ...s, id: "default" });
      res.end(JSON.stringify({ success: true }));
      return true;
    }
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: err.message }));
    return true;
  }

  return false;
}

async function markOrderPaid(id, paymentMethod) {
  patchLocalOrder(id, {
    status: "Pagado",
    payment_method: paymentMethod || "Tarjeta PayPhone",
  });
}

module.exports = { handleApiRequest, markOrderPaid };
