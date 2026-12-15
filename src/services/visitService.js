const TZ = "America/Guayaquil";

export function emptyVisitStats() {
  return {
    ok: true,
    todayCount: 0,
    monthCount: 0,
    yearCount: 0,
    byHour: {},
    byDay: {},
    series: [],
  };
}

export function tzParts(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const out = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = part.value;
  }
  return out;
}

export function dayKeyFrom(value) {
  const parts = tzParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function monthKeyFrom(value) {
  const parts = tzParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}`;
}

export function hourKeyFrom(value) {
  const parts = tzParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}`;
}

export function recordPageVisit(path = "/") {
  const pathName = String(path || "/").split("?")[0];
  if (pathName === "/login" || pathName === "/registro") return;
  try {
    const last = Number(sessionStorage.getItem("mialys_visit_at") || 0);
    if (Date.now() - last < 8000) return;
    sessionStorage.setItem("mialys_visit_at", String(Date.now()));
  } catch {}
  fetch("/api/visits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: pathName || "/" }),
    keepalive: true,
  }).catch(() => {});
}

export async function fetchVisitStats({ view = "month", date } = {}) {
  try {
    const params = new URLSearchParams({ view });
    if (date) params.set("date", date);
    const res = await fetch(`/api/visits/stats?${params.toString()}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return emptyVisitStats();
    return data;
  } catch {
    return emptyVisitStats();
  }
}

export function buildActivityBuckets(view, cursor = new Date()) {
  const parts = tzParts(cursor);
  if (!parts) return [];
  if (view === "day") {
    return Array.from({ length: 24 }, (_, hour) => {
      const hh = String(hour).padStart(2, "0");
      return { key: `${parts.year}-${parts.month}-${parts.day}T${hh}`, label: hh, sub: "h" };
    });
  }
  if (view === "year") {
    return Array.from({ length: 12 }, (_, index) => {
      const mm = String(index + 1).padStart(2, "0");
      return { key: `${parts.year}-${mm}`, label: mm, sub: parts.year };
    });
  }
  const last = new Date(Number(parts.year), Number(parts.month), 0).getDate();
  return Array.from({ length: last }, (_, index) => {
    const dd = String(index + 1).padStart(2, "0");
    return { key: `${parts.year}-${parts.month}-${dd}`, label: String(index + 1), sub: parts.month };
  });
}

export function visitsForBucket(stats, key, view) {
  if (view === "day") return Number(stats?.byHour?.[key] || 0);
  if (view === "year") {
    let total = 0;
    const prefix = `${key}-`;
    for (const [day, count] of Object.entries(stats?.byDay || {})) {
      if (day.startsWith(prefix)) total += Number(count || 0);
    }
    return total;
  }
  return Number(stats?.byDay?.[key] || 0);
}

export function getVisitStats() {
  return emptyVisitStats();
}
