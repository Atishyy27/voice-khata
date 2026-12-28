import { addDays } from "./book.mjs";
import { niceDate, t, weekday } from "./i18n.js";
import { box, button, buzz, calm, el, face, icon, money, pickOne, roll, rupees, svg, tile } from "./kit.js";

// ---- Ring: how old the unpaid money is. Tap a part to see whose it is. ----
export function ring(bands, due, chosen, onPick) {
  const R = 78, C = 2 * Math.PI * R, GAP = 5;
  const s = svg("svg", { viewBox: "0 0 200 200", class: "ring", role: "img", "aria-label": t("ageTitle") });
  s.append(svg("circle", { cx: 100, cy: 100, r: R, class: "ringbase" }));
  let at = 0;
  bands.forEach((v, i) => {
    if (!v) return;
    const len = (v / due) * C;
    const c = svg("circle", { cx: 100, cy: 100, r: R, class: `arc s${i}${chosen === i ? " on" : ""}${chosen !== null && chosen !== i ? " off" : ""}`, "stroke-dasharray": `${Math.max(2, len - GAP)} ${C}`, "stroke-dashoffset": -at, transform: "rotate(-90 100 100)" });
    c.addEventListener("click", () => { buzz(); onPick(chosen === i ? null : i); });
    s.append(c);
    at += len;
  });
  const mid = box("div", "ringmid", roll(el("strong"), "ring", chosen === null ? due : bands[chosen]), el("span", "", chosen === null ? t("collectT") : t("days", { d: t("b" + chosen) })));
  const keys = el("div", "keys");
  bands.forEach((v, i) => {
    const b = button("key" + (chosen === i ? " on" : ""), undefined, () => { buzz(); onPick(chosen === i ? null : i); });
    b.setAttribute("aria-pressed", String(chosen === i));
    b.append(el("i", "dot b" + i), el("span", "", t("b" + i)), rupees(v));
    keys.append(b);
  });
  return tile("w-ring", t("ageTitle"), box("div", "ringbox", s, mid), keys);
}

// ---- Deck: whom to ask, one card at a time. Throw it left for the next person, right to remind. ----
export function deck(people, reason, onAsk) {
  const w = tile("w-deck", t("ask"));
  const pile = el("div", "pile");
  let order = [...people];
  const place = () => [...pile.children].forEach((c, i, all) => { const depth = all.length - 1 - i; c.style.setProperty("--d", depth); c.inert = depth > 0; });
  const card = (c) => {
    const n = box("article", "ask-card", box("div", "line", face(c.name), box("div", "who", el("h3", "", c.name), el("p", c.why === "promise_due" ? "late" : "", reason(c)))), el("strong", "m", money(c.balance)), c.promise?.said ? el("q", "", c.promise.said) : null);
    let x0 = null, dx = 0;
    n.addEventListener("pointerdown", (e) => { x0 = e.clientX; n.setPointerCapture(e.pointerId); n.classList.add("drag"); });
    n.addEventListener("pointermove", (e) => { if (x0 === null) return; dx = e.clientX - x0; n.style.setProperty("--x", dx + "px"); n.style.setProperty("--r", dx / 18 + "deg"); });
    const drop = () => {
      if (x0 === null) return;
      x0 = null;
      n.classList.remove("drag");
      if (dx > 90) onAsk(c);
      if (dx < -90) return later();
      dx = 0;
      n.style.setProperty("--x", "0px");
      n.style.setProperty("--r", "0deg");
    };
    n.addEventListener("pointerup", drop);
    n.addEventListener("pointercancel", drop);
    return n;
  };
  const fill = () => { pile.textContent = ""; pile.append(...order.slice(0, 3).reverse().map(card)); place(); count.textContent = t("ofN", { n: people.indexOf(order[0]) + 1, m: people.length }); };
  const later = () => {
    if (order.length < 2) return;
    buzz();
    const top = pile.lastElementChild;
    top.style.setProperty("--x", "-130%");
    top.style.setProperty("--r", "-14deg");
    top.classList.add("gone");
    order.push(order.shift());
    setTimeout(fill, calm.matches ? 0 : 240);
  };
  const count = el("span", "count");
  const next = button("pill", t("later"), later);
  const ask = button("main", t("remindBtn"), () => onAsk(order[0]));
  ask.prepend(icon("bell"));
  w.firstChild.append(count);
  w.append(pile, box("div", "acts2", next, ask));
  fill();
  return w;
}

