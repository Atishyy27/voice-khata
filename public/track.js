// What happened in a visit, step by step: which button, which page, how long, what broke. Never what was said or any amount.
// One random id per tab, no cookie, nothing that names a person. It can be switched off in Settings.
const OFF = "vk-nolog", BATCH_MS = 4000;
const make = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join("");
export const visit = sessionStorage.getItem("vk-visit") || make();
sessionStorage.setItem("vk-visit", visit);
export const logging = () => localStorage.getItem(OFF) !== "1";
export const setLogging = (on) => (on ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, "1"));

let queue = [], timer = 0, lang = "", page = "";
export const setContext = (c) => { lang = c.lang ?? lang; page = c.page ?? page; };
export function track(ev, data = {}) {
  if (!logging() || queue.length > 200) return;
  queue.push({ ev, page, ...data });
  timer ||= setTimeout(flush, BATCH_MS);
}
export function flush() {
  clearTimeout(timer);
  timer = 0;
  while (queue.length) {
    const body = JSON.stringify({ visit, lang, events: queue.splice(0, 40) });
    if (!navigator.sendBeacon?.("/api/log", body)) fetch("/api/log", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

// A part is named by its place in the page, never by its text: "w-deck:main".
function nameOf(n) {
  const b = n.closest?.("button, a, summary, input, select, .arc, .ask-card");
  if (!b) return "";
  const tile = b.closest(".tile, dialog, .top, .tabs, #voice")?.className.replace("tile ", "").split(" ")[0] || "";
  return `${tile}:${b.dataset.tab || b.id || (typeof b.className === "string" ? b.className : "arc").split(" ")[0] || b.tagName.toLowerCase()}`.slice(0, 60);
}
let last = "", lastAt = 0, times = 0;
addEventListener("click", (e) => {
  const to = nameOf(e.target), now = performance.now();
  if (!to) return;
  times = to === last && now - lastAt < 700 ? times + 1 : 1;
  last = to;
  lastAt = now;
  track("tap", { to });
  if (times === 4) track("rage", { to, n: times }); // four quick taps on one thing: it is not answering
}, true);

const sent = new Set();
function problem(msg, line) {
  const key = msg + line;
  if (!msg || sent.has(key) || sent.size >= 8) return;
  sent.add(key);
  track("js_error", { msg, line });
}
setInterval(() => { while (window.__errs?.length) problem(...window.__errs.shift()); }, 1500);
try {
  let slow = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 400 && slow++ < 5) track("slow", { ms: Math.round(e.duration) }); }).observe({ type: "longtask", buffered: true });
} catch {}
// Where a visit came from: the site's name only, or the tag on a link we shared (?ref=discord). Never the full address.
function cameFrom() {
  const tag = new URLSearchParams(location.search).get("ref") || "";
  if (/^[a-z0-9-]{1,24}$/i.test(tag)) return "link " + tag.toLowerCase();
  try { const h = new URL(document.referrer).host; return h === location.host ? undefined : h; } catch { return undefined; }
}
// Our own browser tests and the makers' own browsers are marked, so the list shows real visitors.
const who = { inapp: window.__inapp, bot: navigator.webdriver || undefined, me: localStorage.getItem("vk-me") === "1" || undefined };
addEventListener("load", () => setTimeout(() => {
  const n = performance.getEntriesByType("navigation")[0];
  track("visible", { ms: Math.round(n?.loadEventEnd || performance.now()), net: navigator.connection?.effectiveType || "", w: innerWidth, h: innerHeight, from: cameFrom(), ...who });
}, 0));
document.addEventListener("visibilitychange", () => { if (document.hidden) { track("left", { reason: page, ms: Math.round(performance.now()) }); flush(); } });
addEventListener("pagehide", flush);
