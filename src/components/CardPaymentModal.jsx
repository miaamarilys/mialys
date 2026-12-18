import { useState, useEffect } from "react";
import { formatPrice } from "../services/cartService.js";
import { createOrder, uploadOrderReceipt } from "../services/orderService.js";
import { calculateCartSummary, whatsappLink } from "../data/products.js";
import { TRANSFER_QR, TRANSFER_URL } from "../config/store.js";
import { getPaymentStatus, prepareCardPayment } from "../services/paymentService.js";
import {
  CloseIcon,
  CheckIcon,
  MapPinIcon,
  TruckIcon,
  CreditCardIcon,
  LockIcon,
  WhatsAppIcon,
} from "./Icons.jsx";

export default function CardPaymentModal({
  open,
  items,
  summary,
  customer,
  initialMethod = "transfer",
  onClose,
  onSuccess,
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [taxId, setTaxId] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [completedOrder, setCompletedOrder] = useState(null);
  const [zone, setZone] = useState(summary?.zone || "quito");
  const [gateway, setGateway] = useState({ configured: false });
  const [payMethod, setPayMethod] = useState(initialMethod === "card" ? "card" : "transfer");
  const [cardPayUrl, setCardPayUrl] = useState("");
  const [cardOrderId, setCardOrderId] = useState("");
  const [receiptState, setReceiptState] = useState({ uploading: false, uploaded: false, preview: "", error: "" });

  useEffect(() => {
    if (!open) {
      setCompletedOrder(null);
      setError("");
      setProcessing(false);
      setCardPayUrl("");
      setCardOrderId("");
      setReceiptState({ uploading: false, uploaded: false, preview: "", error: "" });
      return;
    }
    if (summary?.zone) setZone(summary.zone);
    if (customer) {
      setName(customer.name || "");
      setPhone(customer.phone || "");
      setEmail(customer.email || "");
    }
    setPayMethod(initialMethod === "card" ? "card" : "transfer");
  }, [open, summary?.zone, customer, initialMethod]);

  useEffect(() => {
    if (!open) return undefined;
    getPaymentStatus().then(setGateway);
    return undefined;
  }, [open, initialMethod]);

  if (!open) return null;

  const finalSummary = calculateCartSummary(items, summary?.couponApplied?.code || null, zone);
  const cardReady = Boolean(gateway.configured);
  const isTransfer = payMethod === "transfer";

  function compressReceiptImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("El archivo no es una imagen válida."));
        img.onload = () => {
          const maxSide = 900;
          const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleReceiptUpload(event) {
    const file = event.target.files?.[0];
    if (!file || !completedOrder) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setReceiptState({ uploading: false, uploaded: false, preview: "", error: "Usa una foto JPG, PNG o WebP." });
      return;
    }
    setReceiptState({ uploading: true, uploaded: false, preview: "", error: "" });
    try {
      const compressed = await compressReceiptImage(file);
      const result = await uploadOrderReceipt(completedOrder.id, {
        phone: completedOrder.customer_phone,
        receiptUrl: compressed,
      });
      if (!result.ok) {
        setReceiptState({ uploading: false, uploaded: false, preview: "", error: result.error });
        return;
      }
      setReceiptState({ uploading: false, uploaded: true, preview: compressed, error: "" });
    } catch (err) {
      setReceiptState({ uploading: false, uploaded: false, preview: "", error: err.message || "Error al subir el comprobante." });
    }
  }

  function receiptWhatsApp(order) {
    return whatsappLink(
      [
        `Hola, ya transferí el pedido #${order.id} por ${formatPrice(order.total)} con Deuna.`,
        `Nombre: ${order.customer_name}`,
        `Dirección: ${order.customer_address}`,
        "Adjunto la foto del comprobante.",
      ].join("\n")
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Escribe tu nombre y apellido.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 9) {
      setError("Escribe un teléfono de WhatsApp válido, de al menos 9 dígitos.");
      return;
    }
    if (address.trim().length < 8) {
      setError("Escribe la dirección completa de entrega (calle, número y ciudad).");
      return;
    }
    const taxDigits = taxId.replace(/\D/g, "");
    if (taxDigits && taxDigits.length !== 10 && taxDigits.length !== 13) {
      setError("La cédula tiene 10 dígitos y el RUC 13. Déjalo vacío si no necesitas factura.");
      return;
    }

    setError("");
    setProcessing(true);

    const couponNote = finalSummary.couponApplied ? `Cupón: ${finalSummary.couponApplied.code}. ` : "";
    const shipNote = `Envío: ${finalSummary.shipping === 0 ? "Gratis" : formatPrice(finalSummary.shipping)}.`;
    const taxNote = taxDigits ? ` Factura: ${taxDigits}.` : "";

    try {
      if (!isTransfer) {
        if (!cardReady) {
          setError("Falta conectar PayPhone. En el portal, Configuración, pega Token y Store ID (ambiente Pruebas) y vuelve a intentar.");
          setProcessing(false);
          return;
        }
        const newOrder = await createOrder({
          customerName: name,
          customerPhone: phone,
          customerEmail: email,
          customerAddress: address,
          customerTaxId: taxDigits,
          items,
          total: finalSummary.total,
          couponCode: finalSummary.couponApplied?.code || "",
          paymentMethod: "Tarjeta PayPhone (pendiente)",
          status: "Pendiente de pago",
          shipping: finalSummary.shipping,
          shippingZone: finalSummary.zone,
          city: zone === "quito" ? "Quito" : "Fuera de Quito",
          notes: `Pago con tarjeta por ${formatPrice(finalSummary.total)}. ${couponNote}${shipNote}${taxNote}`,
        });

        sessionStorage.setItem("mialys_pending_pay", newOrder.id);
        const prepared = await prepareCardPayment({
          orderId: newOrder.id,
          amount: newOrder.total ?? finalSummary.total,
          couponCode: finalSummary.couponApplied?.code || "",
          shippingZone: finalSummary.zone,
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
          setError(prepared.error || "PayPhone no pudo abrir el cobro. Puedes pagar por transferencia Deuna.");
          setPayMethod("transfer");
          setProcessing(false);
          return;
        }
        setCardOrderId(newOrder.id);
        setCardPayUrl(prepared.payWithCard);
        setProcessing(false);
        return;
      }

      const newOrder = await createOrder({
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
        customerAddress: address,
        customerTaxId: taxDigits,
        items,
        total: finalSummary.total,
        couponCode: finalSummary.couponApplied?.code || "",
        paymentMethod: "Transferencia Deuna",
        status: "Pendiente de comprobante",
        shipping: finalSummary.shipping,
        shippingZone: finalSummary.zone,
        city: zone === "quito" ? "Quito" : "Fuera de Quito",
        notes: `Transferencia Deuna por ${formatPrice(finalSummary.total)}. ${couponNote}${shipNote}${taxNote} Enlace: ${TRANSFER_URL}`,
      });

      setCompletedOrder(newOrder);
      onSuccess?.(newOrder);
    } catch {
      setError("No se pudo registrar el pedido. Intenta de nuevo.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="card-pay-overlay" role="dialog" aria-modal="true">
      <div className="card-pay-backdrop" onClick={onClose} />
      <div className={cardPayUrl ? "card-pay-modal is-card-form" : "card-pay-modal"}>
        <header className="card-pay-head">
          <h3>
            {completedOrder
              ? "Pedido registrado"
              : cardPayUrl
              ? "Paga con tu tarjeta"
              : "Cómo quieres pagar"}
          </h3>
          <button type="button" className="card-pay-close" onClick={onClose} aria-label="Cerrar ventana">
            <CloseIcon size={18} />
          </button>
        </header>

        {cardPayUrl ? (
          <div className="card-pay-hosted">
            <p className="pay-bank-lead">
              <LockIcon size={15} /> Escribe el número, la fecha y el CVV en este formulario seguro de PayPhone.
              Mialys no ve, no envía y no guarda esos datos. Pedido #{cardOrderId} · {formatPrice(finalSummary.total)}.
            </p>
            <iframe
              className="payphone-card-frame"
              title="Formulario seguro de tarjeta PayPhone"
              src={cardPayUrl}
              allow="payment *"
            />
            <a className="btn btn-full" href={cardPayUrl}>
              Si no carga, abre el formulario de tarjeta
            </a>
            <button
              type="button"
              className="btn btn-pay-secondary"
              onClick={() => {
                setCardPayUrl("");
                setCardOrderId("");
              }}
            >
              Volver
            </button>
          </div>
        ) : completedOrder ? (
          <div className="card-pay-success">
            <div className="success-icon"><CheckIcon size={24} /></div>
            <h4>Pedido #{completedOrder.id} listo, {completedOrder.customer_name}</h4>
            <p className="success-desc">
              Total <strong>{formatPrice(completedOrder.total)}</strong>. Transfiere ese valor con Deuna y envía la foto del comprobante. El envío sale cuando el pago queda acreditado.
            </p>
            <div className="checkout-deuna">
              <img className="checkout-deuna-qr" src={TRANSFER_QR} alt="Código Deuna para transferir" />
              <a className="btn btn-full" href={TRANSFER_URL} target="_blank" rel="noopener noreferrer">
                Abrir Deuna y transferir {formatPrice(completedOrder.total)}
              </a>
            </div>
            <div className="success-box">
              <p><MapPinIcon size={15} /> <strong>Entrega:</strong> {completedOrder.customer_address}</p>
              <p><TruckIcon size={15} /> <strong>Pedido:</strong> #{completedOrder.id}</p>
            </div>
            <div
              style={{
                margin: "0.75rem 0",
                padding: "0.75rem",
                borderRadius: "10px",
                border: "1px dashed #b85c6f",
                background: "#fdf7f8",
                textAlign: "center",
              }}
            >
              <p style={{ margin: "0 0 0.45rem", fontSize: "0.86rem", fontWeight: 600 }}>
                {receiptState.uploaded ? "✓ Comprobante recibido en el portal" : "Sube tu comprobante aquí (opcional)"}
              </p>
              {receiptState.preview ? (
                <img
                  src={receiptState.preview}
                  alt="Vista previa del comprobante"
                  style={{ maxHeight: "150px", borderRadius: "8px", marginBottom: "0.5rem", objectFit: "contain" }}
                />
              ) : null}
              {!receiptState.uploaded && (
                <label className="btn btn-pay-secondary" style={{ display: "inline-block", cursor: "pointer" }}>
                  {receiptState.uploading ? "Subiendo comprobante…" : "Elegir foto del comprobante"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={receiptState.uploading}
                    onChange={handleReceiptUpload}
                    style={{ display: "none" }}
                  />
                </label>
              )}
              {receiptState.error ? (
                <p style={{ color: "#b91c1c", fontSize: "0.8rem", margin: "0.4rem 0 0" }}>{receiptState.error}</p>
              ) : null}
            </div>
            <a className="btn btn-wa-secondary" href={receiptWhatsApp(completedOrder)} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={18} /> O enviar comprobante por WhatsApp
            </a>
            <button type="button" className="btn btn-full" onClick={onClose}>
              Volver a la tienda
            </button>
          </div>
        ) : (
          <form className="card-pay-form" noValidate onSubmit={handleSubmit}>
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
                <span>
                  Envío a {finalSummary.zone === "fuera" ? "fuera de Quito" : "Quito"}
                  {finalSummary.shipping === 0 ? ` (gratis desde ${formatPrice(finalSummary.freeMin)})` : ""}:
                </span>
                <span>{finalSummary.shipping === 0 ? "Gratis" : formatPrice(finalSummary.shipping)}</span>
              </div>
              <div className="pay-summary-row is-total">
                <span>Total a pagar:</span>
                <strong>{formatPrice(finalSummary.total)}</strong>
              </div>
            </div>

            {error && <div className="card-pay-error">{error}</div>}

            <div className="form-section-title">1. Cómo pagar</div>
            <div className="checkout-methods" role="radiogroup" aria-label="Forma de pago">
              <button
                type="button"
                role="radio"
                aria-checked={isTransfer}
                className={isTransfer ? "checkout-method is-on" : "checkout-method"}
                onClick={() => setPayMethod("transfer")}
              >
                Transferencia Deuna
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!isTransfer}
                className={!isTransfer ? "checkout-method is-on" : "checkout-method"}
                onClick={() => setPayMethod("card")}
              >
                Tarjeta
              </button>
            </div>
            {isTransfer ? (
              <p className="pay-bank-lead">
                <LockIcon size={15} /> Transfieres el total con Deuna. El pedido queda anotado y envías el comprobante.
              </p>
            ) : (
              <div className="card-fields-block">
                <p className="form-section-title">Datos de la tarjeta</p>
                <ul className="card-fields-list">
                  <li>Número de la tarjeta</li>
                  <li>Fecha de vencimiento</li>
                  <li>Clave (CVV)</li>
                </ul>
                <p className="pay-bank-lead">
                  <LockIcon size={15} /> Esos tres datos se escriben en el formulario de PayPhone, no en esta página. Así el banco descuenta la tarjeta y el dinero entra a tu cuenta de PayPhone.
                  {cardReady
                    ? " Al pulsar Pagar se abre ese formulario."
                    : " Hoy no se abre porque falta el Token y el Store ID de PayPhone en Configuración del portal."}
                </p>
              </div>
            )}

            {isTransfer && (
              <div className="checkout-deuna is-form">
                <img className="checkout-deuna-qr" src={TRANSFER_QR} alt="Código Deuna para transferir" />
                <p>Transfiere {formatPrice(finalSummary.total)} y luego envía el comprobante.</p>
              </div>
            )}

            <p className="pay-login-hint">No hace falta cuenta. Nombre, WhatsApp y dirección bastan para el pedido.</p>
            <div className="form-section-title">2. Datos de envío</div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>Nombre y apellido *</label>
                <input
                  type="text"
                  placeholder="Ej. María Pérez"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
              <div className="form-group">
                <label>Teléfono WhatsApp *</label>
                <input
                  type="tel"
                  placeholder="0998444418"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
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
              <label>Cédula o RUC (opcional, para factura)</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="10 dígitos cédula o 13 RUC"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="form-group">
              <label>Dirección de entrega completa *</label>
              <input
                type="text"
                placeholder="Calle principal, secundaria y número de casa / ciudad"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                autoComplete="street-address"
              />
            </div>

            <button type="submit" className="btn btn-full" disabled={processing}>
              {processing
                ? "Registrando pedido..."
                : isTransfer
                ? `Registrar y transferir ${formatPrice(finalSummary.total)}`
                : `Pagar ${formatPrice(finalSummary.total)} con tarjeta`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
