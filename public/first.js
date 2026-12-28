// The first minute. A short story that shows the problem, then four real acts on the demo shop: nothing here is staged,
// each step is done only when the app has really done it. It can be skipped at any point and played again from Settings.
import { screenLang, t } from "./i18n.js";
import { button, buzz, calm, el, box, face, pref, roll, setPref } from "./kit.js";
import { track } from "./track.js";

const KEY = "vk-tour";
const STEPS = [
  { id: "write", line: "मोहन का तीन सौ चालीस उधार लिखो", done: (m) => m.t === "ops" && m.ops.some((o) => o.op === "add") },
  { id: "ask", line: "आज किस से पैसे माँगूँ?", done: (m, s) => m.t === "say" && s.heard },
  { id: "remind", line: "अनिल को याद दिलाओ", done: (m) => m.t === "reminder" },
  { id: "run", line: "डार्क मोड करो", done: (m) => m.t === "app" && m.do === "set" },
];
export const tourSeen = () => localStorage.getItem(KEY) === "1";
const over = () => localStorage.setItem(KEY, "1");

export function createTour({ say, facts, home }) {
  let step = -1, started = 0, heard = false, waiting = false, card = null, timers = [], wasDark = false;
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  // ---- The story ----
  async function play() {
    stop();
    const { people, due } = await facts();
    const d = el("dialog", "story"), stage = el("div", "stage3"), bars = el("div", "beats");
    d.setAttribute("aria-label", t("storyL"));
    for (let i = 0; i < 3; i++) bars.append(el("i"));
    const skip = button("quiet", t("skipB"), () => { track("tour", { what: "skip_story" }); end(); });
    // The story is spoken. A browser may refuse sound before the first tap: then the button offers it, and any tap brings it.
    const voice = new Audio();
    let quiet = false;
    const sound = button("quiet storysound", "", () => {
      if (!voice.paused) { quiet = true; voice.pause(); label(); return advance(2500); }
      quiet = false;
      track("tour", { what: "sound_on" });
      narrate();
    });
    const label = (on) => { sound.textContent = t(on ? "soundOff" : "soundOn"); sound.classList.toggle("ask", !on); };
    const beat = (ms) => bars.style.setProperty("--beat", ms + "ms");
    const advance = (ms) => { timers.forEach(clearTimeout); timers = []; if (at < scenes.length - 1) later(next, ms); };
    function narrate() {
      const mine = at, slow = calm.matches ? 6000 : 3600;
      beat(slow);
      advance(slow);
      if (quiet) return label();
      voice.src = `story/${screenLang() === "hi" ? "hi" : "en"}${at + 1}.mp3`;
      voice.onended = () => { if (at === mine) advance(450); };
      voice.play().then(() => {
        if (at !== mine) return;
        label(true);
        const ms = (voice.duration || 5) * 1000 + 450;
        beat(ms);
        advance(ms + 1500); // the end of the line moves it on; this is only the safety net
      }).catch((e) => { if (e.name === "NotAllowedError") { label(); track("tour", { what: "sound_blocked" }); } });
    }
    label(true);
    d.append(bars, sound, stage, skip);
    document.body.append(d);
    const scenes = [
      () => {
        // Everyone who owes; he remembers only three.
        const crowd = el("div", "crowd");
        people.forEach((n, i) => { const f = face(n); f.style.setProperty("--i", i); if (i > 2) f.classList.add("forgot"); crowd.append(f); });
        return [el("p", "when", t("story1a")), crowd, el("h2", "", t("story1", { n: people.length }))];
      },
      () => {
        const slips = el("div", "slips");
        for (let i = 0; i < 7; i++) { const s = box("span", "slip", el("b", "", people[i % people.length].split(" ")[0]), el("i"), el("i")); s.style.setProperty("--i", i); slips.append(s); }
        return [slips, box("h2", "bigsum", roll(el("strong"), "story" + Date.now(), due)), el("p", "", t("story2"))];
      },
      () => [el("div", "rise"), el("h2", "", t("story3")), button("main", t("storyGo"), () => { end(); begin(); })],
    ];
    let at = -1;
    const next = () => {
      timers.forEach(clearTimeout);
      timers = [];
      if (++at >= scenes.length) return;
      [...bars.children].forEach((b, i) => { b.className = i < at ? "full" : i === at ? "now" : ""; });
      stage.replaceChildren(box("div", "scene", ...scenes[at]()));
      narrate();
      if (at === scenes.length - 1) stage.querySelector(".main").focus();
    };
    const end = () => { voice.pause(); voice.onended = null; timers.forEach(clearTimeout); d.close(); d.remove(); over(); };
    d.onclick = (e) => { if (!e.target.closest("button") && at < scenes.length - 1) next(); };
    d.oncancel = () => end();
    d.tabIndex = -1;
    d.showModal();
    d.focus(); // not on Skip, which would open with a focus ring
    track("tour", { what: "story" });
    next();
  }

  // ---- Four things to do ----
  function begin() {
    home();
    started = Date.now();
    wasDark = pref("dark");
    go(0);
  }
  function go(n) {
    step = n;
    heard = waiting = false;
    if (n >= STEPS.length) return finish();
    track("tour", { what: STEPS[n].id, n });
    paint();
  }
  function paint(ok) {
    const s = STEPS[step];
    card?.remove();
    const dots = el("div", "dots");
    STEPS.forEach((_, i) => dots.append(el("i", i < step || (ok && i === step) ? "on" : "")));
    const line = button("sayline", "“" + s.line + "”", () => { if (say(s.line)) { waiting = true; card.classList.add("wait"); } });
    line.lang = "hi";
    card = box("aside", "coach" + (ok ? " ok" : ""), dots, el("h2", "", t(ok ? "ok_" + s.id : "do_" + s.id)), ok ? null : line, ok ? null : box("div", "coachfoot", el("p", "small", t("orHold")), button("quiet", t("skipB"), () => { track("tour", { what: "skip", n: step }); stop(); })));
    card.setAttribute("role", "status");
    document.body.append(card);
  }
  function finish() {
    const secs = Math.round((Date.now() - started) / 1000);
    track("tour", { what: "done", ms: secs * 1000 });
    card?.remove();
    step = -1;
    const d = el("dialog", "finish"), burst = el("div", "burst");
    for (let i = 0; i < 26; i++) { const p = el("i"); p.style.setProperty("--a", (i / 26) * 360 + "deg"); p.style.setProperty("--d", 90 + (i * 37) % 90 + "px"); burst.append(p); }
    const close = () => { d.close(); d.remove(); if (pref("dark") !== wasDark) setPref("dark", wasDark); }; // hand the shop back as it was
    d.append(burst, el("h2", "", t("fin", { n: secs })), box("ul", "ticks", ...STEPS.map((s) => el("li", "", t("ok_" + s.id)))), button("main", t("finGo"), close));
    d.oncancel = (e) => { e.preventDefault(); close(); };
    document.body.append(d);
    d.showModal();
    buzz();
  }
  function stop() { timers.forEach(clearTimeout); timers = []; card?.remove(); card = null; step = -1; }

  return {
    play, stop,
    // Every message from the server passes here; a step ends when its real result arrives.
    on(m) {
      if (step < 0) return;
      if (m.t === "heard") heard = true;
      if (m.t === "error" && waiting) { waiting = false; card?.classList.remove("wait"); }
      if (!STEPS[step].done(m, { heard })) return;
      const at = step;
      buzz();
      paint(true);
      step = at;
      later(() => { if (step === at) go(at + 1); }, at === 1 || at === 2 ? 6500 : 3800); // time to hear the answer
    },
  };
}
