import { readBackup, toCsv, validUpi } from "./book.mjs";
import { DEMO_SHOP } from "./demo.mjs";
import { MORE_SCREENS, niceDate, paintText, screenLang, setScreenLang, t } from "./i18n.js";
import { flush, logging, setContext, setLogging, track as log, visit } from "./track.js";
import { createPlayer } from "./player.js";
import { allEntries, allMeta, applyOps, patchMeta, replaceAll, resetDemo, todayIST, useShop } from "./store.js";
import { applyPrefs, buzz, chime, el, money, moneyLooks, pickOne, setPref, toggles, WIDE } from "./kit.js";
import { createOrb } from "./orb.js";
import { createTour, tourSeen } from "./first.js";
import { customerForm, entryForm } from "./forms.js";
import { openScan } from "./scan.js";
import { createViews } from "./views.js";
import { scanTile } from "./widgets.js";

// The demo shop opens with ?shop=demo; anything else is the shopkeeper's own khata.
const isDemo = new URLSearchParams(location.search).get("shop") === "demo";
useShop(isDemo);
const SHOP_KEY = "vk-shop";
function shop() {
  if (isDemo) return DEMO_SHOP;
  try { return JSON.parse(localStorage.getItem(SHOP_KEY)) || {}; } catch { return {}; }
}

// [code, native name, tier]. Tiers: native, beta, exp (picker groups below).
const LANGS = [
  ["hi-IN", "हिन्दी", "native"], ["en-IN", "English", "native"], ["bn-IN", "বাংলা", "native"],
  ["mr-IN", "मराठी", "native"], ["ta-IN", "தமிழ்", "native"], ["te-IN", "తెలుగు", "native"],
  ["gu-IN", "ગુજરાતી", "native"], ["kn-IN", "ಕನ್ನಡ", "native"], ["ml-IN", "മലയാളം", "native"],
  ["pa-IN", "ਪੰਜਾਬੀ", "native"],
  ["or-IN", "ଓଡ଼ିଆ", "beta"], ["ur-IN", "اردو", "beta"], ["bho-IN", "भोजपुरी", "beta"],
  ["mai-IN", "मैथिली", "beta"], ["kok-IN", "कोंकणी", "beta"], ["ks-IN", "कॉशुर", "beta"],
  ["sat-IN", "संताली", "beta"], ["tcy-IN", "ತುಳು", "beta"], ["ne-IN", "नेपाली", "beta"],
  ["sd-IN", "सिन्धी", "beta"], ["as-IN", "অসমীয়া", "beta"],
  ["doi-IN", "डोगरी", "exp"], ["mni-IN", "মৈতৈলোন্", "exp"], ["sa-IN", "संस्कृतम्", "exp"],
  ["brx-IN", "बड़ो", "exp"],
];
const TIERS = [["native", ""], ["beta", "beta"], ["exp", "exp"]];

const LANG_KEY = "vk-lang";
const greetedKey = () => "vk-greeted-" + lang; // per language: the AI disclosure is owed again in a new language
const TAIL_MS = 150; // keep sending briefly after release so the last syllable is not cut
const MAX_TURNS = 30;
const TEXT_MAX = 300;
const $ = (id) => document.getElementById(id);
const two = (n) => String(n).padStart(2, "0");
const nativeName = (code) => LANGS.find(([c]) => c === code)[1];
const splitWords = (text) => String(text || "").split(/\s+/).filter(Boolean);
const fmtHold = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + two(s % 60); };
const langFromHash = () => { const h = location.hash.slice(1); return LANGS.some(([c]) => c === h) ? h : null; };

const savedLang = localStorage.getItem(LANG_KEY);
let lang = langFromHash() || (LANGS.some(([c]) => c === savedLang) ? savedLang : "hi-IN");
const talk = $("talk");

let ws = null;
let ready = false;
// A typed message the server has not acknowledged yet. The server answers "heard" within about 100 ms, so 5 s of
// silence means the message was lost (seen once on 22 Nov); the page reconnects and resends it once.
let pendingText = "";
let pendingTimer = 0;
// A spoken turn the server never answers (seen on a stalled laptop link, 22 Nov): the server replies within about
// 4.2 s even when it hears nothing, so 8 s of silence after release means the link is gone.
let turnTimer = 0;
// True from the moment a turn is sent until the server's reply starts ("say") or it errors. If the socket closes
// while this is true, the entry may not have been saved, and the thread says so.
let inFlight = false;
let held = false;
let talking = false;
let sending = false;
let tailTimer = 0;
let accepting = false; // audio is dropped between a press and the next "say"
let retryMs = 500;
let retryTimer = 0;
let readyTimer = 0;
let idleTimer = 0;
let ctx = null;
let player = null;
let micPromise = null;
let openedAt = 0;
let attempts = 0;
let pressAt = 0;
let meterTimer = 0;
let level = 0;
let toastTimer = 0;
let revealTimer = 0;
let shownWords = [];
let queue = [];
let turn = null; // latest chat turn: { root, user, bot, reply, badge, cards, typed }
let remindKey = null; // whose reminder is being spoken
const TABS = ["today", "customers", "entries", "reports", "money", "settings"];
const mode = () => (views.tab() === "money" ? "kharcha" : "khata");
// After a change made by hand: redraw, and give the server the new khata.
const changedBy = (key) => { if (views.open() && key) views.show(key); else views.refresh(); connect(); };
const views = createViews({
  onAdd: (customer) => entryForm({ customer, changed: changedBy, toast }),
  onEdit: (entry) => entryForm({ entry, changed: (k) => changedBy(views.open() ? k : ""), toast }),
  onCustomer: (customer) => customerForm({ customer, changed: changedBy, toast }),
  onTab: (k) => setTab(k), setup: () => setup(),
  onScan: (sample) => openScan({ sample, lang, toast, changed: async () => { await views.refresh(); connect(); } }), say: (line) => sendText(line), onOpen: (nameKey) => { send({ t: "open", nameKey }); if (nameKey) log("view", { to: "customer" }); paintTries(); }, shop, onRemind, onClose, onAsked: (nameKey) => send({ t: "asked", nameKey }), toast });

