import { useMemo, useState } from "react";
import { usePhotos } from "../hooks/usePhotos.js";
import { BOOKING_HOURS, TREATMENTS } from "../data/treatments.js";
import { createBooking } from "../services/bookingService.js";
import { getCustomer } from "../services/customerAuth.js";

function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function Services({ onOpenCatalog }) {
  const { photos } = usePhotos();
  const customer = getCustomer();
  const [picked, setPicked] = useState(TREATMENTS[0]?.id || "");
  const [form, setForm] = useState({
    name: customer?.name || "",
    phone: customer?.phone || "",
    date: todayIso(),
    time: "10:00",
    notes: "",
  });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const selected = useMemo(() => TREATMENTS.find((item) => item.id === picked) || TREATMENTS[0], [picked]);

  function photoOf(id, fallback) {
    return photos[id] || fallback || null;
  }

  function pick(id) {
    setPicked(id);
    setSent(false);
    setError("");
    document.getElementById("reservas")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!form.name.trim() || !form.phone.trim() || !form.date || !form.time) {
      setError("Completa nombre, teléfono, fecha y hora.");
      return;
    }
    setLoading(true);
    const result = await createBooking({
      treatmentId: selected?.id,
      treatmentTitle: selected?.title,
      name: form.name,
      phone: form.phone,
      date: form.date,
      time: form.time,
      notes: form.notes,
    });
    setLoading(false);
    if (!result.ok) {
      setError("No se pudo guardar la reserva. Intenta otra vez.");
      return;
    }
    setSent(true);
  }

  return (
    <section id="servicios" className="services" aria-labelledby="services-title">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">Tratamientos y reservas</p>
            <h2 id="services-title">Piel, exfoliaciones y rituales, con hora reservada.</h2>
          </div>
          <p className="section-note">
            Elige el tratamiento y deja tus datos. En el portal se confirman las reservas y las promociones.
          </p>
        </div>

        <div className="service-list">
          {TREATMENTS.map((service) => {
            const photo = photoOf(service.id, service.fallback);
            return (
              <article className="service-row" key={service.id}>
                <div className={photo ? "service-row-photo has-photo" : "service-row-photo"}>
                  {photo ? <img src={photo} alt={service.title} loading="lazy" /> : null}
                </div>
                <div className="service-row-copy">
                  <h3>
                    <span className="service-row-name">{service.title}</span>
                    <span className="service-row-sep" aria-hidden="true">
                      ---
                    </span>
                    <span className="service-row-meta">{service.duration}</span>
                    <span className="service-row-sep" aria-hidden="true">
                      ---
                    </span>
                    <span className="service-row-price">${service.price}</span>
                  </h3>
                  <p>{service.text}</p>
                  <button type="button" className="btn btn-ghost service-book-btn" onClick={() => pick(service.id)}>
                    Reservar este
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div id="reservas" className="booking-card">
          <h3>Reservar tratamiento</h3>
          <p>
            No es solo para mirar el catálogo: aquí pides tu espacio. Te escribimos para confirmar.
          </p>
          {sent ? (
            <div className="form-success" role="status">
              <h4>Reserva enviada</h4>
              <p>
                Pediste <strong>{selected?.title}</strong> el {form.date} a las {form.time}. Queda pendiente de
                confirmación en el portal.
              </p>
              <button type="button" className="btn btn-ghost" onClick={() => setSent(false)}>
                Pedir otra hora
              </button>
            </div>
          ) : (
            <form className="booking-form" onSubmit={handleSubmit}>
              <label>
                Tratamiento
                <select value={picked} onChange={(e) => setPicked(e.target.value)}>
                  {TREATMENTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} — ${item.price}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Nombre
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label>
                Teléfono
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0998444418" />
              </label>
              <label>
                Fecha
                <input required type="date" min={todayIso()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </label>
              <label>
                Hora
                <select value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })}>
                  {BOOKING_HOURS.map((hour) => (
                    <option key={hour} value={hour}>
                      {hour}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-notes">
                Nota (opcional)
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Piel sensible, primera visita…" />
              </label>
              {error ? <p className="booking-error">{error}</p> : null}
              <button type="submit" className="btn btn-pill" disabled={loading}>
                {loading ? "Enviando…" : "Enviar reserva"}
              </button>
            </form>
          )}
        </div>

        <div className="services-cta">
          <p>También puedes ver productos o escribirnos por WhatsApp.</p>
          <div className="services-actions">
            <button type="button" className="btn btn-pill" onClick={() => onOpenCatalog?.("Todos")}>
              Ver catálogo
            </button>
            <a className="btn btn-ghost" href="#contacto">
              Escríbenos
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
