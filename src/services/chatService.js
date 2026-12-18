const CHAT_KEY = "mialys_portal_chats";
const READ_KEY = "mialys_chat_read_at";
const CUSTOMER_READ_KEY = "mialys_chat_customer_read_at";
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
  const imgMark = msg.image ? `|img:${String(msg.image).slice(-24)}` : "";
  return `${msg.direction}|${String(msg.text || "").trim()}${imgMark}|${String(msg.at || "").slice(0, 16)}`;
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

function timeMs(value) {
  const parsed = Date.parse(String(value || ""));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function lastInboundAt(convo) {
  const msgs = convo?.messages || [];
  for (let i = msgs.length - 1; i >= 0; i -= 1) {
    if (msgs[i]?.direction === "in") return String(msgs[i].at || "");
  }
  return "";
}

function readReceipts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(READ_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getChatReadAt(phone) {
  return String(readReceipts()[chatPhone(phone)] || "");
}

export function setChatReadAt(phone, at = new Date().toISOString()) {
  const id = chatPhone(phone);
  if (!id) return "";
  const stamp = String(at || new Date().toISOString());
  const all = readReceipts();
  if (timeMs(stamp) < timeMs(all[id])) return all[id];
  all[id] = stamp;
  try {
    localStorage.setItem(READ_KEY, JSON.stringify(all));
  } catch {}
  return stamp;
}

function effectiveReadAt(convo) {
  const stored = getChatReadAt(convo?.phone);
  const fromConvo = String(convo?.lastReadAt || "");
  return timeMs(stored) >= timeMs(fromConvo) ? stored || fromConvo : fromConvo;
}

function withReadState(convo) {
  if (!convo) return convo;
  const lastReadAt = effectiveReadAt(convo);
  const lastIn = lastInboundAt(convo);
  if (lastReadAt && lastIn && timeMs(lastReadAt) >= timeMs(lastIn)) {
    return { ...convo, lastReadAt, unread: 0 };
  }
  return { ...convo, lastReadAt };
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
    return mergeConversations(parsed).map((convo) => {
      if (convo.lastReadAt) setChatReadAt(convo.phone, convo.lastReadAt);
      return withReadState(convo);
    });
  } catch {
    return [];
  }
}

function writeLocal(list, notify = true) {
  const payload = JSON.stringify(list);
  try {
    if (localStorage.getItem(CHAT_KEY) === payload) return;
  } catch {}
  localStorage.setItem(CHAT_KEY, payload);
  if (!notify) return;
  window.dispatchEvent(new Event(CHAT_EVENT));
  getChannel()?.postMessage({ type: "sync" });
}

export function getLocalConversations() {
  return readLocal();
}

export function setLocalConversations(list, notify = true) {
  writeLocal(mergeConversations(readLocal(), Array.isArray(list) ? list : []), notify);
}

export function appendChatMessage({ phone, name, text = "", image = "", direction = "out", source = "portal", avatar = "" }) {
  const id = chatPhone(phone);
  const body = String(text || "").trim();
  const img = String(image || "").trim();
  if (!id || (!body && !img)) return null;
  const now = new Date().toISOString();
  const msgEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    direction,
    text: body,
    at: now,
    source: source || "web",
  };
  if (img) msgEntry.image = img;
  const next = mergeConversations(readLocal(), [
    {
      phone: id,
      name: name || id,
      avatar: avatar || "",
      updatedAt: now,
      source: source || "web",
      unread: direction === "in" ? 1 : 0,
      messages: [msgEntry],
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
      map.set(convo.phone, withReadState(convo));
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
    if (timeMs(convo.lastReadAt) >= timeMs(current.lastReadAt)) {
      current.lastReadAt = convo.lastReadAt || current.lastReadAt;
    }
    if (typeof convo.unread === "number") {
      if (timeMs(incomingLastIn) > timeMs(currentLastIn)) current.unread = convo.unread;
      else if (typeof current.unread !== "number") current.unread = convo.unread;
      else current.unread = Math.min(Number(current.unread) || 0, convo.unread);
    }
    map.set(convo.phone, withReadState(current));
  });
  return [...map.values()]
    .map(withReadState)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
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
  const readAt = effectiveReadAt(convo);
  if (readAt) {
    return (convo.messages || []).filter(
      (msg) => msg.direction === "in" && timeMs(msg.at) > timeMs(readAt)
    ).length;
  }
  return Math.max(0, Number(convo?.unread) || 0);
}

export function totalUnread(list) {
  const rows = Array.isArray(list) ? list : getLocalConversations();
  return rows.reduce((sum, convo) => sum + unreadCount(convo), 0);
}

function customerReceipts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOMER_READ_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getCustomerReadAt(phone) {
  return String(customerReceipts()[chatPhone(phone)] || "");
}

export function setCustomerReadAt(phone, at = new Date().toISOString()) {
  const id = chatPhone(phone);
  if (!id) return "";
  const stamp = String(at || new Date().toISOString());
  const all = customerReceipts();
  if (timeMs(stamp) < timeMs(all[id])) return all[id];
  all[id] = stamp;
  try {
    localStorage.setItem(CUSTOMER_READ_KEY, JSON.stringify(all));
  } catch {}
  return stamp;
}

export function customerUnreadCount(convo) {
  if (!convo) return 0;
  const readAt = getCustomerReadAt(convo.phone);
  const replies = (convo.messages || []).filter((msg) => msg.direction === "out");
  if (!readAt) return replies.length;
  return replies.filter((msg) => timeMs(msg.at) > timeMs(readAt)).length;
}

export function lastPreview(convo) {
  const msgs = convo?.messages || [];
  const last = msgs[msgs.length - 1];
  if (!last) return "Sin mensajes";
  if (last.image && last.text) return `📷 ${last.text}`;
  if (last.image) return "📷 Imagen";
  return last.text || "Sin mensajes";
}
