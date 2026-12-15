import { useMemo, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "./Icons.jsx";
import {
  SCRIPT_CATEGORIES,
  loadChatScripts,
  saveChatScripts,
} from "../services/chatScriptService.js";

const EMPTY_FORM = { id: "", title: "", category: "Saludo", body: "" };

export default function ChatScriptsPage() {
  const [scripts, setScripts] = useState(() => loadChatScripts());
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("todas");

  const editing = Boolean(form.id && scripts.some((s) => s.id === form.id));

  const visible = useMemo(() => {
    if (filter === "todas") return scripts;
    return scripts.filter((s) => s.category === filter);
  }, [scripts, filter]);

  function persist(next) {
    setScripts(saveChatScripts(next));
  }

  function openCreate() {
    setForm({ ...EMPTY_FORM, id: `script-${Date.now()}` });
    setError("");
    setFormOpen(true);
  }

  function openEdit(script) {
    setForm({
      id: script.id,
      title: script.title,
      category: script.category,
      body: script.body,
    });
    setError("");
    setFormOpen(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setError("");
    setFormOpen(false);
  }

  function handleSave(e) {
    e.preventDefault();
    const title = form.title.trim();
    const body = form.body.trim();
    if (!title || !body) {
      setError("Pon un título y el texto del mensaje.");
      return;
    }
    const payload = {
      id: form.id || `script-${Date.now()}`,
      title,
      category: form.category,
      body,
      active: scripts.find((s) => s.id === form.id)?.active !== false,
    };
    const exists = scripts.some((s) => s.id === payload.id);
    persist(exists ? scripts.map((s) => (s.id === payload.id ? { ...s, ...payload } : s)) : [...scripts, payload]);
    closeForm();
  }

  function toggleActive(id) {
    persist(scripts.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  }

  function removeScript(id) {
    persist(scripts.filter((s) => s.id !== id));
    if (form.id === id) closeForm();
  }

  return (
    <div className="portal-view">
      <div className="view-header">
        <div>
          <h2>Chats preprogramados</h2>
          <p>
            Mensajes listos para responder más rápido. Se usan en Chat: toca uno y se copia al cuadro de texto.
          </p>
        </div>
        <div className="view-header-btns">
          <button type="button" className="btn-export-icon" onClick={openCreate} title="Nuevo mensaje" aria-label="Nuevo mensaje">
            <PlusIcon size={18} />
          </button>
        </div>
      </div>

      <div className="script-filters">
        <button type="button" className={filter === "todas" ? "is-on" : ""} onClick={() => setFilter("todas")}>
          Todas
        </button>
        {SCRIPT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={filter === cat ? "is-on" : ""}
            onClick={() => setFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {formOpen && (
        <div className="portal-section-card">
          <div className="section-card-head">
            <h3>
              {editing ? <PencilIcon size={16} /> : <PlusIcon size={16} />}
              {editing ? "Editar mensaje" : "Nuevo mensaje"}
            </h3>
          </div>
          <form noValidate onSubmit={handleSave} className="coupon-create-form script-form">
            <div className="form-group">
              <label>Título</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ej. Saludo"
              />
            </div>
            <div className="form-group">
              <label>Categoría</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {SCRIPT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group form-grow script-body-field">
              <label>Texto del mensaje</label>
              <textarea
                rows={4}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="Lo que se enviará o copiará al chat"
              />
            </div>
            <div className="coupon-form-actions">
              <button type="submit" className="btn-action-primary">
                {editing ? "Guardar cambios" : "Guardar mensaje"}
              </button>
              <button type="button" className="btn-action-outline" onClick={closeForm}>
                Cancelar
              </button>
            </div>
          </form>
          {error ? <p className="coupon-form-error">{error}</p> : null}
        </div>
      )}

      <div className="coupons-grid">
        {visible.length === 0 ? (
          <p className="coupon-empty">No hay mensajes en esta categoría. Pulsa el + para crear uno.</p>
        ) : null}
        {visible.map((script) => (
          <div key={script.id} className={`coupon-card ${script.active === false ? "is-disabled" : ""}`}>
            <div className="coupon-card-header">
              <span className="coupon-code-pill">{script.category}</span>
              <div className="coupon-card-actions">
                <button
                  type="button"
                  className="coupon-icon-btn"
                  title="Editar"
                  aria-label={`Editar ${script.title}`}
                  onClick={() => openEdit(script)}
                >
                  <PencilIcon size={15} />
                </button>
                <button
                  type="button"
                  className="coupon-delete-btn"
                  title="Eliminar"
                  aria-label={`Eliminar ${script.title}`}
                  onClick={() => removeScript(script.id)}
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            </div>
            <div className="coupon-card-body">
              <strong className="script-card-title">{script.title}</strong>
              <p>{script.body}</p>
            </div>
            <div className="coupon-card-footer">
              <button
                type="button"
                className={script.active === false ? "coupon-toggle-off" : "coupon-toggle-on"}
                onClick={() => toggleActive(script.id)}
              >
                {script.active === false ? (
                  <>
                    <CloseIcon size={13} /> Oculto en Chat
                  </>
                ) : (
                  <>
                    <CheckIcon size={13} /> Visible en Chat
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
