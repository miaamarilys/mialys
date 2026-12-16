const STORAGE_KEY = "mialys_chat_scripts";
const EVENT = "mialys-chat-scripts-updated";

export const SCRIPT_CATEGORIES = ["Saludo", "Pedidos", "Envíos", "Atención"];
export const NODE_KINDS = ["mensaje", "botones", "fin"];

export function defaultChatScripts() {
  return [
    {
      id: "saludo",
      title: "Saludo",
      category: "Saludo",
      body: "Hola, gracias por escribir a Mialys Skin. ¿En qué te podemos ayudar hoy?",
      active: true,
    },
    {
      id: "pedido-recibido",
      title: "Pedido recibido",
      category: "Pedidos",
      body: "Recibimos tu pedido. En cuanto confirmemos el pago te avisamos para alistar el envío.",
      active: true,
    },
    {
      id: "pedido-pagado",
      title: "Pedido pagado",
      category: "Pedidos",
      body: "Ya está pagado tu pedido. Lo estamos preparando y te avisamos cuando salga de camino.",
      active: true,
    },
    {
      id: "envio-quito",
      title: "Envío Quito",
      category: "Envíos",
      body: "El envío dentro de Quito suele llegar en 24 a 48 horas hábiles. Te confirmamos cuando el motorizado salga.",
      active: true,
    },
    {
      id: "envio-fuera",
      title: "Envío fuera de Quito",
      category: "Envíos",
      body: "Para envíos fuera de Quito usamos courier. El tiempo estimado es de 2 a 5 días hábiles según la ciudad.",
      active: true,
    },
    {
      id: "horario",
      title: "Horario",
      category: "Atención",
      body: "Atendemos de lunes a sábado. Si nos escribes fuera de horario, te respondemos apenas estemos en línea.",
      active: true,
    },
    {
      id: "gracias",
      title: "Cierre",
      category: "Atención",
      body: "Gracias por confiar en Mialys Skin. Cualquier duda sobre tu pedido, aquí estamos.",
      active: true,
    },
  ];
}

function normalizeReply(reply, index) {
  const label = String(reply?.label || reply?.title || "").trim().slice(0, 20);
  const text = String(reply?.text || reply?.body || "").trim();
  const id = String(reply?.id || `r${index + 1}`).trim() || `r${index + 1}`;
  if (!label || !text) return null;
  const nextId = String(reply?.nextId || "").trim();
  return { id, label, text, nextId };
}

function normalizeScript(script) {
  const replies = Array.isArray(script.replies)
    ? script.replies.map(normalizeReply).filter(Boolean)
    : [];
  return {
    id: String(script.id || "").trim() || `script-${Date.now()}`,
    title: String(script.title || "").trim(),
    category: SCRIPT_CATEGORIES.includes(script.category) ? script.category : "Atención",
    body: String(script.body || "").trim(),
    replies,
    afterId: String(script.afterId || "").trim(),
    kind: NODE_KINDS.includes(script.kind) ? script.kind : "mensaje",
    active: script.active !== false,
  };
}

export function loadChatScripts() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) {
      return saved.map(normalizeScript).filter((s) => s.title && (s.kind === "fin" || s.body || s.replies.length));
    }
  } catch {}
  return defaultChatScripts();
}

export function saveChatScripts(list) {
  const next = (list || []).map(normalizeScript).filter((s) => s.title && (s.kind === "fin" || s.body || s.replies.length));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
  return next;
}

export function activeChatScripts() {
  return loadChatScripts().filter((s) => s.active);
}

