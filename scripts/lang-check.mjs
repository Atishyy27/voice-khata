// Which everyday orders and questions does it follow in another language? node scripts/lang-check.mjs [ws-url] [te|ta|kn|mr|bn]
import WebSocket from "ws";
const URL_ = process.argv[2] || "ws://localhost:3123/api/ws", L = process.argv[3] || "te";
const day = (o) => new Date(Date.now() - o * 864e5).toISOString().slice(0, 10);
const e = (id, name, amount, direction, ago) => ({ id, name, nameKey: name.toLowerCase(), amount, direction, date: day(ago), at: day(ago) + "T10:00:00Z" });
const SEED = [e("a", "Mohan Verma", 900, "credit", 50), e("b", "Anil Yadav", 700, "credit", 40), e("c", "Anil Yadav", 500, "payment", 10), e("d", "Lakshmi", 300, "credit", 5)];
const SAY = {
  te: ["సెట్టింగ్స్ తెరువు", "డార్క్ మోడ్ ఆన్ చేయి", "డార్క్ మోడ్ తీసేయి", "రిపోర్ట్స్ చూపించు", "కస్టమర్లను చూపించు", "నా ఖర్చులు చూపించు", "అన్ని ఎంట్రీలు చూపించు", "హోమ్ పేజీకి వెళ్ళు", "ఇంగ్లీష్ లో మాట్లాడు", "హిందీలోకి మార్చు", "మోహన్ కు గుర్తు చేయి", "మోహన్ కు మెసేజ్ పంపు", "ఈ రోజు ఎవరిని డబ్బు అడగాలి", "ఎవరు ఎక్కువ బాకీ ఉన్నారు", "మొత్తం ఎంత రావాలి", "ఈ రోజు ఎంత అప్పు ఇచ్చాను", "మోహన్ కు ఐదు వందలు అప్పు ఇవ్వాలా", "రేపు ఐదు వేలు కావాలి ఎవరిని అడగాలి", "చివరి ఎంట్రీ తీసేయి", "అక్షరాలు పెద్దవి చేయి", "నువ్వు ఏమి చేయగలవు", "దుకాణం మూసేస్తున్నాను", "ధన్యవాదాలు", "హలో", "లక్ష్మి ఎంత ఇవ్వాలి", "మోహన్ ఎప్పుడు ఏం తీసుకున్నాడు"],
};
async function one(text) {
  const ws = new WebSocket(URL_, { origin: URL_.replace(/^ws/, "http").replace(/\/api.*/, "") });
  let got = [], done;
  ws.on("message", (d, b) => { if (b) return; const m = JSON.parse(d); got.push(m); if (done && (m.t === "ready" || m.t === "say" || m.t === "error" || (m.t === "app" && m.do === "remind"))) done(m); });
  const wait = () => new Promise((r) => { done = r; setTimeout(() => r({ text: "timeout" }), 12000); });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  let p = wait(); ws.send(JSON.stringify({ t: "hello", lang: L + "-IN", greeted: true, entries: SEED })); await p;
  got = []; p = wait(); ws.send(JSON.stringify({ t: "text", text })); const m = await p;
  ws.close();
  const app = got.filter((x) => x.t === "app").map((a) => [a.do, a.to ?? a.what ?? a.nameKey ?? a.lang ?? "", a.on ?? ""].join(" ").trim()).join("; "), ops = got.filter((x) => x.t === "ops").flatMap((x) => x.ops).map((o) => o.op).join(",");
  return `${got.some((x) => x.t === "hint") ? "MISS" : "ok  "} ${text}  =>  ${[app && "[" + app + "]", ops && "{" + ops + "}", m.text].filter(Boolean).join(" ")}`.slice(0, 230);
}
let i = 0; const S = SAY[L], out = [];
await Promise.all([0, 1, 2].map(async () => { while (i < S.length) { const k = i++; out[k] = await one(S[k]); } }));
console.log(out.join("\n")); console.log(`${out.filter((x) => !x.startsWith("MISS")).length}/${out.length} answered`); process.exit(0);
