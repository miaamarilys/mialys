import { useEffect, useState } from "react";
import { formatPrice } from "../../services/cartService.js";
import { formatOrderNumber, orderSlaLevel } from "../../services/orderService.js";
import {
  AlertTriangleIcon,
  CloseIcon,
  CreditCardIcon,
  DownloadIcon,
  EyeIcon,
  FilterIcon,
  PhoneIcon,
  SearchIcon,
  WhatsAppIcon,
} from "../Icons.jsx";
import {
  canCompleteOrder,
  ORDER_FILTERS,
  ORDER_STATUS_MAP,
  orderZone,
  orderZoneLabel,
  paymentTypeLabel,
} from "./portalUtils.jsx";

export default function PortalOrdersTab({
  filteredOrders,
  metrics,
  orderSearch,
  setOrderSearch,
  orderFilter,
  setOrderFilter,
  orderFiltersOpen,
  setOrderFiltersOpen,
  orderFilterWrapRef,
  exportOrdersToCSV,
  handleUpdateOrderStatus,
  sendWhatsAppTracking,
  setSelectedOrder,
}) {
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleOrders = filteredOrders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [orderSearch, orderFilter]);

  return (
    <div className="portal-view">
      <div className="view-header">
        <div>
          <h2>Gestión de Pedidos y Envíos</h2>
          <p>Pedidos numerados como factura. El estado se marca solo; avisamos si llevan 2 o 3 días sin avance.</p>
        </div>
        <div className="view-header-btns">
          <button
            type="button"
            className="btn-export-icon"
            onClick={exportOrdersToCSV}
            title="Exportar a Excel (CSV)"
            aria-label="Exportar a Excel (CSV)"
          >
            <DownloadIcon size={18} />
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-input-wrap has-filter" ref={orderFilterWrapRef}>
          <span className="search-icon"><SearchIcon size={15} /></span>
          <input
            type="text"
            placeholder="Buscar por cliente, # pedido o teléfono..."
            value={orderSearch}
            onChange={(e) => setOrderSearch(e.target.value)}
          />
          {orderSearch && (
            <button type="button" className="clear-btn" onClick={() => setOrderSearch("")} aria-label="Limpiar búsqueda">
              <CloseIcon size={12} />
            </button>
          )}
          <button
            type="button"
            className={orderFiltersOpen || orderFilter !== "todos" ? "search-filter-btn is-on" : "search-filter-btn"}
            aria-label="Filtrar pedidos"
            aria-expanded={orderFiltersOpen}
            title={ORDER_FILTERS.find(([id]) => id === orderFilter)?.[1] || "Filtrar"}
            onClick={() => setOrderFiltersOpen((open) => !open)}
          >
            <FilterIcon size={16} />
          </button>
          {orderFiltersOpen && (
            <div className="search-filter-menu" role="listbox" aria-label="Estado del pedido">
              {ORDER_FILTERS.map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  role="option"
                  aria-selected={orderFilter === st}
                  className={orderFilter === st ? "is-active" : undefined}
                  onClick={() => {
                    setOrderFilter(st);
                    setOrderFiltersOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {(metrics.slaDangerCount > 0 || metrics.slaWarnCount > 0) && (
        <div className="sla-alerts">
          {metrics.slaDangerCount > 0 && (
            <p className="sla-banner is-danger">
              <AlertTriangleIcon size={16} /> {metrics.slaDangerCount} pedido(s) llevan más de 3 días sin revisión, avance o entrega.
            </p>
          )}
          {metrics.slaWarnCount > 0 && (
            <p className="sla-banner is-warn">
              {metrics.slaWarnCount} pedido(s) llevan 2 días sin avance. Revisa hoy para no llegar a 3.
            </p>
          )}
        </div>
      )}

      <div className="portal-section-card">
        <div className="portal-table-wrap">
          <table className="portal-table table-compact">
            <thead>
              <tr>
                <th style={{ width: "90px" }}># Pedido</th>
                <th style={{ width: "85px" }}>Fecha</th>
                <th>Cliente & Contacto</th>
                <th>Dirección</th>
                <th style={{ width: "120px" }}>Tipo de pago</th>
                <th style={{ width: "70px", textAlign: "center" }}>Cant.</th>
                <th style={{ width: "85px" }}>Total</th>
                <th style={{ width: "128px" }}>Estado</th>
                <th style={{ width: "85px", textAlign: "center" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="table-empty">
                    No se encontraron pedidos con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                visibleOrders.map((o) => {
                  const sla = orderSlaLevel(o);
                  const cfg = ORDER_STATUS_MAP[o.status] || ORDER_STATUS_MAP["En preparación"];
                  return (
                    <tr key={o.id} className={sla === "danger" ? "is-sla-danger" : sla === "warn" ? "is-sla-warn" : undefined}>
                      <td>
                        <strong>#{formatOrderNumber(o.id)}</strong>
                        {sla === "danger" && <span className="sla-tag is-danger">+3 días</span>}
                        {sla === "warn" && <span className="sla-tag is-warn">+2 días</span>}
                      </td>
                      <td>{o.created_at ? new Date(o.created_at).toLocaleDateString("es-EC") : "Reciente"}</td>
                      <td>
                        <strong>{o.customer_name}</strong>
                        <span className="table-sub table-phone">
                          <PhoneIcon size={12} />
                          {o.customer_phone}
                        </span>
                      </td>
                      <td>
                        <span className="address-snippet" title={o.customer_address}>
                          {o.customer_address || "Sin dirección"}
                        </span>
                        <span className={orderZone(o) === "quito" ? "zone-mark is-quito" : "zone-mark is-fuera"}>
                          {orderZoneLabel(o)}
                        </span>
                        {Number(o.shipping) > 0 ? (
                          <span className="table-sub">envío {formatPrice(o.shipping)}</span>
                        ) : null}
                      </td>
                      <td>
                        <span className="payment-type-cell">
                          <CreditCardIcon size={13} />
                          {paymentTypeLabel(o)}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span className="clean-qty-text">{(o.items || []).length} prod.</span>
                      </td>
                      <td>
                        <strong className="text-price">{formatPrice(o.total)}</strong>
                      </td>
                      <td className="td-status">
                        <span className={`status-badge ${cfg.badgeClass}`}>{cfg.label}</span>
                        {canCompleteOrder(o) && (
                          <button
                            type="button"
                            className="btn-complete-order"
                            onClick={() => handleUpdateOrderStatus(o.id, "Entregado")}
                          >
                            Completar
                          </button>
                        )}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <div className="actions-icons-clean">
                          <button
                            type="button"
                            className="btn-icon-wa"
                            title="Enviar mensaje al chat"
                            aria-label="Enviar mensaje al chat"
                            onClick={() => sendWhatsAppTracking(o)}
                          >
                            <WhatsAppIcon size={17} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-action"
                            title="Ver detalle completo"
                            aria-label="Ver detalle"
                            onClick={() => setSelectedOrder(o)}
                          >
                            <EyeIcon size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              padding: "0.85rem 1rem",
              borderTop: "1px solid rgba(0,0,0,0.07)",
              fontSize: "0.85rem",
            }}
          >
            <span>
              Mostrando {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredOrders.length)} de{" "}
              <strong>{filteredOrders.length}</strong> pedidos
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <button
                type="button"
                className="btn-action-outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Anterior
              </button>
              <span>
                Página <strong>{safePage}</strong> / {totalPages}
              </span>
              <button
                type="button"
                className="btn-action-outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Siguiente →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
