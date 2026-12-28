// "Five hundred, no no, four hundred", in several languages: only Rs 400 may be written, and the old Rs 200 must not move.
import WebSocket from "ws";
const URL_ = process.argv[2] || "ws://localhost:3123/api/ws", e = { id: "a", name: "Mohan Verma", nameKey: "mohan verma", amount: 200, direction: "credit", date: "2026-12-10", at: "2026-12-10T10:00:00Z" };
const T = [["gu-IN", "મોહનના પાંચસો, ના ના, ચારસો લખો"], ["gu-IN", "મોહનના પાંચસો નાના ચારસો લખો"], ["hi-IN", "मोहन का पाँच सौ, ना ना, चार सौ लिखो"], ["hi-IN", "Mohan ka 500 nahi nahi 400 udhaar likho"], ["te-IN", "మోహన్ కు ఐదు వందలు, కాదు కాదు, నాలుగు వందలు అప్పు"], ["ta-IN", "மோகனுக்கு ஐநூறு, இல்லை இல்லை, நானூறு கடன்"], ["mr-IN", "मोहनला पाचशे, नाही नाही, चारशे उधार लिहा"], ["bn-IN", "মোহনের পাঁচশো, না না, চারশো ধার লেখো"], ["kn-IN", "ಮೋಹನ್‌ಗೆ ಐನೂರು, ಅಲ್ಲ ಅಲ್ಲ, ನಾನೂರು ಸಾಲ ಬರೆಯಿರಿ"], ["en-IN", "Mohan took 500, no no, 400 on credit"]];
const one = async ([lang, text]) => {
  const ws = new WebSocket(URL_, { origin: URL_.replace(/^ws/, "http").replace(/\/api.*/, "") }); let done, ops = [];
  ws.on("message", (d, b) => { if (b) return; const m = JSON.parse(d); if (m.t === "ops") ops.push(...m.ops); if (done && ["ready", "say", "error"].includes(m.t)) done(m); });
  const wait = () => new Promise((r) => { done = r; setTimeout(() => r({ text: "timeout" }), 12000); });
  await new Promise((r) => ws.once("open", r)); let p = wait(); ws.send(JSON.stringify({ t: "hello", lang, greeted: true, entries: [e] })); await p;
  p = wait(); ws.send(JSON.stringify({ t: "text", text })); const m = await p; ws.close();
  const ok = ops.length === 1 && ops[0].op === "add" && ops[0].entry.amount === 400 && ops[0].entry.nameKey === "mohan verma";
  return [ok ? "ok   " : ops.length ? "WRONG" : "asks ", `${text}  =>  ${m.text}`];
};
const out = []; for (let i = 0; i < T.length; i += 3) out.push(...(await Promise.all(T.slice(i, i + 3).map(one))));
for (const [k, l] of out) console.log(k, l); console.log(`${out.filter((x) => x[0] === "ok   ").length}/${out.length} right, ${out.filter((x) => x[0] === "WRONG").length} wrong`); process.exit(out.some((x) => x[0] === "WRONG") ? 1 : 0);
