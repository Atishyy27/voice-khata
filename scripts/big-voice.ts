// The big check, spoken: Sarvam's own voice says each line, a quarter of them over shop chatter, and the line is streamed
// into the app the way the phone sends it (press, 32 ms frames at real time, release). Judged like big-check.mjs.
// npx tsx --env-file=.env.local scripts/big-voice.ts [ws-url] [every-nth]   (needs ffmpeg; audio is cached in test-audio/big)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import WebSocket from "ws";
import { Mouth } from "../api/_lib/voice";
// @ts-ignore a plain script module, no types
import { cases as ELEVEN, sister, SEED, day } from "./big-cases.mjs";
const ALL = process.env.SISTER ? sister : ELEVEN;

const URL_ = process.argv[2] || "ws://localhost:3123/api/ws", EVERY = Number(process.argv[3]) || 2;
const DIR = "test-audio/big";
mkdirSync(DIR, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Case = [string, string, [string, string, number] | null];
const cases = (ALL as Case[]).filter((_, i) => i % EVERY === 0);

// Sarvam speaks at 24 kHz; the phone sends 16 kHz.
const mouth = new Mouth();
async function audioFor(lang: string, text: string): Promise<Buffer> {
  const f = `${DIR}/${createHash("sha1").update(lang + text).digest("hex").slice(0, 16)}.pcm`;
  if (existsSync(f)) return readFileSync(f);
  const parts: Buffer[] = [];
  await mouth.speak(text, lang + "-IN", (b: Buffer) => parts.push(b));
  if (mouth.provider !== "sarvam" && !process.env.ANY_VOICE) throw new Error("voice fell back to " + mouth.provider);
  const pcm = execFileSync("ffmpeg", ["-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-f", "s16le", "-ar", "16000", "-ac", "1", "pipe:1"], { input: Buffer.concat(parts) });
  writeFileSync(f, pcm);
  return pcm;
}
// Shop chatter: another spoken line, quieter, under this one.
const chatter = (pcm: Buffer, other: Buffer) => {
  const out = Buffer.alloc(pcm.length), m = other.length - (other.length % 2);
  for (let i = 0; i + 1 < pcm.length; i += 2) out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(pcm.readInt16LE(i) + 0.35 * other.readInt16LE(i % m)))), i);
  return out;
};

async function one([lang, text, want]: Case, pcm: Buffer, noisy: boolean) {
  const ws = new WebSocket(URL_, { origin: URL_.replace(/^ws/, "http").replace(/\/api.*/, "") });
  const got: any[] = [];
  let wake: (() => void) | null = null;
  ws.on("message", (d, bin) => { if (bin) return; got.push(JSON.parse(String(d))); wake?.(); });
  const until = (f: (m: any) => boolean, ms: number) => new Promise<any>((r) => { const t0 = Date.now(); const look = () => { const m = got.find(f); if (m || Date.now() - t0 > ms) { wake = null; r(m ?? null); } else { wake = look; setTimeout(() => wake === look && look(), 100); } }; look(); });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  ws.send(JSON.stringify({ t: "hello", lang: lang + "-IN", mode: "khata", greeted: true, entries: SEED }));
  if (!(await until((m) => m.t === "ready" || m.t === "error", 10000))) throw new Error("no ready");
  got.length = 0;
  ws.send(JSON.stringify({ t: "press" }));
  const audio = Buffer.concat([Buffer.alloc(1024 * 4), pcm, Buffer.alloc(1024 * 3)]), start = Date.now();
  for (let i = 0, n = 0; i < audio.length; i += 1024, n++) {
    const frame = Buffer.alloc(1024);
    audio.copy(frame, 0, i, Math.min(i + 1024, audio.length));
    ws.send(frame);
    const wait = start + (n + 1) * 32 - Date.now();
    if (wait > 0) await sleep(wait);
  }
  const released = Date.now();
  ws.send(JSON.stringify({ t: "release" }));
  const end = await until((m) => m.t === "said" || m.t === "error", 20000);
  const firstAudio = Date.now() - released;
  ws.close();
  const ops = got.filter((m) => m.t === "ops").flatMap((m) => m.ops);
  const heard = got.find((m) => m.t === "heard")?.text ?? "";
  const reply = got.find((m) => m.t === "say")?.text ?? got.find((m) => m.t === "error")?.message ?? "";
  let verdict: string;
  if (!end || end.t === "error") verdict = "error";
  else if (want === null) verdict = ops.length ? "WRONG MONEY" : "right";
  else if (!ops.length) verdict = "asked";
  else verdict = ops.length === 1 && ops[0].op === "add" && ops[0].entry.direction === want[0] && ops[0].entry.nameKey === want[1] && ops[0].entry.amount === want[2] && ops[0].entry.date === day() ? "right" : "WRONG MONEY";
  const wrote = ops.map((o) => (o.op === "add" ? `${o.entry.direction} ${o.entry.nameKey} ${o.entry.amount}` : o.op)).join("; ") || "nothing";
  return { lang, text, noisy, heard, wrote, want: want ? want.join(" ") : "nothing", reply: reply.slice(0, 90), verdict, ms: end?.firstAudioMs ?? firstAudio };
}

async function main() {
  await mouth.warm();
  const clips: Buffer[] = [];
  for (const [i, c] of cases.entries()) { clips.push(await audioFor(c[0], c[1])); if (i % 25 === 24) console.log(`voiced ${i + 1}/${cases.length}`); }
  mouth.close();
  const out: any[] = [];
  for (const [i, c] of cases.entries()) {
    const noisy = i % 4 === 3, pcm = noisy ? chatter(clips[i], clips[(i + 7) % clips.length]) : clips[i];
    let r;
    try { r = await one(c, pcm, noisy); } catch (e) { r = { lang: c[0], text: c[1], noisy, heard: "", wrote: "", want: "", reply: String(e).slice(0, 80), verdict: "error", ms: 0 }; }
    out.push(r);
    if (r.verdict !== "right") console.log(`${r.verdict.padEnd(11)} [${r.lang}${noisy ? " +chatter" : ""}] ${r.text}\n   heard: ${r.heard} | wrote: ${r.wrote} | want: ${r.want} | "${r.reply}"`);
    await sleep(900);
  }
  const by: Record<string, Record<string, number>> = {};
  for (const r of out) { const b = (by[r.lang] ??= { right: 0, asked: 0, wrong: 0, error: 0, all: 0 }); b.all++; b[r.verdict === "WRONG MONEY" ? "wrong" : r.verdict]++; }
  for (const [l, b] of Object.entries(by)) console.log(`${l}: ${b.right}/${b.all} right, ${b.asked} asked, ${b.wrong} wrong money, ${b.error} errors`);
  const t = (k: string, rows = out) => rows.filter((r) => r.verdict === k).length, noisy = out.filter((r) => r.noisy);
  const ms = out.filter((r) => r.ms > 0).map((r) => r.ms).sort((a, b) => a - b);
  console.log(`with chatter: ${t("right", noisy)}/${noisy.length} right, ${t("WRONG MONEY", noisy)} wrong money`);
  console.log(`first reply after release: median ${ms[Math.floor(ms.length / 2)]} ms, slowest tenth ${ms[Math.floor(ms.length * 0.9)]} ms`);
  console.log(`TOTAL ${t("right")}/${out.length} right, ${t("asked")} asked back, ${t("WRONG MONEY")} wrote something wrong, ${t("error")} errors`);
  writeFileSync(`${DIR}/last-run.json`, JSON.stringify(out, null, 1));
}
main().then(() => process.exit(0), (e) => { console.error(String(e)); process.exit(1); });
