import { hasFirebase, listCollection, saveDoc } from "./firebaseStore.js";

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
  if (hasFirebase()) {
    try {
      const rows = await listCollection("bookings");
      if (Array.isArray(rows) && rows.length) {
        const sorted = [...rows].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        saveLocal(sorted);
        return sorted;
      }
    } catch {}
  }
  return loadLocal().sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export async function createBooking(input) {
  const booking = {
    id: `b_${Date.now()}`,
    treatmentId: input.treatmentId || "",
    treatmentTitle: input.treatmentTitle || "Tratamiento",
    name: String(input.name || "").trim(),
    phone: String(input.phone || "").trim(),
    date: input.date || "",
    time: input.time || "",
    notes: String(input.notes || "").trim(),
    status: "Pendiente",
    createdAt: new Date().toISOString(),
  };
  const next = [booking, ...loadLocal()];
  saveLocal(next);
  try {
    await saveDoc("bookings", booking.id, booking);
  } catch {}
  return { ok: true, booking };
}

export async function updateBookingStatus(id, status) {
  if (!BOOKING_STATUSES.includes(status)) return { ok: false };
  const next = loadLocal().map((row) => (row.id === id ? { ...row, status } : row));
  saveLocal(next);
  const found = next.find((row) => row.id === id);
  if (found) {
    try {
      await saveDoc("bookings", id, found);
    } catch {}
  }
  return { ok: true };
}
