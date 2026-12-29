// The big check: hundreds of plain counter lines in all 11 languages, judged strictly on person, amount and direction.
// Questions ("should I give?") must write nothing. One turn at a time, so a run stays under the speech service's limit.
// node scripts/big-check.mjs [ws-url] [only-lang]
import WebSocket from "ws";
const URL_ = process.argv[2] || "ws://localhost:3123/api/ws", ONLY = process.argv[3];
if (ONLY) process.env.ONLY = ONLY;
const { cases, SEED, day } = await import("./big-cases.mjs");
async function one([lang, text, want]) {
  const ws = new WebSocket(URL_, { origin: URL_.replace(/^ws/, "http").replace(/\/api.*/, "") });
  let got = [], done;
  ws.on("message", (d, b) => { if (b) return; const m = JSON.parse(d); got.push(m); if (done && (m.t === "ready" || m.t === "say" || m.t === "error")) done(m); });
  const wait = () => new Promise((r) => { done = r; setTimeout(() => r({ text: "timeout" }), 15000); });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  let p = wait(); ws.send(JSON.stringify({ t: "hello", lang: lang + "-IN", mode: "khata", greeted: true, entries: SEED })); await p;
  got = []; p = wait(); ws.send(JSON.stringify({ t: "text", text })); const m = await p;
  ws.close();
  const adds = got.filter((x) => x.t === "ops").flatMap((x) => x.ops);
  const wrote = adds.map((o) => o.op === "add" ? `${o.entry.direction} ${o.entry.nameKey} ${o.entry.amount}` : o.op).join("; ");
  const asked = !adds.length;
  let verdict;
  if (want === null) verdict = asked ? "right" : "WRONG MONEY";
  else if (asked) verdict = "asked";
  else verdict = adds.length === 1 && adds[0].op === "add" && adds[0].entry.direction === want[0] && adds[0].entry.nameKey === want[1] && adds[0].entry.amount === want[2] && adds[0].entry.date === day() ? "right" : "WRONG MONEY";
  return { lang, text, want: want ? want.join(" ") : "nothing", wrote: wrote || "nothing", reply: (m.text || m.message || "").slice(0, 90), verdict };
}
const out = [];
// PAR=2 runs two lines at once, still under the speech service's limit per minute.
let next = 0;
await Promise.all(Array.from({ length: Number(process.env.PAR) || 1 }, async () => {
  while (next < cases.length) {
    const c = cases[next++];
    let r;
    try { r = await one(c); } catch (e) { r = { lang: c[0], text: c[1], want: "", wrote: "", reply: String(e).slice(0, 80), verdict: "error" }; }
    if (r.reply === "timeout") r.verdict = "error";
    out.push(r);
    if (r.verdict !== "right") console.log(`${r.verdict.padEnd(11)} [${r.lang}] ${r.text}\n   wrote: ${r.wrote} | want: ${r.want} | "${r.reply}"`);
    if (out.length % 100 === 0) console.log(`progress ${out.length}/${cases.length}`);
    await new Promise((s) => setTimeout(s, 700));
  }
}));
const by = {};
for (const r of out) { const b = (by[r.lang] ??= { right: 0, asked: 0, wrong: 0, error: 0, all: 0 }); b.all++; b[r.verdict === "WRONG MONEY" ? "wrong" : r.verdict]++; }
for (const [l, b] of Object.entries(by)) console.log(`${l}: ${b.right}/${b.all} right, ${b.asked} asked, ${b.wrong} wrong money, ${b.error} errors`);
const t = (k) => out.filter((r) => r.verdict === k).length;
console.log(`TOTAL ${t("right")}/${out.length} right, ${t("asked")} asked back, ${t("WRONG MONEY")} wrote something wrong, ${t("error")} errors`);
process.exit(0);
