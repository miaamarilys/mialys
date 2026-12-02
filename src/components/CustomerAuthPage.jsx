import { useState } from "react";
import { BrandMark } from "./Icons.jsx";
import GoogleSignIn from "./GoogleSignIn.jsx";
import { loginCustomer, registerCustomer } from "../services/customerAuth.js";

const ADMIN_EMAILS = ["admin@mialys.com", "admin"];

export default function CustomerAuthPage({ mode = "register", onDone, onAdminLogin, onSwitch, onBack }) {
  const isRegister = mode === "register";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    login: "",
    password: "",
  });

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const loginValue = (form.login || form.phone).trim().toLowerCase();
    if (!isRegister && ADMIN_EMAILS.includes(loginValue) && form.password.trim() === "admin123") {
      setLoading(false);
      onAdminLogin?.();
      return;
    }
    const result = isRegister
      ? await registerCustomer({
          name: form.name,
          phone: form.phone,
          email: form.email,
          password: form.password,
        })
      : await loginCustomer({ login: form.login || form.phone, password: form.password });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onDone?.();
  }

  return (
    <main className="auth-page">
      <div className="auth-page-card">
        <a className="auth-page-brand" href="/" onClick={(e) => { e.preventDefault(); onBack?.(); }}>
          <BrandMark size={36} />
          <span>Mialys Skin</span>
        </a>
        <h1>{isRegister ? "Crea tu cuenta" : "Inicia sesión"}</h1>
        <p>
          {isRegister
            ? "Regístrate con tu número de teléfono o con Google para chatear y seguir tus pedidos."
            : "Entra con tu teléfono, correo o Google. El equipo Mialys usa el mismo acceso para el portal."}
        </p>

        <GoogleSignIn onSuccess={() => onDone?.()} onError={setError} />

        <div className="auth-divider"><span>o con teléfono</span></div>

        <form onSubmit={handleSubmit} className="auth-page-form">
          {isRegister && (
            <label>
              Nombre
              <input required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Tu nombre" />
            </label>
          )}
          <label>
            {isRegister ? "Número de teléfono" : "Teléfono o correo"}
            <input
              required
              inputMode={isRegister ? "tel" : "text"}
              value={isRegister ? form.phone : form.login}
              onChange={(e) => update(isRegister ? "phone" : "login", e.target.value)}
              placeholder={isRegister ? "0998444418" : "0998444418 o tu correo"}
            />
          </label>
          {isRegister && (
            <label>
              Correo (opcional)
              <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="tucorreo@email.com" />
            </label>
          )}
          <label>
            Contraseña
            <input
              required
              type="password"
              minLength={4}
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              placeholder="Mínimo 4 caracteres"
            />
          </label>
          {error && <p className="customer-auth-error">{error}</p>}
          <button type="submit" className="btn-action-primary w-full" disabled={loading}>
            {loading ? "Espera…" : isRegister ? "Registrarme" : "Entrar"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}
          <button type="button" onClick={onSwitch}>
            {isRegister ? "Inicia sesión" : "Regístrate"}
          </button>
        </p>
        <button type="button" className="auth-back" onClick={onBack}>
          Volver a la tienda
        </button>
      </div>
    </main>
  );
}
