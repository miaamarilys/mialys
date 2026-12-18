const KEY = "mialys_reviews";
const EVENT = "mialys-reviews";

function loadAll() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAll(map) {
  localStorage.setItem(KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(EVENT));
}

export function getReviews(productId) {
  const id = String(productId || "");
  const rows = loadAll()[id] || [];
  return [...rows].sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
}

export function reviewSummary(productId) {
  const rows = getReviews(productId);
  if (!rows.length) return { count: 0, avg: 0 };
  const avg = rows.reduce((sum, row) => sum + Number(row.rating || 0), 0) / rows.length;
  return { count: rows.length, avg: Number(avg.toFixed(1)) };
}

export function addReview(productId, { name, rating, text }) {
  const id = String(productId || "");
  if (!id) return { ok: false };
  const stars = Math.min(5, Math.max(1, Number(rating) || 5));
  const review = {
    id: `r_${Date.now()}`,
    name: String(name || "Cliente").trim() || "Cliente",
    rating: stars,
    text: String(text || "").trim(),
    at: new Date().toISOString(),
  };
  const all = loadAll();
  all[id] = [review, ...(all[id] || [])];
  saveAll(all);
  fetch("/api/store/reviews", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: id, name: review.name, rating: stars, text: review.text }),
  }).catch(() => {});
  return { ok: true, review };
}

export function subscribeReviews(onChange) {
  const notify = () => onChange();
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

export async function hydrateReviews() {
  try {
    const res = await fetch("/api/store/reviews", { credentials: "same-origin" });
    if (!res.ok) return;
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return;
    const all = loadAll();
    rows.forEach((row) => {
      const pid = row.productId;
      if (!pid) return;
      const list = all[pid] || [];
      if (list.some((item) => item.id === row.id || (item.name === row.name && item.text === row.text))) return;
      all[pid] = [...list, row];
    });
    saveAll(all);
  } catch {}
}
