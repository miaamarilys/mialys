import { useState } from "react";
import { BrandMark } from "./Icons.jsx";
import GoogleSignIn from "./GoogleSignIn.jsx";
import { getCustomer, grantAdminSession, isStaffUser, loginCustomer, needsPhoneSetup, registerCustomer } from "../services/customerAuth.js";
import CompleteGooglePhone from "./CompleteGooglePhone.jsx";

export default function CustomerAuthPage({ mode = "register", fromCheckout = false, onDone, onAdminLogin, onSwitch, onBack }) {
  const isRegister = mode === "register";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState(null);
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
    finishAuth(result.user);
  }

  function finishAuth(user) {
    if (needsPhoneSetup(user)) {
      setPendingGoogle(user);
      return;
    }
    if (isStaffUser(user)) {
      grantAdminSession();
      onAdminLogin?.();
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
        <h1>{pendingGoogle ? "Completa tu teléfono" : isRegister ? "Crea tu cuenta" : "Inicia sesión"}</h1>
        <p>
          {pendingGoogle
            ? "Así podrás entrar después con Google o con tu número."
            : fromCheckout
            ? "Para continuar con la compra debes iniciar sesión o crear tu cuenta."
            : isRegister
            ? "Al registrarte entras como cliente, con teléfono o Google, para chatear y seguir tus pedidos."
            : "Entra con tu teléfono, correo o Google."}
        </p>

        {pendingGoogle ? (
          <CompleteGooglePhone user={pendingGoogle} onDone={finishAuth} onError={setError} />
        ) : (
          <>
        <GoogleSignIn
          onSuccess={(user) => finishAuth(user || getCustomer())}
          onError={setError}
        />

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
              minLength={isRegister ? 8 : 4}
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              placeholder={isRegister ? "Mínimo 8 caracteres" : "Tu contraseña"}
            />
          </label>
          {error && <p className="customer-auth-error">{error}</p>}
          <button type="submit" className="btn-action-primary w-full" disabled={loading}>
            {loading ? "Espera…" : isRegister ? "Registrarme" : "Entrar"}
          </button>
        </form>
          </>
        )}

        {!pendingGoogle && (
        <p className="auth-switch">
          {isRegister ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}
          <button type="button" onClick={onSwitch}>
            {isRegister ? "Inicia sesión" : "Regístrate"}
          </button>
        </p>
        )}
        <button type="button" className="auth-back" onClick={onBack}>
          Volver a la tienda
        </button>
      </div>
    </main>
  );
}
