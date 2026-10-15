import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendUrl = env.BACKEND_URL || "http://127.0.0.1:8000";

  return {
    server: {
      port: 5173,
      // Em desenvolvimento, /api vai para o Django (mesma origem para o navegador)
      proxy: {
        "/api": backendUrl,
        "/admin": backendUrl,
        "/static/admin": backendUrl,
      },
    },
    preview: {
      port: 4173,
      proxy: {
        "/api": backendUrl,
      },
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, "index.html"),
          pced: resolve(import.meta.dirname, "pced.html"),
          rv: resolve(import.meta.dirname, "rv.html"),
        },
      },
    },
  };
});