const orb = createOrb($("orb"), () => (talking ? level : player ? player.level() : 0));

function setStatus(text, kind = "") {
  const s = $("status");
  s.textContent = text;
  s.className = kind;
  orb.set(kind);
  document.body.dataset.voice = kind || "idle";
}
const setIdle = () => setStatus(t("ready"));

function toast(text) {
  const n = $("toast");
  n.textContent = text;
  n.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => n.classList.remove("show"), 2500);
}

function setTalking(on) {
  talking = on;
  talk.classList.toggle("on", on);
  talk.setAttribute("aria-label", t(on ? "listen" : "mic"));
}

function startMeter() {
  level = 0;
  pressAt = Date.now();
  const tick = () => { $("timer").textContent = fmtHold(Date.now() - pressAt); };
  tick();
  meterTimer = setInterval(tick, 100);
}

function stopMeter() {
  clearInterval(meterTimer);
  meterTimer = 0;
  level = 0;
  talk.style.setProperty("--level", "0");
}

function meter(buf) {
  const v = new Int16Array(buf);
  let sum = 0;
  for (let i = 0; i < v.length; i++) { const f = v[i] / 32768; sum += f * f; }
  const rms = Math.sqrt(sum / (v.length || 1));
  if (latched) listenFor(rms);
  level = 0.7 * level + 0.3 * Math.min(1, rms * 4);
  talk.style.setProperty("--level", level.toFixed(2));
}

// What left this phone during this visit, shown in Settings. Counted here, where it is sent, so it cannot drift.
const leftPhone = { voiceMs: 0, typed: 0, entries: 0 };
function send(obj) {
  if (obj?.t === "text") leftPhone.typed++;
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}

// ---- Chat thread ----

function cur() { return turn || newTurn(false); }
function box() { return cur().user; } // the pending user bubble's text span (#heard)
function scrollThread() { const box = $("thread"); box.scrollTop = box.scrollHeight; }

// Starts a turn: a user bubble (#heard holds the live or final words) and an assistant bubble
// (#reply holds the reply text, #badge the latency chip). Ids move to the newest turn.
function newTurn(typed, text = "") {
  document.body.classList.add("talking", "talked");
  const thread = $("thread");
  if (turn) {
    turn.user.removeAttribute("id");
    turn.reply.removeAttribute("id");
    turn.badge.removeAttribute("id");
  }
  const root = el("div", "turn");

  const user = el("span", "caption", text);
  user.id = "heard";
  const userBubble = el("div", "bubble me");
  userBubble.append(user);
  const userMsg = el("div", "msg me");
  userMsg.append(userBubble);

  const reply = el("div", "", "-");
  reply.id = "reply";
  const badge = el("span", "");
  badge.id = "badge";
  const cards = el("div", "cards");
  const botMsg = el("div", "msg bot");
  botMsg.hidden = !typed; // a voice turn shows its assistant bubble once the words are heard
  const botBubble = el("div", "bubble bot");
  botBubble.append(reply, badge, cards);
  botMsg.append(botBubble);

  root.append(userMsg, botMsg);
  thread.append(root);
  while (thread.children.length > MAX_TURNS) thread.firstElementChild.remove();
  turn = { root, user, bot: botMsg, reply, badge, cards, typed };
  scrollThread();
  return turn;
}

function showDropped() {
  const now = cur();
  if (now.reply.textContent === "-") now.bot.hidden = true;
  const line = el("div", "netline", t("dropped"));
  line.setAttribute("role", "alert");
  now.root.append(line);
  scrollThread();
}

function paint(fresh, allStable) {
  const heard = box();
  const n = shownWords.length;
  const spans = [...heard.querySelectorAll(".w")];
  if (!spans.length) heard.textContent = "";
  while (spans.length > n) {
    const s = spans.pop();
    if (s.previousSibling && s.previousSibling.nodeType === Node.TEXT_NODE) s.previousSibling.remove();
    s.remove();
  }
  for (let i = spans.length; i < n; i++) {
    if (i > 0) heard.append(" ");
    const s = el("span", "w");
    heard.append(s);
    spans.push(s);
  }
  spans.forEach((s, i) => {
    s.textContent = shownWords[i];
    const vol = !allStable && i >= n - 2;
    s.classList.toggle("volatile", vol);
    s.classList.toggle("stable", !vol);
  });
  if (fresh && n) {
    const s = spans[n - 1];
    s.classList.add("in");
    setTimeout(() => s.classList.remove("in"), 200);
  }
}

