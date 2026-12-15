const CHAT_KEY = "mialys_portal_chats";
const VISITOR_KEY = "mialys_chat_visitor";
const CHAT_EVENT = "mialys-chat";
const CHANNEL_NAME = "mialys-chat-bus";

let chatChannel;
function getChannel() {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!chatChannel) chatChannel = new BroadcastChannel(CHANNEL_NAME);
  return chatChannel;
}

export function chatPhone(phone) {
  const raw = String(phone || "").trim();
  if (raw.startsWith("google:")) return raw.toLowerCase();
  if (raw.includes("@")) return `google:${raw.toLowerCase()}`;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("593")) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `593${digits.slice(1)}`;
  if (digits.length === 9) return `593${digits}`;
  return digits;
}

export function formatChatPhone(phone) {
  const id = chatPhone(phone);
  if (!id) return "";
  if (id.startsWith("google:")) return id.slice(7);
  if (id.startsWith("593") && id.length === 12) return `0${id.slice(3)}`;
  return id;
}

export function customerChatId(user) {
  if (!user) return "";
  if (user.phone) return chatPhone(user.phone);
  if (user.email) return `google:${String(user.email).toLowerCase()}`;
  return "";
}

function messageKey(msg) {
  return `${msg.direction}|${String(msg.text || "").trim()}|${String(msg.at || "").slice(0, 16)}`;
}

function dedupeMessages(messages) {
  const seen = new Set();
  return (messages || []).filter((msg) => {
    const key = messageKey(msg);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function lastInboundAt(convo) {
  const msgs = convo?.messages || [];
  for (let i = msgs.length - 1; i >= 0; i -= 1) {
    if (msgs[i]?.direction === "in") return String(msgs[i].at || "");
  }
  return "";
}

function normalizeConvo(convo) {
  if (!convo) return null;
  const phone = chatPhone(convo.phone);
  if (!phone) return null;
  const messages = dedupeMessages(convo.messages).sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
  return {
    ...convo,
    phone,
    name: convo.name || phone,
    messages,
    updatedAt: convo.updatedAt || messages[messages.length - 1]?.at || "",
  };
}

function readLocal() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return mergeConversations(parsed);
  } catch {
    return [];
  }
}

function writeLocal(list) {
  localStorage.setItem(CHAT_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(CHAT_EVENT));
  getChannel()?.postMessage({ type: "sync" });
}

export function getLocalConversations() {
  return readLocal();
}

export function setLocalConversations(list) {
  writeLocal(mergeConversations(Array.isArray(list) ? list : []));
}

export function appendChatMessage({ phone, name, text, direction = "out", source = "portal", avatar = "" }) {
  const id = chatPhone(phone);
  const body = String(text || "").trim();
  if (!id || !body) return null;
  const now = new Date().toISOString();
  const next = mergeConversations(readLocal(), [
    {
      phone: id,
      name: name || id,
      avatar: avatar || "",
      updatedAt: now,
      source: source || "web",
      unread: direction === "in" ? 1 : 0,
      messages: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          direction,
          text: body,
          at: now,
          source: source || "web",
        },
      ],
    },
  ]);
  writeLocal(next);
  return next.find((c) => c.phone === id) || null;
}

export function mergeConversations(...lists) {
  const map = new Map();
  lists.flat().forEach((raw) => {
    const convo = normalizeConvo(raw);
    if (!convo) return;
    const current = map.get(convo.phone);
    if (!current) {
      map.set(convo.phone, convo);
      return;
    }
    if (convo.name && convo.name !== convo.phone) current.name = convo.name;
    if (convo.avatar) current.avatar = convo.avatar;
    const incomingLastIn = lastInboundAt(convo);
    const currentLastIn = lastInboundAt(current);
    const seen = new Set((current.messages || []).map(messageKey));
    (convo.messages || []).forEach((msg) => {
      const key = messageKey(msg);
      if (seen.has(key)) return;
      seen.add(key);
      current.messages.push(msg);
    });
    current.messages.sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
    if (String(convo.updatedAt || "") > String(current.updatedAt || "")) current.updatedAt = convo.updatedAt;
    if (String(convo.lastReadAt || "") > String(current.lastReadAt || "")) {
      current.lastReadAt = convo.lastReadAt;
    }
    if (typeof convo.unread === "number") {
      if (incomingLastIn > currentLastIn) current.unread = convo.unread;
      else if (typeof current.unread !== "number") current.unread = convo.unread;
      else current.unread = Math.min(Number(current.unread) || 0, convo.unread);
    }
  });
  return [...map.values()].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

export function subscribeChats(onChange) {
  const notify = () => onChange();
  window.addEventListener(CHAT_EVENT, notify);
  window.addEventListener("storage", notify);
  const channel = getChannel();
  channel?.addEventListener("message", notify);
  return () => {
    window.removeEventListener(CHAT_EVENT, notify);
    window.removeEventListener("storage", notify);
    channel?.removeEventListener("message", notify);
  };
}

export function getChatVisitor() {
  try {
    const parsed = JSON.parse(localStorage.getItem(VISITOR_KEY) || "null");
    if (parsed?.phone && parsed?.name) return parsed;
  } catch {}
  return null;
}

export function saveChatVisitor({ name, phone }) {
  const visitor = { name: String(name || "").trim(), phone: chatPhone(phone) };
  if (!visitor.name || !visitor.phone) return null;
  localStorage.setItem(VISITOR_KEY, JSON.stringify(visitor));
  return visitor;
}

export function unreadCount(convo) {
  const readAt = String(convo?.lastReadAt || "");
  if (readAt) {
    return (convo.messages || []).filter((msg) => msg.direction === "in" && String(msg.at || "") > readAt).length;
  }
  return Math.max(0, Number(convo?.unread) || 0);
}

export function lastPreview(convo) {
  const msgs = convo?.messages || [];
  return msgs[msgs.length - 1]?.text || "Sin mensajes";
}
