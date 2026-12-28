import type { IncomingMessage, ServerResponse } from "node:http";
import { sameSite, visitor } from "./_lib/guard";
import { isPhoto, scan } from "./_lib/scan";
import { track } from "./_lib/telemetry";

const MAX_BYTES = 3_500_000;
const PER_HOUR = 12; // each page costs credit
const used = new Map<string, number[]>();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, body: object) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST" || !req.headers.origin || !sameSite(req.headers.origin, req.headers.host)) return send(403, { error: "not allowed" });
  const who = visitor(req), now = Date.now();
  const recent = (used.get(who) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= PER_HOUR) return send(429, { error: "limit" });
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += (part as Buffer).length;
    if (size > MAX_BYTES) return send(413, { error: "too big" });
    parts.push(part as Buffer);
  }
  const photo = Buffer.concat(parts);
  if (!isPhoto(photo)) return send(415, { error: "not a photo" });
  if (used.size > 5000) used.clear();
  used.set(who, [...recent, now]);
  const lang = new URL(req.url ?? "/", "http://x").searchParams.get("lang") ?? "hi-IN";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  try {
    const { rows } = await scan(photo, lang, today);
    track("scan", { lang, ms: Date.now() - now, entries: rows.length, ok: true }); // how many rows, never what they say
    send(200, { rows });
  } catch (e) {
    track("scan", { lang, ms: Date.now() - now, ok: false, error: e instanceof Error ? e.message : "failed" });
    send(502, { error: "unread" });
  }
}
