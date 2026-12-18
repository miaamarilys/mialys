import { useEffect, useState } from "react";
import { activeHomePromos, hydratePromos, subscribePromos } from "../services/promoService.js";

export default function PromoStrip({ onOpenCatalog }) {
  const [promos, setPromos] = useState(() => activeHomePromos());

  useEffect(() => {
    hydratePromos().then(() => setPromos(activeHomePromos()));
    return subscribePromos(() => setPromos(activeHomePromos()));
  }, []);

  if (!promos.length) return null;

  function go(event, href) {
    if (href === "#catalogo") {
      event.preventDefault();
      onOpenCatalog?.("Todos");
    }
  }

  return (
    <section id="promos" className="promo-strip" aria-labelledby="promos-title">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">Promociones</p>
            <h2 id="promos-title">Ofertas de productos y de tratamientos.</h2>
          </div>
          <p className="section-note">
            Las activas las publica el equipo desde el portal. Reserva o compra según cada promo.
          </p>
        </div>
        <div className="promo-strip-grid">
          {promos.map((promo) => (
            <a
              key={promo.id}
              className={`promo-strip-card is-${promo.kind}`}
              href={promo.href === "#catalogo" ? "/catalogo" : promo.href}
              onClick={(event) => go(event, promo.href)}
            >
              <em>
                {promo.kind === "treatment" ? "Tratamiento" : promo.kind === "coupon" ? "Cupón" : "Producto"}
              </em>
              <strong>{promo.title}</strong>
              <p>{promo.text}</p>
              <span>{promo.kind === "treatment" ? "Reservar" : "Ver catálogo"}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
