const KEY = "mialys_bookings";
const EVENT = "mialys-bookings";

export const BOOKING_STATUSES = ["Pendiente", "Confirmada", "Hecha", "Cancelada"];

function loadLocal() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocal(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeBookings(onChange) {
  const notify = () => onChange(loadLocal());
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

export function getLocalBookings() {
  return loadLocal().sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export async function getBookings() {
  try {
    const res = await fetch("/api/store/bookings", { credentials: "same-origin" });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        const sorted = [...rows].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        saveLocal(sorted);
        return sorted;
      }
    }
  } catch {}
  return getLocalBookings();
}

export async function createBooking(input) {
  try {
    const res = await fetch("/api/store/bookings", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.booking) {
      saveLocal([data.booking, ...loadLocal().filter((b) => b.id !== data.booking.id)]);
      return { ok: true, booking: data.booking };
    }
    return { ok: false, error: data?.error || "No se pudo registrar la reserva" };
  } catch {
    return { ok: false, error: "Error de conexión al reservar" };
  }
}

export async function updateBookingStatus(id, status) {
  if (!BOOKING_STATUSES.includes(status)) return { ok: false };
  const res = await fetch(`/api/store/bookings/${encodeURIComponent(id)}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) return { ok: false };
  const next = loadLocal().map((row) => (row.id === id ? { ...row, status } : row));
  saveLocal(next);
  return { ok: true };
}
