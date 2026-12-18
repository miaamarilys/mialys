import { formatPrice } from "../../services/cartService.js";
import { formatOrderNumber, orderSlaLevel } from "../../services/orderService.js";
import { CloseIcon, PackageIcon, UserIcon, WhatsAppIcon } from "../Icons.jsx";
import {
  canCompleteOrder,
  ORDER_STATUS_MAP,
  orderZone,
  orderZoneLabel,
  paymentTypeLabel,
} from "./portalUtils.jsx";

export default function PortalOrderDrawer({
  selectedOrder,
  onClose,
  handleUpdateOrderStatus,
  sendWhatsAppTracking,
}) {
  if (!selectedOrder) return null;

  const statusCfg = ORDER_STATUS_MAP[selectedOrder.status] || ORDER_STATUS_MAP["En preparación"];
  const sla = orderSlaLevel(selectedOrder);

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <span className="drawer-tag">Detalle de la orden</span>
            <h3>Pedido #{formatOrderNumber(selectedOrder.id)}</h3>
            <div className="drawer-header-status">
              <span className={`status-badge ${statusCfg.badgeClass}`}>{statusCfg.label}</span>
              {canCompleteOrder(selectedOrder) && (
                <button
                  type="button"
                  className="btn-complete-order"
                  onClick={() => handleUpdateOrderStatus(selectedOrder.id, "Entregado")}
                >
                  Completar
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Cerrar detalle"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="drawer-box">
            <h4 className="drawer-box-title"><UserIcon size={16} /> Datos del Cliente</h4>
            <div className="data-grid-2">
              <div>
                <span className="data-lbl">Nombre:</span>
                <strong>{selectedOrder.customer_name}</strong>
              </div>
              <div>
                <span className="data-lbl">Teléfono:</span>
                <strong>{selectedOrder.customer_phone}</strong>
              </div>
              <div>
                <span className="data-lbl">Email:</span>
                <span>{selectedOrder.customer_email || "No registrado"}</span>
              </div>
              <div>
                <span className="data-lbl">Tipo de pago:</span>
                <span>{paymentTypeLabel(selectedOrder)}</span>
              </div>
            </div>
            <div className="data-address">
              <span className="data-lbl">Dirección de Entrega:</span>
              <strong>{selectedOrder.customer_address || "Sin dirección registrada"}</strong>
            </div>
            <div className="data-address">
              <span className="data-lbl">Zona de envío:</span>
              <span className={orderZone(selectedOrder) === "quito" ? "zone-mark is-quito" : "zone-mark is-fuera"}>
                {orderZoneLabel(selectedOrder)}
              </span>
              {orderZone(selectedOrder) === "fuera" ? " · incluye recargo" : ""}
              {Number(selectedOrder.shipping) > 0 ? ` · ${formatPrice(selectedOrder.shipping)}` : ""}
            </div>
            {selectedOrder.receipt_url && (
              <div className="data-address" style={{ marginTop: "0.75rem" }}>
                <span className="data-lbl">Comprobante Deuna subido por el cliente:</span>
                <div style={{ marginTop: "0.35rem" }}>
                  <a href={selectedOrder.receipt_url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={selectedOrder.receipt_url}
                      alt={`Comprobante del pedido #${formatOrderNumber(selectedOrder.id)}`}
                      style={{ maxWidth: "100%", maxHeight: "220px", borderRadius: "8px", border: "1px solid rgba(0,0,0,0.12)" }}
                    />
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="drawer-box">
            <h4 className="drawer-box-title"><PackageIcon size={16} /> Productos de la Orden</h4>
            <div className="drawer-items-list">
              {(selectedOrder.items || []).map((it, idx) => (
                <div key={idx} className="drawer-item-row">
                  <div className="drawer-item-info">
                    <strong>{it.name}</strong>
                    <span className="table-sub">
                      Cantidad: x{it.qty} • {formatPrice(it.price)} c/u
                    </span>
                  </div>
                  <div className="drawer-item-total">
                    {formatPrice((it.price || 0) * (it.qty || 1))}
                  </div>
                </div>
              ))}
            </div>

            <div className="drawer-order-total">
              <span>{selectedOrder.status === "Pendiente de pago" ? "Total por cobrar:" : "Total del pedido:"}</span>
              <strong>{formatPrice(selectedOrder.total)}</strong>
            </div>
          </div>

          {sla !== "ok" && (
            <div className={`sla-banner ${sla === "danger" ? "is-danger" : "is-warn"}`}>
              Este pedido lleva {sla === "danger" ? "más de 3 días" : "2 días"} sin avance.
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <button
            type="button"
            className="btn-action-primary w-full"
            onClick={() => sendWhatsAppTracking(selectedOrder)}
          >
            <WhatsAppIcon size={16} /> Avisar al cliente por chat
          </button>
        </div>
      </div>
    </div>
  );
}
