import { useState, useEffect } from "react";
import { formatPrice, WHATSAPP_DISPLAY, whatsappLink, buildOrderMessage } from "../services/cartService.js";
import { calculateCartSummary } from "../data/products.js";
import { getCouponByCode, hydrateCoupons } from "../services/couponService.js";
import { getPaymentStatus } from "../services/paymentService.js";
import {
  TrashIcon,
  SparklesIcon,
  TruckIcon,
  TicketIcon,
  CloseIcon,
  CreditCardIcon,
  SendIcon,
  WhatsAppIcon,
} from "./Icons.jsx";

export default function CartDrawer({ open, items, customer, onClose, onQty, onOpenCheckout, onOpenChat, onNeedAuth, onOpenCatalog }) {
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponFeedback, setCouponFeedback] = useState({ type: "", text: "" });
  const [zone, setZone] = useState("quito");
  const [cardReady, setCardReady] = useState(false);

  const summary = calculateCartSummary(items, appliedCoupon, zone);
  const message = buildOrderMessage(items, summary.total);

  useEffect(() => {
    if (!open) return undefined;
    getPaymentStatus().then((status) => setCardReady(Boolean(status?.configured)));
    hydrateCoupons().catch(() => {});
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  function handleApplyCoupon(e) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    const coupon = getCouponByCode(code);
    if (!coupon) {
      setCouponFeedback({ type: "error", text: "Cupón no válido, desactivado o no reconocido." });
      return;
    }
    if (summary.subtotal < coupon.minSubtotal) {
      setCouponFeedback({
        type: "error",
        text: `Este cupón requiere una compra mínima de ${formatPrice(coupon.minSubtotal)}.`,
      });
      return;
    }

    setAppliedCoupon(code);
    setCouponFeedback({ type: "success", text: `¡Cupón ${code} aplicado correctamente!` });
    setCouponInput("");
  }

  function handleRemoveCoupon() {
    setAppliedCoupon("");
    setCouponFeedback({ type: "", text: "" });
  }

  return (
    <div className="drawer-root">
      <button type="button" className="drawer-backdrop" aria-label="Cerrar carrito" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <header className="drawer-head">
          <h2 id="cart-title">Carrito ({items.reduce((s, i) => s + i.qty, 0)})</h2>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="Cerrar carrito" title="Cerrar carrito">
            <CloseIcon size={20} />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <p>Tu carrito está vacío.</p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                onClose();
                onOpenCatalog?.("Todos");
              }}
            >
              Ver Catálogo
            </button>
          </div>
        ) : (
          <>
            <div className={`shipping-card${summary.isFreeShipping ? " is-free" : ""}`}>
              <div className="form-group cart-zone">
                <label htmlFor="cart-zone">¿A dónde va el pedido?</label>
                <select id="cart-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
                  <option value="quito">Dentro de Quito — {summary.isFreeShipping ? "gratis" : formatPrice(summary.quitoRate)}</option>
                  <option value="fuera">Fuera de Quito — {summary.isFreeShipping ? "gratis" : formatPrice(summary.fueraRate)}</option>
                </select>
              </div>

              {summary.isFreeShipping ? (
                <p className="shipping-msg is-success">
                  <SparklesIcon size={16} />
                  <span>
                    Envío <strong>gratis a {zone === "fuera" ? "fuera de Quito" : "Quito"}</strong> y a todo el país.
                    Tu compra es de {formatPrice(summary.subtotal)} (el mínimo para envío gratis es {formatPrice(summary.freeMin)}).
                  </span>
                </p>
              ) : (
                <p className="shipping-msg">
                  <TruckIcon size={16} />
                  <span>
                    Envío a {zone === "fuera" ? "fuera de Quito" : "Quito"}: <strong>{formatPrice(summary.shipping)}</strong>.
                    Desde {formatPrice(summary.freeMin)} queda <strong>gratis en todo el país</strong>.
                    Te faltan <strong>{formatPrice(summary.neededForFreeShipping)}</strong>.
                  </span>
                </p>
              )}

              <ul className="shipping-rules">
                <li className={zone === "quito" ? "is-now" : undefined}>
                  Quito: {summary.isFreeShipping ? "gratis" : formatPrice(summary.quitoRate)}
                </li>
                <li className={zone === "fuera" ? "is-now" : undefined}>
                  Fuera de Quito: {summary.isFreeShipping ? "gratis" : formatPrice(summary.fueraRate)}
                </li>
                <li>Gratis desde {formatPrice(summary.freeMin)} (Quito y resto del país)</li>
              </ul>

              <div className="free-shipping-track" aria-hidden="true">
                <div
                  className={`free-shipping-fill${summary.isFreeShipping ? " is-completed" : ""}`}
                  style={{ width: `${summary.progressPercent}%` }}
                />
              </div>
            </div>

            <ul className="cart-list">
              {items.map((item) => (
                <li key={item.id}>
                  {item.image ? <img className="cart-thumb" src={item.image} alt="" /> : null}
                  <div className="cart-item-info">
                    <h3>{item.name}</h3>
                    {item.variant && !item.name.includes(item.variant) ? <p className="cart-variant">{item.variant}</p> : null}
                    <p>{formatPrice(item.price)}</p>
                  </div>
                  <div className="qty">
                    <button
                      type="button"
                      onClick={() => onQty(item.id, item.qty - 1)}
                      aria-label={`Quitar una unidad de ${item.name}`}
                    >
                      −
                    </button>
                    <span>{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => onQty(item.id, item.qty + 1)}
                      aria-label={`Agregar una unidad de ${item.name}`}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="cart-delete-btn"
                    onClick={() => onQty(item.id, 0)}
                    aria-label={`Eliminar ${item.name} del carrito`}
                    title="Eliminar producto"
                  >
                    <TrashIcon />
                  </button>
                </li>
              ))}
            </ul>

            {/* Sección de Cupones */}
            <div className="cart-coupon-section">
              {appliedCoupon ? (
                <div className="coupon-active-badge">
                  <span><TicketIcon size={16} /> Cupón <strong>{appliedCoupon}</strong> aplicado ({summary.couponApplied?.description})</span>
                  <button type="button" className="coupon-remove-btn" onClick={handleRemoveCoupon} title="Quitar cupón" aria-label="Quitar cupón">
                    <CloseIcon size={14} />
                  </button>
                </div>
              ) : (
                <form className="coupon-form" onSubmit={handleApplyCoupon}>
                  <input
                    type="text"
                    placeholder="Código de cupón (ej: BIENVENIDA10)"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    className="coupon-input"
                    aria-label="Código de cupón"
                  />
                  <button type="submit" className="coupon-apply-btn" disabled={!couponInput.trim()}>
                    Aplicar
                  </button>
                </form>
              )}

              {couponFeedback.text && (
                <p className={`coupon-feedback is-${couponFeedback.type}`}>
                  {couponFeedback.text}
                </p>
              )}

              <div className="coupon-hints">
                <small>Prueba: <code>BIENVENIDA10</code> (10% OFF) o <code>ENVIOGRATIS</code></small>
              </div>
            </div>

            <footer className="drawer-foot">
              <div className="cart-breakdown">
                <div className="breakdown-row">
                  <span>Subtotal</span>
                  <span>{formatPrice(summary.subtotal)}</span>
                </div>
                {summary.discount > 0 && (
                  <div className="breakdown-row is-discount">
                    <span>Descuento cupón</span>
                    <span>-{formatPrice(summary.discount)}</span>
                  </div>
                )}
                <div className="breakdown-row">
                  <span>Envío a {zone === "fuera" ? "fuera de Quito" : "Quito"}</span>
                  <span className={summary.shipping === 0 ? "shipping-free-tag" : undefined}>
                    {summary.shipping === 0 ? "Gratis" : formatPrice(summary.shipping)}
                  </span>
                </div>
                <div className="breakdown-row is-total">
                  <span>Total</span>
                  <strong>{formatPrice(summary.total)}</strong>
                </div>
              </div>

              <p className="pay-login-hint">Puedes pagar sin crear cuenta. El total ya incluye el envío.</p>
              <button
                type="button"
                className="btn btn-card-pay"
                onClick={() => {
                  onClose();
                  onOpenCheckout?.(summary, "transfer");
                }}
              >
                Transferir con Deuna ({formatPrice(summary.total)})
              </button>
              <button
                type="button"
                className="btn btn-pay-secondary"
                onClick={() => {
                  onClose();
                  onOpenCheckout?.(summary, "card");
                }}
              >
                <CreditCardIcon size={18} /> Pagar con tarjeta
              </button>
              <p className="pay-note">
                {cardReady
                  ? "El cobro entra a tu cuenta de PayPhone y de ahí a tu banco. El número de tarjeta no se escribe aquí."
                  : "Para que la tarjeta se cobre y el dinero llegue a tu cuenta, falta el Token y el Store ID de PayPhone en Configuración."}
              </p>
              <button
                type="button"
                className="btn btn-wa-secondary"
                onClick={() => {
                  onClose();
                  onOpenChat?.();
                }}
              >
                <SendIcon size={18} /> Hablar con la asesora
              </button>
              <a className="pay-note" href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={14} /> O por WhatsApp {WHATSAPP_DISPLAY}
              </a>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
