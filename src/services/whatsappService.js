import { appendChatMessage, getLocalConversations, mergeConversations } from "./chatService.js";

export async function getWhatsAppStatus() {
  return { configured: true, local: true };
}

export async function sendWhatsAppMessage({ to, text, name, source, direction = "out" }) {
  const local = appendChatMessage({
    phone: to,
    name,
    text,
    direction,
    source: source || "portal",
  });
  if (!local) return { ok: false, error: "Falta el teléfono o el mensaje" };

  try {
    const res = await fetch(direction === "in" ? "/api/whatsapp/inbound" : "/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, text, name, source }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: true, local: true, warning: data.error };
  } catch {}

  return { ok: true };
}

export async function getWhatsAppConversations() {
  const local = getLocalConversations();
  try {
    const res = await fetch("/api/whatsapp/conversations");
    if (!res.ok) return local;
    const data = await res.json();
    const remote = Array.isArray(data.conversations) ? data.conversations : [];
    return mergeConversations(local, remote);
  } catch {
    return local;
  }
}
