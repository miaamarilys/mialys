const KEY = "mialys_wishlist";
const EVENT = "mialys-wishlist";

export function getWishlist() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function isFavorite(id) {
  return getWishlist().includes(String(id));
}

export function toggleFavorite(id) {
  const target = String(id || "");
  if (!target) return getWishlist();
  const current = getWishlist();
  const next = current.includes(target) ? current.filter((item) => item !== target) : [target, ...current];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
  return next;
}

export function subscribeWishlist(onChange) {
  const notify = () => onChange(getWishlist());
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}
