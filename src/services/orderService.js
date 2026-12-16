import { applySaleStock } from "./productService.js";
import { hasFirebase, listCollection, saveDoc } from "./firebaseStore.js";

const ORDERS_STORAGE_KEY = "mialys_orders_data";
const INVOICE_MIGRATED_KEY = "mialys_orders_invoice_v1";

export function formatOrderNumber(id) {
  const digits = String(id || "").replace(/\D/g, "");
  if (!digits) return "0001";
  return digits.padStart(4, "0").slice(-6);
}

export function parseOrderNumber(id) {
  const digits = String(id || "").replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

export function nextInvoiceId(orders) {
  const max = (orders || []).reduce((current, order) => Math.max(current, parseOrderNumber(order.id)), 0);
  return formatOrderNumber(max + 1);
}

function daysOpen(order) {
  if (!order?.created_at) return 0;
  return Math.floor((Date.now() - new Date(order.created_at).getTime()) / 86400000);
}

export function isOpenOrder(order) {
  return order?.status !== "Entregado" && order?.status !== "Cancelado";
}

export function orderSlaLevel(order) {
  if (!isOpenOrder(order)) return "ok";
  const days = daysOpen(order);
  if (days >= 3) return "danger";
  if (days >= 2) return "warn";
  return "ok";
}

function withShippingZone(order) {
  if (order.shipping_zone === "quito" || order.shipping_zone === "fuera") return order;
  const text = `${order.city || ""} ${order.customer_address || ""}`.toLowerCase();
  return { ...order, shipping_zone: text.includes("quito") ? "quito" : "fuera" };
}

function migrateInvoiceIds(orders) {
  const list = (orders || []).map(withShippingZone);
  if (list.length && list.every((order) => /^\d{4,}$/.test(String(order.id)))) return list;

  const sorted = [...list].sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
  const next = sorted.map((order, index) => ({
    ...order,
    id: formatOrderNumber(index + 1),
    tracking_number: "",
    carrier: "",
  }));
  next.reverse();
  saveLocalOrders(next);
  try {
    localStorage.setItem(INVOICE_MIGRATED_KEY, "true");
  } catch {}
  return next;
}

const SAMPLE_PHONES = new Set(["998765432", "987654321", "991234567"]);
const SAMPLES_CLEARED_KEY = "mialys_orders_samples_cleared";

function lastNine(phone) {
  return String(phone || "").replace(/\D/g, "").slice(-9);
}

function stripDemoOrders(orders) {
  try {
    if (localStorage.getItem(SAMPLES_CLEARED_KEY) === "true") return orders;
    const next = (orders || []).filter((order) => !SAMPLE_PHONES.has(lastNine(order.customer_phone)));
    localStorage.setItem(SAMPLES_CLEARED_KEY, "true");
    if (next.length !== (orders || []).length) saveLocalOrders(next);
    return next;
  } catch {
    return orders || [];
  }
}

function getLocalOrders() {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    return stripDemoOrders(migrateInvoiceIds(JSON.parse(raw)));
  } catch {
    return [];
  }
}

function saveLocalOrders(orders) {
  try {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch (err) {
    console.warn("No se pudo guardar pedidos en localStorage:", err);
  }
}

export async function getOrders() {
  if (hasFirebase()) {
    try {
      const rows = await listCollection("orders");
      if (Array.isArray(rows) && rows.length > 0) {
        const sorted = [...rows].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
        return migrateInvoiceIds(sorted);
      }
    } catch (err) {
      console.warn("Error al cargar pedidos de Firebase:", err);
    }
  }

  try {
    const res = await fetch("/api/orders");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return migrateInvoiceIds(data);
      }
    }
  } catch {}

  return getLocalOrders();
}

export async function createOrder({
  customerName,
  customerPhone,
  customerEmail = "",
  customerAddress = "",
  customerTaxId = "",
  items,
  total,
  paymentMethod = "Tarjeta de Crédito / Débito",
  notes = "",
  status = "Pagado",
  shipping = 0,
  shippingZone = "",
  city = "",
}) {
  const current = getLocalOrders();
  const id = nextInvoiceId(current);

  const newOrder = {
    id,
    customer_name: customerName || "Cliente Web",
    customer_phone: customerPhone || "No especificado",
    customer_email: customerEmail,
    customer_address: customerAddress || "Retiro en local / Por coordinar",
    customer_tax_id: String(customerTaxId || "").replace(/\D/g, ""),
    items: items.map((it) => ({
      id: it.id,
      name: it.name,
      qty: it.qty,
      price: it.price,
    })),
    total: Number(total),
    shipping: Number(shipping || 0),
    shipping_zone: shippingZone || (String(customerAddress).toLowerCase().includes("quito") ? "quito" : "fuera"),
    city: city || "",
    payment_method: paymentMethod,
    status,
    shipping_date: "",
    notes,
    created_at: new Date().toISOString(),
  };

  try {
    await saveDoc("orders", newOrder.id, newOrder);
  } catch (err) {
    console.warn("Error guardando pedido en Firebase:", err);
  }

  try {
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newOrder),
    });
  } catch (err) {
    console.warn("Error guardando pedido en API local:", err);
  }

  const updated = [newOrder, ...current];
  saveLocalOrders(updated);
  await applySaleStock(items);

  return newOrder;
}

export async function updateOrder(id, fields) {
  try {
    await saveDoc("orders", id, fields);
  } catch (err) {
    console.warn("Error actualizando pedido en Firebase:", err);
  }

  try {
    await fetch(`/api/orders/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
  } catch (err) {
    console.warn("Error actualizando pedido en API local:", err);
  }

  const current = getLocalOrders();
  const updated = current.map((order) =>
    order.id === id ? { ...order, ...fields } : order
  );
  saveLocalOrders(updated);
  return updated;
}
