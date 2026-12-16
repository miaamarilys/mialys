export const CATALOG_CATEGORIES = ["Cremas", "Perfumes", "Desodorantes", "Maquillaje", "Capilar", "Skincare", "Sets"];

function fold(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function categorySlug(name) {
  if (!name || name === "Todos") return "";
  return fold(name);
}

export function categoryFromSlug(slug) {
  const clean = fold(slug);
  return CATALOG_CATEGORIES.find((name) => categorySlug(name) === clean) || "Todos";
}

export function catalogPath(category = "Todos") {
  const slug = categorySlug(category);
  return slug ? `/catalogo/${slug}` : "/catalogo";
}

export function productPath(id) {
  return `/producto/${encodeURIComponent(String(id || "").trim())}`;
}

export function cleanPath(pathname = window.location.pathname) {
  return String(pathname || "/").replace(/\/+$/, "") || "/";
}

export function parseStorePath(pathname = window.location.pathname) {
  const path = cleanPath(pathname);
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "producto" && parts[1]) {
    return { type: "product", productId: decodeURIComponent(parts[1]), category: "Todos" };
  }
  if (parts[0] === "catalogo") {
    return { type: "catalog", productId: null, category: categoryFromSlug(parts[1] || "") };
  }
  if (path === "/sobre-nosotros") return { type: "about", productId: null, category: null };
  if (path === "/login") return { type: "login", productId: null, category: null };
  if (path === "/registro") return { type: "register", productId: null, category: null };
  if (path === "/tratamientos") return { type: "treatments", productId: null, category: null };
  if (path === "/faq") return { type: "faq", productId: null, category: null };
  if (path === "/pagos") return { type: "pagos", productId: null, category: null };
  if (parts[0] === "legal") {
    const slug = parts[1] || "index";
    return { type: "legal", legalSlug: slug === "index" ? "vendedor" : slug, productId: null, category: null };
  }
  return { type: "home", productId: null, category: null };
}
