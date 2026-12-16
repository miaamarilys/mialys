import { useState } from "react";
import { isStaffUser, loginCustomer, logoutCustomer, needsPhoneSetup, registerCustomer, setCustomer } from "../services/customerAuth.js";
import { CloseIcon } from "./Icons.jsx";
import GoogleSignIn from "./GoogleSignIn.jsx";
import CompleteGooglePhone from "./CompleteGooglePhone.jsx";

export default function CustomerAuthModal({ open, customer, onClose, onOpenPortal }) {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    login: "",
    password: "",
  });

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

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="customer-auth-card" onClick={(e) => e.stopPropagation()}>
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
            {needsPhoneSetup(customer) && (
              <CompleteGooglePhone user={customer} onDone={() => setError("")} onError={setError} />
            )}
            {editing ? (
              <form
                className="auth-page-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  setCustomer({
                    ...customer,
                    name: form.name.trim() || customer.name,
                    phone: form.phone.trim() || customer.phone,
                    email: form.email.trim() || customer.email,
                  });
                  setEditing(false);
                }}
              >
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
                <button type="submit" className="btn-action-primary w-full">Guardar</button>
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
            {isStaffUser(customer) && (
              <button
                type="button"
                className="btn-action-primary"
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
              Cada cliente entra con su usuario. Así el chat llega al portal aunque no uses el mismo navegador.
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
                <input required type="password" minLength={4} value={form.password} onChange={(e) => update("password", e.target.value)} />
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
