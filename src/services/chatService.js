const CHAT_KEY = "mialys_portal_chats";
const VISITOR_KEY = "mialys_chat_visitor";
const CHAT_EVENT = "mialys-chat";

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

function dedupeMessages(messages) {
  const seen = new Set();
  return (messages || []).filter((msg) => {
    const key = `${msg.direction}|${msg.text}|${String(msg.at || "").slice(0, 16)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function readLocal() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.map((convo) => ({
      ...convo,
      messages: dedupeMessages(convo.messages),
    }));
  } catch {
    return [];
  }
}

function writeLocal(list) {
  localStorage.setItem(CHAT_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(CHAT_EVENT));
}

export function getLocalConversations() {
  return readLocal().sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

export function setLocalConversations(list) {
  writeLocal(Array.isArray(list) ? list : []);
}

export function appendChatMessage({ phone, name, text, direction = "out", source = "portal" }) {
  const id = chatPhone(phone);
  const body = String(text || "").trim();
  if (!id || !body) return null;
  const list = readLocal();
  const now = new Date().toISOString();
  let convo = list.find((c) => c.phone === id);
  if (!convo) {
    convo = { phone: id, name: name || id, messages: [], updatedAt: now, source: source || "web" };
    list.unshift(convo);
  }
  if (name) convo.name = name;
  convo.updatedAt = now;
  convo.messages = convo.messages || [];
  convo.messages.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    direction,
    text: body,
    at: now,
    source: source || "web",
  });
  list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  writeLocal(list);
  return convo;
}

export function mergeConversations(...lists) {
  const map = new Map();
  lists.flat().forEach((convo) => {
    if (!convo?.phone) return;
    const phone = chatPhone(convo.phone);
    const current = map.get(phone) || { phone, name: convo.name || phone, messages: [], updatedAt: convo.updatedAt };
    if (convo.name) current.name = convo.name;
    const seen = new Set(
      (current.messages || []).map((m) => `${m.direction}|${m.text}|${String(m.at || "").slice(0, 16)}`)
    );
    (convo.messages || []).forEach((msg) => {
      const key = `${msg.direction}|${msg.text}|${String(msg.at || "").slice(0, 16)}`;
      if (seen.has(key)) return;
      seen.add(key);
      current.messages.push(msg);
    });
    current.messages.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    if (String(convo.updatedAt || "") > String(current.updatedAt || "")) current.updatedAt = convo.updatedAt;
    map.set(phone, current);
  });
  return [...map.values()].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

export function subscribeChats(onChange) {
  const notify = () => onChange(getLocalConversations());
  window.addEventListener(CHAT_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHAT_EVENT, notify);
    window.removeEventListener("storage", notify);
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

export function lastPreview(convo) {
  const msgs = convo?.messages || [];
  return msgs[msgs.length - 1]?.text || "Sin mensajes";
}
