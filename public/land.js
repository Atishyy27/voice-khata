import { collect } from "/book.mjs";
import { demoShop } from "/demo.mjs";
import { createOrb } from "/orb.js";

// The ball "hears" each sample line in turn.
const LINES = [["hi", "“रमेश का तीन सौ चालीस उधार”"], ["kn", "“ರಮೇಶ್‌ಗೆ ಮುನ್ನೂರ ನಲವತ್ತು ಸಾಲ”"], ["ta", "“ரமேஷுக்கு முந்நூற்று நாற்பது கடன்”"], ["en", "“Ramesh, three forty udhaar”"], ["hi", "“आज किस से पैसे माँगूँ?”"]];
let said = 0;
const orb = createOrb(document.getElementById("bigorb"), () => { const s = (performance.now() - said) / 1000; return s < 1.6 ? 0.35 + 0.35 * Math.abs(Math.sin(s * 9)) * Math.sin((s / 1.6) * Math.PI) : 0; });
let turnNo = 0;
function next() {
  said = performance.now();
  orb.set("speak");
  const [lang, text] = LINES[turnNo++ % LINES.length];
  const p = document.getElementById("cycle"), w = document.createElement("span");
  p.lang = lang;
  w.textContent = text;
  p.replaceChildren(w);
  setTimeout(() => orb.set("idle"), 1700);
}
next();
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(next, 3400);

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const { entries, meta } = demoShop(today);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; n.textContent = text ?? ""; return n; };
const money = (n) => "₹" + new Intl.NumberFormat("en-IN").format(n);
const face = (name) => { const n = el("span", "face f" + ([...name].reduce((a, ch) => a + ch.codePointAt(0), 0) % 4), name.split(" ").map((w) => w[0]).join("")); n.setAttribute("aria-hidden", "true"); return n; };
const date = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
for (const c of collect(entries, Object.fromEntries(meta.map((m) => [m.nameKey, m])), today).ask.slice(0, 4)) {
  const li = el("li"), row = el("div", "row"), who = el("span", "who");
  who.append(el("span", "name", c.name), el("span", c.why === "promise_due" ? "why late" : "why", c.why === "promise_due" ? `Promised to pay by ${date(c.promise.date)}` : `Unpaid for ${c.days} days`));
  row.append(face(c.name), who, el("span", "amt", money(c.balance)));
  li.append(row);
  document.getElementById("live").append(li);
}
for (const e of entries.filter((x) => x.nameKey === "anil yadav").reverse()) {
  const tr = el("tr"), first = el("td"), pay = e.direction === "payment", q = el("q", "", e.said);
  q.lang = "hi";
  first.append(el("span", "day", date(e.date)), q);
  tr.append(first, el("td", "num", pay ? "" : money(e.amount)), el("td", "num", pay ? money(e.amount) : ""));
  document.getElementById("proof").append(tr);
}
