const ORDERS_STORAGE_KEY = "mialys_orders_data";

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

function getLocalOrders() {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(withShippingZone) : [];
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
  try {
    const res = await fetch("/api/store/orders", { credentials: "same-origin" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        const normalized = data.map(withShippingZone);
        saveLocalOrders(normalized);
        return normalized;
      }
    }
  } catch {}
  return getLocalOrders();
}

export async function getMyOrders() {
  try {
    const res = await fetch("/api/store/orders/mine", { credentials: "same-origin" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.orders)) return data.orders.map(withShippingZone);
    }
  } catch {}
  return [];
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
  status = "Pendiente de comprobante",
  shipping = 0,
  shippingZone = "",
  city = "",
  couponCode = "",
}) {
  const payload = {
    customer_name: customerName || "Cliente Web",
    customer_phone: customerPhone || "No especificado",
    customer_email: customerEmail,
    customer_address: customerAddress || "Retiro en local / Por coordinar",
    customer_tax_id: String(customerTaxId || "").replace(/\D/g, ""),
    items: (items || []).map((it) => ({
      id: it.id,
      name: it.name,
      qty: it.qty,
      price: it.price,
    })),
    total: Number(total),
    shipping: Number(shipping || 0),
    shipping_zone: shippingZone || (String(customerAddress).toLowerCase().includes("quito") ? "quito" : "fuera"),
    city: city || "",
    coupon_code: couponCode || "",
    payment_method: paymentMethod,
    status,
    notes,
  };

  const res = await fetch("/api/store/orders", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.order) {
    throw new Error(data?.error || "No se pudo registrar el pedido en el servidor.");
  }

  const savedOrder = withShippingZone(data.order);
  const current = getLocalOrders().filter((o) => o.id !== savedOrder.id);
  saveLocalOrders([savedOrder, ...current]);
  window.dispatchEvent(new Event("mialys-catalog-updated"));
  return savedOrder;
}

export async function uploadOrderReceipt(id, { phone = "", receiptUrl }) {
  const res = await fetch(`/api/store/orders/${encodeURIComponent(id)}/receipt`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, receiptUrl }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || "No se pudo subir el comprobante." };
  }
  const current = getLocalOrders();
  const updated = current.map((o) => (o.id === id ? { ...o, ...(data.order || {}) } : o));
  saveLocalOrders(updated);
  return { ok: true, order: data.order };
}

export async function updateOrder(id, fields) {
  try {
    const res = await fetch(`/api/store/orders/${encodeURIComponent(id)}`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const current = getLocalOrders();
      const updated = current.map((order) =>
        order.id === id ? { ...order, ...(data.order || fields) } : order
      );
      saveLocalOrders(updated);
      return updated;
    }
  } catch (err) {
    console.warn("Error actualizando pedido:", err);
  }
  return getLocalOrders();
}
