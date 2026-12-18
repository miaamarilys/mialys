import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { handleApiRequest } = require("../../server/apiHandler.cjs");

export default async function handler(req, res) {
  try {
    if (!req.url || !String(req.url).includes("/api/")) {
      req.url = `/api/whatsapp/${[].concat(req.query?.action || []).join("/") || ""}`;
    }
    const handled = await handleApiRequest(req, res);
    if (!handled && !res.writableEnded) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Ruta de WhatsApp no encontrada" }));
    }
  } catch (error) {
    if (res.writableEnded) return;
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: error.message || "No se pudo enviar el chat" }));
  }
}
