// The first minute. A short story that shows the problem, then four real acts on the demo shop: nothing here is staged,
// each step is done only when the app has really done it. It can be skipped at any point and played again from Settings.
import { screenLang, t } from "./i18n.js";
import { button, buzz, calm, el, box, face, pref, roll, setPref } from "./kit.js";
import { track } from "./track.js";

const KEY = "vk-tour";
const STEPS = [
  { id: "write", line: "मोहन का तीन सौ चालीस उधार लिखो", done: (m) => m.t === "ops" && m.ops.some((o) => o.op === "add") },
  { id: "give", line: "मोहन को पाँच सौ का उधार और दूँ?", done: (m, s) => m.t === "say" && s.heard },
  { id: "ask", line: "आज किस से पैसे माँगूँ?", done: (m, s) => m.t === "say" && s.heard },
  { id: "remind", line: "अनिल को याद दिलाओ", done: (m) => m.t === "reminder" },
];
export const tourSeen = () => localStorage.getItem(KEY) === "1";
const over = () => localStorage.setItem(KEY, "1");

export function createTour({ say, facts, home, speaking }) {
  let step = -1, started = 0, heard = false, waiting = false, card = null, timers = [], wasDark = false;
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  // ---- The voice ----
  // One player for the whole tour. A browser may refuse sound before the first tap: then the button offers it.
  const voice = new Audio();
  let quiet = false, blocked = false;
  const label = () => { for (const b of document.querySelectorAll(".toursound")) b.textContent = t(quiet || blocked ? "soundOn" : "soundOff"); };
  function tell(n, ended, started) {
    hush();
    if (quiet) return;
    voice.src = `story/${screenLang() === "hi" ? "hi" : "en"}${n}.mp3`;
    voice.onended = ended || null;
    voice.play().then(() => { blocked = false; label(); started?.((voice.duration || 5) * 1000); })
      .catch((e) => { if (e.name === "NotAllowedError") { blocked = true; label(); track("tour", { what: "sound_blocked" }); } });
  }
  function hush() { voice.onended = null; voice.pause(); }
  function soundButton(again, muted) {
    return button("quiet toursound", t(quiet || blocked ? "soundOn" : "soundOff"), () => {
      quiet = !(quiet || blocked);
      blocked = false;
      track("tour", { what: quiet ? "sound_off" : "sound_on" });
      label();
      if (!quiet) return again();
      hush();
      muted?.();
    });
  }

  // ---- The story ----
  async function play() {
    stop();
    const { people, due } = await facts();
    const d = el("dialog", "story"), stage = el("div", "stage3"), bars = el("div", "beats");
    d.setAttribute("aria-label", t("storyL"));
    for (let i = 0; i < 3; i++) bars.append(el("i"));
    const skip = button("quiet", t("skipB"), () => { track("tour", { what: "skip_story" }); end(); begin(); }); // people skip a story, so the pointing starts at once
    const beat = (ms) => bars.style.setProperty("--beat", ms + "ms");
    const advance = (ms) => { timers.forEach(clearTimeout); timers = []; if (at < scenes.length - 1) later(next, ms); };
    function narrate() {
      const mine = at, slow = calm.matches ? 6000 : 3600;
      beat(slow);
      advance(slow);
      tell(at + 1, () => { if (at === mine) advance(450); }, (ms) => {
        if (at !== mine) return;
        beat(ms + 450);
        advance(ms + 2000); // the end of the line moves it on; this is only the safety net
      });
    }
    const sound = soundButton(narrate, () => advance(2500));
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
    const end = () => { hush(); timers.forEach(clearTimeout); d.close(); d.remove(); over(); };
    d.onclick = (e) => { if (!e.target.closest("button") && at < scenes.length - 1) next(); };
    d.oncancel = () => end();
    d.tabIndex = -1;
    d.showModal();
    if (window.__inappBar) d.prepend(window.__inappBar());
    d.focus(); // not on Skip, which would open with a focus ring
    track("tour", { what: "story" });
    next();
  }

  // ---- Where to press ----
  // The page dims except the card and the ball, and a finger taps one, then the other, until one of them is pressed.
  let unguide = () => {};
  function guide(line, only = false) {
    unguide();
    const talk = document.getElementById("talk"), spot = el("div", "spot"), finger = el("div", "finger"), rings = [el("div", "ringat"), el("div", "ringat round")], tag = el("div", "fingertag");
    const parts = [spot, ...rings, finger, tag];
    let on = 0;
    for (const p of parts) p.setAttribute("aria-hidden", "true");
    document.body.append(...parts);
    const place = () => {
      const at = [line, talk].map((n) => n.getBoundingClientRect()), b = at[1], now = at[on];
      if (!at[0].width) return;
      spot.style.setProperty("--x", b.left + b.width / 2 + "px");
      spot.style.setProperty("--y", b.top + b.height / 2 + "px");
      spot.style.setProperty("--r", only ? "0px" : b.width / 2 + 14 + "px");
      rings.forEach((r, i) => { r.style.cssText = `left:${at[i].left - 6}px;top:${at[i].top - 6}px;width:${at[i].width + 12}px;height:${at[i].height + 12}px`; r.classList.toggle("on", i === on); });
      const x = on ? now.left + now.width / 2 : now.right - Math.min(54, now.width / 4), y = now.top + now.height * (on ? 0.62 : 0.6);
      finger.style.transform = `translate(${x}px, ${y}px)`;
      tag.textContent = t(on ? "pointBall" : "pointLine");
      tag.style.transform = `translate(${b.left + b.width / 2}px, ${b.top - 14}px) translate(-50%, -100%)`;
      tag.classList.toggle("on", on === 1);
    };
    place();
    const follow = setInterval(place, 250), hop = setInterval(() => { if (!only) { on = 1 - on; place(); } }, 2100);
    const pressed = (e) => { if (e.target.closest?.("#talk, .sayline, #textIn, .chip")) unguide(); };
    addEventListener("pointerdown", pressed, true);
    unguide = () => { clearInterval(follow); clearInterval(hop); removeEventListener("pointerdown", pressed, true); for (const p of parts) p.remove(); unguide = () => {}; };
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
    tell(n + 4);
  }
  function paint(ok) {
    const s = STEPS[step];
    card?.remove();
    const dots = el("div", "dots");
    STEPS.forEach((_, i) => dots.append(el("i", i < step || (ok && i === step) ? "on" : "")));
    const line = button("sayline", "“" + s.line + "”", () => { if (say(s.line)) { waiting = true; card.classList.add("wait"); } });
    line.lang = "hi";
    card = box("aside", "coach" + (ok ? " ok" : ""), dots, el("h2", "", t(ok ? "ok_" + s.id : "do_" + s.id)), ok ? null : line, ok ? null : box("div", "coachfoot", el("p", "small", t("orHold")), soundButton(() => tell(step + 4)), button("quiet", t("skipB"), () => { track("tour", { what: "skip", n: step }); stop(); })));
    card.setAttribute("role", "status");
    document.body.append(card);
    ok ? unguide() : later(() => { if (card?.contains(line)) guide(line); }, 500); // once the card has landed
  }
  function finish() {
    const secs = Math.round((Date.now() - started) / 1000);
    track("tour", { what: "done", ms: secs * 1000 });
    card?.remove();
    step = -1;
    const d = el("dialog", "finish"), burst = el("div", "burst");
    for (let i = 0; i < 26; i++) { const p = el("i"); p.style.setProperty("--a", (i / 26) * 360 + "deg"); p.style.setProperty("--d", 90 + (i * 37) % 90 + "px"); burst.append(p); }
    const close = () => { hush(); d.close(); d.remove(); if (pref("dark") !== wasDark) setPref("dark", wasDark); }; // hand the shop back as it was
    d.append(burst, el("h2", "", t("fin", { n: secs })), box("ul", "ticks", ...STEPS.map((s) => el("li", "", t("ok_" + s.id)))), button("main", t("finGo"), close));
    d.oncancel = (e) => { e.preventDefault(); close(); };
    document.body.append(d);
    d.showModal();
    if (window.__inappBar) d.prepend(window.__inappBar());
    tell(8);
    buzz();
  }
  function stop() { timers.forEach(clearTimeout); timers = []; card?.remove(); card = null; step = -1; unguide(); hush(); }

  return {
    play, stop, hush,
    // The browser refused the microphone: the line does the same thing, so point only at that.
    noMic() {
      const line = step >= 0 && card?.querySelector(".sayline");
      if (!line) return;
      card.querySelector(".small").textContent = t("noMicCard");
      later(() => { if (line.isConnected) guide(line, true); }, 350);
    },
    // Every message from the server passes here; a step ends when its real result arrives.
    on(m) {
      if (step < 0) return;
      if (m.t === "heard") heard = true;
      if (m.t === "error" && waiting) { waiting = false; card?.classList.remove("wait"); }
      if (m.t === "say" && !STEPS[step].done(m, { heard })) { const now = card?.querySelector(".sayline"); waiting = false; card?.classList.remove("wait"); if (now) later(() => { if (now.isConnected) guide(now); }, 3500); } // not that one: show the way again
      if (!STEPS[step].done(m, { heard })) return;
      const at = step;
      buzz();
      paint(true);
      step = at;
const from = Date.now(), least = at ? 5000 : 3000;
      const onward = () => { // the next line never talks over the answer
        if (step !== at) return;
        const gone = Date.now() - from;
        if (gone < least || (speaking() && gone < 20000)) return later(onward, 300);
        later(() => { if (step === at) go(at + 1); }, 500);
      };
      hush();
      onward();
    },
  };
}
