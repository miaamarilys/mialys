import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "./Icons.jsx";
import {
  NODE_KINDS,
  SCRIPT_CATEGORIES,
  loadChatScripts,
  saveChatScripts,
  scriptsToWhatsAppFlow,
} from "../services/chatScriptService.js";

const EMPTY_FORM = { id: "", title: "", category: "Saludo", body: "", replies: [], kind: "mensaje" };

const KIND_INFO = {
  mensaje: { label: "Mensaje", hint: "El bot escribe un texto" },
  botones: { label: "Opciones", hint: "El cliente elige un botón" },
  fin: { label: "Fin", hint: "Ahí termina la conversación" },
};

function presetFor(kind) {
  if (kind === "fin") return { title: "Fin", body: "", replies: [] };
  if (kind === "botones") {
    return {
      title: "Opciones",
      body: "Elige una opción",
      replies: [
        { id: `r${Date.now()}a`, label: "Sí", text: "Sí" },
        { id: `r${Date.now()}b`, label: "No", text: "No" },
      ],
    };
  }
  return { title: "Mensaje", body: "Escribe lo que dirá el bot", replies: [] };
}

export default function ChatScriptsPage() {
  const [scripts, setScripts] = useState(() => loadChatScripts());
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(null);

  const editing = Boolean(form.id && scripts.some((s) => s.id === form.id));

  function persist(next) {
    setScripts(saveChatScripts(next));
  }

  function openCreate(category) {
    const picked = SCRIPT_CATEGORIES.includes(category) ? category : "Saludo";
    setForm({ ...EMPTY_FORM, id: `script-${Date.now()}`, category: picked, replies: [] });
    setError("");
    setPreview("");
    setFormOpen(true);
  }

  function openEdit(script) {
    setForm({
      id: script.id,
      title: script.title,
      category: script.category,
      body: script.body,
      kind: script.kind || "mensaje",
      replies: (script.replies || []).map((reply) => ({ ...reply })),
    });
    setError("");
    setPreview("");
    setFormOpen(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setError("");
    setPreview("");
    setFormOpen(false);
  }

  function addReply() {
    setForm((current) => ({
      ...current,
      replies: [...(current.replies || []), { id: `r${Date.now()}`, label: "", text: "" }],
    }));
  }

  function updateReply(id, patch) {
    setForm((current) => ({
      ...current,
      replies: (current.replies || []).map((reply) => (reply.id === id ? { ...reply, ...patch } : reply)),
    }));
  }

  function removeReply(id) {
    setForm((current) => ({
      ...current,
      replies: (current.replies || []).filter((reply) => reply.id !== id),
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    const title = form.title.trim();
    const body = form.body.trim();
    const replies = (form.replies || [])
      .map((reply) => ({
        id: reply.id,
        label: reply.label.trim().slice(0, 20),
        text: reply.text.trim(),
        nextId: String(reply.nextId || "").trim(),
      }))
      .filter((reply) => reply.label && reply.text);
    if (!title || !body) {
      setError("Pon un título y el texto del mensaje.");
      return;
    }
    if ((form.replies || []).some((reply) => reply.label.trim() || reply.text.trim()) && replies.length !== (form.replies || []).filter((reply) => reply.label.trim() || reply.text.trim()).length) {
      setError("Cada respuesta rápida necesita el botón y el texto que sigue.");
      return;
    }
    const payload = {
      id: form.id || `script-${Date.now()}`,
      title,
      category: form.category,
      body,
      replies,
      kind: NODE_KINDS.includes(form.kind) ? form.kind : "mensaje",
      active: scripts.find((s) => s.id === form.id)?.active !== false,
    };
    const exists = scripts.some((s) => s.id === payload.id);
    const next = exists ? scripts.map((s) => (s.id === payload.id ? { ...s, ...payload } : s)) : [...scripts, payload];
    persist(next);
    setChecking(true);
    setPreview("");
    try {
      const response = await fetch("/api/whatsapp/flow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flow: scriptsToWhatsAppFlow(next, payload.id), text: "hola" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok === false) {
        setPreview(data.error || "El mensaje se guardó, pero la API de nodos no respondió.");
      } else {
        const said = (data.messages || []).map((message) => message.text).filter(Boolean).join(" · ");
        setPreview(said ? `WhatsApp diría: ${said}` : "La API recorrió el flujo.");
      }
    } catch {
      setPreview("El mensaje se guardó. La API de nodos no está disponible ahora.");
    } finally {
      setChecking(false);
    }
  }

  function toggleActive(id) {
    persist(scripts.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  }

  function makeNode(kind, category, extra = {}) {
    const preset = presetFor(kind);
    return {
      id: `script-${Date.now()}`,
      title: preset.title,
      category,
      body: preset.body,
      kind,
      replies: preset.replies,
      active: true,
      ...extra,
    };
  }

  function addForward(script, kind = "mensaje") {
    const follower = scripts.find((item) => item.afterId === script.id);
    const node = makeNode(kind, script.category, script.afterId || follower ? { afterId: script.id } : {});
    const next = scripts.map((item) =>
      follower && item.id === follower.id ? { ...item, afterId: node.id } : item
    );
    const index = next.findIndex((item) => item.id === script.id);
    next.splice(Math.max(0, index) + 1, 0, node);
    persist(next);
    setPending(null);
    openEdit(node);
  }

  function addBranch(script, kind = "mensaje") {
    const node = makeNode(kind, script.category);
    const reply = { id: `r${Date.now()}`, label: KIND_INFO[kind]?.label || "Rama", text: node.body || node.title, nextId: node.id };
    const next = scripts.map((item) =>
      item.id === script.id ? { ...item, replies: [...(item.replies || []), reply] } : item
    );
    next.push(node);
    persist(next);
    setPending(null);
    openEdit(node);
  }

  function addLoose(category, kind = "mensaje", after) {
    const picked = SCRIPT_CATEGORIES.includes(category) ? category : "Atención";
    const node = makeNode(kind, after?.category || picked, after?.id ? { afterId: after.id } : {});
    persist([...scripts, node]);
    setPending(null);
    openEdit(node);
  }

  function addFromReply(script, replyId, kind = "mensaje") {
    const node = makeNode(kind, script.category);
    const next = scripts.map((item) =>
      item.id === script.id
        ? {
            ...item,
            replies: (item.replies || []).map((reply) => (reply.id === replyId ? { ...reply, nextId: node.id } : reply)),
          }
        : item
    );
    next.push(node);
    persist(next);
    setPending(null);
    openEdit(node);
  }

  function chooseKind(kind) {
    if (!pending) {
      addLoose("Atención", kind);
      return;
    }
    if (pending.action === "forward") addForward(pending.script, kind);
    else if (pending.action === "branch") addBranch(pending.script, kind);
    else if (pending.action === "reply") addFromReply(pending.script, pending.replyId, kind);
    else addLoose(pending.category, kind, pending.after);
  }

  function arm(next) {
    setPending((current) => (sameSpot(current, next) ? null : next));
  }

  useEffect(() => {
    if (!pending) return undefined;
    function close(event) {
      if (event.target.closest(".flow-plus, .flow-add, .flow-kind-menu, .node-palette")) return;
      setPending(null);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pending]);

  function removeScript(id) {
    const removed = scripts.find((item) => item.id === id);
    persist(
      scripts
        .filter((s) => s.id !== id)
        .map((s) => ({
          ...s,
          afterId: s.afterId === id ? removed?.afterId || "" : s.afterId,
          replies: (s.replies || []).map((reply) => (reply.nextId === id ? { ...reply, nextId: "" } : reply)),
        }))
    );
    if (form.id === id) closeForm();
  }

  return (
    <div className="portal-view scripts-page">
      {formOpen && (
        <div className="portal-section-card script-form-card" role="dialog" aria-label={editing ? "Editar mensaje" : "Nuevo mensaje"}>
          <div className="section-card-head">
            <h3>
              {editing ? <PencilIcon size={16} /> : <PlusIcon size={16} />}
              {editing ? "Editar mensaje" : "Nuevo mensaje"}
            </h3>
            <button type="button" className="script-form-close" onClick={closeForm} aria-label="Cerrar">
              <CloseIcon size={16} />
            </button>
          </div>
          <form noValidate onSubmit={handleSave} className="coupon-create-form script-form">
            <div className="form-group form-grow script-kind-field">
              <label>Tipo de nodo</label>
              <div className="script-kind-picks">
                {NODE_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className={form.kind === kind ? `node-kind is-${kind} is-on` : `node-kind is-${kind}`}
                    onClick={() => setForm({ ...form, kind })}
                  >
                    <strong>{KIND_INFO[kind].label}</strong>
                  </button>
                ))}
              </div>
            </div>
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
                rows={2}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="Lo que se enviará o copiará al chat"
              />
            </div>
            <div className="form-group form-grow script-body-field">
              <label>Respuestas rápidas</label>
              {(form.replies || []).map((reply) => (
                <div key={reply.id} className="script-reply-block">
                  <div className="script-reply-row">
                    <input
                      type="text"
                      maxLength={20}
                      value={reply.label}
                      onChange={(e) => updateReply(reply.id, { label: e.target.value })}
                      placeholder="Botón (máx. 20)"
                    />
                    <input
                      type="text"
                      value={reply.text}
                      onChange={(e) => updateReply(reply.id, { text: e.target.value })}
                      placeholder="Texto si no sigue a otro nodo"
                    />
                    <button type="button" className="coupon-delete-btn" onClick={() => removeReply(reply.id)} aria-label="Quitar respuesta">
                      <TrashIcon size={15} />
                    </button>
                  </div>
                  <label className="script-reply-next">
                    Sigue a este nodo
                    <select value={reply.nextId || ""} onChange={(e) => updateReply(reply.id, { nextId: e.target.value })}>
                      <option value="">No sigue a otro nodo</option>
                      {scripts
                        .filter((script) => script.id !== form.id)
                        .map((script) => (
                          <option key={script.id} value={script.id}>
                            {script.title} ({script.category})
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              ))}
            </div>
            <div className="script-form-icons">
              <button type="button" className="script-icon-btn" onClick={addReply} aria-label="Agregar respuesta">
                <PlusIcon size={16} />
              </button>
              <button type="submit" className="script-icon-btn is-save" disabled={checking} aria-label={editing ? "Guardar cambios" : "Guardar mensaje"}>
                <CheckIcon size={16} />
              </button>
              <button type="button" className="script-icon-btn" onClick={closeForm} aria-label="Cancelar">
                <CloseIcon size={16} />
              </button>
            </div>
          </form>
          {error ? <p className="coupon-form-error">{error}</p> : null}
          {preview ? <p className="script-preview">{preview}</p> : null}
        </div>
      )}

      <div className="script-stage">
      <ScriptRoots
        scripts={scripts}
        editingId={formOpen ? form.id : ""}
        onEdit={openEdit}
        onRemove={removeScript}
        onToggle={toggleActive}
        pending={pending}
        onPick={chooseKind}
        onAdd={(category, after) => arm({ action: "new", category, after, label: after?.title || category || "el flujo" })}
        onAddForward={(script) => arm({ action: "forward", script, label: script.title })}
        onAddReply={(script, reply) => arm({ action: "reply", script, replyId: reply.id, label: reply.label })}
      />
      </div>
    </div>
  );
}

function layoutChain(list) {
  const ids = new Set(list.map((script) => script.id));
  const targeted = new Set();
  list.forEach((script) => {
    (script.replies || []).forEach((reply) => {
      if (reply.nextId && ids.has(reply.nextId)) targeted.add(reply.nextId);
    });
  });
  const followed = new Set(list.filter((script) => script.afterId && ids.has(script.afterId)).map((script) => script.id));
  const spine = list.filter((script) => !targeted.has(script.id) && !followed.has(script.id));
  const pos = new Map();
  spine.forEach((script, index) => pos.set(script.id, { col: 3 + index, row: 0 }));

  function placeFrom(script) {
    const base = pos.get(script.id);
    if (!base) return;
    list
      .filter((item) => item.afterId === script.id)
      .forEach((child, index) => {
        if (pos.has(child.id)) return;
        pos.set(child.id, { col: base.col + 1 + index, row: base.row });
        placeFrom(child);
      });
    let branch = 0;
    (script.replies || []).forEach((reply) => {
      if (!reply.nextId || !ids.has(reply.nextId) || pos.has(reply.nextId)) return;
      branch += 1;
      pos.set(reply.nextId, { col: base.col + 1, row: base.row + branch - 1 });
      const child = list.find((item) => item.id === reply.nextId);
      if (child) placeFrom(child);
    });
  }

  spine.forEach(placeFrom);
  list.forEach((script) => {
    if (!pos.has(script.id)) pos.set(script.id, { col: 3 + pos.size, row: 0 });
  });
  return { pos, spine };
}

function parentOf(script, list, spine) {
  if (script.afterId) return script.afterId;
  for (const owner of list) {
    const reply = (owner.replies || []).find((item) => item.nextId === script.id);
    if (reply) return `${owner.id}-${reply.id}`;
  }
  const index = spine.findIndex((item) => item.id === script.id);
  if (index <= 0) return `cat-${script.category}`;
  return spine[index - 1].id;
}

const POS_KEY = "mialys_script_positions";

function loadOffsets() {
  try {
    const parsed = JSON.parse(localStorage.getItem(POS_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function sameSpot(current, next) {
  if (!current || !next || current.action !== next.action) return false;
  if (current.action === "new") return current.category === next.category;
  if (current.action === "reply") return current.script?.id === next.script?.id && current.replyId === next.replyId;
  return current.script?.id === next.script?.id;
}

function KindMenu({ onPick }) {
  return (
    <div className="flow-kind-menu" role="menu">
      {NODE_KINDS.map((kind) => (
        <button key={kind} type="button" className={`node-kind is-${kind}`} onClick={() => onPick(kind)}>
          <strong>{KIND_INFO[kind].label}</strong>
          <small>{KIND_INFO[kind].hint}</small>
        </button>
      ))}
    </div>
  );
}

function ScriptRoots({ scripts, editingId, pending, onPick, onEdit, onRemove, onToggle, onAdd, onAddForward, onAddReply }) {
  const boardRef = useRef(null);
  const dragRef = useRef(null);
  const [paths, setPaths] = useState([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [offsets, setOffsets] = useState(loadOffsets);
  const [draggingId, setDraggingId] = useState("");

  const groups = useMemo(() => {
    const map = new Map();
    scripts.forEach((script) => {
      if (!map.has(script.category)) map.set(script.category, []);
      map.get(script.category).push(script);
    });
    return [...map.entries()];
  }, [scripts]);

  const placed = useMemo(() => {
    let cursor = 1;
    return groups.map(([category, list]) => {
      const layout = layoutChain(list);
      const used = [...layout.pos.values()].map((item) => item.row);
      const height = Math.max(1, ...used, 0) + (used.length ? 0 : 1);
      const start = cursor;
      cursor += Math.max(1, (used.length ? Math.max(...used) : 0) + 1);
      return { category, list, layout, start, height };
    });
  }, [groups]);
  const totalRows = Math.max(1, placed.reduce((max, group) => Math.max(max, group.start + Math.max(...[...group.layout.pos.values()].map((item) => item.row), 0)) , 1));

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return undefined;

    function draw() {
      const box = board.getBoundingClientRect();
      const nodes = [...board.querySelectorAll("[data-flow]")];
      const byId = new Map(nodes.map((el) => [el.dataset.flow, el]));
      const next = [];
      nodes.forEach((el) => {
        const b = el.getBoundingClientRect();
        const parent = byId.get(el.dataset.parent || "");
        if (parent) {
          const port = parent.dataset.port === el.dataset.parent
            ? parent
            : parent.querySelector(`[data-port="${el.dataset.parent}"]`);
          const source = port || parent;
          const a = source.getBoundingClientRect();
          const x2 = b.left - box.left;
          const y2 = b.top + b.height / 2 - box.top;
          const yMid = a.top + a.height / 2 - box.top;
          const below = !port && y2 > yMid + 24;
          const startX = below ? a.left + a.width / 2 - box.left : a.right - box.left;
          const startY = below ? a.bottom - box.top : yMid;
          const bend = Math.max(28, Math.abs(x2 - startX) * 0.45);
          const dir = x2 >= startX ? 1 : -1;
          next.push(`M ${startX} ${startY} C ${startX + bend * dir} ${startY}, ${x2 - bend * dir} ${y2}, ${x2} ${y2}`);
        }
      });
      setPaths(next);
      setSize({ w: board.scrollWidth, h: Math.max(board.scrollHeight, board.clientHeight) });
    }

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(board);
    return () => observer.disconnect();
  }, [placed, totalRows, offsets, draggingId]);

  function onDragStart(event, id) {
    if (event.target.closest("button, a, input, select, textarea")) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
    const current = offsets[id] || { x: 0, y: 0 };
    dragRef.current = { id, x: event.clientX, y: event.clientY, ox: current.x || 0, oy: current.y || 0, dx: 0, dy: 0 };
    setDraggingId(id);
  }

  function onDragMove(event) {
    const drag = dragRef.current;
    if (!drag) return;
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    setOffsets((current) => ({
      ...current,
      [drag.id]: { x: drag.ox + drag.dx, y: drag.oy + drag.dy },
    }));
  }

  function onDragEnd() {
    const drag = dragRef.current;
    dragRef.current = null;
    setDraggingId("");
    if (!drag) return;
    setOffsets((current) => {
      const next = {
        ...current,
        [drag.id]: { x: drag.ox + drag.dx, y: drag.oy + drag.dy },
      };
      localStorage.setItem(POS_KEY, JSON.stringify(next));
      return next;
    });
  }

  return (
    <div
      className="script-roots"
      ref={boardRef}
      style={{ gridTemplateRows: `repeat(${totalRows}, auto)` }}
    >
      <svg className="script-roots-svg" width={size.w} height={size.h} aria-hidden="true">
        {paths.map((d, index) => (
          <path key={`${index}-${d}`} d={d} />
        ))}
      </svg>
      <div className="flow-node is-root" data-flow="root" style={{ gridColumn: 1, gridRow: `1 / span ${totalRows}` }}>
        <span>Raíz</span>
        <strong>WhatsApp</strong>
      </div>
      {placed.map((group) => (
        <div
          key={group.category}
          className="flow-node is-branch"
          data-flow={`cat-${group.category}`}
          data-parent="root"
          style={{ gridColumn: 2, gridRow: group.start }}
        >
          <span>Categoría</span>
          <strong>{group.category}</strong>
        </div>
      ))}
      {placed.flatMap((group) =>
        group.list.map((script) => {
          const spot = group.layout.pos.get(script.id) || { col: 3, row: 0 };
          return (
          <article
            key={script.id}
            className={`flow-node is-message is-kind-${script.kind || "mensaje"}${script.active === false ? " is-off" : ""}${editingId === script.id ? " is-editing" : ""}${draggingId === script.id ? " is-dragging" : ""}${pending?.script?.id === script.id ? " is-picking" : ""}`}
            data-flow={script.id}
            data-parent={parentOf(script, group.list, group.layout.spine)}
            style={{
              gridColumn: spot.col,
              gridRow: group.start + spot.row,
              transform: offsets[script.id]
                ? `translate(${offsets[script.id].x || 0}px, ${offsets[script.id].y || 0}px)`
                : undefined,
            }}
            onPointerDown={(event) => onDragStart(event, script.id)}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
          >
            <header>
              <span className="flow-kind">{KIND_INFO[script.kind || "mensaje"].label}</span>
              <strong>{script.title}</strong>
              <div className="flow-node-actions">
                <button type="button" aria-label={`Editar ${script.title}`} onClick={() => onEdit(script)}>
                  <PencilIcon size={11} />
                </button>
                <button type="button" aria-label={`Eliminar ${script.title}`} onClick={() => onRemove(script.id)}>
                  <TrashIcon size={11} />
                </button>
              </div>
            </header>
            <p>{script.body}</p>
            {(script.replies || []).length > 0 && script.kind !== "botones" && (
              <ul className="flow-chips">
                {script.replies.map((reply) => (
                  <li key={reply.id}>
                    {reply.label}
                    {reply.nextId ? ` → ${scripts.find((item) => item.id === reply.nextId)?.title || "nodo"}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {script.kind === "botones" && (
              <ul className="flow-chips is-choices">
                {(script.replies || []).map((reply) => (
                  <li key={reply.id}>
                    <span>{reply.label || "Opción"}</span>
                    <button
                      type="button"
                      className="flow-plus"
                      data-flow={`${script.id}-${reply.id}`}
                      data-port={`${script.id}-${reply.id}`}
                      title={`Seguir si elige ${reply.label || "esta opción"}`}
                      aria-label={`Agregar nodo si elige ${reply.label || "esta opción"}`}
                      onClick={() => onAddReply?.(script, reply)}
                    >
                      <PlusIcon size={14} />
                    </button>
                    {pending?.action === "reply" && pending.replyId === reply.id ? <KindMenu onPick={onPick} /> : null}
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className={script.active === false ? "flow-vis is-off" : "flow-vis"}
              onClick={() => onToggle(script.id)}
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
            {script.kind === "botones" ? null : (
            <div className="flow-plus-wrap is-forward">
              <button type="button" className="flow-plus is-forward" data-port={script.id} title="Agregar el siguiente nodo" aria-label={`Agregar hacia adelante desde ${script.title}`} onClick={() => onAddForward?.(script)}>
                <PlusIcon size={14} />
              </button>
              {pending?.action === "forward" && pending.script?.id === script.id ? <KindMenu onPick={onPick} /> : null}
            </div>
            )}
          </article>
          );
        })
      )}
      {placed.length === 0 ? (
        <div className="flow-add-slot" style={{ gridColumn: 3, gridRow: 1 }}>
          <button
            type="button"
            className="flow-add"
            data-flow="add-root"
            data-parent="root"
            aria-label="Agregar nodo"
            onClick={() => onAdd?.()}
          >
            <PlusIcon size={18} />
          </button>
          {pending?.action === "new" && !pending.category ? <KindMenu onPick={onPick} /> : null}
        </div>
      ) : null}
    </div>
  );
}
