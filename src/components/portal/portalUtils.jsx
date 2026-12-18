import {
  CheckIcon,
  CloseIcon,
  CreditCardIcon,
  PackageIcon,
  TruckIcon,
} from "../Icons.jsx";

export const MONTH_SHORT = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export const ORDER_STATUS_MAP = {
  "Pendiente de pago": { label: "Pendiente de pago", badgeClass: "status-wait" },
  "Pendiente de comprobante": { label: "Pendiente de comprobante", badgeClass: "status-wait" },
  "Comprobante recibido": { label: "Comprobante recibido", badgeClass: "status-paid" },
  "En preparación": { label: "En preparación", badgeClass: "status-prep" },
  "Enviado": { label: "Enviado en camino", badgeClass: "status-sent" },
  "Entregado": { label: "Completado", badgeClass: "status-done" },
  "Pagado": { label: "Pagado (Por despachar)", badgeClass: "status-paid" },
  "Cancelado": { label: "Cancelado", badgeClass: "status-cancelled" },
};

export const ORDER_FILTERS = [
  ["todos", "Todos los pedidos"],
  ["atrasados", "Atrasados"],
  ["Pendiente de pago", "Pendiente de pago"],
  ["por-despachar", "Por despachar"],
  ["Enviado", "En camino"],
  ["Entregado", "Entregado"],
  ["Cancelado", "Cancelado"],
];

export const IMAGE_PRESETS = [
  { label: "Tododia Fresa & Vainilla", url: "/carrusel/nube.jpg" },
  { label: "Tododia Avellana & Casis", url: "/carrusel/ambar.jpg" },
  { label: "Tododia Manzanilla & Lavanda", url: "/carrusel/bruma.jpg" },
  { label: "Ekos Maracuyá Antiestrés", url: "/carrusel/lino.jpg" },
  { label: "Ekos Castanha Hidratante", url: "/carrusel/equilibrio.jpg" },
  { label: "Local Atención / Set", url: "/local/local-atencion.jpg" },
  { label: "Local Productos / Detalle", url: "/local/local-productos.jpg" },
];

export function orderZone(order) {
  if (order?.shipping_zone === "quito" || order?.shipping_zone === "fuera") return order.shipping_zone;
  const text = `${order?.city || ""} ${order?.customer_address || ""}`.toLowerCase();
  return text.includes("quito") ? "quito" : "fuera";
}

export function orderZoneLabel(order) {
  return orderZone(order) === "quito" ? "Dentro de Quito" : "Fuera de Quito";
}

export function paymentTypeLabel(order) {
  const raw = String(order?.payment_method || "").split("(")[0].trim();
  return raw || "No registrado";
}

export function canCompleteOrder(order) {
  return order?.status !== "Entregado" && order?.status !== "Cancelado";
}

export function getStatusIcon(status, size = 15) {
  switch (status) {
    case "Pendiente de pago":
      return <CreditCardIcon size={size} />;
    case "En preparación":
      return <PackageIcon size={size} />;
    case "Enviado":
      return <TruckIcon size={size} />;
    case "Entregado":
      return <CheckIcon size={size} />;
    case "Pagado":
      return <CreditCardIcon size={size} />;
    case "Cancelado":
      return <CloseIcon size={size} />;
    default:
      return <PackageIcon size={size} />;
  }
}
