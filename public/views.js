import { AGE_BANDS, collect, customersOf, packStatement, statementOf, totals } from "./book.mjs";
import { niceDate, t } from "./i18n.js";
import { allEntries, allMeta, patchMeta, todayIST } from "./store.js";

const $ = (id) => document.getElementById(id);
const rupee = new Intl.NumberFormat("en-IN");
export const money = (n) => "₹" + rupee.format(Math.abs(n));
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
const button = (cls, text, onclick) => { const b = el("button", cls, text); b.type = "button"; b.onclick = onclick; return b; };

const REMIND_LANGS = [
  ["hi-IN", "हिन्दी"], ["en-IN", "English"], ["bn-IN", "বাংলা"], ["gu-IN", "ગુજરાતી"], ["kn-IN", "ಕನ್ನಡ"], ["ml-IN", "മലയാളം"],
  ["mr-IN", "मराठी"], ["or-IN", "ଓଡ଼ିଆ"], ["pa-IN", "ਪੰਜਾਬੀ"], ["ta-IN", "தமிழ்"], ["te-IN", "తెలుగు"],
];
const WIDE = matchMedia("(min-width: 1000px)");

export function createViews({ shop, onRemind, onClose, onAsked, toast }) {
  let open = null; // nameKey of the customer on screen
  let query = "";
  let reminder = null; // { key, text } last reminder heard
  const unfolded = new Set();
  let scrollBack = 0;

  function reason(c) {
    if (c.balance < 0) return t("why_adv", { amt: money(c.balance) });
    if (c.balance === 0) return t("why_clear");
    const few = c.why === "asked" || c.why === "early" ? c.why + (c.days < 2 ? c.days : "") : c.why;
    return t("why_" + few, { n: c.days, d: c.promise ? niceDate(c.promise.date) : "" });
  }

  function row(c) {
    const li = el("li");
    const b = button("row", undefined, () => show(c.key));
    const who = el("span", "who");
    who.append(el("span", "name", c.name), el("span", "why" + (c.why === "promise_due" ? " late" : ""), reason(c)));
    b.append(who, el("span", "amt", c.balance > 0 ? money(c.balance) : ""));
    if (c.key === open) b.setAttribute("aria-current", "true");
    li.append(b);
    return li;
  }
  const list = (items) => { const ul = el("ul", "rows"); ul.append(...items.map(row)); return ul; };

  function group(id, items) {
    if (!items.length) return "";
    const d = el("details", "group");
    d.open = unfolded.has(id);
    d.ontoggle = () => (d.open ? unfolded.add(id) : unfolded.delete(id));
    const s = el("summary");
    s.append(el("span", "", t(id)), el("span", "count", String(items.length)));
    d.append(s, list(items));
    return d;
  }

  async function load() {
    const [entries, metas] = await Promise.all([allEntries(), allMeta()]);
    const today = todayIST();
    const meta = Object.fromEntries(metas.map((m) => [m.nameKey, m]));
    return { entries, meta, today, sums: totals(entries, meta, today), people: customersOf(entries, meta, today), ranked: collect(entries, meta, today) };
  }

  function ages(bands, due) {
    const f = el("figure", "ages");
    const bar = el("div", "bar");
    bar.setAttribute("aria-hidden", "true");
    const key = el("ul", "key");
    bands.forEach((v, i) => {
      if (v) { const s = el("span", "band b" + i); s.style.flexGrow = v / due; bar.append(s); }
      const li = el("li");
      li.append(el("span", "band b" + i), el("span", "", t("b" + i)), el("b", "", money(v)));
      key.append(li);
    });
    f.append(el("figcaption", "", t("ageTitle")), bar, key);
    return f;
  }

  function paintHome(d) {
    const box = $("home");
    const top = box.scrollTop;
    const typing = document.activeElement?.id === "find";
    box.textContent = "";
    if (!d.people.length) {
      box.append(el("h2", "due", t("emptyT")), el("p", "sub", t("emptyB")));
      box.firstChild.id = "dueLine";
      return;
    }
    const late = d.sums.bands.slice(AGE_BANDS.indexOf(30) + 1).reduce((a, b) => a + b, 0);
    const h = el("h2", "due");
    h.id = "dueLine";
    h.append(el("strong", "", money(d.sums.due)), " " + t("out"));
    box.append(h, el("p", "sub", d.sums.owing ? t(d.sums.owing === 1 ? "outSub1" : "outSub", { n: d.sums.owing, late: money(late) }) : t("outNone")));
    if (d.sums.due) box.append(ages(d.sums.bands, d.sums.due));

    const clear = d.people.filter((c) => c.balance <= 0);
    const { ask, wait, rest } = d.ranked;
    if (d.people.length > 8) {
      const f = el("div", "find");
      const label = el("label", "", t("find"));
      const input = el("input");
      label.htmlFor = input.id = "find";
      input.type = "search";
      input.value = query;
      input.oninput = () => { query = input.value; refresh(); };
      f.append(label, input);
      box.append(f);
    }
    const q = query.trim().toLowerCase();
    if (q) {
      const hits = [...ask, ...wait, ...rest, ...clear].filter((c) => c.name.toLowerCase().includes(q) || c.key.includes(q));
      box.append(hits.length ? list(hits) : el("p", "sub", t("noMatch")));
    } else {
      const h3 = el("h3", "", t("ask"));
      if (ask.length) h3.append(el("span", "count", String(ask.length)));
      box.append(h3, ask.length ? list(ask) : el("p", "sub", t("askNone")), group("wait", wait), group("rest", rest), group("clear", clear));
    }
    const end = el("div", "dayend");
    end.append(el("p", "", t("today", { given: money(d.sums.given), got: money(d.sums.got) })), button("", t("closeDay"), onClose));
    box.append(end);
    box.scrollTop = top;
    if (typing) { const i = $("find"); i.focus(); i.setSelectionRange(query.length, query.length); }
  }

  function link(c, today) {
    return `${location.origin}/s#${packStatement(statementOf(c, shop(), today))}`;
  }

  function remindBox(c, m, today) {
    const box = el("section", "remind");
    const pick = el("select");
    for (const [code, name] of REMIND_LANGS) { const o = el("option", "", name); o.value = code; pick.append(o); }
    pick.value = m.lang || "hi-IN";
    pick.onchange = () => { reminder = null; patchMeta(c.key, { lang: pick.value }).then(refresh); };
    pick.id = "rLang";
    const l1 = el("label", "", t("remindLang"));
    l1.htmlFor = "rLang";
    const phone = el("input");
    phone.id = "rPhone";
    phone.type = "tel";
    phone.maxLength = 16;
    phone.value = m.phone || "";
    const l2 = el("label", "", t("phone"));
    l2.htmlFor = "rPhone";
    const hint = el("p", "small", t("phoneHint"));
    hint.id = "rHint";
    phone.setAttribute("aria-describedby", "rHint");
    const f1 = el("div", "field"), f2 = el("div", "field");
    f1.append(l1, pick);
    f2.append(l2, phone, hint);
    const fields = el("div", "fields");
    fields.append(f1, f2);
    box.append(el("h3", "", t("remindTitle")), fields);

    if (reminder?.key !== c.key) {
      phone.onchange = () => patchMeta(c.key, { phone: phone.value.trim() });
      box.append(button("main", t("hear"), () => onRemind(c, pick.value)));
      return box;
    }
    const send = el("a", "main", t("sendWa"));
    const aim = () => {
      const digits = phone.value.replace(/\D/g, "").replace(/^0+/, "");
      send.href = `https://wa.me/${digits.length === 10 ? "91" + digits : digits.length > 10 ? digits : ""}?text=` + encodeURIComponent(`${reminder.text}\n${link(c, today)}`);
    };
    aim();
    phone.oninput = aim;
    phone.onchange = () => patchMeta(c.key, { phone: phone.value.trim() });
    send.target = "_blank";
    send.rel = "noopener";
    send.onclick = () => { patchMeta(c.key, { asked: todayIST() }).then(refresh); onAsked(c.key); };
    const words = el("blockquote", "", reminder.text);
    words.lang = pick.value;
    box.append(words, send, el("p", "small", t("withLink")));
    return box;
  }

  function khata(c) {
    const table = el("table", "khata");
    const head = el("tr");
    for (const k of ["date", "udhaar", "jama"]) { const th = el("th", "", t(k)); th.scope = "col"; head.append(th); }
    const thead = el("thead");
    thead.append(head);
    const body = el("tbody");
    for (const e of [...c.list].sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1))) {
      const pay = e.direction === "payment";
      const tr = el("tr");
      const first = el("td");
      first.append(el("span", "day", niceDate(e.date)));
      if (e.said) first.append(el("q", "", e.said));
      else if (e.note) first.append(el("span", "note", e.note));
      tr.append(first, el("td", "num", pay ? "" : money(e.amount)), el("td", "num", pay ? money(e.amount) : ""));
      body.append(tr);
    }
    table.append(thead, body);
    return table;
  }

  function paintPerson(d) {
    const box = $("person");
    if (!open && WIDE.matches) open = (d.ranked.ask[0] || d.people[0])?.key || null;
    const all = [...d.ranked.ask, ...d.ranked.wait, ...d.ranked.rest];
    const c = open && (all.find((x) => x.key === open) || d.people.find((x) => x.key === open));
    document.body.classList.toggle("on-person", Boolean(c));
    box.textContent = "";
    if (!c) { open = null; if (d.people.length) box.append(el("p", "sub", t("pick"))); return; }
    const m = d.meta[c.key] || {};
    const h = el("h2", "", c.name);
    h.tabIndex = -1;
    box.append(button("quiet back", t("back"), () => show(null)), h);
    const line = el("p", "owes");
    line.append(t(c.balance > 0 ? "owes" : c.balance < 0 ? "extra" : "paidUp"));
    if (c.balance) line.append(" ", el("strong", "", money(c.balance)));
    box.append(line);
    const facts = [];
    if (c.balance > 0 && c.age > 1) facts.push(t("why_old", { n: c.age }) + (t("why_old").endsWith("।") ? "" : "."));
    if (c.promise) facts.push(c.promise.date <= d.today ? t("why_promise_due", { d: niceDate(c.promise.date) }) + "." : t("promisedBy", { d: niceDate(c.promise.date) }));
    if (c.asked) facts.push(t("askedOn", { d: niceDate(c.asked) }));
    if (facts.length) box.append(el("p", "sub", facts.join(" ")));
    if (c.promise?.said) box.append(el("q", "said", c.promise.said));
    if (c.balance > 0) box.append(remindBox(c, m, d.today));
    const acts = el("div", "acts row2");
    const url = link(c, d.today);
    const see = el("a", "", t("see"));
    see.href = url;
    see.target = "_blank";
    acts.append(button("", t("copy"), () => navigator.clipboard.writeText(url).then(() => toast(t("copied")), () => toast(t("err")))), see);
    box.append(el("h3", "", t("khata")), khata(c), acts);
  }

  let painting = Promise.resolve();
  function refresh() {
    painting = painting.catch(() => {}).then(load).then((d) => {
      paintPerson(d);
      paintHome(d);
    });
    return painting;
  }

  async function show(key) {
    const narrow = !WIDE.matches;
    if (narrow && key) scrollBack = scrollY;
    if (key !== open) reminder = null;
    open = key;
    await refresh();
    if (narrow) {
      scrollTo(0, key ? 0 : scrollBack);
      if (key) $("person").querySelector("h2")?.focus({ preventScroll: true });
    } else $("person").scrollTop = 0;
  }
  WIDE.addEventListener("change", refresh);
  return { refresh, show, 
    // On a laptop the customer just spoken about opens beside the conversation; on a phone the list stays put.
    spokeOf: (key) => (WIDE.matches && key ? show(key) : refresh()),
    heardReminder: async (key, text) => {
      reminder = { key, text };
      await refresh();
      if (!WIDE.matches) $("person").querySelector(".remind a.main")?.scrollIntoView({ block: "center" });
    } };
}