function revealNext() {
  revealTimer = 0;
  if (!queue.length) return;
  shownWords.push(queue.shift());
  paint(true, false);
  if (queue.length) revealTimer = setTimeout(revealNext, 70);
}

function onPartial(text) {
  const words = splitWords(text);
  let n = 0;
  while (n < words.length && n < shownWords.length && words[n] === shownWords[n]) n++;
  clearTimeout(revealTimer);
  revealTimer = 0;
  shownWords = shownWords.slice(0, n);
  queue = words.slice(n);
  paint(false, false);
  if (queue.length) revealNext();
}

function onHeard(text) {
  clearTimeout(revealTimer);
  revealTimer = 0;
  queue = [];
  shownWords = splitWords(text);
  paint(false, true);
  if (!shownWords.length) box().textContent = "-";
}

// One card per entry a turn created or changed.
function entryCard(e) {
  const card = el("div", "kcard");
  card.dataset.id = e.id;
  const undo = el("button", "kundo", t("undo"));
  undo.type = "button";
  const own = e.book === "kharcha";
  const name = own ? e.item : e.name;
  const kind = own ? t("cats")[e.category] || t("cats").other : t(e.direction === "payment" ? "jama" : "udhaar");
  undo.setAttribute("aria-label", `${t("undo")}: ${name} ${money(e.amount)}`);
  undo.onclick = () => undoEntry(e.id);
  card.append(el("span", "kc-main", name), el("span", "kc-kind", kind), el("span", "kc-amt", money(e.amount)), undo);
  return card;
}

// Marks every card for this entry as removed, so it cannot be undone twice.
function markRemoved(id) {
  for (const card of document.querySelectorAll(".kcard")) {
    if (card.dataset.id !== id) continue;
    card.classList.add("gone");
    card.querySelector(".kundo")?.remove();
  }
}

// Undo on a card: delete the entry from the stored khata, refresh the tiles, and tell the session.
async function undoEntry(id) {
  await applyOps([{ op: "remove", id }]);
  markRemoved(id);
  send({ t: "undo", id });
  await views.refresh();
}

// ---- Socket ----

