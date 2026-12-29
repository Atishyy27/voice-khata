import type { IncomingMessage, ServerResponse } from "node:http";
import { keysOf } from "./_lib/keys";
import { callModel } from "./_lib/parse";
import { Ears, Mouth, voiceReady } from "./_lib/voice";

// Is the service up, and can each part of a turn run right now. /api/health is instant; /api/health?deep=1 really opens
// speech-to-text, speaks one word and asks the language model one tiny question, each with a time limit, and reports
// how long each took. It says what works, never which provider or key. Deep results are kept a minute, so the page
// cannot be used to spend our credit.
const started = Date.now();
type Check = { status: "ok" | "down"; ms?: number };
let last: { at: number; checks: Record<string, Check> } | null = null;

const timed = async (fn: () => Promise<unknown>, ms = 8000): Promise<Check> => {
  const t0 = Date.now();
  try {
    await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
    return { status: "ok", ms: Date.now() - t0 };
  } catch {
    return { status: "down", ms: Date.now() - t0 };
  }
};

async function deep(): Promise<Record<string, Check>> {
  if (last && Date.now() - last.at < 60_000) return last.checks;
  const noop = () => {};
  const [hearing, voice, understanding] = await Promise.all([
    timed(async () => { const ears = new Ears("hi-IN", [], { onTranscript: noop, onPartial: noop, onSpeechStart: noop, onError: noop, onClose: noop }); try { await ears.open(); } finally { ears.close(); } }),
    timed(async () => { const mouth = new Mouth(); let bytes = 0; try { await mouth.speak("ठीक है", "hi-IN", (pcm) => { bytes += pcm.length; }); } finally { mouth.close(); } if (!bytes) throw new Error("no audio"); }),
    timed(async () => { const r = await callModel('Reply with the JSON {"ok":true}.', "ok", { tokens: 300, ms: 4000 }); if (!r.json) throw new Error("no answer"); }, 15_000), // room to think: at 20 tokens a working model read as down
  ]);
  last = { at: Date.now(), checks: { speech_to_text: hearing, text_to_speech: voice, understanding } };
  return last.checks;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const understand = keysOf("SARVAM").length + keysOf("GROQ").length > 0 || Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  const wantDeep = /[?&]deep=1\b/.test(req.url ?? "");
  const checks: Record<string, Check | string> = wantDeep
    ? { ...(await deep()), sums_and_rules: "ok: plain code, no model" }
    : { speech: voiceReady() ? "ready" : "down", understanding: understand ? "ready" : "down", sums_and_rules: "ok: plain code, no model" };
  const ok = Object.values(checks).every((c) => (typeof c === "string" ? !c.startsWith("down") : c.status === "ok"));
  const body = {
    ok,
    service: "voice-khata",
    version: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7),
    region: process.env.VERCEL_REGION ?? "local",
    checks,
    khata: "stored on the shopkeeper's phone, not on this server",
    deep_check: wantDeep ? "live: speech-to-text opened, one word spoken, one model call (cached 60 s)" : "add ?deep=1 to test each part live",
    up_seconds: Math.round((Date.now() - started) / 1000),
    time: new Date().toISOString(),
  };
  res.statusCode = ok ? 200 : 503;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body, null, 2));
}
