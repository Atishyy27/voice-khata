import { AGE_BANDS, collect, customersOf, packStatement, statementOf, totals } from "./book.mjs";
import { monthName, niceDate, t } from "./i18n.js";
import { consumed, friends, isBack, monthOf } from "./paisa.mjs";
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
const box = (tag, cls, ...kids) => { const n = el(tag, cls); n.append(...kids.filter(Boolean)); return n; };
const face = (name) => {
  const n = el("span", "face f" + ([...name].reduce((s, ch) => s + ch.codePointAt(0), 0) % 4), name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase());
  n.setAttribute("aria-hidden", "true");
  return n;
};

const REMIND_LANGS = [
  ["hi-IN", "हिन्दी"], ["en-IN", "English"], ["bn-IN", "বাংলা"], ["gu-IN", "ગુજરાતી"], ["kn-IN", "ಕನ್ನಡ"], ["ml-IN", "മലയാളം"],
  ["mr-IN", "मराठी"], ["or-IN", "ଓଡ଼ିଆ"], ["pa-IN", "ਪੰਜਾਬੀ"], ["ta-IN", "தமிழ்"], ["te-IN", "తెలుగు"],
];
const WIDE = matchMedia("(min-width: 1000px)");
const FIRST = 5; // rows shown before "Show all"