function connect() {
  clearTimeout(retryTimer);
  clearTimeout(readyTimer);
  const old = ws;
  const sock = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/ws`);
  sock.binaryType = "arraybuffer";
  ws = sock;
  ready = false;
  if (old) old.close();

  sock.onopen = async () => {
    openedAt = performance.now();
    readyTimer = setTimeout(
      () => setStatus(t("noServer"), "err"), 8000);
    const [entries, meta] = await Promise.all([allEntries(), allMeta()]);
    if (sock === ws && sock.readyState === WebSocket.OPEN) {
      leftPhone.entries = entries.length;
      sock.send(JSON.stringify({ t: "hello", visit: logging() ? visit : undefined, lang, entries, meta, mode: mode(), open: views.open() || "", greeted: sessionStorage.getItem(greetedKey()) === "1" }));
      log("ws_open");
    }
  };
  sock.onmessage = (ev) => { if (sock === ws) onMessage(ev); };
  sock.onclose = (ev) => {
    if (sock !== ws) return;
    log("ws_close", { code: ev.code });
    if (inFlight) {
      inFlight = false;
      showDropped();
    }
    ready = false;
    held = latched = tapped = false;
    sending = false;
    clearTimeout(tailTimer);
    tailTimer = 0;
    setTalking(false);
    stopMeter();
    talk.classList.remove("busy");
    clearTimeout(readyTimer);
    setStatus(t("retry"), "warn");
    retryTimer = setTimeout(() => {
      attempts++;
      log("reconnect", { attempt: attempts });
      connect();
    }, retryMs);
    retryMs = Math.min(retryMs * 2, 5000);
  };
}

function onMessage(ev) {
  if (typeof ev.data !== "string") {
    if (accepting && player) {
      player.enqueue(ev.data);
      if (note) note.push(ev.data);
    }
    return;
  }
  let m;
  try { m = JSON.parse(ev.data); } catch { return; }
  tour.on(m);
  switch (m.t) {
    case "ready":
      clearTimeout(readyTimer);
      ready = true;
      hearHere = m.hear === false;
      retryMs = 500;
      attempts = 0;
      log("ready", { ms: Math.round(performance.now() - openedAt) });
      if (!talking) setIdle();
      if (ctx && sessionStorage.getItem(greetedKey()) !== "1") send({ t: "greet" });
      if (pendingText) {
        send({ t: "text", text: pendingText });
        inFlight = true;
        pendingText = "";
      }
      break;
    case "partial":
      onPartial(m.text);
      box().classList.add("live");
      break;
    case "heard": {
      clearTimeout(turnTimer);
      pendingText = "";
      clearTimeout(pendingTimer);
      const now = cur();
      now.user.classList.remove("live");
      if (now.typed) now.typed = false; // a typed turn already shows its own text
      else onHeard(m.text);
      now.reply.textContent = "-";
      now.bot.hidden = false;
      break;
    }
    case "ops": {
      const now = cur();
      applyOps(m.ops).then(async () => {
        let about = null;
        const byId = new Map((await allEntries()).map((e) => [e.id, e]));
        for (const op of m.ops || []) {
          if (op.op === "remove") { markRemoved(op.id); continue; }
          const e = op.op === "add" ? op.entry : byId.get(op.id);
          if (e) { now.cards.append(entryCard(e)); about = e.nameKey; }
        }
        chime(ctx);
        buzz();
        views.spokeOf(about);
        scrollThread();
      });
      break;
    }
    case "speak_here": // no speech service answered: the phone's own voice reads it
      if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(m.text); u.lang = m.lang || lang; u.onend = () => { if (!talking) setIdle(); }; speechSynthesis.cancel(); speechSynthesis.speak(u); }
      break;
    case "say": {
      inFlight = false;
      clearTimeout(turnTimer);
      const now = cur();
      talk.classList.remove("busy");
      accepting = true;
      clearTimeout(idleTimer);
      now.reply.textContent = m.text || "-";
      now.bot.hidden = false;
      if (!talking) setStatus(t("speak"), "speak");
      scrollThread();
      break;
    }
    case "said":
      sessionStorage.setItem(greetedKey(), "1");
      if (m.firstAudioMs != null) {
        cur().badge.textContent = t("answered", { s: ((m.firstAudioMs + TAIL_MS) / 1000).toFixed(1) });
        log("first_audio", { ms: m.firstAudioMs, what: ctx ? ctx.state : "no_audio" }); // "running" = the device was really playing
      }
      if (player && ctx) {
        const wait = Math.max(0, player.endsAt() - ctx.currentTime) * 1000 + 150;
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => { if (!talking) setIdle(); }, wait);
      }
      break;
    case "reminder":
      document.body.classList.remove("talking"); // the message is now on the customer page, next to Send
      views.heardReminder(remindKey, m.text, voiceNote(note));
      note = null;
      break;
    case "choices": {
      // Tap instead of saying it again: the people it could be, or a new customer.
      const now = cur(), row = el("div", "choices");
      const pick = (label, text) => { const b = el("button", "pill", label); b.type = "button"; b.onclick = () => { row.remove(); sendText(text); }; row.append(b); };
      for (const name of m.known) pick(name, name);
      if (m.fresh) { pick(t("newOne", { name: m.fresh }), "हाँ"); pick(t("dropIt"), "नहीं"); }
      now.root.append(row);
      scrollThread();
      break;
    }
    case "app":
      appAct(m);
      break;
    case "hint": {
      // Not understood: show what works, and let him send the sentence if he wants it fixed.
      const now = cur(), row = el("div", "choices"), said = now.user.textContent;
      for (const line of triesNow().slice(0, 3)) { const b = el("button", "chip", line); b.type = "button"; b.lang = "hi"; b.onclick = () => sendText(line); row.append(b); }
      const tell = el("button", "chip tell", t("sendLine"));
      tell.type = "button";
      tell.onclick = () => { send({ t: "report", text: said }); tell.replaceWith(el("p", "small", t("lineSent"))); };
      row.append(tell);
      now.root.append(row);
      scrollThread();
      break;
    }
    case "show":
      views.show(m.nameKey);
      break;
    case "meta":
      // A rename carries the old key, so a promise or phone number moves along.
      allMeta().then((all) => patchMeta(m.nameKey, m.patch.from ? { ...all.find((x) => x.nameKey === m.patch.from), nameKey: m.nameKey } : m.patch)).then(() => views.refresh());
      break;
    case "promise": {
      const now = cur();
      patchMeta(m.nameKey, { promise: m.promise }).then(() => views.spokeOf(m.nameKey));
      now.cards.append(el("div", "kcard", t("promiseCard", { d: niceDate(m.promise.date) })));
      scrollThread();
      break;
    }
    case "error": {
      inFlight = false;
      clearTimeout(turnTimer);
      const msg = m.message || t("err");
      talk.classList.remove("busy");
      clearTimeout(idleTimer);
      setStatus(msg, "err");
      toast(msg);
      break;
    }
  }
}

async function openMic() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
  await ctx.audioWorklet.addModule("worklet.js");
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "mic-16k", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
  node.port.onmessage = (e) => {
    if (talking) meter(e.data);
    if (sending && ws && ws.readyState === WebSocket.OPEN) { ws.send(e.data); leftPhone.voiceMs += (e.data.byteLength ?? 0) / 32; }
  };
  const mute = ctx.createGain(); // keeps the worklet pulled without playing the mic back
  mute.gain.value = 0;
  src.connect(node);
  node.connect(mute);
  mute.connect(ctx.destination);
  log("mic_ok");
}

function initCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    player = createPlayer(ctx);
    player.onFirstAudio(() => { if (!talking) setStatus(t("speak"), "speak"); });
  }
  if (ctx.state === "suspended") ctx.resume();
}

async function ensureAudio() {
  initCtx();
  if (ctx.state === "suspended") await ctx.resume();
  micPromise ||= openMic().catch((e) => { micPromise = null; throw e; });
  await micPromise;
}

// ---- Hold to talk ----

// Hold and speak, or tap once and speak: after a tap it stops by itself when he does. The first real visitor
// tapped four times before finding out the ball had to be held.
const TAP_MS = 260;
const QUIET_MS = 1500, NOBODY_MS = 7000, LONGEST_MS = 18_000; // the server closes a turn at 20 s
let latched = false, tapped = false, loud = 0, loudAt = 0, floor = 1;
function latch() {
  latched = true;
  held = tapped = false;
  loud = 0;
  floor = 1;
  document.body.classList.add("talking");
  setStatus(t("listenTap"), "listen");
  log("tap", { to: "listen" });
}
function listenFor(rms) {
  const now = Date.now(), long = now - pressAt;
  floor = Math.min(rms, floor * 1.02); // a shop has a fan and a street: loud means well above its own background
  if (rms > Math.max(0.012, floor * 2.5)) { loud++; loudAt = now; }
  const spoke = loud >= 4;
  if ((spoke && now - loudAt > QUIET_MS) || (spoke && long > LONGEST_MS)) finish();
  else if (!spoke && long > NOBODY_MS) { drop(); setStatus(t("heardNone"), "warn"); }
}
let downAt = 0;
function openTalk() {
  document.body.classList.add("talking");
  log("tap", { to: "type" });
  if (WIDE.matches && !tapped) $("textIn").focus();
}

// When no speech service answers, the phone's own browser listens, and the words go the same way as typed ones.
let hearHere = false, phoneEar = null;
function hearOnPhone() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  document.body.classList.add("talking");
  if (phoneEar) return phoneEar.stop();
  if (window.speechSynthesis) speechSynthesis.cancel();
  if (!SR) { setStatus(t("noMic"), "err"); tour.noMic(); return; }
  const r = (phoneEar = new SR());
  let words = "", refused = false;
  r.lang = lang;
  r.interimResults = true;
  r.onresult = (e) => { words = [...e.results].map((x) => x[0].transcript).join(" "); setStatus(words, "listen"); };
  r.onerror = (e) => { refused = e.error === "not-allowed" || e.error === "service-not-allowed"; log("mic_error", { code: "phone " + e.error }); };
  r.onend = () => { phoneEar = null; if (words.trim()) sendText(words); else if (refused) { setStatus(t("micHow"), "err"); tour.noMic(); } else setIdle(); };
  log("press");
  setStatus(t("listenTap"), "listen");
  r.start();
}

async function press() {
  if (hearHere) return hearOnPhone();
  if (latched) return finish(); // the second tap ends it
  if (held || !lang) return;
  held = true;
  tapped = false;
  tour.hush();
  downAt = Date.now();
  buzz();
  accepting = false;
  if (tailTimer) {
    clearTimeout(tailTimer);
    tailTimer = 0;
    sending = false;
    send({ t: "release" });
  }
  clearTimeout(idleTimer);
  talk.classList.remove("busy");
  if (player && ctx && player.endsAt() > ctx.currentTime) log("barge_in");
  if (player) player.stop();
  clearTimeout(revealTimer);
  revealTimer = 0;
  shownWords = [];
  queue = [];
  try {
    await ensureAudio();
  } catch (e) {
    held = tapped = false;
    log("mic_error", { code: e.name || "unknown" });
    // No microphone is not the end: show the lines to tap and the box to type in.
    document.body.classList.add("talking");
    // Blocked in an ordinary browser (not inside an app): say how to allow it, the most common way users lost the mic on 29 Dec.
    setStatus(t(e.name === "NotAllowedError" && !window.__inapp ? "micHow" : "noMic"), "err");
    tour.noMic();
    return;
  }
  if (!held && !tapped) return;
  if (!ready || !ws || ws.readyState !== WebSocket.OPEN) { held = tapped = false; return; }
  clearTimeout(turnTimer);
  newTurn(false);
  send({ t: "press" });
  log("press");
  sending = true;
  setTalking(true);
  startMeter();
  setStatus(t("listen"), "listen");
  if (tapped) latch();
}

function release() {
  if (!held) return;
  held = false;
  const quick = Date.now() - downAt < TAP_MS;
  // Still asking for the microphone: remember the tap, and listen as soon as it is allowed.
  if (!talking) { if (quick) { tapped = true; openTalk(); } return; }
  if (quick) return latch();
  finish();
}

// Nothing was said, or he chose to type.
function drop() {
  latched = false;
  setTalking(false);
  stopMeter();
  sending = false;
  send({ t: "cancel" });
  turn?.root.remove();
  turn = null;
  setIdle();
}

function finish() {
  latched = false;
  const holdMs = Date.now() - pressAt;
  setTalking(false);
  stopMeter();
  $("timer").textContent = fmtHold(holdMs);
  talk.classList.add("busy");
  log("release", { holdMs });
  setStatus(t("think"), "think");
  tailTimer = setTimeout(() => {
    tailTimer = 0;
    sending = false;
    send({ t: "release" });
    inFlight = true;
    watchTurn();
  }, TAIL_MS);
}

function watchTurn() {
  clearTimeout(turnTimer);
  turnTimer = setTimeout(() => {
    inFlight = false; // the timeout below already tells the user to speak again
    talk.classList.remove("busy");
    setStatus(t("slow"), "warn");
    toast(t("slow"));
    log("turn_timeout");
    connect();
  }, 8000);
}

// ---- Typed input ----

function sendText(given) {
  const text = (given || $("textIn").value).trim().slice(0, TEXT_MAX);
  if (!text) return;
  tour.hush();
  if (!ready || !ws || ws.readyState !== WebSocket.OPEN) {
    if (pendingText) { toast(t("wait1")); return false; }
    // Not connected yet: show the words now and send them the moment the server is ready.
    $("textIn").value = "";
    initCtx();
    newTurn(true, text);
    pendingText = text;
    setStatus(t("connecting"));
    return;
  }
  $("textIn").value = "";
  initCtx();
  accepting = false;
  if (player) player.stop();
  clearTimeout(idleTimer);
  clearTimeout(revealTimer);
  revealTimer = 0;
  shownWords = [];
  queue = [];
  newTurn(true, text);
  send({ t: "text", text });
  inFlight = true;
  pendingText = text;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => {
    if (!pendingText) return;
    inFlight = false; // connect() below replaces the socket, so its close is not reported as a drop
    log("reconnect", { attempt: -1 });
    connect();
  }, 5000);
  talk.classList.add("busy");
  setStatus(t("think"), "think");
}

// ---- Actions from the khata: hear a reminder, close the day ----

function serverTurn(words, msg) {
  if (!ready || !ws || ws.readyState !== WebSocket.OPEN || talking) return toast(t("wait1"));
  initCtx();
  accepting = false;
  if (player) player.stop();
  clearTimeout(idleTimer);
  newTurn(true, words);
  setStatus(t("think"), "think");
  send(msg);
}
let note = null; // the reminder's audio, kept so it can be sent to someone who does not read
// 24 kHz mono samples with a WAV header.
function voiceNote(parts) {
  const size = parts ? parts.reduce((n, p) => n + p.byteLength, 0) : 0;
  if (!size) return null;
  const h = new DataView(new ArrayBuffer(44)), put = (at, s) => [...s].forEach((c, i) => h.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); h.setUint32(4, 36 + size, true); put(8, "WAVEfmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, 24000, true); h.setUint32(28, 48000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); put(36, "data"); h.setUint32(40, size, true);
  return new File([h.buffer, ...parts], "reminder.wav", { type: "audio/wav" });
}
function onRemind(c, code) {
  if (ready) note = [];
  remindKey = c.key;
  serverTurn(t("remindTitle") + ": " + c.name, { t: "remind", nameKey: c.key, lang: code });
}
function onClose() {
  serverTurn(t("closeDay"), { t: "close" });
}

// ---- Languages: speech and screen text ----

function pickLang(code) {
  const changed = code !== lang;
  lang = code;
  localStorage.setItem(LANG_KEY, code);
  $("langbtn").textContent = nativeName(code);
  $("langbtn").lang = code;
  $("langbtn2").textContent = nativeName(code);
  setContext({ lang: code });
  for (const b of document.querySelectorAll("#langs button")) b.setAttribute("aria-pressed", String(b.lang === code));
  if (changed || !ws) connect();
}

function buildPicker() {
  $("langs").textContent = "";
  for (const [tier, note] of TIERS) {
    if (note) $("langs").append(el("h3", "", t(note)));
    const grid = el("div", "lgrid");
    for (const [code, label, tr] of LANGS) {
      if (tr !== tier) continue;
      const b = el("button", "", label);
      b.type = "button";
      b.lang = code;
      b.setAttribute("aria-pressed", String(code === lang));
      b.onclick = () => { initCtx(); log("lang_pick", { lang: code }); pickLang(code); $("picker").close(); };
      grid.append(b);
    }
    $("langs").append(grid);
  }
  for (const b of $("screens").children) b.setAttribute("aria-pressed", String(b.dataset.screen === screenLang()));
}
$("langbtn2").onclick = $("langbtn").onclick = () => { $("picker").showModal(); log("picker_shown", { reason: "tap" }); };
for (const [code, name] of MORE_SCREENS) { const b = el("button", "", name); b.type = "button"; b.dataset.screen = code; b.lang = code; $("screens").append(b); }
for (const b of $("screens").children) b.onclick = async () => { await setScreenLang(b.dataset.screen); paintAll(); };

// ---- Shop sheet: name, UPI, exports, backup ----

const save = (name, type, text) => {
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
// Which page opens first, for a shop that mostly checks one thing.
function startTile() {
  const wrap = el("section", "tile w-start"), now = localStorage.getItem("vk-start") || "today";
  wrap.append(el("h2", "", t("startT")), pickOne(t("startT"), ["today", "customers", "reports"].map((k) => [k, t("tab_" + k)]), now, (k) => { localStorage.setItem("vk-start", k); buzz(); fillShop(); }));
  return wrap;
}
function leftTile() {
  const wrap = el("section", "tile w-left"), list = el("ul", "plain");
  for (const [k, v] of [["leftVoice", t("secs", { n: Math.round(leftPhone.voiceMs / 1000) })], ["leftTyped", leftPhone.typed], ["leftEntries", leftPhone.entries]]) {
    const li = el("li");
    li.append(el("span", "", t(k)), el("strong", "", String(v)));
    list.append(li);
  }
  wrap.append(el("h2", "", t("leftT")), list, el("p", "sub", t("leftNote")));
  return wrap;
}
function fillShop() {
  $("fName").value = shop().name || "";
  $("fOwner").value = shop().owner || "";
  $("fUpi").value = shop().upi || "";
  $("restoreAsk").hidden = true;
  upiState(true);
  $("logOn").setAttribute("aria-checked", String(logging()));
  $("looks").replaceChildren(toggles(), moneyLooks(() => { fillShop(); paintAll(); }), startTile(), leftTile());
}
$("logOn").onclick = () => { const on = !logging(); if (!on) flush(); setLogging(on); $("logOn").setAttribute("aria-checked", String(on)); };
function upiState(ok) {
  $("fUpi").setAttribute("aria-invalid", String(!ok));
  $("upiHint").textContent = t(ok ? "upiHint" : "upiBad");
  $("upiHint").classList.toggle("bad", !ok);
}
$("shopForm").onsubmit = (e) => {
  e.preventDefault();
  const upi = $("fUpi").value.trim();
  if (upi && !validUpi(upi)) { upiState(false); $("fUpi").focus(); return; }
  upiState(true);
  localStorage.setItem(SHOP_KEY, JSON.stringify({ name: $("fName").value.trim(), owner: $("fOwner").value.trim(), upi }));
  toast(t("saved"));
  paintAll();
};
$("csv").onclick = async () => save(`khata-${todayIST()}.csv`, "text/csv", "\ufeff" + toCsv(await allEntries()));
$("backup").onclick = async () =>
  save(`khata-backup-${todayIST()}.json`, "application/json", JSON.stringify({ app: "voice-khata", on: todayIST(), entries: await allEntries(), meta: await allMeta() }));
$("restore").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  const data = readBackup(await file.text());
  if (!data) return toast(t("badFile"));
  const put = async () => { await replaceAll(data); toast(t("restored")); await views.show(null); connect(); };
  const have = (await allEntries()).length;
  if (!have) return put();
  $("restoreAsk").hidden = false;
  $("restoreAsk").querySelector("p").textContent = t("restoreAsk", { n: have });
  $("restoreAsk").querySelector("button").onclick = put;
};

// ---- Input wiring ----

talk.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  try { talk.setPointerCapture(e.pointerId); } catch {}
  press();
});
for (const t of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture"]) talk.addEventListener(t, release);
talk.addEventListener("contextmenu", (e) => e.preventDefault());
talk.addEventListener("selectstart", (e) => e.preventDefault());

$("textIn").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    sendText();
  }
});
$("send").onclick = () => sendText();
$("hideTalk").onclick = () => { if (latched) drop(); document.body.classList.remove("talking"); };

addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.repeat || e.target.closest("input, select, button, a, summary, dialog")) return;
  e.preventDefault();
  press();
});
addEventListener("keyup", (e) => {
  if (e.code !== "Space" || !held) return;
  e.preventDefault();
  release();
});
document.addEventListener("visibilitychange", () => { if (document.hidden) latched ? drop() : release(); });
$("textIn").addEventListener("pointerdown", () => { tapped = false; if (latched) drop(); });
$("textIn").addEventListener("input", () => { if (latched) drop(); });

$("reset").onclick = async () => {
  await resetDemo();
  await views.show(null);
  retryMs = 500;
  connect();
};

// ---- The two books: the shop's khata and my own money ----

// First time in one's own khata: three short steps, each can be skipped.
let step = Number(localStorage.getItem("vk-step")) || 1;
function setup() {
  const go = (n) => { step = n; localStorage.setItem("vk-step", n); log("setup", { n }); views.refresh(); };
  const card = el("section", "tile w-setup"), dots = el("div", "dots");
  for (let i = 1; i <= 3; i++) dots.append(el("i", i <= step ? "on" : ""));
  card.append(dots, el("p", "small", t("stepN", { n: step })), el("h1", "", t("set" + step)));
  const next = el("button", "main", t("nextB"));
  if (step === 1) {
    const f = el("form", "form"), name = el("input");
    name.maxLength = 60;
    name.value = shop().name || "";
    name.setAttribute("aria-label", t("shopName"));
    f.onsubmit = (e) => { e.preventDefault(); localStorage.setItem(SHOP_KEY, JSON.stringify({ ...shop(), name: name.value.trim() })); paintAll(); go(2); };
    f.append(name, next);
    card.append(f);
  } else if (step === 2) {
    const grid = el("div", "lgrid");
    for (const [code, label, tier] of LANGS.filter((l) => l[2] === "native" || l[0] === "or-IN")) {
      void tier;
      const b = el("button", "", label);
      b.type = "button";
      b.lang = code;
      b.setAttribute("aria-pressed", String(code === lang));
      b.onclick = () => { pickLang(code); go(3); };
      grid.append(b);
    }
    next.type = "button";
    next.onclick = () => go(3);
    card.append(grid, next);
  } else {
    const hand = el("button", "main", t("addEntry"));
    hand.type = "button";
    hand.onclick = () => entryForm({ changed: changedBy, toast });
    card.append(el("p", "sub", t("set3b")), hand);
  }
  return step === 3 ? [card, scanTile((sample) => openScan({ sample, lang, toast, changed: async () => { await views.refresh(); connect(); } }))] : [card];
}

const tour = createTour({
  say: (line) => sendText(line) !== false,
  speaking: () => Boolean(inFlight || (player && ctx && player.endsAt() > ctx.currentTime)),
  home: () => { document.body.classList.remove("talking"); if (views.open()) views.show(null, true); setTab("today"); },
  facts: async () => {
    const d = await views.facts();
    return { people: d.people.filter((c) => c.balance > 0).map((c) => c.name), due: d.sums.due };
  },
});
$("tourAgain").onclick = () => tour.play();

function triesNow() {
  if (views.open()) return t("triesOne");
  return t({ money: "triesMine", reports: "triesReports", settings: "triesSettings" }[views.tab()] || "tries");
}
function paintTries() {
  const box = document.querySelector("#intro .tries");
  box.textContent = "";
  for (const line of triesNow()) {
    const b = el("button", "chip", line);
    b.type = "button";
    b.lang = "hi";
    b.onclick = () => sendText(line);
    box.append(b);
  }
}
function setTab(next, tell = true) {
  if (!TABS.includes(next)) return;
  const was = mode();
  document.body.classList.toggle("in-settings", next === "settings");
  if (next === "settings") $("looks").querySelector(".w-left")?.replaceWith(leftTile()); // fresh counts each time it opens
  for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", String(b.dataset.tab === next));
  setContext({ page: next });
  log("view", { to: next });
  const done = views.go(next);
  done.then(() => { if (tell && mode() !== was) send({ t: "mode", mode: mode() }); paintTries(); });
  history.replaceState(null, "", "#" + next);
  return done;
}
for (const b of document.querySelectorAll("[data-tab]")) b.onclick = () => { buzz(); setTab(b.dataset.tab); };

// The assistant's hands: whatever is asked for, from any page.
async function appAct(m) {
  if (m.do === "go") return setTab(m.to, false);
  if (m.do === "set") { setPref(m.what, m.on); return log("toggle", { what: m.what, on: m.on }); }
  if (m.do === "language") return setTimeout(() => pickLang(m.lang), 1800); // after the answer in the old language
  if (m.do === "screen") { await setScreenLang(m.lang); return paintAll(); }
  if (m.do === "export") return $("csv").click();
  if (m.do === "scan") { await setTab("customers"); return views.point(".w-scan"); } // a browser opens the camera only on a real tap
  if (m.do === "remind") {
    const c = (await allEntries()).find((e) => e.nameKey === m.nameKey);
    if (!c) return;
    turn?.root.remove();
    turn = null;
    await views.show(m.nameKey);
    const meta = (await allMeta()).find((x) => x.nameKey === m.nameKey);
    onRemind({ key: m.nameKey, name: c.name }, meta?.lang || "hi-IN");
  }
}

// ---- Start ----

applyPrefs();


function paintAll() {
  paintText();
  buildPicker();
  if (matchMedia("(pointer: fine)").matches && WIDE.matches) $("hint").textContent = t("hintKey");
  $("shopName").textContent = shop().name || "Voice Khata";
  fillShop();
  $("sample").hidden = !isDemo;
  $("demoNote").hidden = !isDemo;
  $("shopForm").hidden = isDemo;
  $("reset").hidden = !isDemo;
  $("restore").hidden = isDemo;
  $("otherShop").textContent = t(isDemo ? "mine" : "demoOpen");
  $("otherShop").href = isDemo ? "/app" : "/app?shop=demo";
  paintTries();
  if (ready && !talking) setIdle();
  return views.refresh();
}

setStatus(t("connecting"));
const first = location.hash.slice(1);
// The judges' page opens one of these by number. A link can never carry words of its own, and only the sample shop obeys.
const TRY = ["मोहन को पाँच सौ का उधार दूँ?", "कल पाँच हज़ार चाहिए, किससे माँगूँ?", "रमेश का नब्बे उधार लिखो", "सीता को दो किलो चीनी, पैंतालीस रुपये किलो, परसों देगी", "अनिल को याद दिलाओ"];
const tryLine = isDemo ? TRY[Number(new URLSearchParams(location.search).get("try")) - 1] : undefined;
const wantTour = new URLSearchParams(location.search).has("tour");
paintAll().then(() => setTab(TABS.includes(first) ? first : TABS.includes(localStorage.getItem("vk-start")) ? localStorage.getItem("vk-start") : "today", false)).then(() => { if (tryLine) { document.body.classList.add("talking"); sendText(tryLine); window.history.replaceState(window.history.state, "", "/app?shop=demo"); } else if (isDemo && (wantTour || !tourSeen())) tour.play(); });
log("page_load", { standalone: matchMedia("(display-mode: standalone)").matches, w: innerWidth });
pickLang(lang);
