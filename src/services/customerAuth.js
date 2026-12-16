import { hasFirebase, listCollection, saveDoc } from "./firebaseStore.js";

const CUSTOMER_KEY = "mialys_customer";
const CUSTOMER_EVENT = "mialys-customer";
const STAFF_STORE_KEY = "mialys_staff_store";

export function choseStaffStore() {
  try {
    return sessionStorage.getItem(STAFF_STORE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markStaffStore() {
  try {
    sessionStorage.setItem(STAFF_STORE_KEY, "1");
  } catch {}
}

export function clearStaffStore() {
  try {
    sessionStorage.removeItem(STAFF_STORE_KEY);
  } catch {}
}

export function isSuperAdmin(user) {
  return user?.role === "super_admin";
}

export function isStaffUser(user) {
  return user?.role === "admin" || user?.role === "super_admin";
}

export function staffRoleLabel(user) {
  if (user?.role === "super_admin") return "super administradora";
  if (user?.role === "admin") return "administradora";
  return "cliente";
}

export function grantAdminSession() {
  localStorage.setItem("mialys_auth", "true");
  document.body.classList.add("is-admin");
  clearStaffStore();
}

export function clearAdminSession() {
  localStorage.removeItem("mialys_auth");
  document.body.classList.remove("is-admin");
}

export function isPortalSession() {
  return localStorage.getItem("mialys_auth") === "true" && isStaffUser(getCustomer());
}

export function getCustomer() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
    if (parsed?.name && (parsed.phone || parsed.email)) return parsed;
  } catch {}
  return null;
}

export function setCustomer(user) {
  if (user) {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(user));
    if (user.id && hasFirebase()) {
      saveDoc("customers", user.id, {
        id: user.id,
        name: user.name || "",
        phone: user.phone || "",
        email: user.email || "",
        picture: user.picture || "",
        role: user.role || "customer",
        googleId: Boolean(user.googleId),
        createdAt: user.createdAt || new Date().toISOString(),
      }).catch(() => {});
    }
  } else localStorage.removeItem(CUSTOMER_KEY);
  window.dispatchEvent(new Event(CUSTOMER_EVENT));
}

export function logoutCustomer() {
  setCustomer(null);
  clearAdminSession();
  clearStaffStore();
}

export function subscribeCustomer(onChange) {
  const notify = () => onChange(getCustomer());
  window.addEventListener(CUSTOMER_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CUSTOMER_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

export async function registerCustomer({ name, phone, email, password }) {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, phone, email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo crear la cuenta" };
  setCustomer(data.user);
  return { ok: true, user: data.user };
}

export async function loginWithGoogle(credential) {
  const res = await fetch("/api/auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo entrar con Google" };
  setCustomer(data.user);
  return { ok: true, user: data.user };
}

export async function getGoogleClientId() {
  try {
    const res = await fetch("/api/auth/google-client");
    const data = await res.json();
    return data.clientId || "";
  } catch {
    return import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
  }
}

export async function linkGooglePhone({ email, phone, password }) {
  const res = await fetch("/api/auth/link-phone", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, phone, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo guardar el teléfono" };
  setCustomer(data.user);
  return { ok: true, user: data.user };
}

export function needsPhoneSetup(user) {
  return Boolean(user?.email && !user?.phone);
}

export async function loginCustomer({ login, password }) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo iniciar sesión" };
  setCustomer(data.user);
  return { ok: true, user: data.user };
}

export function getPortalOperator() {
  return getCustomer();
}

function actorQuery(actorEmail) {
  return encodeURIComponent(String(actorEmail || ""));
}

export async function listAccounts(actorEmail) {
  if (hasFirebase()) {
    try {
      const rows = await listCollection("customers");
      if (Array.isArray(rows) && rows.length) return rows;
    } catch {}
  }
  const res = await fetch(`/api/auth/accounts?actorEmail=${actorQuery(actorEmail)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return [];
  return Array.isArray(data.users) ? data.users : [];
}

export async function saveAccount({ actorEmail, userId, name, email, phone, role }) {
  const res = await fetch("/api/auth/accounts", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actorEmail, userId, name, email, phone, role }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo guardar la cuenta" };
  return { ok: true, user: data.user };
}

export async function deleteAccount({ actorEmail, userId }) {
  const res = await fetch("/api/auth/accounts", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actorEmail, userId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo eliminar la cuenta" };
  return { ok: true };
}
