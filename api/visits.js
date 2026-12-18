import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { handleApiRequest } = require("../server/apiHandler.cjs");

export default async function handler(req, res) {
  const handled = await handleApiRequest(req, res);
  if (!handled && !res.writableEnded) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Ruta de visitas no encontrada" }));
  }
}
