// Several API keys for one provider. SARVAM_API_KEYS (comma list) or SARVAM_API_KEY. New sessions start on the next key
// in turn, and a key that is refused or out of credit rests for a while, so one empty key never stops the shop.
const REST_MS = 60_000;
const resting = new Map<string, number>();
let turn = 0;

export function keysOf(provider: "SARVAM" | "GROQ" | "GNANI"): string[] {
  const raw = process.env[`${provider}_API_KEYS`] || process.env[`${provider}_API_KEY`] || "";
  return [...new Set(raw.split(",").map((k) => k.trim()).filter(Boolean))];
}

// Every key once, in the order to try: those not resting first, starting from the next in turn.
export function keyOrder(provider: "SARVAM" | "GROQ" | "GNANI", now = Date.now()): string[] {
  const keys = keysOf(provider);
  if (keys.length < 2) return keys;
  const from = turn++ % keys.length;
  const round = [...keys.slice(from), ...keys.slice(0, from)];
  const rested = (k: string) => (resting.get(k) ?? 0) <= now;
  return [...round.filter(rested), ...round.filter((k) => !rested(k))];
}

// Out of credit (402), or a day's requests used up (429 on a free tier), rests ten minutes: it will not come back sooner,
// and asking costs every turn a delay.
export function restKey(key: string, now = Date.now(), status = 0) {
  resting.set(key, now + (status === 402 || status === 429 ? 10 * REST_MS : REST_MS));
}
export const allResting = (provider: "SARVAM" | "GROQ" | "GNANI", now = Date.now()) => {
  const keys = keysOf(provider);
  return keys.length > 0 && keys.every((k) => (resting.get(k) ?? 0) > now);
};

// 401 and 403 refused, 402 no credit, 429 too many requests: another key may still work.
export const keyFault = (status: number) => [401, 402, 403, 429].includes(status);
