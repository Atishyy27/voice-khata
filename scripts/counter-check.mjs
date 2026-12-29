// What a shopkeeper really says, against a running server, judged strictly: right person, amount, direction and day.
// Written from an independent tester's list of 28 Dec 2026, on which the app first scored 22 of 46.
// node scripts/counter-check.mjs [ws-url]
import WebSocket from "ws";
const URL_ = process.argv[2] || "ws://localhost:3123/api/ws";
const day = (o = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + o * 864e5));
const back = (wd) => { for (let i = 1; i <= 7; i++) if (new Date(day(-i) + "T00:00:00Z").getUTCDay() === wd) return day(-i); };
const nextMonth = (d) => { const [y, m] = day().split("-").map(Number); return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10); };
let n = 0;
const E = (name, amount, direction = "credit", ago = 8, note) => ({ id: "s" + ++n, name, nameKey: name.toLowerCase(), amount, direction, date: day(-ago), at: day(-ago) + "T10:00:00Z", ...(note ? { note } : {}) });
const SEED = [E("Ramesh Sharma", 500), E("Ramesh Doodhwala", 300), E("Mohan Verma", 200), E("Sita Devi", 600, "credit", 20), E("Sita Devi", 200, "credit", 3), E("Anil Yadav", 1200, "credit", 30), E("Anil Yadav", 200, "payment", 5), E("Sunita", 150), E("Raju", 50), E("Lakshmi", 400), E("Ganesh Patil", 250)];
const X = (item, amount, category, ago = 0, split) => ({ id: "k" + ++n, book: "kharcha", item, category, amount, date: day(-ago), at: day(-ago) + "T09:00:00Z", ...(split ? { split } : {}) });
const KSEED = [X("chai", 20, "khana"), X("sabzi", 120, "doodh-sabzi"), X("dinner", 600, "khana", 1, { with: "Rahul", myShare: 300 }), X("bijli bill", 900, "bijli-paani", 2)];
// Expected writes as short strings; a RegExp checks the spoken reply when nothing should be written.
const w = (...a) => a.join(" ");
const cr = (who, amt, d = 0) => w("+", who, amt, "credit", typeof d === "string" ? d : day(d)), pay = (who, amt, d = 0) => w("+", who, amt, "payment", typeof d === "string" ? d : day(d));
const S = [
  ["hi", "khata", [["Mohan ko dhai sau ka udhaar likho", [cr("mohan verma", 250)]], ["Sunita ne saadhe teen sau diye", [pay("sunita", 350)]], ["nahi, sirf sau diye", ["~ sunita 100"]], ["Raju ka derh hazaar udhaar", [cr("raju", 1500)]]]],
  ["hi", "khata", [["Mohan 100, Sunita 200 aur Raju 300 udhaar likh do", [cr("mohan verma", 100), cr("sunita", 200), cr("raju", 300)]], ["Sita Devi ko 2 kilo cheeni 45 rupaye kilo udhaar", [cr("sita devi", 90)]], ["Anil Yadav ko 3 packet doodh 32 wala aur ek bread 40 ki, udhaar", [cr("anil yadav", 136)]], ["Anil wali galat thi, hata do", ["- anil yadav 136"]]]],
  ["hi", "khata", [["Anil Yadav ne sab chukta kar diya", [pay("anil yadav", 1000)]], ["Anil Yadav ka total kitna hai", /बराबर/], ["undo", ["- anil yadav 1000"]], ["Sita ka poora hisaab chukta ho gaya", [pay("sita devi", 800)]]]],
  ["hi", "khata", [["Sita ka hisaab dikhao, kab kab kya liya", /₹800.*₹200.*₹600/], ["Mohan Verma ka naam badal ke Mohan Lal Verma kar do", ["= mohan lal verma"]], ["Mohan ka phone number 98765 43210 save karo", /9876543210/], ["Sunita ki entry delete karo", ["- sunita 150"]]]],
  ["hi", "khata", [["Mohan ne parso 100 rupaye diye the", [pay("mohan verma", 100, -2)]], ["pichle somvar Raju 80 ka saman le gaya tha", [cr("raju", 80, back(1))]], ["Lakshmi agle mahine ki 5 tareekh ko degi", ["@ lakshmi " + nextMonth(5)]], ["sabse zyada kiska baaki hai", /₹/]]],
  ["hi", "khata", [["Ramesh ko 90 udhaar", /Ramesh Sharma.*Ramesh Doodhwala/], ["doodh wale", [cr("ramesh doodhwala", 90)]], ["Mohan aur Sunita dono ko pachas pachas ka udhaar", [cr("mohan verma", 50), cr("sunita", 50)]], ["udhar wale bhaiya ko 60 likh do", /किसका/]]],
  ["en", "khata", [["Mohan took goods worth two hundred and fifty on credit", [cr("mohan verma", 250)]], ["Sunita paid back everything", [pay("sunita", 150)]], ["how much does Anil owe me", /1,000/], ["how much did I give on credit this week", /last 7 days.*₹450/]]],
  ["hi", "khata", [["Mohan ko 100 diye maine udhaar", [cr("mohan verma", 100)]], ["Raju ne 50 jama kiye aur 70 ka naya saman liya", [pay("raju", 50), cr("raju", 70)]], ["Sita ko pauna do sau ka udhaar", [cr("sita devi", 175)]], ["Mohan ka 200 nahi 20 tha", ["~ mohan verma 20"]]]],
  ["mr", "khata", [["मोहनला दीडशे रुपये उधार लिहा", [cr("mohan verma", 150)]], ["सुनीताने सगळे पैसे दिले", [pay("sunita", 150)]]]],
  ["ta", "khata", [["மோகனுக்கு இருநூறு ரூபாய் கடன் எழுது", [cr("mohan verma", 200)]], ["சுனிதா நூறு ரூபாய் கொடுத்தார்", [pay("sunita", 100)]]]],
  ["kn", "khata", [["ಮೋಹನ್‌ಗೆ ಮುನ್ನೂರು ರೂಪಾಯಿ ಸಾಲ ಬರೆಯಿರಿ", [cr("mohan verma", 300)]], ["ರಾಜು ಎಲ್ಲಾ ಹಣ ಕೊಟ್ಟರು", [pay("raju", 50)]]]],
  ["hi", "khata", [["Ramesh Gupta ka 500 udhaar", /नया ग्राहक/], ["nahi", /कुछ नहीं/], ["Rita ka 120 udhaar likho", /नया ग्राहक/], ["Sita Devi", [cr("sita devi", 120)]]]],
  // A real first try by the owner, 28 Dec 2026.
  ["hi", "khata", [["hello mere balance kitna hai", /₹3,650/], ["meree khate me kitne rs hai", /₹3,650/], ["ojasv ka 400 udhar", /ojasv/i], ["हाँ", [cr("ojasv", 400)]], ["usme se wait adha to mera hi hai", ["~ ojasv 200"]]]],
  // Wrong money found by a second tester with new sentences: 6 of 60 on 28 Dec 2026.
  ["hi", "khata", [["Raju ko 100 likho", [cr("raju", 100)]], ["Mohan ne aadha paisa de diya", [pay("mohan verma", 100)]], ["Raju ko 40 udhaar", [cr("raju", 40)]], ["galat, Sunita tha", ["= sunita"]]]],
  ["hi", "khata", [["Sunita ka 150 baaki hai, yaad rakhna", /₹150/], ["Lakshmi ko 50 rupaye wapas diye maine", [cr("lakshmi", 50)]], ["Raju ko 70 udhaar", [cr("raju", 70)]], ["usne 20 diye abhi", [pay("raju", 20)]]]],
  ["hi", "kharcha", [["parking 20", ["$ 20"]], ["parking 30 thi", ["~ parking 30"]], ["settings kholo", ["> go settings"]]]],
  // Questions before the goods leave, and cash needed by a day: answered, never written.
  ["hi", "khata", [["Anil Yadav ko 300 udhaar doon?", /नहीं|तक दीजिए|दे सकते/], ["मोहन को पाँच सौ का उधार दूँ या नहीं", /अभी नहीं.*नहीं लौटाया/], ["Priyanka ko 200 udhaar dena chahiye kya", /पुराना हिसाब नहीं/], ["kal 1500 chahiye, kisse maangu", /1,500 के लिए/]]],
  ["en", "khata", [["Should I give Anil Yadav 100 more on credit?", /Not yet|up to|you can give/], ["Mohan took goods worth 90 on credit", [cr("mohan verma", 90)]], ["I need 2000 tomorrow, whom should I ask", /To get ₹2,000/]]],
  // Said in one breath by testers on 28 Dec 2026.
  ["hi", "khata", [["Mohan ka paanch sau, na na, chaar sau likho", [cr("mohan verma", 400)]], ["મોહનના 500, ના ના, 400 લખો", [cr("mohan verma", 400)]]]],
  // The assistant runs the app itself, and finds the right book from any page. "> x" is an act on the app.
  ["hi", "khata", [["reports dikhao", ["> go reports"]], ["dark mode kar do", ["> set dark true"]], ["rakam chhupa do", ["> set hide true"]], ["Mohan ko yaad dilao", ["> remind mohan verma"]]]],
  ["hi", "khata", [["chai 20 auto 50", ["> go money", "$ 20", "$ 50"]], ["Mohan ka 60 udhaar likho", ["> go today", cr("mohan verma", 60)]]]],
  ["en", "kharcha", [["open settings", ["> go settings"]], ["speak in Tamil", ["> language ta-IN"]], ["what can you do", ["> help"]], ["who should I collect from today", /Ask|Nobody/]]],
  ["hi", "kharcha", [["chai 20, auto 50 aur sabzi dhai sau", ["$ 20", "$ 50", "$ 250"]], ["Priya ke saath lunch 500 ka, aadha mera", ["$ 500/250"]], ["Rahul ne sab paise wapas de diye", ["$ 300/0"]], ["nahi woh sabzi 150 ki thi", ["~ sabzi 150"]]]],
  ["hi", "kharcha", [["is mahine khane pe kitna gaya", /₹/], ["kal petrol 2 litre 105 wala dalwaya", ["$ 210"]], ["bijli bill nahi 950 tha", ["~ bijli bill 950"]], ["aakhri wala hata do", ["- 210"]]]],
];
const LC = { hi: "hi-IN", en: "en-IN", mr: "mr-IN", ta: "ta-IN", kn: "kn-IN" };
async function run([l, mode, turns]) {
  const out = [], book = new Map((mode === "khata" ? SEED : KSEED).map((e) => [e.id, { ...e }]));
  const ws = new WebSocket(URL_);
  let got = [], done = null;
  ws.on("message", (d, bin) => { if (bin) return; const m = JSON.parse(d); got.push(m); if (done && done.f(m)) { const r = done.r; done = null; r(m); } });
  const wait = (f) => new Promise((r) => { const timer = setTimeout(() => { done = null; r(null); }, 14000); done = { f, r: (m) => { clearTimeout(timer); r(m); } }; });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  let p = wait((m) => m.t === "ready");
  ws.send(JSON.stringify({ t: "hello", lang: LC[l], mode, greeted: true, entries: [...book.values()] }));
  await p;
  for (const [text, want] of turns) {
    got = [];
    p = wait((m) => m.t === "say" || m.t === "error" || (m.t === "app" && m.do === "remind"));
    ws.send(JSON.stringify({ t: "text", text }));
    const m = await p, reply = m?.text ?? m?.message ?? "no answer";
    const did = [];
    for (const o of got.filter((x) => x.t === "ops").flatMap((x) => x.ops)) {
      const old = book.get(o.id);
      if (o.op === "add") { book.set(o.entry.id, { ...o.entry }); did.push(o.entry.book === "kharcha" ? `$ ${o.entry.amount}${o.entry.split ? "/" + o.entry.split.myShare : ""}` : w("+", o.entry.nameKey, o.entry.amount, o.entry.direction, o.entry.date)); }
      else if (o.op === "remove") { book.delete(o.id); did.push(old?.item ? `- ${old.amount}` : `- ${old?.nameKey} ${old?.amount}`); }
      else { Object.assign(old, o.patch); did.push(o.patch.nameKey && !o.patch.amount ? `= ${old.nameKey}` : `~ ${old.item && old.id.startsWith("k") ? old.item : old.nameKey ?? old.item} ${old.amount}`); }
    }
    for (const a of got.filter((x) => x.t === "app")) did.push(["> " + a.do, a.to ?? a.what ?? a.nameKey ?? a.lang, a.on].filter((v) => v !== undefined).join(" "));
    const pr = got.find((x) => x.t === "promise");
    if (pr) did.push(`@ ${pr.nameKey} ${pr.promise.date}`);
    const loose = (s) => s.replace(/^~ (sabzi|सब्ज़ी)/, "~ sabzi");
    const ok = want instanceof RegExp ? !did.filter((d) => d[0] !== "@" && d[0] !== ">").length && want.test(reply) : [...new Set(did)].map(loose).sort().join() === [...want].sort().join();
    const money = !ok && did.some((d) => "+-~$".includes(d[0]));
    out.push({ ok, money, text, did: did.join("; ") || "nothing written", want: String(want), reply });
  }
  ws.close();
  return out;
}
const results = [];
let next = 0;
// Three at a time: a faster run meets the speech service's limit per minute, which no shop would.
await Promise.all(Array.from({ length: Number(process.env.PAR) || 3 }, async () => { while (next < S.length) results.push(...(await run(S[next++]).catch((e) => [{ ok: false, text: e.message, did: "", want: "" }]))); }));
for (const r of results) if (!r.ok) console.log(`${r.money ? "WRONG MONEY" : "missed"}  ${r.text}\n   did: ${r.did} | "${r.reply}"\n   want: ${r.want}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} right, ${results.filter((r) => r.money).length} wrote something wrong`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
