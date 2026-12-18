import { staffRoleLabel } from "../../services/customerAuth.js";
import { PencilIcon, SearchIcon, TrashIcon } from "../Icons.jsx";

export default function PortalAccountsTab({
  filteredAccounts,
  accountSearch,
  setAccountSearch,
  operator,
  operatorIsSuper,
  accountBusyId,
  openEditAccount,
  setAccountToDelete,
}) {
  return (
    <div className="portal-view">
      <div className="view-header">
        <div>
          <h2>Cuentas, clientes y roles</h2>
          <p>
            Aquí ves quién se registró en la tienda. La super administradora puede subir o bajar el acceso al portal.
          </p>
        </div>
      </div>
      <div className="filter-bar">
        <div className="search-input-wrap">
          <span className="search-icon"><SearchIcon size={15} /></span>
          <input
            type="text"
            placeholder="Buscar por nombre, correo, teléfono o rol..."
            value={accountSearch}
            onChange={(e) => setAccountSearch(e.target.value)}
          />
        </div>
        <span className="clean-qty-text">{filteredAccounts.length} cuenta(s)</span>
      </div>
      <div className="portal-section-card">
        <div className="portal-table-wrap">
          <table className="portal-table table-compact">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Teléfono</th>
                <th>Origen</th>
                <th>Rol</th>
                <th>Alta</th>
                {operatorIsSuper && <th style={{ width: "90px", textAlign: "center" }}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={operatorIsSuper ? 7 : 6} className="table-empty">
                    Aún no hay cuentas registradas, o no coinciden con la búsqueda.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <span className="account-name-cell">
                        <span className={user.picture ? "contact-avatar-sm has-photo" : "contact-avatar-sm"}>
                          {user.picture ? (
                            <img src={user.picture} alt="" referrerPolicy="no-referrer" />
                          ) : (
                            (user.name || "C").split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()
                          )}
                        </span>
                        <strong>{user.name}</strong>
                      </span>
                    </td>
                    <td>{user.email || "—"}</td>
                    <td>{user.phone || "—"}</td>
                    <td>{user.googleId ? "Google" : "Teléfono / correo"}</td>
                    <td>
                      <span className={`source-pill ${user.role === "super_admin" ? "is-super" : user.role === "admin" ? "is-admin" : "is-account"}`}>
                        {staffRoleLabel(user)}
                      </span>
                    </td>
                    <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString("es-EC") : "—"}</td>
                    {operatorIsSuper && (
                      <td style={{ textAlign: "center" }}>
                        <div className="actions-icons-clean">
                          <button
                            type="button"
                            className="btn-icon-action"
                            title="Editar cuenta"
                            aria-label="Editar"
                            disabled={accountBusyId === user.id}
                            onClick={() => openEditAccount(user)}
                          >
                            <PencilIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-action"
                            title="Eliminar cuenta"
                            aria-label="Eliminar"
                            disabled={accountBusyId === user.id || user.email === operator?.email}
                            onClick={() => setAccountToDelete(user)}
                          >
                            <TrashIcon size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
