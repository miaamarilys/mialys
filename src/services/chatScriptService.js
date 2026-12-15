const STORAGE_KEY = "mialys_chat_scripts";
const EVENT = "mialys-chat-scripts-updated";

export const SCRIPT_CATEGORIES = ["Saludo", "Pedidos", "Envíos", "Atención"];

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

function normalizeScript(script) {
  return {
    id: String(script.id || "").trim() || `script-${Date.now()}`,
    title: String(script.title || "").trim(),
    category: SCRIPT_CATEGORIES.includes(script.category) ? script.category : "Atención",
    body: String(script.body || "").trim(),
    active: script.active !== false,
  };
}

export function loadChatScripts() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) {
      return saved.map(normalizeScript).filter((s) => s.title && s.body);
    }
  } catch {}
  return defaultChatScripts();
}

export function saveChatScripts(list) {
  const next = (list || []).map(normalizeScript).filter((s) => s.title && s.body);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
  return next;
}

export function activeChatScripts() {
  return loadChatScripts().filter((s) => s.active);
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
