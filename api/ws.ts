import http from "node:http";
import { WebSocketServer } from "ws";
import { enter, leave, sameSite, visitor } from "./_lib/guard";
import { Session } from "./_lib/session";

// Vercel Functions serve WebSockets natively (vercel.com/docs/functions/websockets). A socket closes when the
// function reaches its max duration; the page reconnects and resends its ledger.
const server = http.createServer((_req, res) => {
  res.statusCode = 426;
  res.setHeader("Upgrade", "websocket");
  res.end("WebSocket only");
});
const wss = new WebSocketServer({ server, maxPayload: 256 * 1024 });
wss.on("connection", (ws, req) => {
  const who = visitor(req);
  if (!sameSite(req.headers.origin, req.headers.host) || !enter(who)) return ws.close(1008, "not allowed");
  ws.on("close", () => leave(who));
  new Session(ws);
});

export default server;