/** Un mensaje de Mialys, como un flujo de WhatsApp: texto y botones de respuesta. */
export function scriptToWhatsAppFlow(script) {
  const item = normalizeScript(script);
  const nodes = [
    { id: "1", type: "startNode", data: { label: "Inicio" } },
    { id: "2", type: "textMessageNode", data: { text: item.body || item.title } },
  ];
  const edges = [{ source: "1", target: "2" }];
  if (!item.replies.length) {
    nodes.push({ id: "end", type: "endNode", data: { label: "Fin" } });
    edges.push({ source: "2", target: "end" });
    return { nodes, edges };
  }
  nodes.push({
    id: "3",
    type: "quickReplyNode",
    data: {
      body: "Elige una opción",
      buttons: item.replies.map((reply) => ({ id: reply.id, title: reply.label })),
    },
  });
  edges.push({ source: "2", target: "3" });
  item.replies.forEach((reply, index) => {
    const nodeId = `a${index + 1}`;
    nodes.push({ id: nodeId, type: "textMessageNode", data: { text: reply.text } });
    nodes.push({ id: `end-${index + 1}`, type: "endNode", data: { label: "Fin" } });
    edges.push({ source: "3", target: nodeId, sourceHandle: reply.id });
    edges.push({ source: nodeId, target: `end-${index + 1}` });
  });
  return { nodes, edges };
}

/** Flujo completo: cada respuesta puede seguir a otro mensaje o terminar en su propio texto. */
export function scriptsToWhatsAppFlow(scripts, entryId) {
  const list = (scripts || []).map(normalizeScript).filter((item) => item.title && (item.kind === "fin" || item.body || item.replies.length));
  const byId = new Map(list.map((item) => [item.id, item]));
  const entry = byId.get(entryId) || list[0];
  if (!entry) return { nodes: [], edges: [] };

  const nodes = [{ id: "1", type: "startNode", data: { label: "Inicio" } }];
  const edges = [];
  const seen = new Set();

  function addScript(script, from) {
    const messageId = `msg-${script.id}`;
    if (!seen.has(script.id)) {
      seen.add(script.id);
      if (script.kind === "fin") {
        nodes.push({ id: messageId, type: "endNode", data: { label: script.title || "Fin" } });
      } else if (script.kind === "botones") {
        nodes.push({
          id: messageId,
          type: "quickReplyNode",
          data: {
            body: script.body || script.title,
            buttons: script.replies.map((reply) => ({ id: reply.id, title: reply.label })),
          },
        });
      } else {
        nodes.push({ id: messageId, type: "textMessageNode", data: { text: script.body || script.title } });
      }
    }
    if (from) edges.push({ ...from, target: messageId });
    if (script.kind === "fin") return;
    if (seen.has(`done-${script.id}`)) return;
    seen.add(`done-${script.id}`);

    if (!script.replies.length) {
      if (script.kind === "botones") return;
      const endId = `end-${script.id}`;
      nodes.push({ id: endId, type: "endNode", data: { label: "Fin" } });
      edges.push({ source: messageId, target: endId });
      return;
    }

    let fromId = messageId;
    if (script.kind !== "botones") {
      fromId = `qr-${script.id}`;
      nodes.push({
        id: fromId,
        type: "quickReplyNode",
        data: {
          body: "Elige una opción",
          buttons: script.replies.map((reply) => ({ id: reply.id, title: reply.label })),
        },
      });
      edges.push({ source: messageId, target: fromId });
    }

    script.replies.forEach((reply) => {
      const next = reply.nextId ? byId.get(reply.nextId) : null;
      if (next) {
        addScript(next, { source: fromId, sourceHandle: reply.id });
        return;
      }
      const answerId = `a-${script.id}-${reply.id}`;
      const endId = `end-${script.id}-${reply.id}`;
      nodes.push({ id: answerId, type: "textMessageNode", data: { text: reply.text } });
      nodes.push({ id: endId, type: "endNode", data: { label: "Fin" } });
      edges.push({ source: fromId, target: answerId, sourceHandle: reply.id });
      edges.push({ source: answerId, target: endId });
    });
  }

  addScript(entry, { source: "1" });
  return { nodes, edges };
}

export function subscribeChatScripts(onChange) {
  const notify = () => onChange(loadChatScripts());
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}
