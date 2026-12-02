import { useEffect, useMemo, useRef, useState } from "react";
import { getWhatsAppConversations, sendWhatsAppMessage } from "../services/whatsappService.js";
import { formatChatPhone, lastPreview, subscribeChats } from "../services/chatService.js";
import { SendIcon } from "./Icons.jsx";

function initials(name) {
  return String(name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function timeLabel(value) {
  if (!value) return "";
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("es-EC", { day: "numeric", month: "short" });
}

export default function WhatsAppInbox() {
  const [conversations, setConversations] = useState([]);
  const [activePhone, setActivePhone] = useState("");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const scroller = useRef(null);

  async function loadAll() {
    const list = await getWhatsAppConversations();
    setConversations(list);
    setActivePhone((current) => current || list[0]?.phone || "");
  }

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(loadAll, 2000);
    const stop = subscribeChats(loadAll);
    return () => {
      window.clearInterval(timer);
      stop();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(q));
  }, [conversations, query]);

  const active = useMemo(
    () => conversations.find((c) => c.phone === activePhone) || null,
    [conversations, activePhone]
  );

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [active?.messages?.length, activePhone]);

  async function handleSend(e) {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    const text = draft.trim();
    setDraft("");
    await sendWhatsAppMessage({
      to: active.phone,
      text,
      name: active.name,
      source: "portal",
    });
    loadAll();
  }

  return (
    <div className="portal-view wa-page">
      <div className="wa-app">
        <aside className="wa-sidebar">
          <div className="wa-side-head">
            <h2>Chats</h2>
            <input
              type="search"
              placeholder="Buscar chat"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="wa-thread-scroll">
            {filtered.length === 0 && (
              <p className="wa-empty-side">Aún no hay conversaciones. Escribe a un cliente desde Pedidos o Contactos.</p>
            )}
            {filtered.map((c) => (
              <button
                key={c.phone}
                type="button"
                className={c.phone === activePhone ? "wa-row is-active" : "wa-row"}
                onClick={() => setActivePhone(c.phone)}
              >
                <span className="wa-avatar">{initials(c.name)}</span>
                <span className="wa-row-body">
                  <span className="wa-row-top">
                    <strong>{c.name || formatChatPhone(c.phone)}</strong>
                    <time>{timeLabel(c.updatedAt)}</time>
                  </span>
                  <small>{lastPreview(c)}</small>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="wa-main">
          {!active ? (
            <div className="wa-blank">
              <p>Selecciona un chat para empezar a escribir.</p>
            </div>
          ) : (
            <>
              <header className="wa-main-head">
                <span className="wa-avatar">{initials(active.name)}</span>
                <div>
                  <strong>{active.name}</strong>
                  <span>{formatChatPhone(active.phone)}</span>
                </div>
              </header>
              <div className="wa-board" ref={scroller}>
                {(active.messages || []).map((m) => (
                  <div key={m.id} className={m.direction === "out" ? "wa-msg is-out" : "wa-msg is-in"}>
                    <p>{m.text}</p>
                    <time>{timeLabel(m.at)}</time>
                  </div>
                ))}
              </div>
              <form className="wa-bar" onSubmit={handleSend}>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Escribe un mensaje"
                />
                <button type="submit" aria-label="Enviar" disabled={!draft.trim()}>
                  <SendIcon size={16} />
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
