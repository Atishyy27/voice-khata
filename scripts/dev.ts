// Local run: serves public/ and mounts the same Session on /api/ws. npx tsx scripts/dev.ts [port]
import { readFileSync, existsSync } from "node:fs";
import http from "node:http";
import { extname, join, normalize } from "node:path";
import { WebSocketServer } from "ws";
import { enter, leave, sameSite, visitor } from "../api/_lib/guard";
import { Session } from "../api/_lib/session";
import adminHandler from "../api/admin";
import scanHandler from "../api/scan";
import logHandler from "../api/log";
import healthHandler from "../api/health";

for (const line of existsSync(".env.local") ? readFileSync(".env.local", "utf8").split(/\r?\n/) : []) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, "");
}

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".css": "text/css" };
const root = join(process.cwd(), "public");
const server = http.createServer((req, res) => {
  if ((req.url ?? "").split("?")[0] === "/api/health") return void healthHandler(req, res);
  if ((req.url ?? "").split("?")[0] === "/api/log") return void logHandler(req, res);
  if ((req.url ?? "").split("?")[0] === "/api/scan") return void scanHandler(req, res);
  if ((req.url ?? "").split("?")[0] === "/api/admin") return adminHandler(req, res);
  const path = normalize(decodeURIComponent((req.url ?? "/").split("?")[0])).replace(/^([\\/]\.\.)+/, "");
  const file = join(root, path === "/" || path === "\\" ? "index.html" : extname(path) ? path : path + ".html");
  if (!file.startsWith(root) || !existsSync(file)) {
    res.statusCode = 404;
    return res.end("not found");
  }
  res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
  res.end(readFileSync(file));
});
new WebSocketServer({ server, path: "/api/ws", maxPayload: 256 * 1024 }).on("connection", (ws, req) => {
  const who = visitor(req);
  if (!sameSite(req.headers.origin, req.headers.host) || (!process.env.VK_TEST_RUN && !enter(who))) return ws.close(1008, "not allowed");
  ws.on("close", () => leave(who));
  new Session(ws);
});
const port = Number(process.argv[2] ?? 3000);
server.listen(port, () => console.log(`voice khata on http://localhost:${port}`));
