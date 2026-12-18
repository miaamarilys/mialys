import { COUPONS as DEFAULT_COUPONS } from "../data/products.js";

export const COUPONS_KEY = "mialys_custom_coupons";
const COUPONS_EVENT = "mialys-coupons-updated";

function normalizeCoupon(coupon) {
  return {
    code: String(coupon.code || "").trim().toUpperCase(),
    type: coupon.type || "percent",
    value: Number(coupon.value || 0),
    description: coupon.description || "",
    minSubtotal: Number(coupon.minSubtotal || 0),
    active: coupon.active !== false,
  };
}

export function generateCouponCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function defaultCoupons() {
  return Object.values(DEFAULT_COUPONS).map((coupon) => normalizeCoupon({ ...coupon, active: true }));
}

export function loadCoupons() {
  try {
    const saved = JSON.parse(localStorage.getItem(COUPONS_KEY) || "null");
    if (Array.isArray(saved) && saved.length) {
      return saved.map(normalizeCoupon).filter((coupon) => coupon.code);
    }
  } catch {}
  return defaultCoupons();
}

export function saveCoupons(list, syncRemote = true) {
  const next = (list || []).map(normalizeCoupon).filter((coupon) => coupon.code);
  localStorage.setItem(COUPONS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(COUPONS_EVENT));
  if (syncRemote) {
    fetch("/api/store/coupons", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ coupons: next }),
    }).catch(() => {});
  }
  return next;
}

export async function hydrateCoupons() {
  try {
    const res = await fetch("/api/store/coupons", { credentials: "same-origin" });
    if (!res.ok) return loadCoupons();
    const data = await res.json();
    if (Array.isArray(data) && data.length) {
      return saveCoupons(data, false);
    }
  } catch {}
  return loadCoupons();
}

export async function deleteCouponRemote(code) {
  try {
    await fetch(`/api/store/coupons/${encodeURIComponent(code)}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
  } catch {}
}

export function getCouponByCode(code) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return null;
  const found = loadCoupons().find((coupon) => coupon.code === clean);
  if (!found || found.active === false) return null;
  return found;
}

export function subscribeCoupons(onChange) {
  const notify = () => onChange(loadCoupons());
  window.addEventListener(COUPONS_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(COUPONS_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}
