import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `npm run dev`: Vite serves the React app and forwards /api to the local Express server.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173, proxy: { "/api": "http://localhost:3000" } },
});
