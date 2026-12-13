import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// En développement, /api et /media sont redirigés vers Django : pas besoin de configurer CORS.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: env.BACKEND_URL || "http://127.0.0.1:8000",
          changeOrigin: true,
        },
        // Audios générés par le modèle TTS, servis par Django (media/audio/)
        "/media": {
          target: env.BACKEND_URL || "http://127.0.0.1:8000",
          changeOrigin: true,
        },
      },
    },
  };
});
