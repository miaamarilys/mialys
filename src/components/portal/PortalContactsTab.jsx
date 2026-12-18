import { formatPrice } from "../../services/cartService.js";
import {
  CloseIcon,
  DownloadIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  WhatsAppIcon,
} from "../Icons.jsx";

export default function PortalContactsTab({
  filteredContacts,
  contactSearch,
  setContactSearch,
  contactSourceFilter,
  setContactSourceFilter,
  operator,
  operatorIsSuper,
  accounts,
  setEditingContact,
  setContactForm,
  setShowContactModal,
  exportContactsToCSV,
  openContactOrders,
  openWhatsAppContact,
  openEditContact,
  setAccountToDelete,
  handleDeleteCustomContact,
}) {
  return (
    <div className="portal-view">
      <div className="view-header">
        <div>
          <h2>Directorio de Contactos</h2>
          <p>Clientes con cuenta, compradores de pedidos y contactos que agregas a mano, listos para WhatsApp o llamada.</p>
        </div>
        <div className="view-header-btns">
          <button
            type="button"
            className="btn-export-icon"
            title="Nuevo contacto"
            aria-label="Nuevo contacto"
            onClick={() => {
              setEditingContact(null);
              setContactForm({ name: "", phone: "", email: "", city: "", address: "", notes: "" });
              setShowContactModal(true);
            }}
          >
            <PlusIcon size={18} />
          </button>
          <button
            type="button"
            className="btn-export-icon"
            onClick={exportContactsToCSV}
            title="Exportar contactos a Excel (CSV)"
            aria-label="Exportar contactos a Excel (CSV)"
          >
            <DownloadIcon size={18} />
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-input-wrap">
          <span className="search-icon"><SearchIcon size={15} /></span>
          <input
            type="text"
            placeholder="Buscar por nombre, teléfono, correo o dirección..."
            value={contactSearch}
            onChange={(e) => setContactSearch(e.target.value)}
          />
          {contactSearch && (
            <button type="button" className="clear-btn" onClick={() => setContactSearch("")} aria-label="Limpiar búsqueda">
              <CloseIcon size={12} />
            </button>
          )}
        </div>
        <div className="contact-source-filters">
          {[
            ["todos", "Todos"],
            ["registrado", "Con cuenta"],
            ["pedido", "Con pedidos"],
            ["manual", "Manuales"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={contactSourceFilter === id ? "is-on" : undefined}
              onClick={() => setContactSourceFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="clean-qty-text">{filteredContacts.length} contacto(s) en lista</span>
      </div>

      <div className="portal-section-card">
        <div className="portal-table-wrap">
          <table className="portal-table table-compact">
            <thead>
              <tr>
                <th style={{ width: "42px" }}></th>
                <th>Nombre del Contacto</th>
                <th style={{ width: "155px" }}>Teléfono / WhatsApp</th>
                <th>Correo Electrónico</th>
                <th>Dirección</th>
                <th style={{ width: "120px", textAlign: "center" }}>Historial</th>
                <th style={{ width: "85px", textAlign: "center" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No se encontraron contactos registrados.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((c) => {
                  const initials = (c.name || "C")
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();

                  return (
                    <tr key={c.id}>
                      <td style={{ textAlign: "center" }}>
                        <div className={c.picture ? "contact-avatar-sm has-photo" : "contact-avatar-sm"}>
                          {c.picture ? (
                            <img src={c.picture} alt="" referrerPolicy="no-referrer" />
                          ) : (
                            initials
                          )}
                        </div>
                      </td>
                      <td>
                        <strong className="contact-name">{c.name}</strong>
                        <div className="contact-source-row">
                          {c.isRegistered && <span className="source-pill is-account">Cuenta</span>}
                          {c.ordersCount > 0 && <span className="source-pill is-order">Pedidos</span>}
                          {c.isCustom && <span className="source-pill is-manual">Manual</span>}
                          {c.role === "super_admin" && <span className="source-pill is-super">Super admin</span>}
                          {c.role === "admin" && <span className="source-pill is-admin">Admin</span>}
                        </div>
                        {c.notes && <div className="contact-notes">{c.notes}</div>}
                      </td>
                      <td>
                        <strong className="contact-phone-val">{c.phone}</strong>
                      </td>
                      <td className="text-muted-clean">{c.email}</td>
                      <td>
                        <span className="address-snippet" title={c.address}>
                          {c.address}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button type="button" className="contact-history-stat is-link" onClick={() => openContactOrders(c)}>
                          <strong>{c.ordersCount} {c.ordersCount === 1 ? "pedido" : "pedidos"}</strong>
                          {c.totalSpent > 0 && <span>{formatPrice(c.totalSpent)}</span>}
                        </button>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <div className="actions-icons-clean">
                          <button
                            type="button"
                            className="btn-icon-wa"
                            title="Abrir chat"
                            aria-label="Abrir chat"
                            onClick={() => openWhatsAppContact(c)}
                          >
                            <WhatsAppIcon size={17} />
                          </button>
                          {c.phone && c.phone !== "Sin teléfono" && (
                            <a
                              href={`tel:${c.phone.replace(/\s+/g, "")}`}
                              className="btn-icon-action"
                              title="Llamar al contacto"
                              aria-label="Llamar"
                            >
                              <PhoneIcon size={15} />
                            </a>
                          )}
                          {operatorIsSuper && (
                            <button
                              type="button"
                              className="btn-icon-action"
                              title="Editar"
                              aria-label="Editar"
                              onClick={() => openEditContact(c)}
                            >
                              <PencilIcon size={14} />
                            </button>
                          )}
                          {(c.isCustom || (operatorIsSuper && c.isRegistered && c.email !== operator?.email)) && (
                            <button
                              type="button"
                              className="btn-icon-action"
                              title="Eliminar"
                              aria-label="Eliminar"
                              onClick={() => {
                                if (c.isRegistered) setAccountToDelete(accounts.find((u) => u.id === c.id) || c);
                                else handleDeleteCustomContact(c);
                              }}
                            >
                              <TrashIcon size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
