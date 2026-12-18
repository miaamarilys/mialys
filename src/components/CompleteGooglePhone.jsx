import { useState } from "react";
import { linkGooglePhone } from "../services/customerAuth.js";

export default function CompleteGooglePhone({ user, onDone, onError }) {
  const [phone, setPhone] = useState(user?.phone || "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await linkGooglePhone({
      email: user.email,
      phone,
      password,
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      onError?.(result.error);
      return;
    }
    onDone?.(result.user);
  }

  return (
    <form onSubmit={handleSubmit} className="auth-page-form">
      <p className="customer-auth-meta">
        Tu cuenta de Google ya está lista. Agrega tu número para entrar también con teléfono.
      </p>
      <label>
        Número de teléfono
        <input
          required
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0998444418"
        />
      </label>
      <label>
        Clave para entrar con el teléfono
        <input
          required
          type="password"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
        />
      </label>
      {error && <p className="customer-auth-error">{error}</p>}
      <button type="submit" className="btn-action-primary w-full" disabled={loading}>
        {loading ? "Guardando…" : "Guardar teléfono"}
      </button>
    </form>
  );
}
