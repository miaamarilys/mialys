import { useEffect, useState } from "react";
import { hydratePromos, loadPromos, savePromos } from "../services/promoService.js";

const EMPTY = { title: "", text: "", kind: "treatment", href: "#reservas", active: true };

export default function PortalPromos() {
  const [promos, setPromos] = useState(() => loadPromos());
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState("");

  useEffect(() => {
    setPromos(loadPromos());
    hydratePromos().then((live) => setPromos(live));
  }, []);

  function persist(next) {
    setPromos(savePromos(next));
  }

  function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) return;
    if (editing) {
      persist(promos.map((row) => (row.id === editing ? { ...row, ...form, id: editing } : row)));
    } else {
      persist([{ ...form, id: `p_${Date.now()}` }, ...promos]);
    }
    setForm(EMPTY);
    setEditing("");
  }

  return (
    <div className="portal-section-card" style={{ marginTop: "1.2rem" }}>
      <div className="section-card-head">
        <h3>Promos en la portada</h3>
      </div>
      <p className="section-note">
        Esto se ve en Inicio. Sirve para productos, cupones y tratamientos (reservas).
      </p>
      <form className="coupon-create-form" onSubmit={submit}>
        <div className="form-group">
          <label>Tipo</label>
          <select
            value={form.kind}
            onChange={(e) => {
              const kind = e.target.value;
              setForm({ ...form, kind, href: kind === "treatment" ? "#reservas" : "#catalogo" });
            }}
          >
            <option value="product">Producto</option>
            <option value="coupon">Cupón</option>
            <option value="treatment">Tratamiento / reserva</option>
          </select>
        </div>
        <div className="form-group form-grow">
          <label>Título</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </div>
        <div className="form-group form-grow">
          <label>Texto</label>
          <input value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
        </div>
        <div className="coupon-form-actions">
          <button type="submit" className="btn-action-primary">
            {editing ? "Guardar promo" : "Publicar en portada"}
          </button>
          {editing ? (
            <button
              type="button"
              className="btn-action-outline"
              onClick={() => {
                setEditing("");
                setForm(EMPTY);
              }}
            >
              Cancelar
            </button>
          ) : null}
        </div>
      </form>
      <div className="coupons-grid" style={{ marginTop: "1rem" }}>
        {promos.map((promo) => (
          <div key={promo.id} className={`coupon-card ${promo.active === false ? "is-disabled" : ""}`}>
            <div className="coupon-card-header">
              <span className="coupon-code-pill">{promo.kind}</span>
            </div>
            <div className="coupon-card-body">
              <strong>{promo.title}</strong>
              <p>{promo.text}</p>
            </div>
            <div className="coupon-card-footer">
              <button
                type="button"
                className={promo.active === false ? "coupon-toggle-off" : "coupon-toggle-on"}
                onClick={() => persist(promos.map((row) => (row.id === promo.id ? { ...row, active: !row.active } : row)))}
              >
                {promo.active === false ? "Oculta" : "Visible en inicio"}
              </button>
              <button
                type="button"
                className="coupon-icon-btn"
                onClick={() => {
                  setEditing(promo.id);
                  setForm({ title: promo.title, text: promo.text, kind: promo.kind, href: promo.href, active: promo.active });
                }}
              >
                Editar
              </button>
              <button type="button" className="coupon-delete-btn" onClick={() => persist(promos.filter((row) => row.id !== promo.id))}>
                Quitar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
