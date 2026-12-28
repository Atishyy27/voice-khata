// This checkout's pages with a deployed voice server behind them, on one address, so a browser test needs no tricks:
// node scripts/relay.mjs 4000 khata-bolo.vercel.app
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { WebSocket, WebSocketServer } from "ws";
const port = Number(process.argv[2]) || 4000, host = process.argv[3] || "khata-bolo.vercel.app";
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".mp3": "audio/mpeg" };
const server = createServer((req, res) => {
  const path = normalize(new URL(req.url, "http://x").pathname).replace(/^[\\/]+/, "") || "index.html";
  if (path.startsWith("api")) { res.statusCode = 204; return res.end(); }
  const file = join("public", extname(path) ? path : path + ".html");
  if (path.includes("..") || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; return res.end(); }
  res.setHeader("content-type", TYPE[extname(file)] ?? "application/octet-stream");
  createReadStream(file).pipe(res);
});
new WebSocketServer({ server, path: "/api/ws" }).on("connection", (near) => {
  const far = new WebSocket(`wss://${host}/api/ws`, { origin: `https://${host}` }), early = [];
  near.on("message", (d, bin) => (far.readyState === 1 ? far.send(d, { binary: bin }) : early.push([d, bin])));
  far.on("open", () => { for (const [d, bin] of early) far.send(d, { binary: bin }); });
  far.on("message", (d, bin) => near.readyState === 1 && near.send(d, { binary: bin }));
  for (const [a, b] of [[near, far], [far, near]]) { a.on("close", () => b.close()); a.on("error", () => b.close()); }
});
server.listen(port, () => console.log(`relay on http://localhost:${port} to ${host}`));
