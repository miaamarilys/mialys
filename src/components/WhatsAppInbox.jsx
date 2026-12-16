import { useEffect, useMemo, useRef, useState } from "react";
import { getWhatsAppConversations, markChatRead, sendWhatsAppMessage } from "../services/whatsappService.js";
import { chatPhone, formatChatPhone, lastPreview, setChatReadAt, setLocalConversations, subscribeChats, unreadCount } from "../services/chatService.js";
import { hasFirebase, listenCollection } from "../services/firebaseStore.js";
import { activeChatScripts, subscribeChatScripts } from "../services/chatScriptService.js";
import { getPortalOperator, listAccounts } from "../services/customerAuth.js";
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

function ChatAvatar({ name, src }) {
  if (src) {
    return (
      <span className="wa-avatar has-photo">
        <img src={src} alt="" referrerPolicy="no-referrer" />
      </span>
    );
  }
  return <span className="wa-avatar">{initials(name)}</span>;
}

function avatarFor(convo, profiles) {
  if (convo?.avatar) return convo.avatar;
  const phone = chatPhone(convo?.phone);
  const googleEmail = phone.startsWith("google:") ? phone.slice(7) : "";
  const found = (profiles || []).find((user) => {
    if (!user?.picture) return false;
    if (phone && chatPhone(user.phone) === phone) return true;
    const email = String(user.email || "").toLowerCase();
    if (googleEmail && email === googleEmail) return true;
    if (convo?.email && email === String(convo.email).toLowerCase()) return true;
    return false;
  });
  return found?.picture || "";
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
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [scripts, setScripts] = useState(() => activeChatScripts());
  const [pickedScript, setPickedScript] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth <= 1100);
  const scroller = useRef(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1100px)");
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  async function loadAll() {
    const list = await getWhatsAppConversations();
    const unique = [];
    const seen = new Set();
    list.forEach((convo) => {
      const phone = chatPhone(convo.phone);
      if (!phone || seen.has(phone)) return;
      seen.add(phone);
      unique.push({ ...convo, phone });
    });
    setConversations(unique);
    setActivePhone((current) => {
      const open = chatPhone(current);
      if (open && unique.some((row) => chatPhone(row.phone) === open)) return open;
      if (typeof window !== "undefined" && window.innerWidth <= 1100) return "";
      return unique[0]?.phone || "";
    });
  }

  useEffect(() => {
    loadAll();
    listAccounts(getPortalOperator()?.email).then((users) => setProfiles(users || [])).catch(() => {});
    const timer = window.setInterval(loadAll, 2000);
    const stop = subscribeChats(loadAll);
    const stopScripts = subscribeChatScripts(() => setScripts(activeChatScripts()));
    const stopLive = hasFirebase()
      ? listenCollection("chats", (rows) => {
          setLocalConversations(Array.isArray(rows) ? rows : [], true);
        })
      : () => {};
    return () => {
      window.clearInterval(timer);
      stop();
      stopScripts();
      stopLive();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => `${c.name} ${formatChatPhone(c.phone)}`.toLowerCase().includes(q));
  }, [conversations, query]);

  const active = useMemo(
    () => conversations.find((c) => chatPhone(c.phone) === chatPhone(activePhone)) || null,
    [conversations, activePhone]
  );

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [active?.messages?.length, activePhone]);

  useEffect(() => {
    const phone = chatPhone(activePhone);
    if (!phone) return;
    markChatRead(phone);
  }, [activePhone]);

  async function handleSend(e) {
    e.preventDefault();
    if (!active || !draft.trim() || sending) return;
    const text = draft.trim();
    const phone = chatPhone(active.phone);
    setDraft("");
    setError("");
    setSending(true);
    const result = await sendWhatsAppMessage({
      to: phone,
      text,
      name: active.name,
      source: "portal",
      direction: "out",
    });
    setSending(false);
    if (!result.ok) {
      setDraft(text);
      setError(result.error || "No se pudo enviar. Intenta de nuevo.");
      return;
    }
    await loadAll();
    setActivePhone(phone);
  }

  return (
    <div className="portal-view wa-page">
      <div
        className={`wa-app${narrow ? " is-narrow" : ""}${narrow && activePhone ? " is-thread" : ""}${
          narrow && !activePhone ? " is-list" : ""
        }`}
      >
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
              <p className="wa-empty-side">Aún no hay conversaciones. Cuando un cliente escribe desde la tienda, aparece aquí.</p>
            )}
            {filtered.map((c) => (
              <button
                key={chatPhone(c.phone)}
                type="button"
                className={chatPhone(c.phone) === chatPhone(activePhone) ? "wa-row is-active" : "wa-row"}
                onClick={() => {
                  const phone = chatPhone(c.phone);
                  const readAt = setChatReadAt(phone);
                  setActivePhone(phone);
                  setConversations((list) =>
                    list.map((row) =>
                      chatPhone(row.phone) === phone ? { ...row, unread: 0, lastReadAt: readAt } : row
                    )
                  );
                  markChatRead(phone);
                }}
              >
                <ChatAvatar name={c.name} src={avatarFor(c, profiles)} />
                <span className="wa-row-body">
                  <span className="wa-row-top">
                    <strong>{c.name || formatChatPhone(c.phone)}</strong>
                    <time>{timeLabel(c.updatedAt)}</time>
                  </span>
                  <small>{lastPreview(c)}</small>
                </span>
                {unreadCount(c) > 0 && chatPhone(c.phone) !== chatPhone(activePhone) && (
                  <span className="wa-unread">{unreadCount(c)}</span>
                )}
              </button>
            ))}
          </div>
        </aside>

        <section className="wa-main">
          {!active ? (
            <div className="wa-blank">
              <p>Selecciona un chat para responder al cliente.</p>
            </div>
          ) : (
            <>
              <header className="wa-main-head">
                <button
                  type="button"
                  className="wa-back"
                  aria-label="Volver a chats"
                  onClick={() => setActivePhone("")}
                >
                  ‹
                </button>
                <ChatAvatar name={active.name} src={avatarFor(active, profiles)} />
                <div>
                  <strong>{active.name}</strong>
                  <span>{formatChatPhone(active.phone)}</span>
                </div>
              </header>
              <div className="wa-board" ref={scroller}>
                {(active.messages || []).length === 0 && (
                  <p className="wa-empty-side">Esta conversación está vacía. Escribe abajo para responder.</p>
                )}
                {(active.messages || []).map((m) => (
                  <div key={m.id || `${m.at}-${m.text}`} className={m.direction === "out" ? "wa-msg is-out" : "wa-msg is-in"}>
                    <p>{m.text}</p>
                    <time>{timeLabel(m.at)}</time>
                  </div>
                ))}
              </div>
              {error ? <p className="wa-send-error">{error}</p> : null}
              {scripts.length > 0 && (
                <div className="wa-scripts">
                  {scripts.map((script) => (
                    <button
                      key={script.id}
                      type="button"
                      title={script.body}
                      onClick={() => {
                        setPickedScript(script.id);
                        setDraft(script.body);
                      }}
                    >
                      {script.title}
                    </button>
                  ))}
                  {(scripts.find((script) => script.id === pickedScript)?.replies || []).map((reply) => (
                    <button key={reply.id} type="button" title={reply.text} onClick={() => setDraft(reply.text)}>
                      {reply.label}
                    </button>
                  ))}
                </div>
              )}
              <form className="wa-bar" onSubmit={handleSend}>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Escribe un mensaje al cliente"
                  autoComplete="off"
                />
                <button type="submit" aria-label="Enviar" disabled={!draft.trim() || sending}>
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
