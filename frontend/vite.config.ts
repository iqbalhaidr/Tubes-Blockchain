import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Backend pemutaran (katalog, sesi, dan audio). Browser memanggil /v1 di origin yang sama,
  // lalu Vite meneruskannya ke backend sehingga tidak perlu pengaturan CORS saat demo.
  const playbackTarget = env.PLAYBACK_API_URL || "http://127.0.0.1:8080";
  const proxy = { "/v1": { target: playbackTarget, changeOrigin: true } };

  return {
    plugins: [react(), tailwindcss()],
    server: { host: "127.0.0.1", port: 5173, proxy },
    preview: { host: "127.0.0.1", port: 4173, proxy },
    build: { chunkSizeWarningLimit: 1500 },
  };
});
