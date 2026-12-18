import { useEffect, useRef, useState } from "react";
import { STORE_URL } from "../config/store.js";
import { WHATSAPP_NUMBER } from "../data/products.js";
import { SendIcon, WhatsAppIcon } from "./Icons.jsx";
import {
  chatPhone,
  customerChatId,
  customerUnreadCount,
  setCustomerReadAt,
  subscribeChats,
} from "../services/chatService.js";
import { getWhatsAppConversations, sendWhatsAppMessage } from "../services/whatsappService.js";
import { uploadMediaImage } from "../services/mediaUploadService.js";

const LINKS = [
  { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/${WHATSAPP_NUMBER}` },
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/mialysskin" },
  { id: "facebook", label: "Facebook", href: "https://www.facebook.com/mialysskin" },
  { id: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@mialysskin" },
  { id: "pinterest", label: "Pinterest", href: "https://www.pinterest.com/mialysskin" },
];

export default function SocialFloat({ customer, onNeedAuth, forceChatOpen = false, chatTick = 0 }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(Boolean(forceChatOpen && customer));
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([]);
  const [chatError, setChatError] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [unread, setUnread] = useState(0);
  const boardRef = useRef(null);
  const fileInputRef = useRef(null);
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const visitor = customer;
  const chatId = customerChatId(customer);

  async function loadThread(person = visitor) {
    const id = customerChatId(person);
    if (!id) {
      setMessages([]);
      return;
    }
    const list = await getWhatsAppConversations();
    const convo = list.find((c) => chatPhone(c.phone) === id);
    setMessages(convo?.messages || []);
    if (chatOpenRef.current) {
      setCustomerReadAt(id);
      setUnread(0);
    } else {
      setUnread(customerUnreadCount(convo));
    }
  }

  useEffect(() => {
    if (forceChatOpen && customer) {
      setChatOpen(true);
      setOpen(false);
    }
  }, [forceChatOpen, customer]);

  useEffect(() => {
    if (!chatTick) return;
    setChatOpen(true);
    setOpen(false);
  }, [chatTick]);

  useEffect(() => {
    loadThread(customer);
    const timer = window.setInterval(() => loadThread(customer), 2500);
    const stop = subscribeChats(() => loadThread(customer));
    return () => {
      window.clearInterval(timer);
      stop();
    };
  }, [customer]);

  useEffect(() => {
    if (boardRef.current) boardRef.current.scrollTop = boardRef.current.scrollHeight;
  }, [messages.length, chatOpen]);

  useEffect(() => {
    if (!chatOpen || !chatId) return;
    setCustomerReadAt(chatId);
    setUnread(0);
  }, [chatOpen, chatId]);

  async function sendStoreReply(e) {
    e.preventDefault();
    if (!visitor || !draft.trim()) return;
    if (!chatId) {
      setChatError("Tu cuenta no tiene teléfono. Complétalo para chatear.");
      return;
    }
    const text = draft.trim();
    setDraft("");
    setChatError("");
    const result = await sendWhatsAppMessage({
      to: chatId,
      text,
      name: visitor.name,
      source: "tienda",
      direction: "in",
      avatar: visitor.picture || "",
    });
    if (!result.ok) {
      setDraft(text);
      setChatError(result.error || "No se pudo enviar. Intenta de nuevo.");
      return;
    }
    loadThread(visitor);
  }

  async function handleStoreImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !visitor || !chatId || uploadingImg) return;
    setUploadingImg(true);
    setChatError("");
    try {
      const { url } = await uploadMediaImage("chat-media", file, "cliente");
      const caption = draft.trim();
      setDraft("");
      const result = await sendWhatsAppMessage({
        to: chatId,
        text: caption,
        image: url,
        name: visitor.name,
        source: "tienda",
        direction: "in",
        avatar: visitor.picture || "",
      });
      if (!result.ok) {
        if (caption) setDraft(caption);
        setChatError(result.error || "No se pudo enviar la imagen.");
      } else {
        loadThread(visitor);
      }
    } catch (err) {
      setChatError(err.message || "No se pudo subir la imagen.");
    } finally {
      setUploadingImg(false);
    }
  }

  async function copyStoreLink() {
    try {
      await navigator.clipboard.writeText(STORE_URL);
    } catch {
      window.prompt("Copia el enlace de la tienda", STORE_URL);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className={open ? "social-float is-open" : "social-float"}>
      {open && (
        <div className="share-card">
          <img src="/qr-mialys.svg" width="72" height="72" alt="Código QR para abrir la tienda Mialys Skin" />
          <div>
            <p>Escanea el QR o comparte el enlace</p>
            <button type="button" onClick={copyStoreLink}>
              {copied ? "Enlace copiado" : "Copiar enlace"}
            </button>
          </div>
        </div>
      )}
      {chatOpen && (
        <div className="store-chat">
          <header>
            <div>
              <strong>Mialys Skin</strong>
              <span>Chat de la tienda</span>
            </div>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Cerrar chat">×</button>
          </header>
          {!visitor ? (
            <div className="store-chat-start">
              <p>Regístrate o inicia sesión para chatear. Cada usuario tiene su conversación.</p>
              <button type="button" onClick={onNeedAuth}>Crear cuenta / Entrar</button>
            </div>
          ) : (
            <>
              <div className="store-chat-board" ref={boardRef}>
                {messages.length === 0 && <p className="store-chat-hint">Escribe tu consulta. Te respondemos desde el portal.</p>}
                {messages.map((m) => (
                  <div key={m.id} className={m.direction === "in" ? "wa-msg is-out" : "wa-msg is-in"}>
                    {m.image ? (
                      <a href={m.image} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginBottom: m.text ? "0.35rem" : 0 }}>
                        <img
                          src={m.image}
                          alt="Imagen enviada en el chat"
                          loading="lazy"
                          style={{ maxWidth: "100%", maxHeight: "200px", borderRadius: "8px", display: "block", objectFit: "cover" }}
                        />
                      </a>
                    ) : null}
                    {m.text ? <p>{m.text}</p> : null}
                  </div>
                ))}
              </div>
              {chatError ? <p className="store-chat-error">{chatError}</p> : null}
              <form className="store-chat-bar" onSubmit={sendStoreReply}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleStoreImage}
                  style={{ display: "none" }}
                />
                <button
                  type="button"
                  aria-label="Enviar imagen"
                  title="Enviar imagen"
                  disabled={uploadingImg}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    background: "transparent",
                    color: "#7c686d",
                    border: "1px solid rgba(0,0,0,0.12)",
                    borderRadius: "999px",
                    width: "34px",
                    height: "34px",
                    flexShrink: 0,
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <ImageGlyph />
                </button>
                <input
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (chatError) setChatError("");
                  }}
                  placeholder={uploadingImg ? "Subiendo imagen…" : "Escribe un mensaje"}
                />
                <button type="submit" aria-label="Enviar" disabled={!draft.trim() || uploadingImg}>
                  <SendIcon size={15} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
      <div className="social-float-bubbles" hidden={!open}>
        {LINKS.map((link) => (
          <a
            key={link.id}
            className={`social-bubble is-${link.id}`}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.label}
          >
            <SocialGlyph id={link.id} />
            <span>{link.label}</span>
          </a>
        ))}
      </div>
      <div className="social-float-actions">
        <button
          type="button"
          className="social-float-toggle is-chat"
          aria-expanded={chatOpen}
          aria-label={unread > 0 ? `Abrir chat de la tienda, ${unread} sin leer` : "Abrir chat de la tienda"}
          onClick={() => {
            setChatOpen((value) => !value);
            setOpen(false);
          }}
        >
          {chatOpen ? <CloseGlyph /> : <ChatGlyph />}
          {!chatOpen && unread > 0 && <span className="store-chat-unread">{unread > 9 ? "9+" : unread}</span>}
        </button>
        <button
          type="button"
          className="social-float-toggle is-share"
          aria-expanded={open}
          aria-label={open ? "Cerrar redes" : "Abrir redes y WhatsApp"}
          onClick={() => {
            setOpen((value) => !value);
            setChatOpen(false);
          }}
        >
          {open ? <CloseGlyph /> : <ShareGlyph />}
        </button>
      </div>
    </div>
  );
}

function SocialGlyph({ id }) {
  if (id === "whatsapp") return <WhatsAppIcon size={20} />;
  if (id === "instagram") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="4" y="4" width="16" height="16" rx="4.5" />
        <circle cx="12" cy="12" r="3.5" />
        <circle cx="16.6" cy="7.4" r="0.7" fill="currentColor" />
      </svg>
    );
  }
  if (id === "facebook") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M14.2 20v-6.1h2l.3-2.4h-2.3V9.9c0-.7.2-1.2 1.2-1.2H16.6V6.6c-.3 0-1.1-.1-2.1-.1-2.1 0-3.5 1.3-3.5 3.6v2h-2.3v2.4h2.3V20h3.2Z" />
      </svg>
    );
  }
  if (id === "tiktok") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M14.6 3h-2.9v11.6a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V9.2a5.4 5.4 0 1 0 4.6 5.4V8.7a7 7 0 0 0 4.1 1.3V7.1a4.2 4.2 0 0 1-4.1-4.1Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 3a9 9 0 0 0-3.3 17.4c-.1-.8-.1-1.9 0-2.7l1.1-4.6s-.3-.6-.3-1.4c0-1.3.8-2.3 1.7-2.3.8 0 1.2.6 1.2 1.3 0 .8-.5 2-.8 3.1-.2.9.5 1.7 1.4 1.7 1.7 0 3-1.8 3-4.4 0-2.3-1.6-3.9-4-3.9-2.7 0-4.3 2-4.3 4.2 0 .8.3 1.7.7 2.2l-.3 1.1c-.2.1-.4 0-.4.1-1.2-.6-2-2.4-2-3.8 0-3.1 2.3-6 6.5-6 3.4 0 6.1 2.4 6.1 5.7 0 3.4-2.1 6.1-5.1 6.1-1 0-1.9-.5-2.2-1.1l-.6 2.3c-.2.9-.8 1.9-1.2 2.6A9 9 0 1 0 12 3Z" />
    </svg>
  );
}

function ChatGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3h9A2.5 2.5 0 0 1 19 5.5v7A2.5 2.5 0 0 1 16.5 15H10l-3.6 3.2c-.5.4-1.4.1-1.4-.6V15A2.5 2.5 0 0 1 5 12.5v-7Z" />
    </svg>
  );
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <circle cx="18" cy="5" r="2.4" />
      <circle cx="6" cy="12" r="2.4" />
      <circle cx="18" cy="19" r="2.4" />
      <path d="M8.1 11.1 15.9 6.9M8.1 12.9l7.8 4.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function CloseGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function ImageGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-4.5-4.5L7 20" />
    </svg>
  );
}
