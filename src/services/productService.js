import { products as defaultProducts, featured as defaultFeatured } from "../data/products.js";
import { hasFirebase, listCollection } from "./firebaseStore.js";

const CUSTOM_CATALOG_KEY = "mialys_custom_catalog";

function getLocalCustomCatalog() {
  try {
    const raw = localStorage.getItem(CUSTOM_CATALOG_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalCustomCatalog(catalog) {
  try {
    localStorage.setItem(CUSTOM_CATALOG_KEY, JSON.stringify(catalog));
    window.dispatchEvent(new Event("mialys-catalog-updated"));
  } catch (err) {
    console.warn("No se pudo guardar catálogo en localStorage:", err);
  }
}

function mapProduct(item) {
  return {
    id: item.id,
    brand: item.brand,
    name: item.name,
    category: item.category,
    badge: item.badge,
    variant: item.variant,
    variantLabel: item.variantLabel || item.variant_label || "Línea",
    label: item.label,
    price: Number(item.price),
    stock: Number(item.stock ?? 10),
    skin: item.skin,
    description: item.description,
    hideName: item.hideName ?? item.hide_name,
    image: item.image || item.image_url || "/carrusel/nube.jpg",
    paused: Boolean(item.paused),
    featured: Boolean(item.featured),
  };
}

export async function getProducts(includePaused = false) {
  let list = [];

  try {
    const res = await fetch(`/api/store/products${includePaused ? "?includePaused=1" : ""}`, {
      credentials: "same-origin",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        list = data.map(mapProduct);
      }
    }
  } catch {}

  if (list.length === 0 && hasFirebase()) {
    try {
      const rows = await listCollection("products");
      if (Array.isArray(rows) && rows.length > 0) {
        list = rows.map(mapProduct);
      }
    } catch {}
  }

  if (list.length === 0) {
    const custom = getLocalCustomCatalog();
    list = custom && Array.isArray(custom) ? custom : [...defaultProducts];
  }

  if (includePaused) return list;
  return list.filter((p) => !p.paused);
}

export async function updateProduct(id, updates) {
  const res = await fetch(`/api/store/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "No se pudo actualizar el producto");
  }
  const all = await getProducts(true);
  const updatedList = all.map((p) => (p.id === id ? { ...p, ...updates } : p));
  saveLocalCustomCatalog(updatedList);
  return updatedList;
}

export async function createProduct(newProduct) {
  const id = newProduct.id || `prod-${Date.now()}`;
  const productWithId = {
    ...newProduct,
    id,
    stock: Number(newProduct.stock ?? 10),
    price: Number(newProduct.price ?? 15),
    paused: false,
    featured: Boolean(newProduct.featured),
    image: newProduct.image || "/carrusel/nube.jpg",
  };

  const res = await fetch("/api/store/products", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(productWithId),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "No se pudo crear el producto");
  }

  const all = await getProducts(true);
  const updatedList = all.some((p) => p.id === id) ? all : [productWithId, ...all];
  saveLocalCustomCatalog(updatedList);
  return updatedList;
}

export async function toggleProductPause(id) {
  const all = await getProducts(true);
  const target = all.find((p) => p.id === id);
  if (!target) return all;
  return updateProduct(id, { paused: !target.paused });
}

export async function toggleProductFeatured(id) {
  const all = await getProducts(true);
  const target = all.find((p) => p.id === id);
  if (!target) return all;
  const defaultIds = defaultFeatured.map((p) => p.id);
  const isCurrentlyFeatured = target.featured !== undefined ? target.featured : defaultIds.includes(target.id);
  return updateProduct(id, { featured: !isCurrentlyFeatured });
}

export async function deleteProduct(id) {
  const res = await fetch(`/api/store/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "No se pudo eliminar el producto");
  }
  const all = await getProducts(true);
  const updatedList = all.filter((p) => p.id !== id);
  saveLocalCustomCatalog(updatedList);
  return updatedList;
}

export async function getFeaturedProducts() {
  const allProducts = await getProducts(false);
  const defaultIds = defaultFeatured.map((p) => p.id);
  const featured = allProducts.filter((p) => {
    if (p.featured !== undefined) return Boolean(p.featured);
    return defaultIds.includes(p.id);
  });
  return featured.length > 0 ? featured : defaultFeatured;
}
