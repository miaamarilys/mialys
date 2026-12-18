import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
delete require.cache[require.resolve("./sessionAuth.cjs")];
delete require.cache[require.resolve("./firestoreRest.cjs")];
delete require.cache[require.resolve("./apiHandler.cjs")];
delete require.cache[require.resolve("./whatsappCloud.cjs")];
delete require.cache[require.resolve("./payphone.cjs")];
delete require.cache[require.resolve("./customerAuth.cjs")];
delete require.cache[require.resolve("./visits.cjs")];
const { handleApiRequest } = require("./apiHandler.cjs");

function apiPlugin() {
  return {
    name: "mialys-api-plugin",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith("/api/")) {
          const handled = await handleApiRequest(req, res);
          if (handled) return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  Object.assign(process.env, env);

  return {
    plugins: [react(), apiPlugin()],
    server: {
      host: true,
      port: 5173,
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
      allowedHosts: true,
    },
  };
});
