import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";

// Tanpa @types/node — deklarasi minimal agar `tsc -b` lulus.
declare const process: { env: Record<string, string | undefined> };

// Kamera browser butuh secure context. Saat tes dari HP lewat IP LAN, HTTP
// dianggap tidak aman → getUserMedia diblokir. Set HTTPS=1 (npm run dev:https)
// untuk mengaktifkan TLS self-signed agar HP bisa pakai kamera.
const useHttps = process.env.HTTPS === "1" || process.env.HTTPS === "true";

// Base "./" supaya bisa di-host di subpath (GitHub Pages / Netlify subfolder).
export default defineConfig({
  base: "./",
  plugins: [react(), ...(useHttps ? [basicSsl()] : [])],
  server: { port: 5173, host: true, https: useHttps },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
