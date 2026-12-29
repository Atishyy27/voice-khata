// Small parts every widget uses: elements, money, count-up numbers, drag, haptics.
import { t } from "./i18n.js";
// How amounts look is his choice in Settings: the sign, and 1,00,000 or 100,000.
let grouped = new Intl.NumberFormat("en-IN"), sign = "₹";
export const money = (n) => sign + grouped.format(Math.abs(n));
export const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const WIDE = matchMedia("(min-width: 1000px)");
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
export const box = (tag, cls, ...kids) => { const n = el(tag, cls); n.append(...kids.filter(Boolean)); return n; };
export const button = (cls, text, onclick) => { const b = el("button", cls, text); b.type = "button"; b.onclick = onclick; return b; };
export const rupees = (n, cls = "") => el("span", ("m " + cls).trim(), money(n)); // .m is what "hide amounts" blurs
export const buzz = () => { if (pref("still")) return; try { navigator.vibrate?.(8); } catch {} };

const NS = "http://www.w3.org/2000/svg";
export function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
}
const PATHS = {
  check: "M5 12.5l4.5 4.5L19 7.5", wait: "M12 7.5V12l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", plus: "M12 5v14M5 12h14", pen: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4", list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01", bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4", next: "M5 12h14M13 6l6 6-6 6", back: "M19 12H5M11 6l-6 6 6 6", moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  eye: "M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", big: "M3 19L8.5 5 14 19M5 14.5h7M16 19l3-8 3 8M17 16.5h4", sound: "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
  still: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2M4 8v8M20 8v8", link: "M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1", open: "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5", sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2",
};
export const icon = (name) => svg("svg", { viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, svg("path", { d: PATHS[name] }));

// Counts from the number on screen to the new one, so a change is seen and not just replaced.
const shown = new Map();
export function roll(node, id, to) {
  const from = shown.get(id) ?? 0;
  shown.set(id, to);
  node.classList.add("m");
  node.setAttribute("aria-label", money(to));
  if (calm.matches || from === to) { node.textContent = money(to); return node; }
  const start = performance.now(), ms = 700;
  const step = (now) => {
    const k = Math.min(1, (now - start) / ms);
    node.textContent = money(Math.round(from + (to - from) * (1 - (1 - k) ** 4)));
    if (k < 1 && shown.get(id) === to) requestAnimationFrame(step);
  };
  node.textContent = money(from);
  requestAnimationFrame(step);
  return node;
}

export function face(name) {
  const n = el("span", "face f" + ([...name].reduce((s, ch) => s + ch.codePointAt(0), 0) % 5), name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase());
  n.setAttribute("aria-hidden", "true");
  return n;
}

export function tile(cls, title, ...kids) {
  const w = box("section", "tile " + cls);
  if (title) w.append(el("h2", "", title));
  w.append(...kids.filter(Boolean));
  return w;
}

// One choice out of a few, with a thumb that slides.
export function pickOne(label, options, value, onPick) {
  const g = el("div", "seg");
  g.setAttribute("role", "group");
  g.setAttribute("aria-label", label);
  for (const [id, text, count] of options) {
    const b = button("", text, () => { buzz(); onPick(id); });
    if (count !== undefined) b.append(el("i", "", String(count)));
    b.setAttribute("aria-pressed", String(id === value));
    g.append(b);
  }
  return g;
}

// The counter toggles. Hide amounts is for when a customer is looking at the screen.
const PREFS = [["dark", "moon"], ["hide", "eye"], ["big", "big"], ["sound", "sound"], ["still", "still"]];
let prefs = {};
try { prefs = JSON.parse(localStorage.getItem("vk-prefs")) || {}; } catch {}
export const pref = (k) => Boolean(prefs[k]);
const fmt = () => { sign = prefs.sign ?? "₹"; grouped = new Intl.NumberFormat(prefs.group === "intl" ? "en-US" : "en-IN"); };
fmt();
// Two small choices, each shown as what an amount will look like.
export function moneyLooks(onChange) {
  const pick = (k, v) => { prefs[k] = v; localStorage.setItem("vk-prefs", JSON.stringify(prefs)); fmt(); buzz(); onChange(); };
  const n = 125000, sample = (s, g) => s + new Intl.NumberFormat(g === "intl" ? "en-US" : "en-IN").format(n);
  return tile("w-looks", t("fmtT"), el("p", "sub", t("fmtSign")),
    pickOne(t("fmtSign"), ["₹", "Rs ", "रु "].map((s) => [s, sample(s, prefs.group)]), sign, (v) => pick("sign", v)), el("p", "sub", t("fmtGroup")),
    pickOne(t("fmtGroup"), ["in", "intl"].map((g) => [g, sample(sign, g)]), prefs.group === "intl" ? "intl" : "in", (v) => pick("group", v)));
}
export function applyPrefs() { for (const [k] of PREFS) document.documentElement.classList.toggle("p-" + k, pref(k)); }
export function setPref(k, on) {
  prefs[k] = on;
  localStorage.setItem("vk-prefs", JSON.stringify(prefs));
  const go = () => { applyPrefs(); for (const b of document.querySelectorAll(`[data-pref="${k}"]`)) b.setAttribute("aria-checked", String(on)); };
  k === "dark" && document.startViewTransition && !calm.matches ? document.startViewTransition(go) : go();
}
export function toggles() {
  const w = tile("toggles");
  for (const [k, ic] of PREFS) {
    const b = button("tog", undefined, () => { setPref(k, !pref(k)); buzz(); });
    b.dataset.pref = k;
    b.setAttribute("role", "switch");
    b.setAttribute("aria-checked", String(pref(k)));
    b.append(icon(ic), el("span", "", t("tog_" + k)), el("i", "knob"));
    w.append(b);
  }
  return w;
}

// Two soft notes when an entry is written. Off unless switched on.
export function chime(ctx) {
  if (!pref("sound") || !ctx) return;
  [660, 990].forEach((hz, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + i * 0.09;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.08, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 0.3);
  });
}
