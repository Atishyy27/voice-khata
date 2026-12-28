import type { IncomingMessage, ServerResponse } from "node:http";
import { sameSite, visitor } from "./_lib/guard";
import { CLIENT_EVENTS } from "./_lib/session";
import { track } from "./_lib/telemetry";

// Steps from the page, in small batches. It works on every page and still arrives when the page is closing.
const MAX_BYTES = 12_000;
const PER_HOUR = 2500;
const seen = new Map<string, { at: number; n: number }>();
export const VISIT = /^[a-z0-9]{8,14}$/;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const end = (status: number) => { res.statusCode = status; res.end(); };
  if (req.method !== "POST" || !req.headers.origin || !sameSite(req.headers.origin, req.headers.host)) return end(403);
  let body = "";
  for await (const part of req) {
    body += part;
    if (body.length > MAX_BYTES) return end(413);
  }
  try {
    const m = JSON.parse(body);
    if (!VISIT.test(m?.visit) || !Array.isArray(m.events)) return end(400);
    const who = visitor(req), now = Date.now(), s = seen.get(who);
    const mine = s && now - s.at < 3600_000 ? s : { at: now, n: 0 };
    if (seen.size > 5000) seen.clear();
    seen.set(who, mine);
    for (const e of m.events.slice(0, 40)) {
      if (!e || !CLIENT_EVENTS.has(e.ev) || ++mine.n > PER_HOUR) continue;
      track("client_" + e.ev, { ...e, session: m.visit, lang: typeof m.lang === "string" ? m.lang : undefined });
    }
    end(204);
  } catch {
    end(400);
  }
}
