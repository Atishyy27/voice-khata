import { AGE_BANDS, collect, customersOf, totals } from "/book.mjs";
import { demoShop } from "/demo.mjs";
import { niceDate, t } from "/i18n.js";
import { button, calm, el } from "/kit.js";
import { createOrb } from "/orb.js";
import { LINES } from "/reminders.mjs";
import { setContext, track } from "/track.js";
import * as W from "/widgets.js";

setContext({ page: "home", lang: "" });
track("land", { w: innerWidth, h: innerHeight });
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const { entries, meta } = demoShop(today);
const khata = entries.filter((e) => e.book !== "kharcha");
const byKey = Object.fromEntries(meta.map((m) => [m.nameKey, m]));
const ranked = collect(khata, byKey, today), sums = totals(khata, byKey, today);
void AGE_BANDS; void customersOf;
const app = () => { location.href = "/app?shop=demo"; };

// The ball hears a line, and the khata writes it.
const SAID = [
  ["hi", "“मोहन का तीन सौ चालीस उधार”", "Mohan Verma", 340, "credit"], ["kn", "“ವೆಂಕಟೇಶ್ ಇನ್ನೂರು ಕೊಟ್ಟರು”", "Venkatesh Rao", 200, "payment"],
  ["ta", "“மீனா நூற்றைம்பது கடன்”", "Meena Kumari", 150, "credit"], ["en", "“Lakshmi paid five hundred”", "Lakshmi Reddy", 500, "payment"], ["hi", "“फ़रीदा का दो सौ दस उधार”", "Farida Khan", 210, "credit"],
];
let said = -9999, turn = 0;
// The same reminder the app sends, spoken by Sarvam's voice, one recording a language.
const voice = new Audio();
const hears = [];
function hear(code) {
  const again = !voice.paused && voice.src.endsWith(`ask-${code}.mp3`);
  voice.pause();
  for (const b of hears) b.setAttribute("aria-pressed", "false");
  orb.set("idle");
  speakIn(code);
  if (again) return;
  voice.src = `story/ask-${code}.mp3`;
  voice.onended = () => { orb.set("idle"); for (const b of hears) b.setAttribute("aria-pressed", "false"); };
  voice.play().then(() => {
    orb.set("speak");
    for (const b of hears) b.setAttribute("aria-pressed", String(b.lang === code));
    const p = document.getElementById("cycle"), w = el("span", "ask", "“" + LINES[code] + "”");
    p.lang = code;
    p.replaceChildren(w);
  }).catch(() => {});
  track("remind_sent", { what: "heard", to: code });
}
const orb = createOrb(document.getElementById("bigorb"), () => { if (!voice.paused) return 0.35 + 0.3 * Math.abs(Math.sin(voice.currentTime * 7)) * Math.abs(Math.sin(voice.currentTime * 2.3)); const s = (performance.now() - said) / 1000; return s < 1.7 ? (0.3 + 0.4 * Math.abs(Math.sin(s * 9))) * Math.sin((s / 1.7) * Math.PI) : 0; });
const written = khata.slice(-4);
const bookbox = document.getElementById("bookbox");
bookbox.append(W.book(written));
function next() {
  const [lang, text, name, amount, direction] = SAID[turn++ % SAID.length];
  const p = document.getElementById("cycle"), w = el("span", "", text);
  said = performance.now();
  orb.set("listen");
  p.lang = lang;
  p.replaceChildren(w);
  setTimeout(() => {
    orb.set("speak");
    written.push({ id: "land-" + turn, name, nameKey: name.toLowerCase(), amount, direction, date: today, at: new Date().toISOString() });
    if (written.length > 6) written.shift();
    bookbox.replaceChildren(W.book(written));
  }, 1500);
  setTimeout(() => orb.set("idle"), 3000);
}
next();
if (!calm.matches) setInterval(() => { if (!document.hidden && voice.paused) next(); }, 4600);

// Working parts of the app.
const reason = (c) => t("why_" + c.why, { n: c.days, d: c.promise ? niceDate(c.promise.date) : "" });
let band = null;
const board = document.getElementById("board");
const paint = () => board.replaceChildren(W.deck(ranked.ask, reason, app), W.ring(sums.bands, sums.due, band, (i) => { band = i; paint(); }), W.slider(ranked.ask, sums.due), W.scanTile(app));
paint();

const NAMES = { "hi-IN": "हिन्दी", "en-IN": "English", "bn-IN": "বাংলা", "gu-IN": "ગુજરાતી", "kn-IN": "ಕನ್ನಡ", "ml-IN": "മലയാളം", "mr-IN": "मराठी", "or-IN": "ଓଡ଼ିଆ", "pa-IN": "ਪੰਜਾਬੀ", "ta-IN": "தமிழ்", "te-IN": "తెలుగు" };
const line = document.getElementById("rline"), grid = document.getElementById("rlangs");
function speakIn(code) {
  const s = el("span", "", LINES[code]);
  line.lang = code;
  line.replaceChildren(s);
}
for (const code of Object.keys(LINES)) { for (const at of [grid, document.getElementById("asks")]) { const b = button("", NAMES[code], () => hear(code)); b.lang = code; b.setAttribute("aria-pressed", "false"); at.append(b); hears.push(b); } }
speakIn("kn-IN");
