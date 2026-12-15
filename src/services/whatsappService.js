import {
  appendChatMessage,
  chatPhone,
  getLocalConversations,
  mergeConversations,
  setLocalConversations,
} from "./chatService.js";

export async function getWhatsAppStatus() {
  return { configured: true, local: true };
}

export async function sendWhatsAppMessage({ to, text, name, source, direction = "out", avatar = "" }) {
  const local = appendChatMessage({
    phone: to,
    name,
    text,
    direction,
    source: source || "portal",
    avatar,
  });
  if (!local) return { ok: false, error: "Falta el teléfono o el mensaje" };

  try {
    const res = await fetch(direction === "in" ? "/api/whatsapp/inbound" : "/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, text, name, source, avatar }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      return { ok: false, error: data.error || "No se pudo enviar el mensaje al portal" };
    }
    if (data.conversation) {
      setLocalConversations(mergeConversations(getLocalConversations(), [data.conversation]));
    }
  } catch {
    return { ok: false, error: "No se pudo conectar el chat. Intenta de nuevo." };
  }

  return { ok: true, conversation: getLocalConversations().find((c) => c.phone === local.phone) || local };
}

export async function markChatRead(phone) {
  const id = chatPhone(phone);
  if (!id) return getLocalConversations();
  const local = getLocalConversations().map((convo) => {
    if (chatPhone(convo.phone) !== id) return convo;
    const inbound = [...(convo.messages || [])].reverse().find((msg) => msg.direction === "in");
    return { ...convo, unread: 0, lastReadAt: inbound?.at || new Date().toISOString() };
  });
  setLocalConversations(local);
  try {
    await fetch("/api/whatsapp/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: id }),
    });
  } catch {}
  return local;
}

export async function getWhatsAppConversations() {
  const local = getLocalConversations();
  try {
    const res = await fetch("/api/whatsapp/conversations");
    if (!res.ok) return local;
    const data = await res.json();
    const remote = Array.isArray(data.conversations) ? data.conversations : [];
    const merged = mergeConversations(local, remote);
    setLocalConversations(merged);
    return merged;
  } catch {
    return local;
  }
}
