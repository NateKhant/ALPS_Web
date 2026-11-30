// Local pilot server: serves the built website and the same API that Vercel runs.
//   npm run pilot   -> build + start (students connect from phones on the same Wi-Fi)
//   npm run dev     -> API only (--api-only), with Vite serving the app on :5173
import express from "express";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-terminal";
import { start, submit, adminStats, adminExport } from "./server/handlers.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const apiOnly = process.argv.includes("--api-only");
const port = Number(process.env.PORT) || 3000;

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

app.post("/api/start", start);
app.post("/api/submit", submit);
app.get("/api/admin/stats", adminStats);
app.get("/api/admin/export", adminExport);
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

if (!apiOnly) {
  const dist = path.join(root, "dist");
  app.use(express.static(dist));
  app.get(/.*/, (req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(port, "0.0.0.0", () => {
  if (apiOnly) return console.log(`API listening on http://localhost:${port}`);
  const lan = Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => `http://${i.address}:${port}`);
  console.log("\nALPS pilot server is running.");
  console.log(`  On this computer:   http://localhost:${port}`);
  for (const url of lan) console.log(`  On phones (same Wi-Fi): ${url}`);
  console.log(`  Admin page:         http://localhost:${port}/admin`);
  if (!process.env.ADMIN_PASSWORD) console.log("  (!) ADMIN_PASSWORD is not set in .env - the admin page will refuse all logins.");
  if (lan[0]) {
    console.log("\nStudents can scan this to open the test:");
    qrcode.generate(lan[0], { small: true });
  }
  console.log("Press Ctrl+C to stop. Data is saved in data/alps.db\n");
});
