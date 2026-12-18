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

export function isCustomerLoggedIn(user = getCustomer()) {
  return Boolean(user?.id && user?.name && (user.phone || user.email));
}

export function getCustomer() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
    if (parsed?.id && parsed?.name && (parsed.phone || parsed.email)) return parsed;
  } catch {}
  return null;
}

export function setCustomer(user) {
  if (user) {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(CUSTOMER_KEY);
  }
  window.dispatchEvent(new Event(CUSTOMER_EVENT));
}

export async function hydrateSession() {
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) return getCustomer();
    const data = await res.json().catch(() => ({}));
    if (data.authenticated && data.user) {
      setCustomer(data.user);
      if (isStaffUser(data.user)) {
        localStorage.setItem("mialys_auth", "true");
        document.body.classList.add("is-admin");
      } else {
        clearAdminSession();
      }
      return data.user;
    }
    // Server says no valid signed cookie -> clear spoofed/expired local state
    setCustomer(null);
    clearAdminSession();
    return null;
  } catch {
    return getCustomer();
  }
}

export function logoutCustomer() {
  setCustomer(null);
  clearAdminSession();
  clearStaffStore();
  fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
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
    credentials: "same-origin",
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
    credentials: "same-origin",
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
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, phone, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo guardar el teléfono" };
  setCustomer(data.user);
  return { ok: true, user: data.user };
}

export async function updateProfile({ name, phone, email }) {
  const res = await fetch("/api/auth/profile", {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, phone, email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudieron actualizar tus datos" };
  setCustomer(data.user);
  return { ok: true, user: data.user };
}

export function needsPhoneSetup(user) {
  return Boolean(user?.email && !user?.phone);
}

export async function loginCustomer({ login, password }) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "same-origin",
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

export async function listAccounts() {
  const res = await fetch("/api/auth/accounts", { credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return [];
  return Array.isArray(data.users) ? data.users : [];
}

export async function saveAccount({ userId, name, email, phone, role }) {
  const res = await fetch("/api/auth/accounts", {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, name, email, phone, role }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo guardar la cuenta" };
  return { ok: true, user: data.user };
}

export async function deleteAccount({ userId }) {
  const res = await fetch("/api/auth/accounts", {
    method: "DELETE",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) return { ok: false, error: data.error || "No se pudo eliminar la cuenta" };
  return { ok: true };
}
