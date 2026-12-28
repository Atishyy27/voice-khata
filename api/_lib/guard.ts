import type { IncomingMessage } from "node:http";

// Who may open a voice session. Each one costs speech credit, so another website must not be able to borrow ours, and
// one visitor must not be able to open them without end. Counts are per server instance: a brake, not a wall.
const AT_ONCE = 25; // a hostel or a college shares one address: at 6, the seventh friend was turned away
const PER_HOUR = 250;
const HOUR = 3600_000;
const live = new Map<string, number>();
const seen = new Map<string, number[]>();

// Browsers always send Origin, so a page on another site is caught here. Scripts send none and meet only the counts.
export function sameSite(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const visitor = (req: IncomingMessage) =>
  String(req.headers["x-real-ip"] ?? req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "").split(",")[0].trim() || "unknown";

export function enter(who: string, now = Date.now()): boolean {
  const recent = (seen.get(who) ?? []).filter((t) => now - t < HOUR);
  if ((live.get(who) ?? 0) >= AT_ONCE || recent.length >= PER_HOUR) return false;
  if (seen.size > 5000) seen.clear();
  seen.set(who, [...recent, now]);
  live.set(who, (live.get(who) ?? 0) + 1);
  return true;
}

export function leave(who: string) {
  const n = (live.get(who) ?? 1) - 1;
  if (n > 0) live.set(who, n);
  else live.delete(who);
}