// ---- What if: slide to see how much comes home when the first few pay. ----
let whatIf = 3;
export function slider(people, due) {
  const max = people.length;
  whatIf = Math.min(Math.max(1, whatIf), max);
  const sum = (n) => people.slice(0, n).reduce((s, c) => s + c.balance, 0);
  const big = el("strong", "m"), line = el("p"), part = el("p", "small");
  const r = el("input");
  r.type = "range";
  r.min = 1;
  r.max = max;
  r.value = whatIf;
  r.setAttribute("aria-label", t("whatIfT"));
  const faces = el("div", "faces");
  faces.append(...people.slice(0, 12).map((c) => face(c.name)));
  const show = (moving) => {
    whatIf = Number(r.value);
    line.textContent = t(whatIf === 1 ? "whatIf1" : "whatIf", { n: whatIf });
    moving ? (big.textContent = money(sum(whatIf))) : roll(big, "whatif", sum(whatIf));
    part.textContent = t("whatPart", { p: Math.round((sum(whatIf) / due) * 100) });
    r.style.setProperty("--p", max > 1 ? ((whatIf - 1) / (max - 1)) * 100 + "%" : "100%");
    [...faces.children].forEach((f, i) => f.classList.toggle("in", i < whatIf));
  };
  r.oninput = () => show(true);
  show(false);
  return tile("w-slide", t("whatIfT"), line, big, r, faces, part);
}

// ---- The khata book: the newest page, which turns when something is written. ----
let lastId = null;
export function book(entries, onAll) {
  const rows = [...entries].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 4);
  const turned = lastId !== null && rows[0] && rows[0].id !== lastId;
  const page = box("div", "leaf", el("p", "leafhead", t("lastWritten")));
  rows.forEach((e, i) => {
    const pay = e.direction === "payment";
    const li = box("p", "ink" + (i === 0 && turned ? " fresh" : ""), box("span", "", el("b", "", e.name), el("small", "", (pay ? t("gave") : t("took")) + (e.note ? ", " + e.note : ""))), el("span", "m" + (pay ? " in" : ""), money(e.amount)));
    page.append(li);
  });
  if (rows[0]) lastId = rows[0].id;
  const b = box("div", "book" + (turned && !calm.matches ? " turn" : ""), el("div", "cover"), page, el("div", "flip"), el("div", "thread3"));
  const w = tile("w-book", "", b, onAll && button("pill all", t("allOf"), onAll));
  w.addEventListener("pointermove", (e) => {
    if (calm.matches || e.pointerType === "touch") return;
    const r = w.getBoundingClientRect();
    b.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 16 + "deg");
    b.style.setProperty("--rx", (0.5 - (e.clientY - r.top) / r.height) * 12 + "deg");
  });
  w.addEventListener("pointerleave", () => { b.style.removeProperty("--ry"); b.style.removeProperty("--rx"); });
  return w;
}

// ---- Bars: given up, received down. ----
export function bars(days, span, onSpan) {
  const max = Math.max(1, ...days.map((d) => Math.max(d.given, d.got)));
  const say = el("p", "tip");
  const sum = (k) => days.reduce((s, d) => s + d[k], 0);
  const rest = () => { say.textContent = ""; say.append(el("i", "dot b2"), t("given") + " ", rupees(sum("given")), el("i", "dot in"), t("gotT") + " ", rupees(sum("got"))); };
  const chart = el("div", "bars");
  chart.style.setProperty("--n", days.length);
  days.forEach((d, i) => {
    const b = button("col", undefined, () => {});
    b.setAttribute("aria-label", `${niceDate(d.date)}: ${t("given")} ${money(d.given)}, ${t("gotT")} ${money(d.got)}`);
    const up = el("i", "up"), down = el("i", "down");
    up.style.setProperty("--h", (d.given / max) * 100 + "%");
    down.style.setProperty("--h", (d.got / max) * 100 + "%");
    b.style.setProperty("--i", i);
    b.append(up, down);
    b.onpointerenter = b.onfocus = b.onclick = () => { say.textContent = ""; say.append(el("b", "", niceDate(d.date)), el("i", "dot b2"), rupees(d.given), el("i", "dot in"), rupees(d.got)); };
    b.onpointerleave = b.onblur = rest;
    chart.append(b);
  });
  rest();
  const head = pickOne(t("flowT"), [[7, t("d7")], [30, t("d30")]], span, onSpan);
  const axis = box("p", "small ends", el("span", "", niceDate(days[0].date)), el("span", "", niceDate(days[Math.floor(days.length / 2)].date)), el("span", "", niceDate(days.at(-1).date)));
  const w = tile("w-bars", t("flowT"), chart, axis, say);
  w.firstChild.append(head);
  return w;
}

