const CUSTOMER_KEY = "mialys_customer";
const CUSTOMER_EVENT = "mialys-customer";

export function getCustomer() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
    if (parsed?.name && (parsed.phone || parsed.email)) return parsed;
  } catch {}
  return null;
}

export function setCustomer(user) {
  if (user) localStorage.setItem(CUSTOMER_KEY, JSON.stringify(user));
  else localStorage.removeItem(CUSTOMER_KEY);
  window.dispatchEvent(new Event(CUSTOMER_EVENT));
}

export function logoutCustomer() {
  setCustomer(null);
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
