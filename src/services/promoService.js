const KEY = "mialys_home_promos";
const EVENT = "mialys-promos";

export function defaultPromos() {
  return [
    {
      id: "envio",
      kind: "product",
      title: "Envío gratis desde $35",
      text: "En productos del catálogo, a todo el país.",
      href: "/catalogo",
      active: true,
    },
    {
      id: "bienvenida",
      kind: "coupon",
      title: "10% con BIENVENIDA10",
      text: "Cupón para tu primera compra en la tienda.",
      href: "/catalogo",
      active: true,
    },
    {
      id: "exfolia",
      kind: "treatment",
      title: "Exfoliación en promoción",
      text: "Reserva el tratamiento; te confirmamos el horario.",
      href: "#reservas",
      active: true,
    },
  ];
}

function normalize(promo) {
  return {
    id: String(promo.id || `p_${Date.now()}`),
    kind: promo.kind === "treatment" || promo.kind === "coupon" ? promo.kind : "product",
    title: String(promo.title || "").trim(),
    text: String(promo.text || "").trim(),
    href: promo.href || (promo.kind === "treatment" ? "#reservas" : "/catalogo"),
    active: promo.active !== false,
  };
}

export function loadPromos() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (Array.isArray(saved) && saved.length) return saved.map(normalize).filter((row) => row.title);
  } catch {}
  return defaultPromos();
}

export function savePromos(list, syncRemote = true) {
  const next = (list || []).map(normalize).filter((row) => row.title);
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
  if (syncRemote) {
    fetch("/api/store/promos", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ promos: next }),
    }).catch(() => {});
  }
  return next;
}

export async function hydratePromos() {
  try {
    const res = await fetch("/api/store/promos", { credentials: "same-origin" });
    if (!res.ok) return loadPromos();
    const data = await res.json();
    if (Array.isArray(data) && data.length) {
      return savePromos(data, false);
    }
  } catch {}
  return loadPromos();
}

export function activeHomePromos() {
  return loadPromos().filter((row) => row.active);
}

export function subscribePromos(onChange) {
  const notify = () => onChange(loadPromos());
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}
