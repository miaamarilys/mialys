const VISITS_KEY = "mialys_page_visits";

function readStore() {
  try {
    const raw = localStorage.getItem(VISITS_KEY);
    if (!raw) return { events: [] };
    const parsed = JSON.parse(raw);
    return { events: Array.isArray(parsed?.events) ? parsed.events : [] };
  } catch {
    return { events: [] };
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(VISITS_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn("No se pudo guardar visitas:", err);
  }
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function seedBaselineVisits() {
  const now = new Date();
  const events = [];
  for (let i = 27; i >= 0; i -= 1) {
    const day = new Date(now);
    day.setDate(now.getDate() - i);
    const weekday = day.getDay();
    const base = weekday === 0 || weekday === 6 ? 2 : 4;
    const extra = (day.getDate() + weekday) % 4;
    const count = base + extra;
    for (let n = 0; n < count; n += 1) {
      const at = new Date(day);
      at.setHours(9 + (n % 10), (n * 7) % 60, 0, 0);
      events.push({ at: at.toISOString(), path: n % 5 === 0 ? "/catalogo" : "/" });
    }
  }
  const store = { events, seeded: true };
  writeStore(store);
  return store;
}

export function ensureVisitBaseline() {
  const store = readStore();
  if (store.events.length > 0) return store;
  return seedBaselineVisits();
}

export function recordPageVisit(path = "/") {
  const store = ensureVisitBaseline();
  const now = Date.now();
  const last = store.events[store.events.length - 1];
  if (last && now - new Date(last.at).getTime() < 8000) {
    return getVisitStats(store);
  }
  store.events.push({ at: new Date(now).toISOString(), path });
  writeStore(store);
  return getVisitStats(store);
}

export function getVisitStats(store = ensureVisitBaseline()) {
  const now = new Date();
  const events = store.events || [];
  const monthEvents = events.filter((e) => {
    const d = new Date(e.at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const todayCount = events.filter((e) => sameDay(new Date(e.at), now)).length;

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(now.getDate() - (6 - i));
    const visits = events.filter((e) => sameDay(new Date(e.at), d)).length;
    return {
      date: d.toISOString(),
      label: d.toLocaleDateString("es-EC", { weekday: "short" }).replace(".", ""),
      day: d.getDate(),
      visits,
    };
  });

  return {
    total: events.length,
    monthCount: monthEvents.length,
    todayCount,
    last7,
  };
}
