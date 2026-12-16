import {
  appendChatMessage,
  chatPhone,
  getLocalConversations,
  mergeConversations,
  setChatReadAt,
  setLocalConversations,
} from "./chatService.js";
import { hasFirebase, listCollection, saveDoc } from "./firebaseStore.js";

export async function getWhatsAppStatus() {
  return { configured: true, local: true };
}

export async function sendWhatsAppMessage({ to, text, name, source, direction = "out", avatar = "" }) {
  await getWhatsAppConversations().catch(() => []);
  const local = appendChatMessage({
    phone: to,
    name,
    text,
    direction,
    source: source || "portal",
    avatar,
  });
  if (!local) return { ok: false, error: "Falta el teléfono o el mensaje" };

  if (hasFirebase() && local.phone) {
    try {
      await saveDoc("chats", local.phone, local);
    } catch {}
  }

  try {
    const res = await fetch(direction === "in" ? "/api/whatsapp/inbound" : "/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, text, name, source, avatar }),
    });
    const data = await res.json().catch(() => ({}));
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
  const saved = local.find((convo) => chatPhone(convo.phone) === id);
  if (hasFirebase() && saved?.phone) {
    try {
      await saveDoc("chats", saved.phone, { unread: 0, lastReadAt: readAt });
    } catch {}
  }
  try {
    await fetch("/api/whatsapp/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: id, lastReadAt: readAt }),
    });
  } catch {}
  return local;
}

export async function getWhatsAppConversations() {
  const local = getLocalConversations();
  let remote = [];
  if (hasFirebase()) {
    try {
      const rows = await listCollection("chats");
      if (Array.isArray(rows)) remote = rows;
    } catch {}
  }
  try {
    const res = await fetch("/api/whatsapp/conversations");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.conversations)) remote = [...remote, ...data.conversations];
    }
  } catch {}
  const merged = mergeConversations(getLocalConversations(), remote);
  setLocalConversations(merged, false);
  return getLocalConversations();
}
