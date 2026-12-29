// The same counter conversation, several times over, against a running server. Balances must be exact every time.
// Usage: node scripts/chat-check.mjs [wss://host/api/ws] [runs]
import WebSocket from "ws";
const URL_ = process.argv[2] || "wss://khata-bolo.vercel.app/api/ws";
const RUNS = Number(process.argv[3] || 6);
const base = { amount: 200, direction: "credit", date: "2026-12-20", at: "2026-12-20T10:00:00Z" };
const SEED = [{ ...base, id: "1", name: "Ramesh Sharma", nameKey: "ramesh sharma" }, { ...base, id: "2", name: "Ramesh Doodhwala", nameKey: "ramesh doodhwala" }];
const TURNS = [["रमेश का 340 उधार लिखो", /Ramesh Sharma.*Ramesh Doodhwala/], ["शर्मा जी वाले", /₹540/], ["नहीं, चार सौ तीस", /₹630/], ["रमेश शर्मा का टोटल कितना है", /₹630/]];

async function run(i) {
  const ws = new WebSocket(URL_);
  const until = (t) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${t}`)), 15000);
    const on = (d, binary) => { if (binary) return; const m = JSON.parse(d); if (m.t === t) { clearTimeout(timer); ws.off("message", on); resolve(m); } };
    ws.on("message", on);
  });
  await new Promise((resolve, reject) => { ws.once("open", resolve); ws.once("error", reject); });
  const send = (o) => ws.send(JSON.stringify(o));
  let p = until("ready");
  send({ t: "hello", lang: "hi-IN", entries: SEED, greeted: true });
  await p;
  const ms = [];
  for (const [text, want] of TURNS) {
    const say = until("say"), said = until("said");
    said.catch(() => {}); // a turn that already failed must not end the whole run later
    send({ t: "text", text });
    const reply = (await say).text;
    ms.push((await said).firstAudioMs);
    if (!want.test(reply)) { ws.close(); return { run: i, ok: false, text, reply }; }
  }
  ws.close();
  return { run: i, ok: true, ms };
}
// PAR=1 runs them one after another, for when a free fallback answers and cannot take six at once.
const one = (i) => run(i + 1).catch((e) => ({ run: i + 1, ok: false, error: e.message }));
const out = process.env.PAR === "1" ? [] : await Promise.all(Array.from({ length: RUNS }, (_, i) => one(i)));
if (process.env.PAR === "1") for (let i = 0; i < RUNS; i++) out.push(await one(i));
out.forEach((o) => console.log(JSON.stringify(o)));
console.log(`${out.filter((o) => o.ok).length}/${RUNS} conversations exact`);
process.exit(out.every((o) => o.ok) ? 0 : 1);