// ---- Promises: the next days, with who said they will pay. ----
export function promises(people, today, onOpen) {
  const from = addDays(today, -1);
  const strip = el("div", "strip");
  for (let i = 0; i < 9; i++) {
    const date = addDays(from, i);
    const who = people.filter((c) => c.promise && (i === 0 ? c.promise.date <= date : c.promise.date === date));
    const d = box("div", "pday" + (date === today ? " now" : "") + (who.length ? " has" : ""), el("span", "", i === 0 ? t("late") : weekday(date)), el("b", "", i === 0 ? "" : String(Number(date.slice(8)))));
    for (const c of who.slice(0, 2)) { const b = button("dotface", undefined, () => onOpen(c.key)); b.setAttribute("aria-label", `${c.name}, ${money(c.balance)}`); b.append(face(c.name)); d.append(b); }
    strip.append(d);
  }
  const any = people.some((c) => c.promise);
  return tile("w-days", t("promT"), strip, el("p", "small", any ? t("promHint") : t("promNone")));
}

// ---- Did asking work? ----
export function back(list, onOpen) {
  const w = tile("w-back", t("backT"));
  if (!list.length) { w.append(el("p", "sub", t("backNone"))); return w; }
  w.append(box("p", "sum", roll(el("strong", "in"), "back", list.reduce((s, r) => s + r.amount, 0)), el("span", "", t("backSub"))));
  w.append(box("ul", "rows", ...list.slice(0, 3).map((r) => {
    const b = button("row", undefined, () => onOpen(r.key));
    b.append(face(r.name), box("span", "who", el("span", "name", r.name), el("span", "why", t("backRow", { a: niceDate(r.asked), p: niceDate(r.paid) }))), rupees(r.amount, "amt in"));
    return box("li", "", b);
  })));
  return w;
}

export function scanTile(onScan) {
  const page = el("div", "paper3");
  page.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 5; i++) page.append(el("i"));
  page.append(el("b", "beam"));
  return tile("w-scan", t("scanT"), box("div", "line", page, el("p", "sub", t("scanSub"))), box("div", "acts2 left", button("main", t("scanGo"), () => onScan(false)), button("pill", t("scanTry"), () => onScan(true))));
}

// ---- Today ----
export function today(sums, onClose) {
  const w = tile("w-today", t("today1"),
    box("div", "pair", box("p", "", el("span", "", t("given")), roll(el("strong"), "given", sums.given)), box("p", "", el("span", "", t("gotT")), roll(el("strong", "in"), "got", sums.got))),
    button("pill", t("closeDay"), onClose));
  return w;
}

// ---- One customer's balance over time ----
export function line(raw, today) {
  if (raw.length < 2) return null;
  const points = raw.at(-1).date < today ? [...raw, { date: today, balance: raw.at(-1).balance }] : raw;
  const t0 = Date.parse(points[0].date), span = Math.max(1, Date.parse(points.at(-1).date) - t0);
  const W = 320, H = 96, max = Math.max(1, ...points.map((p) => p.balance)), min = Math.min(0, ...points.map((p) => p.balance));
  const xy = points.map((p) => [((Date.parse(p.date) - t0) / span) * W, H - 6 - ((p.balance - min) / (max - min || 1)) * (H - 16)]);
  let d = `M${xy[0]}`;
  xy.slice(1).forEach(([x, y]) => { d += `H${x}V${y}`; });
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "line", preserveAspectRatio: "none", role: "img", "aria-label": t("lineT") });
  s.append(svg("path", { d: `${d}V${H}H0Z`, class: "area" }), svg("path", { d, class: "stroke", pathLength: 1 }));
  return tile("w-line", t("lineT"), s, box("p", "small ends", el("span", "m", `${niceDate(points[0].date)}, ${money(points[0].balance)}`), el("span", "m", `${niceDate(points.at(-1).date)}, ${money(points.at(-1).balance)}`)));
}

