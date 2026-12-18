import { useEffect, useState } from "react";
import {
  isStaffUser,
  loginCustomer,
  logoutCustomer,
  needsPhoneSetup,
  registerCustomer,
  updateProfile,
} from "../services/customerAuth.js";
import { formatOrderNumber, getMyOrders } from "../services/orderService.js";
import { formatPrice } from "../services/cartService.js";
import { CloseIcon } from "./Icons.jsx";
import GoogleSignIn from "./GoogleSignIn.jsx";
import CompleteGooglePhone from "./CompleteGooglePhone.jsx";

export default function CustomerAuthModal({ open, customer, onClose, onOpenPortal }) {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    login: "",
    password: "",
  });

  useEffect(() => {
    if (!open || !customer) return;
    let active = true;
    setLoadingOrders(true);
    getMyOrders()
      .then((rows) => {
        if (active) setMyOrders(rows || []);
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [open, customer]);

  if (!open) return null;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result =
      mode === "register"
        ? await registerCustomer({
            name: form.name,
            phone: form.phone,
            email: form.email,
            password: form.password,
          })
        : await loginCustomer({ login: form.login, password: form.password });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onClose();
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await updateProfile({
      name: form.name.trim() || customer.name,
      phone: form.phone.trim(),
      email: form.email.trim(),
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(false);
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="customer-auth-card" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "90vh", overflowY: "auto" }}>
        <button type="button" className="customer-auth-close" onClick={onClose} aria-label="Cerrar">
          <CloseIcon size={18} />
        </button>
        {customer ? (
          <>
            <h2>Tu cuenta</h2>
            {customer.picture ? (
              <img className="customer-auth-photo" src={customer.picture} alt="" referrerPolicy="no-referrer" />
            ) : null}
            <p>Sesión iniciada como <strong>{customer.name}</strong>.</p>
            <p className="customer-auth-meta">{customer.email || "Sin correo"}</p>
            <p className="customer-auth-meta">{customer.phone || "Sin teléfono"}</p>
            {error && <p className="customer-auth-error">{error}</p>}
            {needsPhoneSetup(customer) && (
              <CompleteGooglePhone user={customer} onDone={() => setError("")} onError={setError} />
            )}
            {editing ? (
              <form className="auth-page-form" onSubmit={handleSaveProfile}>
                <label>
                  Nombre
                  <input required value={form.name} onChange={(e) => update("name", e.target.value)} />
                </label>
                <label>
                  Teléfono
                  <input value={form.phone} onChange={(e) => update("phone", e.target.value)} />
                </label>
                <label>
                  Correo
                  <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} />
                </label>
                <button type="submit" className="btn-action-primary w-full" disabled={loading}>
                  {loading ? "Guardando…" : "Guardar"}
                </button>
                <button type="button" className="btn-action-outline w-full" onClick={() => setEditing(false)}>
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="btn-action-primary"
                onClick={() => {
                  setForm({
                    ...form,
                    name: customer.name || "",
                    phone: customer.phone || "",
                    email: customer.email || "",
                  });
                  setEditing(true);
                }}
              >
                Editar datos
              </button>
            )}

            <div style={{ marginTop: "1.1rem", borderTop: "1px solid rgba(0,0,0,0.08)", paddingTop: "0.9rem", textAlign: "left" }}>
              <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.5rem" }}>Mis pedidos</h3>
              {loadingOrders ? (
                <p className="customer-auth-meta">Cargando tus pedidos…</p>
              ) : myOrders.length === 0 ? (
                <p className="customer-auth-meta">Aún no tienes pedidos registrados con esta cuenta.</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.55rem" }}>
                  {myOrders.slice(0, 8).map((order) => (
                    <li
                      key={order.id}
                      style={{
                        border: "1px solid rgba(0,0,0,0.08)",
                        borderRadius: "10px",
                        padding: "0.6rem 0.75rem",
                        fontSize: "0.85rem",
                        background: "rgba(255,255,255,0.6)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", fontWeight: 600 }}>
                        <span>Pedido #{formatOrderNumber(order.id)}</span>
                        <span>{formatPrice(order.total)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", marginTop: "0.2rem", opacity: 0.85 }}>
                        <span>{order.status || "Pendiente"}</span>
                        <span>{order.created_at ? new Date(order.created_at).toLocaleDateString("es-EC") : ""}</span>
                      </div>
                      {order.tracking_number ? (
                        <div style={{ marginTop: "0.25rem", fontSize: "0.8rem" }}>
                          Guía{order.carrier ? ` (${order.carrier})` : ""}: <strong>{order.tracking_number}</strong>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {isStaffUser(customer) && (
              <button
                type="button"
                className="btn-action-primary"
                style={{ marginTop: "0.75rem" }}
                onClick={() => {
                  onClose();
                  onOpenPortal?.();
                }}
              >
                Abrir portal empresarial
              </button>
            )}
            <button
              type="button"
              className="btn-action-outline"
              style={{ marginTop: "0.5rem" }}
              onClick={() => {
                logoutCustomer();
                setEditing(false);
                onClose();
              }}
            >
              Cerrar sesión
            </button>
          </>
        ) : (
          <>
            <h2>{mode === "login" ? "Iniciar sesión" : "Crear cuenta"}</h2>
            <p>
              Cada cliente entra con su usuario. Así el chat y tus pedidos se sincronizan en cualquier dispositivo.
            </p>
            <div className="customer-auth-tabs">
              <button type="button" className={mode === "login" ? "is-on" : undefined} onClick={() => setMode("login")}>
                Entrar
              </button>
              <button type="button" className={mode === "register" ? "is-on" : undefined} onClick={() => setMode("register")}>
                Registrarme
              </button>
            </div>
            <GoogleSignIn
              onSuccess={(user) => {
                if (!needsPhoneSetup(user)) onClose();
              }}
              onError={setError}
            />
            <div className="auth-divider"><span>o con teléfono</span></div>
            <form onSubmit={handleSubmit}>
              {mode === "register" ? (
                <>
                  <label>
                    Nombre
                    <input required value={form.name} onChange={(e) => update("name", e.target.value)} />
                  </label>
                  <label>
                    Teléfono
                    <input required value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="0998444418" />
                  </label>
                  <label>
                    Correo (opcional)
                    <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} />
                  </label>
                </>
              ) : (
                <label>
                  Teléfono o correo
                  <input required value={form.login} onChange={(e) => update("login", e.target.value)} />
                </label>
              )}
              <label>
                Contraseña
                <input
                  required
                  type="password"
                  minLength={mode === "register" ? 8 : 4}
                  placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </label>
              {error && <p className="customer-auth-error">{error}</p>}
              <button type="submit" className="btn-action-primary w-full" disabled={loading}>
                {loading ? "Espera…" : mode === "login" ? "Entrar" : "Crear cuenta"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
