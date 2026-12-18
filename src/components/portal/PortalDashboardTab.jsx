import { formatPrice } from "../../services/cartService.js";
import { formatOrderNumber, orderSlaLevel } from "../../services/orderService.js";
import {
  AlertTriangleIcon,
  BagIcon,
  ChevronDownIcon,
  CloseIcon,
  CreditCardIcon,
  DownloadIcon,
  EyeIcon,
  MoneyIcon,
  PlusIcon,
  UsersIcon,
  WhatsAppIcon,
} from "../Icons.jsx";
import { getStatusIcon, ORDER_STATUS_MAP, orderZoneLabel } from "./portalUtils.jsx";

export default function PortalDashboardTab({
  metrics,
  orders,
  storeSettings,
  stockAlertOpen,
  setStockAlertOpen,
  stockAlertHidden,
  setStockAlertHidden,
  setStockStatusFilter,
  setOrderFilter,
  goTab,
  activityView,
  setActivityView,
  activitySeries,
  activityPeriodLabel,
  isCurrentActivityPeriod,
  shiftActivity,
  setActivityCursor,
  handleOpenCreateProduct,
  exportOrdersToCSV,
  sendWhatsAppTracking,
  setSelectedOrder,
}) {
  return (
    <div className="portal-view">
      <div className="view-header">
        <div>
          <h2>Resumen Ejecutivo de Negocio</h2>
          <p>
            Estadísticas de {metrics.monthLabel}: ganancias, visitas, compras, pendientes y productos más vendidos.
          </p>
        </div>
        <div className="view-header-btns">
          <button
            type="button"
            className="btn-export-icon"
            onClick={handleOpenCreateProduct}
            title="Nuevo producto"
            aria-label="Nuevo producto"
          >
            <PlusIcon size={18} />
          </button>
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

      {(metrics.lowStockCount > 0 || metrics.outOfStockCount > 0) && !stockAlertHidden ? (
        <div className={`dash-stock-alert ${stockAlertOpen ? "is-open" : ""}`} role="status">
          <div className="dash-stock-alert-head">
            <span className="dash-stock-alert-icon" aria-hidden="true">
              <AlertTriangleIcon size={20} />
            </span>
            <div className="dash-stock-alert-copy">
              <strong>Atención: inventario bajo</strong>
              <p>
                {metrics.outOfStockCount > 0 && (
                  <>
                    <b>{metrics.outOfStockCount}</b> agotado{metrics.outOfStockCount === 1 ? "" : "s"}
                  </>
                )}
                {metrics.outOfStockCount > 0 && metrics.lowStockCount > 0 && " · "}
                {metrics.lowStockCount > 0 && (
                  <>
                    <b>{metrics.lowStockCount}</b> con 3 unidades o menos
                  </>
                )}
              </p>
            </div>
            <div className="dash-stock-alert-actions">
              <button
                type="button"
                className="dash-stock-toggle"
                aria-expanded={stockAlertOpen}
                onClick={() => setStockAlertOpen((open) => !open)}
              >
                {stockAlertOpen ? "Ocultar detalle" : "Ver alerta"}
                <ChevronDownIcon size={14} />
              </button>
              <button
                type="button"
                className="dash-stock-close"
                onClick={() => {
                  setStockAlertOpen(false);
                  setStockAlertHidden(true);
                }}
                aria-label="Cerrar alerta"
                title="Cerrar alerta"
              >
                <CloseIcon size={16} />
              </button>
            </div>
          </div>
          {stockAlertOpen && (
            <div className="dash-stock-alert-body">
              <p className="dash-stock-explain">
                Estos productos están agotados o por debajo de 3 unidades. Revisa el inventario y repon lo que falte
                para no perder ventas.
              </p>
              <ul className="dash-stock-alert-list">
                {metrics.outOfStockItems.map((p) => (
                  <li key={`out-${p.id}`}>
                    <span className="dash-stock-name">{p.name}</span>
                    {p.variant ? <em>{p.variant}</em> : null}
                    <span className="dash-stock-badge is-out">Agotado</span>
                  </li>
                ))}
                {metrics.lowStockItems.map((p) => (
                  <li key={`low-${p.id}`}>
                    <span className="dash-stock-name">{p.name}</span>
                    {p.variant ? <em>{p.variant}</em> : null}
                    <span className="dash-stock-badge is-low">{p.stock} u.</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="dash-stock-alert-btn"
                onClick={() => {
                  setStockStatusFilter(metrics.outOfStockCount > 0 ? "out_of_stock" : "low_stock");
                  goTab("catalog");
                }}
              >
                Ir al inventario
              </button>
            </div>
          )}
        </div>
      ) : metrics.lowStockCount === 0 && metrics.outOfStockCount === 0 ? (
        <div className="dash-stock-ok" role="status">
          <strong>Inventario en orden.</strong>
          <span> Ningún producto está agotado ni por debajo de 3 unidades.</span>
        </div>
      ) : null}

      <div className="kpi-grid kpi-grid-exec">
        <div className="kpi-card kpi-sales">
          <div className="kpi-icon-wrap"><MoneyIcon size={22} /></div>
          <div className="kpi-data">
            <span className="kpi-label">Ganancias del mes</span>
            <strong className="kpi-value">{formatPrice(metrics.monthlyTotal)}</strong>
            <span className="kpi-sub">{metrics.monthlyCount} pedidos cobrados</span>
          </div>
        </div>

        <div className="kpi-card kpi-visits">
          <div className="kpi-icon-wrap"><EyeIcon size={22} /></div>
          <div className="kpi-data">
            <span className="kpi-label">Visitas a la página</span>
            <strong className="kpi-value">{metrics.visitsMonth}</strong>
            <span className="kpi-sub">{metrics.visitsToday} hoy · {metrics.visitsYear} este año</span>
          </div>
        </div>

        <div className="kpi-card kpi-purchases">
          <div className="kpi-icon-wrap"><BagIcon size={22} /></div>
          <div className="kpi-data">
            <span className="kpi-label">Compras del mes</span>
            <strong className="kpi-value">{metrics.monthlyPurchases}</strong>
            <span className="kpi-sub">{metrics.monthlyUnits} unidades · {metrics.uniqueCustomers} clientes</span>
          </div>
        </div>

        <div className="kpi-card kpi-ticket">
          <div className="kpi-icon-wrap"><CreditCardIcon size={22} /></div>
          <div className="kpi-data">
            <span className="kpi-label">Ticket promedio</span>
            <strong className="kpi-value">{formatPrice(metrics.avgTicket)}</strong>
            <span className="kpi-sub">
              Conversión {metrics.conversion.toFixed(1)}% visitas → compras
            </span>
          </div>
        </div>

        <button type="button" className="kpi-card kpi-accounts" onClick={() => goTab("users")}>
          <div className="kpi-icon-wrap"><UsersIcon size={22} /></div>
          <div className="kpi-data">
            <span className="kpi-label">Cuentas registradas</span>
            <strong className="kpi-value">{metrics.accountsCount}</strong>
            <span className="kpi-sub">{metrics.staffCount} del equipo · {metrics.googleCount} con Google</span>
          </div>
        </button>

        <button
          type="button"
          className={`kpi-card kpi-stock ${metrics.lowStockCount + metrics.outOfStockCount > 0 ? "is-alert" : ""}`}
          onClick={() => {
            setStockStatusFilter(metrics.outOfStockCount > 0 ? "out_of_stock" : metrics.lowStockCount > 0 ? "low_stock" : "todos");
            goTab("catalog");
          }}
        >
          <div className="kpi-icon-wrap"><BagIcon size={22} /></div>
          <div className="kpi-data">
            <span className="kpi-label">Stock bajo / agotado</span>
            <strong className="kpi-value">{metrics.lowStockCount + metrics.outOfStockCount}</strong>
            <span className="kpi-sub">
              {metrics.outOfStockCount} agotados · {metrics.lowStockCount} con poco stock
            </span>
          </div>
        </button>
      </div>

      <div className="exec-split">
        <div className="portal-section-card">
          <div className="section-card-head">
            <h3>Pendientes y flujo de pedidos</h3>
            <button type="button" className="btn-link" onClick={() => goTab("orders")}>
              Abrir logística →
            </button>
          </div>
          <div className="pipeline-list">
            <button
              type="button"
              className="pipeline-row"
              onClick={() => {
                setOrderFilter("Pendiente de pago");
                goTab("orders");
              }}
            >
              <span className="pipeline-dot is-wait" />
              <span className="pipeline-copy">
                <strong>Pendiente de pago</strong>
                <small>Tarjeta registrada, aún no se cobra ni despacha</small>
              </span>
              <span className="pipeline-stat">
                <b>{metrics.awaitingPaymentCount}</b>
                <em>{formatPrice(metrics.awaitingPaymentAmount)}</em>
              </span>
            </button>
            <button
              type="button"
              className="pipeline-row"
              onClick={() => {
                setOrderFilter("por-despachar");
                goTab("orders");
              }}
            >
              <span className="pipeline-dot is-prep" />
              <span className="pipeline-copy">
                <strong>Por despachar</strong>
                <small>Pagados, en preparación o listos para guía</small>
              </span>
              <span className="pipeline-stat">
                <b>{metrics.pendingCount}</b>
                <em>{formatPrice(metrics.pendingAmount)}</em>
              </span>
            </button>
            <button
              type="button"
              className="pipeline-row"
              onClick={() => {
                setOrderFilter("Enviado");
                goTab("orders");
              }}
            >
              <span className="pipeline-dot is-sent" />
              <span className="pipeline-copy">
                <strong>En camino</strong>
                <small>Con guía activa de courier</small>
              </span>
              <span className="pipeline-stat">
                <b>{metrics.inTransitCount}</b>
                <em>{formatPrice(metrics.inTransitAmount)}</em>
              </span>
            </button>
            <div className="pipeline-row is-static">
              <span className="pipeline-dot is-done" />
              <span className="pipeline-copy">
                <strong>Entregados este mes</strong>
                <small>Pedidos cerrados en {metrics.monthLabel}</small>
              </span>
              <span className="pipeline-stat">
                <b>{metrics.deliveredMonthCount}</b>
                <em>{metrics.cancelledMonthCount} cancelados</em>
              </span>
            </div>
          </div>
        </div>

        <div className="portal-section-card">
          <div className="section-card-head">
            <h3>Productos más vendidos</h3>
            <button type="button" className="btn-link" onClick={() => goTab("catalog")}>
              Ver catálogo →
            </button>
          </div>
          {metrics.topProducts.length === 0 ? (
            <p className="empty-exec">Aún no hay compras para ranking de productos.</p>
          ) : (
            <ol className="bestseller-list">
              {metrics.topProducts.map((item, index) => (
                <li key={item.name}>
                  <span className="bestseller-rank">{index + 1}</span>
                  <div className="bestseller-meta">
                    <strong>{item.name}</strong>
                    <div className="bestseller-bar">
                      <span style={{ width: `${Math.max(8, (item.qty / metrics.maxTopQty) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="bestseller-qty">
                    <b>{item.qty} u.</b>
                    <small>{formatPrice(item.revenue)}</small>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="portal-section-card">
        <div className="section-card-head activity-head">
          <div>
            <h3>Actividad de la tienda</h3>
            <p className="activity-period">{activityPeriodLabel()}</p>
          </div>
          <div className="activity-tools">
            <div className="activity-tabs" role="tablist" aria-label="Periodo de la gráfica">
              {[
                ["day", "Día"],
                ["month", "Mes"],
                ["year", "Año"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activityView === id}
                  className={activityView === id ? "is-on" : undefined}
                  onClick={() => setActivityView(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="activity-nav">
              <button type="button" onClick={() => shiftActivity(-1)} aria-label="Periodo anterior">
                ‹
              </button>
              <button type="button" onClick={() => setActivityCursor(new Date())} disabled={isCurrentActivityPeriod()}>
                Hoy
              </button>
              <button type="button" onClick={() => shiftActivity(1)} disabled={isCurrentActivityPeriod()} aria-label="Periodo siguiente">
                ›
              </button>
            </div>
            <span className="week-legend">
              <i className="leg-visits" /> Visitas
              <i className="leg-orders" /> Compras
            </span>
          </div>
        </div>
        <p className="activity-summary">
          <b>{activitySeries.visitsTotal}</b> visitas · <b>{activitySeries.ordersTotal}</b> compras en este periodo
        </p>
        {activitySeries.visitsTotal === 0 && activitySeries.ordersTotal === 0 ? (
          <p className="empty-exec">Aún no hay visitas ni compras registradas en este periodo.</p>
        ) : (
          <div
            className={`week-chart is-${activityView}`}
            role="img"
            aria-label={`Visitas y compras por ${activityView === "day" ? "hora" : activityView === "year" ? "mes" : "día"}`}
          >
            {activitySeries.points.map((point) => {
              const visitH = point.visits ? Math.max(8, (point.visits / activitySeries.max) * 100) : 0;
              const orderH = point.orders ? Math.max(8, (point.orders / activitySeries.max) * 100) : 0;
              return (
                <div className="week-col" key={point.key}>
                  <div className="week-bars">
                    <span
                      className={`week-bar visits ${point.visits ? "" : "is-empty"}`}
                      style={{ height: `${visitH}%` }}
                      title={`${point.visits} visitas`}
                    />
                    <span
                      className={`week-bar orders ${point.orders ? "" : "is-empty"}`}
                      style={{ height: `${orderH}%` }}
                      title={`${point.orders} compras`}
                    />
                  </div>
                  <strong>{point.label}</strong>
                  <small>{point.sub}</small>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="shipping-control">
        <p>
          <strong>Envíos:</strong> {metrics.quitoCount} en Quito y {metrics.outsideCount} fuera de Quito.
          Fuera de Quito suma un recargo de {formatPrice(Number(storeSettings.outsideQuitoExtra ?? 2.5))} sobre el envío de Quito
          ({formatPrice(Number(storeSettings.standardShipping ?? 3.5))}). Desde {formatPrice(Number(storeSettings.freeShippingMin ?? 35))} el envío base es gratis y el recargo de fuera de Quito se mantiene.
        </p>
        <button type="button" className="warning-btn" onClick={() => goTab("settings")}>
          Ajustar costos de envío
        </button>
      </div>

      <div className="portal-section-card">
        <div className="section-card-head">
          <h3>Últimos Pedidos Realizados</h3>
          <button type="button" className="btn-link" onClick={() => goTab("orders")}>
            Ver todos los pedidos ({orders.length}) →
          </button>
        </div>

        <div className="portal-table-wrap">
          <table className="portal-table table-compact">
            <thead>
              <tr>
                <th style={{ width: "80px" }}>Orden</th>
                <th style={{ width: "85px" }}>Fecha</th>
                <th>Cliente</th>
                <th style={{ width: "70px", textAlign: "center" }}>Cant.</th>
                <th style={{ width: "80px" }}>Total</th>
                <th style={{ width: "160px" }}>Estado</th>
                <th style={{ width: "85px", textAlign: "center" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, 5).map((o) => {
                const cfg = ORDER_STATUS_MAP[o.status] || ORDER_STATUS_MAP["En preparación"];
                const sla = orderSlaLevel(o);
                return (
                  <tr key={o.id} className={sla === "danger" ? "is-sla-danger" : sla === "warn" ? "is-sla-warn" : undefined}>
                    <td>
                      <strong>#{formatOrderNumber(o.id)}</strong>
                      <span className="table-sub">{o.payment_method?.split("(")[0]}</span>
                    </td>
                    <td>{o.created_at ? new Date(o.created_at).toLocaleDateString("es-EC") : "Hoy"}</td>
                    <td>
                      <strong>{o.customer_name}</strong>
                      <span className="table-sub">{o.customer_phone}</span>
                      <span className="table-sub">{orderZoneLabel(o)}{Number(o.shipping) > 0 ? ` · envío ${formatPrice(o.shipping)}` : ""}</span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span className="clean-qty-text">{(o.items || []).length} prod.</span>
                    </td>
                    <td>
                      <strong className="text-price">{formatPrice(o.total)}</strong>
                    </td>
                    <td>
                      <span className={`status-badge ${cfg.badgeClass}`}>
                        {getStatusIcon(o.status)} {cfg.label}
                      </span>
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
                          title="Ver Detalle"
                          aria-label="Ver Detalle"
                          onClick={() => {
                            setSelectedOrder(o);
                            goTab("orders");
                          }}
                        >
                          <EyeIcon size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
