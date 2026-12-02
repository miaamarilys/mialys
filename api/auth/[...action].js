const { handleApiRequest } = require("../../../apiHandler.cjs");

module.exports = async function handler(req, res) {
  const handled = await handleApiRequest(req, res);
  if (!handled && !res.writableEnded) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Ruta de autenticación no encontrada" }));
  }
};
