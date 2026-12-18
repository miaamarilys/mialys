const fs = require("fs");
const path = require("path");
const { firestoreSaveDoc, firebaseProject, firebaseKey } = require("../server/firestoreRest.cjs");

function loadEnvFile() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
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

function readData(name, fallback) {
  try {
    const file = path.join(__dirname, "..", ".data", name);
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function customerDocId(user) {
  if (user?.email) return `e_${String(user.email).toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
  if (user?.googleId) return `g_${user.googleId}`;
  if (user?.phone) return `p_${user.phone}`;
  return String(user?.id || `cus-${Date.now()}`);
}

function loadProducts() {
  const text = fs.readFileSync(path.join(__dirname, "..", "src", "data", "products.js"), "utf8");
  const marker = "export const products =";
  const start = text.indexOf(marker);
  if (start < 0) return [];
  const slice = text.slice(start + marker.length);
  const end = slice.indexOf("\n];");
  const source = `${slice.slice(0, end + 3)}`;
  return Function(`"use strict"; return ${source}`)();
}

function loadCoupons() {
  return [
    { code: "BIENVENIDA10", description: "10% de descuento en tu compra", type: "percent", value: 10, minSubtotal: 0 },
    { code: "ENVIOGRATIS", description: "Envío gratis garantizado", type: "free_shipping", value: 0, minSubtotal: 0 },
    { code: "MIALYS5", description: "$5.00 de descuento en compras mayores a $20", type: "fixed", value: 5, minSubtotal: 20 },
  ];
}

async function save(collection, id, data) {
  const result = await firestoreSaveDoc(collection, id, data);
  if (!result.ok) {
    throw new Error(`${collection}/${id}: ${result.error || result.status}`);
  }
  return result;
}

async function main() {
  loadEnvFile();
  if (!firebaseProject() || !firebaseKey()) {
    throw new Error("Faltan VITE_FIREBASE_PROJECT_ID o VITE_FIREBASE_API_KEY");
  }

  const customers = readData("customers.json", []);
  const orders = readData("orders.json", []);
  const chats = readData("whatsapp-conversations.json", []);
  const visits = readData("visits.json", { byHour: {}, byDay: {} });
  const products = loadProducts();
  const coupons = loadCoupons();

  const contacts = [];
  const seen = new Set();
  function addContact(entry, source) {
    const phone = String(entry.phone || entry.customer_phone || "").replace(/\D/g, "");
    const email = String(entry.email || entry.customer_email || "").trim().toLowerCase();
    const key = phone || email;
    if (!key || seen.has(key)) return;
    seen.add(key);
    contacts.push({
      id: phone ? `p_${phone}` : `e_${email.replace(/[^a-z0-9]/g, "_")}`,
      name: entry.name || entry.customer_name || "Cliente",
      phone: phone || "",
      email: email || "",
      address: entry.customer_address || entry.address || "",
      role: entry.role || "customer",
      source,
    });
  }
  customers.forEach((user) => addContact(user, "cuenta"));
  orders.forEach((order) => addContact(order, "pedido"));
  chats.forEach((chat) => addContact(chat, "chat"));

  const results = [];
  for (const user of customers) {
    await save("customers", customerDocId(user), {
      id: user.id,
      name: user.name || "",
      phone: user.phone || "",
      email: user.email || "",
      picture: user.picture || "",
      googleId: user.googleId || "",
      salt: user.salt || "",
      passHash: user.passHash || "",
      role: user.role || "customer",
      createdAt: user.createdAt || new Date().toISOString(),
    });
    results.push(`customers ${user.email || user.phone}`);
  }

  for (const order of orders) {
    await save("orders", String(order.id), order);
    results.push(`orders ${order.id}`);
  }

  for (const chat of chats) {
    await save("chats", String(chat.phone), chat);
    results.push(`chats ${chat.phone}`);
  }

  for (const contact of contacts) {
    await save("contacts", contact.id, contact);
    results.push(`contacts ${contact.name}`);
  }

  for (const product of products) {
    await save("products", String(product.id), product);
    results.push(`products ${product.id}`);
  }

  for (const coupon of coupons) {
    await save("coupons", coupon.code, coupon);
    results.push(`coupons ${coupon.code}`);
  }

  await save("visits", "summary", visits);
  results.push("visits summary");

  await save("settings", "default", {
    storeName: "Mialys Skin",
    standardShipping: 3.5,
    outsideQuitoExtra: 2.5,
    freeShippingMin: 35,
  });
  results.push("settings default");

  console.log(JSON.stringify({ ok: true, project: firebaseProject(), count: results.length, items: results }, null, 2));
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
