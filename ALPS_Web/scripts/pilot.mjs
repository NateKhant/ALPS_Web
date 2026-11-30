// Starts the built site for a pilot session and prints the address (and a QR code) for phones
// on the same Wi-Fi. Run it with `npm run pilot`.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import qrcode from "qrcode-terminal";

// Next.js reads .env on its own; this script only needs PORT and the password check.
if (fs.existsSync(".env")) process.loadEnvFile(".env");
const port = Number(process.env.PORT) || 3000;

const lan = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => `http://${i.address}:${port}`);

console.log("\nALPS pilot server");
console.log(`  On this computer:       http://localhost:${port}`);
for (const url of lan) console.log(`  On phones (same Wi-Fi): ${url}`);
console.log(`  Admin page:             http://localhost:${port}/admin`);
if (!process.env.ADMIN_PASSWORD) console.log("  (!) ADMIN_PASSWORD is not set in .env - the admin page will refuse all logins.");
if (lan[0]) {
  console.log("\nStudents can scan this to open the test:");
  qrcode.generate(lan[0], { small: true });
}
console.log("Press Ctrl+C to stop.\n");

const next = spawn("npx", ["next", "start", "-H", "0.0.0.0", "-p", String(port)], { stdio: "inherit" });
next.on("exit", (code) => process.exit(code ?? 0));