export function createViews({ shop, say, onRemind, onClose, onAsked, onOpen, toast }) {
  let open = null; // nameKey of the customer on screen
  let query = "";
  let all = false;
  let reminder = null; // { key, text } last reminder heard
  const unfolded = new Set();
  let scrollBack = 0;

  function reason(c) {
    if (c.balance < 0) return t("why_adv", { amt: money(c.balance) });
    if (c.balance === 0) return t("why_clear");
    const few = c.why === "asked" || c.why === "early" ? c.why + (c.days < 2 ? c.days : "") : c.why;
    return t("why_" + few, { n: c.days, d: c.promise ? niceDate(c.promise.date) : "" });
  }
  const why = (c) => el("span", "why" + (c.why === "promise_due" ? " late" : ""), reason(c));

  function row(c) {
    const b = button("row", undefined, () => show(c.key));
    b.append(face(c.name), box("span", "who", el("span", "name", c.name), why(c)), el("span", "amt", c.balance > 0 ? money(c.balance) : ""));
    return box("li", "", b);
  }
  const list = (items) => box("ul", "rows", ...items.map(row));

  function group(id, items) {
    if (!items.length) return "";
    const d = box("details", "group", box("summary", "", el("span", "", t(id)), el("span", "count", String(items.length))), list(items));
    d.open = unfolded.has(id);
    d.ontoggle = () => (d.open ? unfolded.add(id) : unfolded.delete(id));
    return d;
  }

  async function load() {
    const [stored, metas] = await Promise.all([allEntries(), allMeta()]);
    const today = todayIST();
    const meta = Object.fromEntries(metas.map((m) => [m.nameKey, m]));
    const entries = stored.filter((e) => e.book !== "kharcha");
    return {
      meta, today, sums: totals(entries, meta, today), people: customersOf(entries, meta, today), ranked: collect(entries, meta, today),
      mine: stored.filter((e) => e.book === "kharcha"),
    };
  }

  function ages(bands, due) {
    const bar = el("div", "bar");
    bar.setAttribute("aria-hidden", "true");
    const key = el("ul", "key");
    bands.forEach((v, i) => {
      if (v) { const s = el("span", "b" + i); s.style.flexGrow = v / due; bar.append(s); }
      key.append(box("li", "", el("span", "dot b" + i), el("span", "", t("b" + i)), el("b", "", money(v))));
    });
    return box("figure", "ages", bar, key, el("figcaption", "small", t("ageTitle")));
  }

  // The first person to ask, as one clear thing to do.
  function first(c) {
    const card = box("section", "first",
      box("div", "firstline", face(c.name), box("div", "who", el("h2", "", t("askFirst", { name: c.name })), why(c)), el("strong", "amt", money(c.balance))));
    if (c.promise?.said) card.append(el("q", "", c.promise.said));
    card.append(button("main", t("remindBtn"), () => show(c.key)));
    return card;
  }

  function tries(lines) {
    return box("div", "tries inline", ...lines.map((line) => { const b = button("chip", line, () => say(line)); b.lang = "hi"; return b; }));
  }

  function paintHome(d) {
    const page = $("home");
    const typing = document.activeElement?.id === "find";
    page.textContent = "";
    if (!d.people.length) {
      page.append(box("div", "hero", el("h1", "", t("emptyT")), el("p", "sub", t("emptyB"))), tries(t("tries").slice(1, 3)));
      return;
    }
    const late = d.sums.bands.slice(AGE_BANDS.indexOf(30) + 1).reduce((a, b) => a + b, 0);
    page.append(box("div", "hero",
      box("h1", "", el("span", "big", money(d.sums.due)), el("span", "unit", t("collectT"))),
      el("p", "sub", d.sums.owing ? t(d.sums.owing === 1 ? "outSub1" : "outSub", { n: d.sums.owing, late: money(late) }) : t("outNone")),
      d.sums.due ? ages(d.sums.bands, d.sums.due) : null));

    const clear = d.people.filter((c) => c.balance <= 0);
    const { ask, wait, rest } = d.ranked;
    page.append(tries(t("tries")));
    if (ask.length) page.append(first(ask[0]));

    const head = box("div", "sechead", el("h2", "", t("ask")));
    if (d.people.length > 8) {
      const input = el("input");
      input.id = "find";
      input.type = "search";
      input.placeholder = t("find");
      input.setAttribute("aria-label", t("find"));
      input.value = query;
      input.oninput = () => { query = input.value; refresh(); };
      head.append(input);
    }
    page.append(head);
    const q = query.trim().toLowerCase();
    if (q) {
      const hits = [...ask, ...wait, ...rest, ...clear].filter((c) => c.name.toLowerCase().includes(q) || c.key.includes(q));
      page.append(hits.length ? list(hits) : el("p", "sub", t("noMatch")));
    } else {
      const more = ask.slice(1);
      page.append(ask.length ? list(all ? more : more.slice(0, FIRST)) : el("p", "sub", t("askNone")));
      if (more.length > FIRST) page.append(button("pill wide", all ? t("showLess") : t("showAll", { n: more.length }), () => { all = !all; refresh(); }));
      page.append(box("div", "groups", group("wait", wait), group("rest", rest), group("clear", clear)));
    }
    page.append(box("div", "dayend", el("p", "", t("today", { given: money(d.sums.given), got: money(d.sums.got) })), button("pill", t("closeDay"), onClose)));
    if (typing) { const i = $("find"); i.focus(); i.setSelectionRange(query.length, query.length); }
  }

  const link = (c, today) => `${location.origin}/s#${packStatement(statementOf(c, shop(), today))}`;

  function remindBox(c, m, today) {
    const pick = el("select");
    for (const [code, name] of REMIND_LANGS) { const o = el("option", "", name); o.value = code; pick.append(o); }
    pick.value = m.lang || "hi-IN";
    pick.setAttribute("aria-label", t("remindLang"));
    pick.onchange = () => { reminder = null; patchMeta(c.key, { lang: pick.value }).then(refresh); };
    if (reminder?.key !== c.key) return box("section", "remind", box("div", "ask", pick, button("main", t("hear"), () => onRemind(c, pick.value))));

    const phone = el("input");
    phone.id = "rPhone";
    phone.type = "tel";
    phone.maxLength = 16;
    phone.value = m.phone || "";
    phone.placeholder = t("phone");
    phone.setAttribute("aria-label", t("phone"));
    phone.setAttribute("aria-describedby", "rHint");
    const send = el("a", "main wa", t("sendWa"));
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
    const hint = el("p", "small", `${t("phoneHint")} ${t("withLink")}`);
    hint.id = "rHint";
    return box("section", "remind", words, box("div", "ask", phone, send), hint);
  }

  const dayLabel = (date, today) => (date === today ? t("today1") : niceDate(date));

  function history(c, today) {
    return box("ul", "rows book", ...[...c.list].sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1)).map((e) => {
      const pay = e.direction === "payment";
      return box("li", "entry", el("span", "day", dayLabel(e.date, today)),
        box("span", "who", el("span", "kind", t(pay ? "gave" : "took")), e.said ? el("q", "", e.said) : e.note ? el("span", "why", e.note) : null),
        el("span", "amt" + (pay ? " in" : ""), (pay ? "− " : "") + money(e.amount)));
    }));
  }

  function paintPerson(d) {
    const page = $("person");
    const ranked = [...d.ranked.ask, ...d.ranked.wait, ...d.ranked.rest];
    const c = open && (ranked.find((x) => x.key === open) || d.people.find((x) => x.key === open));
    page.textContent = "";
    page.hidden = !c;
    $("home").hidden = Boolean(c);
    if (!c) { open = null; return; }
    const m = d.meta[c.key] || {};
    const name = el("h1", "", c.name);
    name.tabIndex = -1;
    const facts = [];
    if (c.balance > 0 && c.promise) facts.push(t(c.promise.date <= d.today ? "why_promise_due" : "why_promised", { d: niceDate(c.promise.date) }));
    if (c.balance > 0 && c.age > 1) facts.push(t("why_old", { n: c.age }));
    if (c.asked) facts.push(t("askedOn", { d: niceDate(c.asked) }).replace(/[.।]$/, ""));
    const url = link(c, d.today);
    const see = el("a", "pill", t("see"));
    see.href = url;
    see.target = "_blank";
    page.append(
      button("pill back", t("back"), () => (history_ok() ? window.history.back() : show(null))),
      box("div", "hero person", box("div", "firstline", face(c.name), name),
        box("p", "", el("span", "big", money(c.balance)), el("span", "unit", t(c.balance > 0 ? "collectT" : c.balance < 0 ? "extra" : "paidUp"))),
        facts.length ? el("p", "sub", facts.join(". ")) : null, c.promise?.said ? el("q", "", c.promise.said) : null));
    if (c.balance > 0) page.append(remindBox(c, m, d.today));
    page.append(tries(t("triesOne")), box("div", "sechead", el("h2", "", t("khata")),
      box("div", "ask", button("pill", t("copy"), () => navigator.clipboard.writeText(url).then(() => toast(t("copied")), () => toast(t("err")))), see)), history(c, d.today));
  }

  function paintMine(d) {
    const page = $("mine");
    page.textContent = "";
    if (!d.mine.length) {
      page.append(box("div", "hero", el("h1", "", t("mineEmptyT")), el("p", "sub", t("mineEmptyB"))), tries(t("triesMine")));
      return;
    }
    const m = monthOf(d.mine, d.today);
    const owed = friends(d.mine);
    const facts = [t("spentToday", { amt: money(m.today) })];
    if (m.byMonthEnd !== null && m.daysLeft > 0) facts.push(t("pace", { amt: money(m.byMonthEnd) }));
    page.append(box("div", "hero",
      box("h1", "", el("span", "big", money(m.spent)), el("span", "unit", t("spentT", { month: monthName(d.today) }))),
      el("p", "sub", facts.join(" ")), m.left > m.spent ? el("p", "sub", t("leftHand", { left: money(m.left) })) : null), tries(t("triesMine")));
    if (owed.length) {
      page.append(box("div", "sechead", el("h2", "", t("friendsT"))), box("ul", "rows", ...owed.map((f) =>
        box("li", "entry", face(f.name), box("span", "who", el("span", "name", f.name), el("span", "why", t(f.owes > 0 ? "owesYou" : "youOwe"))), el("span", "amt", money(f.owes))))));
    }
    if (m.cats.length) {
      const max = m.cats[0].amount;
      page.append(box("div", "sechead", el("h2", "", t("whereT"))), box("ul", "cats", ...m.cats.slice(0, 6).map((c) => {
        const fill = el("i");
        fill.style.width = Math.max(3, Math.round((c.amount / max) * 100)) + "%";
        return box("li", "", el("span", "", t("cats")[c.key] || t("cats").other), box("span", "track", fill), el("b", "", money(c.amount)));
      })));
    }
    page.append(box("div", "sechead", el("h2", "", t("entriesT"))), box("ul", "rows book", ...m.rows.slice(0, 40).map((e) =>
      box("li", "entry", el("span", "day", dayLabel(e.date, d.today)),
        box("span", "who", el("span", "kind", isBack(e) ? t("gaveBack", { name: e.split.with }) : e.item),
          el("span", "why", e.split && !isBack(e) ? `${e.split.with}. ${t("yourShare", { amt: money(consumed(e)) })}` : t("cats")[e.category] || t("cats").other)),
        el("span", "amt" + (isBack(e) ? " in" : ""), money(e.amount))))));
  }

  let painting = Promise.resolve();
  function refresh() {
    painting = painting.catch(() => {}).then(load).then((d) => { paintPerson(d); paintHome(d); paintMine(d); });
    return painting;
  }

  const history_ok = () => Boolean(window.history.state?.c);
  async function show(key, fromBack = false) {
    if (key && !open) scrollBack = scrollY;
    if (key !== open) reminder = null;
    const was = open;
    open = key;
    if (!fromBack && key) window.history[was && history_ok() ? "replaceState" : "pushState"]({ c: key }, "");
    onOpen(key || "");
    await refresh();
    if (key === was) return;
    scrollTo(0, key ? 0 : scrollBack);
    if (key) $("person").querySelector("h1")?.focus({ preventScroll: true });
  }
  addEventListener("popstate", (e) => { if (open || e.state?.c) show(e.state?.c || null, true); });

  return {
    refresh, show, open: () => open,
    // On a laptop the customer just spoken about opens beside the conversation; on a phone the page stays put.
    spokeOf: (key) => (WIDE.matches && key ? show(key) : refresh()),
    heardReminder: async (key, text) => {
      reminder = { key, text };
      await refresh();
      $("person").querySelector(".remind")?.scrollIntoView({ block: "center", behavior: "smooth" });
    },
  };
}