// ---- My money: budget dial, month heat map, where it went ----
export function budget(spent, limit, chosen, onLimit) {
  const pct = limit ? spent / limit : 0, C = Math.PI * 80;
  const s = svg("svg", { viewBox: "0 0 200 112", class: "dial" });
  s.append(svg("path", { d: "M20 100a80 80 0 0 1 160 0", class: "dialbase" }), svg("path", { d: "M20 100a80 80 0 0 1 160 0", class: "dialfill" + (pct > 1 ? " over" : ""), "stroke-dasharray": `${Math.min(1, pct) * C} ${C}` }));
  const r = el("input");
  Object.assign(r, { type: "range", min: 1000, max: 50000, step: 500 });
  r.value = limit;
  r.setAttribute("aria-label", t("limitT"));
  const note = el("p", "small");
  const say = () => { const v = Number(r.value); r.style.setProperty("--p", ((v - 1000) / 49000) * 100 + "%"); note.textContent = v >= spent ? t("limitLeft", { left: money(v - spent), of: money(v) }) : t("limitOver", { over: money(spent - v), of: money(v) }); note.classList.add("m"); };
  r.oninput = say;
  r.onchange = () => onLimit(Number(r.value));
  say();
  return tile("w-dial", t(chosen ? "limitT" : "limitSug"), box("div", "dialbox", s, box("div", "dialmid", roll(el("strong"), "spent", spent))), r, note);
}

export function heat(rows, spentOf, day) {
  const [y, m] = day.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const by = {};
  for (const e of rows) by[e.date] = (by[e.date] || 0) + spentOf(e);
  const max = Math.max(1, ...Object.values(by));
  const tip = el("p", "tip", t("heatHint"));
  const grid = el("div", "heat");
  for (let i = 0; i < 7; i++) grid.append(el("span", "wd", weekday(`2026-06-0${i + 1}`)));
  for (let i = 0; i < lead; i++) grid.append(el("span"));
  for (let i = 1; i <= n; i++) {
    const date = `${day.slice(0, 7)}-${String(i).padStart(2, "0")}`, v = by[date] || 0;
    const b = button("cell" + (date === day ? " now" : "") + (date > day ? " ahead" : ""), String(i), () => {});
    b.style.setProperty("--v", v ? 0.18 + 0.82 * Math.sqrt(v / max) : 0);
    if (v / max > 0.35) b.classList.add("hot");
    b.setAttribute("aria-label", `${niceDate(date)}: ${money(v)}`);
    b.onpointerenter = b.onfocus = b.onclick = () => { tip.textContent = ""; tip.append(el("b", "", niceDate(date)), rupees(v)); };
    grid.append(b);
  }
  return tile("w-heat", t("heatT"), grid, tip);
}

export function where(cats) {
  const total = cats.reduce((s, c) => s + c.amount, 0);
  const list = el("ul", "where");
  cats.slice(0, 6).forEach((c, i) => {
    const li = box("li", "", el("span", "", t("cats")[c.key] || t("cats").other), rupees(c.amount), el("i", "bar"));
    li.style.setProperty("--w", Math.max(4, (c.amount / cats[0].amount) * 100) + "%");
    li.style.setProperty("--i", i);
    li.title = Math.round((c.amount / total) * 100) + "%";
    list.append(li);
  });
  return tile("w-where", t("whereT"), list);
}

// ---- Reports, on engines carried over from Paisa ----
export function coming(e, span, onSpan, onOpen) {
  const w = tile("w-come", t("comeT"));
  w.firstChild.append(pickOne(t("comeT"), [[7, t("d7")], [30, t("d30")]], span, onSpan));
  if (!e.rows.length) { w.append(el("p", "sub", t("comeNone"))); return w; }
  w.append(box("p", "sum", roll(el("strong"), "come", e.total), el("span", "", t("comeSub"))), box("ul", "rows", ...e.rows.slice(0, 6).map((r) => {
    const b = button("row", undefined, () => onOpen(r.key));
    b.append(face(r.name), box("span", "who", el("span", "name", r.name), el("span", "why", t("by_" + r.why, { d: niceDate(r.by), n: r.usual }))), rupees(r.amount, "amt"));
    return box("li", "", b);
  })));
  return w;
}

export function notes(list, onOpen, most = 5) {
  if (!list.length) return null;
  return tile("w-notes", t("notesT"), box("ul", "notes", ...list.slice(0, most).map((n) => {
    const text = t("ins_" + n.id, { ...n, given: n.given && money(n.given), got: n.got !== undefined && money(n.got) });
    const row = n.key ? button("note", undefined, () => onOpen(n.key)) : el("div", "note");
    row.append(el("i", "tone " + n.id), el("span", "m", text), n.amount ? rupees(n.amount, "amt") : "");
    return box("li", "", row);
  })));
}
