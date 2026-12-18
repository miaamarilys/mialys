import { useEffect } from "react";
import { STORE_URL } from "../config/store.js";
import { products } from "../data/products.js";
import { catalogPath, parseStorePath, productPath } from "../seo/storeRoutes.js";
import { reviewSummary } from "../services/reviewService.js";

function upsertMeta(attr, key, content) {
  if (!content) return;
  let node = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attr, key);
    document.head.appendChild(node);
  }
  node.setAttribute("content", content);
}

function upsertLink(rel, href) {
  let node = document.head.querySelector(`link[rel="${rel}"]`);
  if (!node) {
    node = document.createElement("link");
    node.setAttribute("rel", rel);
    document.head.appendChild(node);
  }
  node.setAttribute("href", href);
}

function upsertJsonLd(data) {
  let node = document.getElementById("mialys-jsonld");
  if (!data) {
    node?.remove();
    return;
  }
  if (!node) {
    node = document.createElement("script");
    node.type = "application/ld+json";
    node.id = "mialys-jsonld";
    document.head.appendChild(node);
  }
  node.textContent = JSON.stringify(data);
}

export default function SeoHead({ aboutPage, authMode, modalCategory, productId, legalSlug, infoType }) {
  useEffect(() => {
    const route = parseStorePath();
    const id = productId || route.productId;
    const product = id ? products.find((row) => row.id === id) : null;
    const origin = STORE_URL.replace(/\/+$/, "");
    let title = "Mialys Skin — Belleza y tratamientos";
    let description =
      "Productos de varias marcas de belleza, promociones y reservas de tratamientos para la piel en Ecuador.";
    let canonical = origin + "/";
    let jsonLd = {
      "@context": "https://schema.org",
      "@type": "Store",
      name: "Mialys Skin",
      url: origin,
      description,
    };

    if (aboutPage || route.type === "about") {
      title = "Sobre nosotros — Mialys Skin";
      description = "Mialys Skin: boutique de belleza de varias marcas y tratamientos de estética en Ecuador.";
      canonical = `${origin}/sobre-nosotros`;
    } else if (authMode === "login" || route.type === "login") {
      title = "Iniciar sesión — Mialys Skin";
      description = "Entra a tu cuenta Mialys Skin.";
      canonical = `${origin}/login`;
      jsonLd = null;
    } else if (authMode === "register" || route.type === "register") {
      title = "Registro — Mialys Skin";
      description = "Crea tu cuenta Mialys Skin.";
      canonical = `${origin}/registro`;
      jsonLd = null;
    } else if (product) {
      const name = [product.name, product.variant].filter(Boolean).join(" ");
      title = `${name} — Mialys Skin`;
      description = product.description || `Compra ${name} en Mialys Skin. Precio en dólares, envíos a Ecuador.`;
      canonical = `${origin}${productPath(product.id)}`;
      const reviews = reviewSummary(product.id);
      jsonLd = {
        "@context": "https://schema.org",
        "@type": "Product",
        name,
        description,
        image: product.image ? `${origin}${product.image}` : undefined,
        brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
        offers: {
          "@type": "Offer",
          priceCurrency: "USD",
          price: String(product.price ?? ""),
          availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url: canonical,
        },
        ...(reviews.count
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: String(reviews.avg),
                reviewCount: String(reviews.count),
              },
            }
          : {}),
      };
    } else if (modalCategory || route.type === "catalog") {
      const category = modalCategory || route.category || "Todos";
      title = category && category !== "Todos" ? `Catálogo ${category} — Mialys Skin` : "Catálogo — Mialys Skin";
      description = "Catálogo de productos de belleza de varias marcas. Precios en dólares y envíos a Ecuador.";
      canonical = `${origin}${catalogPath(category)}`;
    } else if (route.type === "treatments") {
      title = "Tratamientos y reservas — Mialys Skin";
      description = "Reserva limpiezas, exfoliaciones y tratamientos para la piel.";
      canonical = `${origin}/tratamientos`;
    } else if (route.type === "faq") {
      title = "Preguntas frecuentes — Mialys Skin";
      description = "Envíos, pagos Deuna y PayPhone, reservas y factura en Mialys Skin.";
      canonical = `${origin}/faq`;
    } else if (route.type === "pagos") {
      title = "Formas de pago — Mialys Skin";
      description = "Paga con Deuna o tarjeta PayPhone. El total incluye el envío.";
      canonical = `${origin}/pagos`;
    } else if (legalSlug || route.type === "legal") {
      const slug = legalSlug || route.legalSlug;
      const labels = {
        vendedor: ["Quién vende — Mialys Skin", "Identidad de la tienda Mialys Skin en Ecuador."],
        envios: ["Envíos — Mialys Skin", "Costos y plazos de envío a todo Ecuador, en dólares."],
        devoluciones: ["Cambios y devoluciones — Mialys Skin", "Plazo de 7 días para cambios de cosmética sin usar."],
        privacidad: ["Privacidad — Mialys Skin", "Cómo Mialys Skin trata tus datos personales (LOPDP Ecuador)."],
        terminos: ["Términos y condiciones — Mialys Skin", "Condiciones de compra, pagos y reservas en Mialys Skin."],
      };
      const pair = labels[slug] || ["Información legal — Mialys Skin", "Información de la tienda Mialys Skin."];
      title = pair[0];
      description = pair[1];
      canonical = `${origin}/legal/${slug || "vendedor"}`;
    }

    const ogImage = product?.image ? `${origin}${product.image}` : `${origin}/inicio.jpg`;
    document.title = title;
    upsertMeta("name", "description", description);
    upsertMeta("property", "og:title", title);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:url", canonical);
    upsertMeta("property", "og:image", ogImage);
    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", title);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", ogImage);
    upsertLink("canonical", canonical);
    upsertJsonLd(jsonLd);
  }, [aboutPage, authMode, modalCategory, productId, legalSlug, infoType]);

  return null;
}
