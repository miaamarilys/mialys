import { useState, useEffect } from "react";
import { formatPrice } from "../services/cartService.js";
import { createOrder } from "../services/orderService.js";
import { calculateCartSummary, whatsappLink } from "../data/products.js";
import { CARD_PAYMENT_URL } from "../config/store.js";
import { getPaymentStatus, prepareCardPayment } from "../services/paymentService.js";
import {
  CloseIcon,
  CheckIcon,
  CalendarIcon,
  MapPinIcon,
  TruckIcon,
  CreditCardIcon,
  LockIcon,
} from "./Icons.jsx";

export default function CardPaymentModal({ open, items, summary, onClose, onSuccess }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [completedOrder, setCompletedOrder] = useState(null);
  const [zone, setZone] = useState(summary?.zone || "quito");
  const [gateway, setGateway] = useState({ configured: false });

  useEffect(() => {
    if (open && summary?.zone) setZone(summary.zone);
  }, [open, summary?.zone]);

  useEffect(() => {
    if (!open) return undefined;
    getPaymentStatus().then(setGateway);
    return undefined;
  }, [open]);

  if (!open) return null;

  const finalSummary = calculateCartSummary(items, summary?.couponApplied?.code || null, zone);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !address.trim()) {
      setError("Por favor completa tu nombre, teléfono y dirección de envío.");
      return;
    }

    setError("");
    setProcessing(true);

    try {
      const newOrder = await createOrder({
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
        customerAddress: address,
        items,
        total: finalSummary.total,
        paymentMethod: gateway.configured ? "Tarjeta PayPhone (pendiente)" : "Tarjeta — pendiente de enlace seguro",
        status: "Pendiente de pago",
        shipping: finalSummary.shipping,
        shippingZone: finalSummary.zone,
        city: zone === "quito" ? "Quito" : "Fuera de Quito",
        notes: `Pago con tarjeta por ${formatPrice(finalSummary.total)}. ${
          finalSummary.couponApplied ? `Cupón: ${finalSummary.couponApplied.code}. ` : ""
        }Envío: ${finalSummary.shipping === 0 ? "Gratis" : formatPrice(finalSummary.shipping)}`,
      });

      sessionStorage.setItem("mialys_pending_pay", newOrder.id);

      if (gateway.configured) {
        const prepared = await prepareCardPayment({
          orderId: newOrder.id,
          amount: finalSummary.total,
          items,
          customer: {
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
            address: address.trim(),
            city: zone === "quito" ? "Quito" : "Fuera de Quito",
          },
        });
        if (!prepared.ok || !prepared.payWithCard) {
          setError(prepared.error || "PayPhone no pudo abrir el cobro. Revisa el token y el Store ID.");
          setProcessing(false);
          return;
        }
        window.location.assign(prepared.payWithCard);
        return;
      }

      if (CARD_PAYMENT_URL) {
        window.location.assign(CARD_PAYMENT_URL);
        return;
      }

      const lines = [
        `Hola, quiero pagar con tarjeta el pedido #${newOrder.id} por ${formatPrice(finalSummary.total)}.`,
        `Nombre: ${name.trim()}`,
        `Teléfono: ${phone.trim()}`,
        `Dirección: ${address.trim()}`,
        "Aún no está conectada la pasarela PayPhone; por favor envíenme el enlace de pago.",
      ];
      window.open(whatsappLink(lines.join("\n")), "_blank", "noopener,noreferrer");
      setCompletedOrder(newOrder);
    } catch {
      setError("No se pudo registrar el pedido. Intenta de nuevo.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="card-pay-overlay" role="dialog" aria-modal="true">
      <div className="card-pay-backdrop" onClick={onClose} />
      <div className="card-pay-modal">
        <header className="card-pay-head">
          <h3>{completedOrder ? "Pedido listo para pagar" : "Pago con tarjeta"}</h3>
          <button type="button" className="card-pay-close" onClick={onClose} aria-label="Cerrar ventana"><CloseIcon size={18} /></button>
        </header>

        {completedOrder ? (
          <div className="card-pay-success">
            <div className="success-icon"><CheckIcon size={24} /></div>
            <h4>Pedido #{completedOrder.id} registrado, {completedOrder.customer_name}</h4>
            <p className="success-desc">
              Pedido por <strong>{formatPrice(completedOrder.total)}</strong>. El enlace de pago con tarjeta llega por WhatsApp. El dinero entra en la cuenta de la tienda y tu tarjeta no se escribe en esta página.
            </p>
            <div className="success-box">
              <p><CalendarIcon size={15} /> <strong>Fecha estimada de envío:</strong> {completedOrder.shipping_date}</p>
              <p><MapPinIcon size={15} /> <strong>Dirección de entrega:</strong> {completedOrder.customer_address}</p>
              <p><TruckIcon size={15} /> <strong>Pedido:</strong> #{completedOrder.id}</p>
            </div>
            <p className="success-tip">
              El envío sale cuando el pago queda acreditado. El nombre del titular de la cuenta no se muestra aquí.
            </p>
            {CARD_PAYMENT_URL ? (
              <a className="btn btn-full" href={CARD_PAYMENT_URL} target="_blank" rel="noopener noreferrer">
                <CreditCardIcon size={18} /> Abrir pago con tarjeta
              </a>
            ) : null}
            <button type="button" className="btn btn-full" onClick={onClose}>
              Volver a la tienda
            </button>
          </div>
        ) : (
          <form className="card-pay-form" onSubmit={handleSubmit}>
            <div className="pay-summary">
              <div className="pay-summary-row">
                <span>Subtotal ({items.reduce((s, i) => s + i.qty, 0)} productos):</span>
                <span>{formatPrice(finalSummary.subtotal)}</span>
              </div>
              {finalSummary.discount > 0 && (
                <div className="pay-summary-row is-discount">
                  <span>Descuento cupón {finalSummary.couponApplied?.code ? `(${finalSummary.couponApplied.code})` : ""}:</span>
                  <span>-{formatPrice(finalSummary.discount)}</span>
                </div>
              )}
              <div className="pay-summary-row">
                <span>Envío {finalSummary.zone === "fuera" ? "fuera de Quito" : "en Quito"}:</span>
                <span>{finalSummary.shipping === 0 ? "¡GRATIS!" : formatPrice(finalSummary.shipping)}</span>
              </div>
              {finalSummary.outsideExtra > 0 && (
                <div className="pay-summary-row">
                  <span>Incluye recargo fuera de Quito:</span>
                  <span>{formatPrice(finalSummary.outsideExtra)}</span>
                </div>
              )}
              <div className="pay-summary-row is-total">
                <span>Total a pagar con tarjeta:</span>
                <strong>{formatPrice(finalSummary.total)}</strong>
              </div>
            </div>

            {error && <div className="card-pay-error">{error}</div>}

            <div className="form-section-title">1. Datos de envío</div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>Nombre y apellido *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. María Pérez"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Teléfono WhatsApp *</label>
                <input
                  type="tel"
                  required
                  placeholder="0998444418"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Correo electrónico (opcional para el recibo)</label>
              <input
                type="email"
                placeholder="cliente@ejemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Zona de envío *</label>
              <select value={zone} onChange={(e) => setZone(e.target.value)}>
                <option value="quito">Quito</option>
                <option value="fuera">Fuera de Quito (tiene recargo de envío)</option>
              </select>
            </div>

            <div className="form-group">
              <label>Dirección de entrega completa *</label>
              <input
                type="text"
                required
                placeholder="Calle principal, secundaria y número de casa / ciudad"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="form-section-title">2. Pago con tarjeta</div>
            <p className="pay-bank-lead">
              <CreditCardIcon size={16} />{" "}
              {gateway.configured
                ? "Te llevamos al formulario seguro de PayPhone (Visa, Mastercard, Diners). El cobro es real y el número de tarjeta no se escribe en Mialys."
                : "Falta conectar PayPhone (TOKEN y STORE ID en .env). Hasta entonces el pedido se registra y se coordina el enlace por WhatsApp."}
            </p>

            <div className="pay-secure-notice">
              <LockIcon size={15} /> PCI: la tarjeta se ingresa solo en PayPhone, no en esta web.
            </div>

            <button type="submit" className="btn btn-full" disabled={processing}>
              {processing
                ? "Abriendo cobro seguro..."
                : gateway.configured
                ? `Pagar ${formatPrice(finalSummary.total)} con tarjeta`
                : `Registrar y pedir enlace (${formatPrice(finalSummary.total)})`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

