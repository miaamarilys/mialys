import { useEffect, useState } from "react";
import { getFeaturedProducts } from "../services/productService.js";
import { formatPrice } from "../data/products.js";
import { usePhotos } from "../hooks/usePhotos.js";
import { SparklesIcon, LockIcon } from "./Icons.jsx";

export default function Featured({ onAdd, onOpenCatalog, onSelectProduct }) {
  const { photos } = usePhotos();
  const [featuredList, setFeaturedList] = useState([]);
  const [addedId, setAddedId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadFeatured() {
      const list = await getFeaturedProducts();
      if (active) setFeaturedList(list);
    }

    loadFeatured();

    function handleCatalogUpdate() {
      loadFeatured();
    }

    window.addEventListener("mialys-catalog-updated", handleCatalogUpdate);
    return () => {
      active = false;
      window.removeEventListener("mialys-catalog-updated", handleCatalogUpdate);
    };
  }, []);

  function handleAdd(product, e) {
    e?.stopPropagation?.();
    onAdd(product);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((current) => (current === product.id ? null : current));
    }, 1500);
  }

  function handleCardClick(product) {
    if (onSelectProduct) {
      onSelectProduct(product);
    } else if (onOpenCatalog) {
      onOpenCatalog(product.category || "Todos");
    }
  }

  return (
    <section className="featured-section" aria-label="Productos destacados">
      <div className="wrap">
        {/* Cabecera elegante y amplia */}
        <div className="featured-header">
          <div className="featured-header-text">
            <span className="featured-eyebrow"><SparklesIcon size={14} /> Selección Exclusiva</span>
            <h2>
              Productos Destacados
              <svg className="featured-heart" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M12 19s-6.2-3.8-8-7.4C2.6 8.6 3.6 5.6 6.4 5.1 8.4 4.7 10 5.7 12 8c2-2.3 3.6-3.3 5.6-2.9 2.8.5 3.8 3.5 2.4 6.5-1.8 3.6-8 7.4-8 7.4Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </h2>
            <p className="featured-subtitle">
              Favoritos del catálogo: varias marcas, cuidado diario y tratamientos para la piel.
            </p>
          </div>
          <button
            type="button"
            className="featured-view-all-btn"
            onClick={() => onOpenCatalog ? onOpenCatalog("Todos") : null}
          >
            Explorar catálogo completo <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* Grid de 4 columnas en desktop */}
        <div className="featured-grid-modern">
          {featuredList.map((product) => {
            const photo = photos[product.id] || product.image;
            const isOutOfStock = product.stock === 0;

            return (
              <article
                className={`featured-card-item${isOutOfStock ? " is-out-of-stock" : ""}`}
                key={product.id}
                onClick={() => handleCardClick(product)}
              >
                <div className="featured-photo-wrap">
                  {photo ? <img src={photo} alt={product.name} loading="lazy" /> : null}
                </div>

                <div className="featured-card-content">
                  <h3 className="featured-card-title">{product.name}</h3>
                  {product.variant ? <p className="featured-card-variant">{product.variant}</p> : null}

                  <div className="featured-card-bottom">
                    <strong className="featured-price-value">{formatPrice(product.price)}</strong>
                    <button
                      type="button"
                      className={`featured-add-btn${addedId === product.id ? " is-added" : ""}`}
                      disabled={isOutOfStock}
                      onClick={(e) => handleAdd(product, e)}
                      aria-label={`Añadir ${product.name} al carrito`}
                    >
                      {isOutOfStock ? "Agotado" : addedId === product.id ? "Listo" : "Agregar"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Banner Promocional de Alto Impacto */}
        <div className="featured-promo-banner">
          <div className="promo-banner-text">
            <span className="promo-banner-tag">Promoción Especial de Temporada</span>
            <h3>
              Ofertas de productos y tratamientos para la piel
            </h3>
            <p>
              Varias marcas de belleza y promociones de tratamientos: piel, exfoliaciones y más. Aprovecha <strong>Envío Gratis</strong> en compras superiores a $35 y <strong>10% de descuento</strong> con el cupón <code>BIENVENIDA10</code>.
            </p>
            <div className="promo-banner-actions">
              <button
                type="button"
                className="promo-btn-primary"
                onClick={() => onOpenCatalog ? onOpenCatalog("Todos") : null}
              >
                Ver Todas las Ofertas <span aria-hidden="true">→</span>
              </button>
              <span className="promo-guarantee-note"><LockIcon size={14} /> Garantía de satisfacción y pago seguro</span>
            </div>
          </div>

          <div className="promo-banner-media">
            <img
              src="/productos/natura-set-avellana-cassis.png"
              alt="Set de cuidado diario para la piel"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
