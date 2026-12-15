import { WHATSAPP_DISPLAY, WHATSAPP_NUMBER, formatPrice, whatsappLink } from "../data/products.js";

export { WHATSAPP_DISPLAY, WHATSAPP_NUMBER, formatPrice, whatsappLink };

const CART_KEY = "mialys_cart";

export function loadCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.id && Number(item.qty) > 0);
  } catch {
    return [];
  }
}

export function saveCart(items) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items || []));
  } catch {}
}

/**
 * Construye el mensaje para el pedido de WhatsApp
 */
export function buildOrderMessage(items, total) {
  return [
    "Hola, quiero hacer este pedido de Mialys Skin:",
    ...items.map((item) => `• ${item.name} x${item.qty} — ${formatPrice(item.price * item.qty)}`),
    `Total: ${formatPrice(total)}`,
  ].join("\n");
}
