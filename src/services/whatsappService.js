import {
  appendChatMessage,
  chatPhone,
  customerChatId,
  getChatVisitor,
  getLocalConversations,
  mergeConversations,
  setChatReadAt,
  setLocalConversations,
} from "./chatService.js";
import { getCustomer, isStaffUser } from "./customerAuth.js";

export async function getWhatsAppStatus() {
  try {
    const res = await fetch("/api/whatsapp/status", { credentials: "same-origin" });
    if (res.ok) return await res.json();
  } catch {}
  return { configured: true, local: true };
}

export async function sendWhatsAppMessage({ to, text = "", image = "", name, source, direction = "out", avatar = "" }) {
  const local = appendChatMessage({
    phone: to,
    name,
    text,
    image,
    direction,
    source: source || "portal",
    avatar,
  });
  if (!local) return { ok: false, error: "Falta el teléfono, el mensaje o la imagen" };

  try {
    const res = await fetch(direction === "in" ? "/api/whatsapp/inbound" : "/api/whatsapp/send", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, text, image, name, source, avatar }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || "No se pudo enviar el mensaje." };
    }
    if (data.conversation) {
      setLocalConversations(mergeConversations(getLocalConversations(), [data.conversation]));
    }
  } catch {}

  return { ok: true, conversation: getLocalConversations().find((c) => c.phone === local.phone) || local };
}

export async function markChatRead(phone) {
  const id = chatPhone(phone);
  if (!id) return getLocalConversations();
  const readAt = setChatReadAt(id);
  const local = getLocalConversations().map((convo) => {
    if (chatPhone(convo.phone) !== id) return convo;
    return { ...convo, unread: 0, lastReadAt: readAt };
  });
  setLocalConversations(local);
  try {
    await fetch("/api/whatsapp/read", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: id, lastReadAt: readAt }),
    });
  } catch {}
  return local;
}

export async function getWhatsAppConversations(phoneFilter = "") {
  let remote = [];
  const user = getCustomer();
  const isStaff = isStaffUser(user);
  const ownPhone =
    phoneFilter ||
    (!isStaff ? customerChatId(user) || getChatVisitor()?.phone || "" : "");

  const query = !isStaff && ownPhone ? `?phone=${encodeURIComponent(ownPhone)}` : "";
  try {
    const res = await fetch(`/api/whatsapp/conversations${query}`, { credentials: "same-origin" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.conversations)) remote = data.conversations;
    }
  } catch {}
  const merged = mergeConversations(getLocalConversations(), remote);
  setLocalConversations(merged, false);
  return getLocalConversations();
}
