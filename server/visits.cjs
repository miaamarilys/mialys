const fs = require("fs");
const os = require("os");
const path = require("path");
const { firestoreSaveDoc, firestoreList } = require("./firestoreRest.cjs");
const { resolveSessionUser, isStaffRole } = require("./customerAuth.cjs");

const TZ = "America/Guayaquil";
const STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "mialys-visits.json")
  : path.join(__dirname, "..", ".data", "visits.json");

const lastHitByIp = new Map();

function ensureDir() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function emptyStore() {
  return { byHour: {}, byDay: {} };
}

function readStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) return emptyStore();
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    return {
      byHour: parsed?.byHour && typeof parsed.byHour === "object" ? parsed.byHour : {},
      byDay: parsed?.byDay && typeof parsed.byDay === "object" ? parsed.byDay : {},
    };
  } catch {
    return emptyStore();
  }
}

async function hydrateStore() {
  const local = readStore();
  const remote = (await firestoreList("visits"))[0];
  if (!remote) return local;
  return {
    byHour: { ...(remote.byHour || {}), ...local.byHour },
    byDay: { ...(remote.byDay || {}), ...local.byDay },
  };
}

async function writeStore(store) {
  ensureDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store), "utf8");
  await firestoreSaveDoc("visits", "summary", store).catch(() => {});
}

function tzParts(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const out = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = part.value;
  }
  return out;
}

function dayKey(parts) {
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function monthKey(parts) {
  return `${parts.year}-${parts.month}`;
}

function hourKey(parts) {
  return `${dayKey(parts)}T${parts.hour}`;
}

function prune(store, now = new Date()) {
  const keepHoursFrom = new Date(now);
  keepHoursFrom.setDate(keepHoursFrom.getDate() - 45);
  const keepDaysFrom = new Date(now);
  keepDaysFrom.setFullYear(keepDaysFrom.getFullYear() - 3);
  const hourCut = hourKey(tzParts(keepHoursFrom));
  const dayCut = dayKey(tzParts(keepDaysFrom));
  for (const key of Object.keys(store.byHour)) {
    if (key < hourCut) delete store.byHour[key];
  }
  for (const key of Object.keys(store.byDay)) {
    if (key < dayCut) delete store.byDay[key];
  }
}

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || req.socket?.remoteAddress || "local";
}

function skipPath(pathname) {
  const pathName = String(pathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (pathName === "/login" || pathName === "/registro") return true;
  return false;
}

function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
      resolve(req.body);
      return;
    }
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 8000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function daysInMonth(year, month) {
  return new Date(Number(year), Number(month), 0).getDate();
}

function buildSeries(store, view, refParts) {
  const year = refParts.year;
  const month = refParts.month;
  const day = refParts.day;
  const points = [];

  if (view === "day") {
    for (let hour = 0; hour < 24; hour += 1) {
      const hh = String(hour).padStart(2, "0");
      const key = `${year}-${month}-${day}T${hh}`;
      points.push({
        key,
        label: hh,
        sub: "h",
        visits: Number(store.byHour[key] || 0),
      });
    }
    return points;
  }

  if (view === "year") {
    for (let m = 1; m <= 12; m += 1) {
      const mm = String(m).padStart(2, "0");
      const key = `${year}-${mm}`;
      let visits = 0;
      for (const [dayKeyValue, count] of Object.entries(store.byDay)) {
        if (dayKeyValue.startsWith(`${key}-`)) visits += Number(count || 0);
      }
      points.push({ key, label: mm, sub: year, visits });
    }
    return points;
  }

  const last = daysInMonth(year, month);
  for (let d = 1; d <= last; d += 1) {
    const dd = String(d).padStart(2, "0");
    const key = `${year}-${month}-${dd}`;
    points.push({
      key,
      label: String(d),
      sub: month,
      visits: Number(store.byDay[key] || 0),
    });
  }
  return points;
}

function totals(store, nowParts) {
  const today = dayKey(nowParts);
  const month = monthKey(nowParts);
  const year = nowParts.year;
  let todayCount = Number(store.byDay[today] || 0);
  let monthCount = 0;
  let yearCount = 0;
  for (const [key, count] of Object.entries(store.byDay)) {
    const n = Number(count || 0);
    if (key.startsWith(`${month}-`)) monthCount += n;
    if (key.startsWith(`${year}-`)) yearCount += n;
  }
  return { todayCount, monthCount, yearCount };
}

async function handleVisits(req, res, url) {
  const pathName = url.pathname;
  const method = req.method;

  if (pathName === "/api/visits" && method === "POST") {
    const body = await readBody(req);
    const visitPath = String(body.path || "/");
    if (skipPath(visitPath) || String(visitPath).includes("admin=true")) {
      res.end(JSON.stringify({ ok: true, skipped: true }));
      return true;
    }
    const ip = clientIp(req);
    const now = Date.now();
    const last = lastHitByIp.get(ip) || 0;
    if (now - last < 8000) {
      res.end(JSON.stringify({ ok: true, skipped: true }));
      return true;
    }
    lastHitByIp.set(ip, now);
    const store = await hydrateStore();
    const parts = tzParts(new Date());
    const hKey = hourKey(parts);
    const dKey = dayKey(parts);
    store.byHour[hKey] = Number(store.byHour[hKey] || 0) + 1;
    store.byDay[dKey] = Number(store.byDay[dKey] || 0) + 1;
    prune(store);
    await writeStore(store);
    res.end(JSON.stringify({ ok: true }));
    return true;
  }

  if (pathName === "/api/visits/stats" && method === "GET") {
    const actor = await resolveSessionUser(req);
    if (!actor || !isStaffRole(actor.role)) {
      res.statusCode = actor ? 403 : 401;
      res.end(JSON.stringify({ ok: false, error: "Acceso restringido al equipo de la tienda." }));
      return true;
    }
    const viewRaw = String(url.searchParams.get("view") || "month").toLowerCase();
    const view = viewRaw === "day" || viewRaw === "year" ? viewRaw : "month";
    const refParam = String(url.searchParams.get("date") || "");
    const now = new Date();
    const nowParts = tzParts(now);
    let refParts = nowParts;
    if (/^\d{4}-\d{2}(-\d{2})?$/.test(refParam)) {
      const [y, m, d] = refParam.split("-");
      refParts = {
        year: y,
        month: m,
        day: d || nowParts.day,
        hour: "00",
      };
    }
    const store = await hydrateStore();
    const series = buildSeries(store, view, refParts);
    res.end(
      JSON.stringify({
        ok: true,
        view,
        timezone: TZ,
        ref: `${refParts.year}-${refParts.month}-${refParts.day}`,
        ...totals(store, nowParts),
        byHour: store.byHour,
        byDay: store.byDay,
        series,
      })
    );
    return true;
  }

  return false;
}

module.exports = { handleVisits };
