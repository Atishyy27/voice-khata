import { addDays, AGE_BANDS, cameBack, collect, customersOf, daysBetween, flow, packStatement, running, statementOf, totals } from "./book.mjs";
import { monthName, niceDate, t } from "./i18n.js";
import { box, button, calm, el, face, icon, money, pickOne, roll, rupees, tile, toggles, WIDE } from "./kit.js";
import { consumed, friends, isBack, monthOf } from "./paisa.mjs";
import { allEntries, allMeta, patchMeta, todayIST } from "./store.js";
import * as W from "./widgets.js";

const $ = (id) => document.getElementById(id);
const REMIND_LANGS = [
  ["hi-IN", "हिन्दी"], ["en-IN", "English"], ["bn-IN", "বাংলা"], ["gu-IN", "ગુજરાતી"], ["kn-IN", "ಕನ್ನಡ"], ["ml-IN", "മലയാളം"],
  ["mr-IN", "मराठी"], ["or-IN", "ଓଡ଼ିଆ"], ["pa-IN", "ਪੰਜਾਬੀ"], ["ta-IN", "தமிழ்"], ["te-IN", "తెలుగు"],
];
const LIMIT_KEY = "vk-limit";
const FIRST = 8;

export function createViews({ onScan, shop, say, onRemind, onClose, onAsked, onOpen, toast }) {
  let open = null; // nameKey of the customer on screen
  let query = "", group = "ask", band = null, span = 7, all = false;
  let reminder = null; // { key, text, file } last reminder heard
  let scrollBack = 0;
  let data = null;

  function reason(c) {
    if (c.balance < 0) return t("why_adv", { amt: money(c.balance) });
    if (c.balance === 0) return t("why_clear");
    const few = c.why === "asked" || c.why === "early" ? c.why + (c.days < 2 ? c.days : "") : c.why;
    return t("why_" + few, { n: c.days, d: c.promise ? niceDate(c.promise.date) : "" });
  }

  async function load() {
    const [stored, metas] = await Promise.all([allEntries(), allMeta()]);
    const today = todayIST();
    const meta = Object.fromEntries(metas.map((m) => [m.nameKey, m]));
    const entries = stored.filter((e) => e.book !== "kharcha");
    data = {
      entries, meta, today, sums: totals(entries, meta, today), people: customersOf(entries, meta, today), ranked: collect(entries, meta, today),
      mine: stored.filter((e) => e.book === "kharcha"),
    };
    return data;
  }

  const inBand = (c, today) => c.open.some((r) => { const a = daysBetween(r.date, today); return a >= (band ? AGE_BANDS[band - 1] : 0) && a < (AGE_BANDS[band] ?? Infinity); });

  function row(c) {
    const b = button("row", undefined, () => show(c.key));
    b.append(face(c.name), box("span", "who", el("span", "name", c.name), el("span", "why" + (c.why === "promise_due" ? " late" : ""), reason(c))), c.balance > 0 ? rupees(c.balance, "amt") : el("span", "amt", ""));
    return box("li", "", b);
  }

  // Everyone, as one list with a sliding filter. Only the list is redrawn while typing.
  function people(d) {
    const clear = d.people.filter((c) => c.balance <= 0);
    const groups = { ask: d.ranked.ask, wait: d.ranked.wait, rest: d.ranked.rest, clear };
    const everyone = Object.values(groups).flat();
    const input = el("input");
    input.id = "find";
    input.type = "search";
    input.placeholder = t("find");
    input.setAttribute("aria-label", t("find"));
    input.value = query;
    const list = el("ul", "rows"), foot = el("div");
    const seg = pickOne(t("people"), Object.entries(groups).map(([id, g]) => [id, t("f_" + id), g.length]), band === null ? group : "", (id) => { group = id; band = null; all = false; paintHome(data); });
    const fill = () => {
      const q = query.trim().toLowerCase();
      const hits = q ? everyone.filter((c) => c.name.toLowerCase().includes(q) || c.key.includes(q)) : band !== null ? everyone.filter((c) => c.balance > 0 && inBand(c, d.today)) : groups[group];
      list.replaceChildren(...hits.slice(0, all || q ? 200 : FIRST).map(row));
      foot.replaceChildren();
      if (!hits.length) foot.append(el("p", "sub", t(q ? "noMatch" : group === "ask" ? "askNone" : "noMatch")));
      else if (!q && hits.length > FIRST) foot.append(button("pill wide", all ? t("showLess") : t("showAll", { n: hits.length }), () => { all = !all; fill(); }));
    };
    input.oninput = () => { query = input.value; fill(); };
    fill();
    return tile("w-people", t("people"), box("div", "tools2", seg, input), list, foot);
  }

  const tries = (lines) => box("div", "tries inline", ...lines.map((line) => { const b = button("chip", line, () => say(line)); b.lang = "hi"; return b; }));

  function paintHome(d) {
    const page = $("home");
    const keep = page.offsetHeight;
    page.style.minHeight = keep + "px"; // no jump while the widgets are rebuilt
    if (!d.people.length) {
      page.replaceChildren(box("section", "tile w-empty", el("h1", "", t("emptyT")), el("p", "sub", t("emptyB"))), tries(t("tries").slice(1, 3)), toggles());
    } else {
      const ask = d.ranked.ask;
      page.replaceChildren(...[
        box("section", "tile w-say", box("p", "sum", roll(el("strong"), "due", d.sums.due), el("span", "", `${t("collectT")}, ${t("from", { n: d.sums.owing })}`)), el("p", "sub sayhint", t("sayT")), tries(t("tries"))),
        ask.length ? W.deck(ask, reason, async (c) => { await show(c.key); onRemind(c, d.meta[c.key]?.lang || "hi-IN"); }) : null,
        d.sums.due ? W.ring(d.sums.bands, d.sums.due, band, (i) => { band = i; all = false; paintHome(data); }) : null,
        W.back(cameBack(d.entries, d.meta, addDays(d.today, -30)), show), W.scanTile(onScan),
        W.today(d.sums, onClose), W.book(d.entries), toggles(),
        W.bars(flow(d.entries, d.today, span), span, (n) => { span = n; paintHome(data); }),
        ask.length ? W.slider(ask, d.sums.due) : null,
        W.promises(d.people.filter((c) => c.balance > 0), d.today, show), people(d),
      ].filter(Boolean));
    }
    page.style.minHeight = "";
  }

  const link = (c, today) => `${location.origin}/s#${packStatement(statementOf(c, shop(), today))}`;

  function remindTile(c, m, today) {
    const pick = el("select");
    for (const [code, name] of REMIND_LANGS) { const o = el("option", "", name); o.value = code; pick.append(o); }
    pick.value = m.lang || "hi-IN";
    pick.setAttribute("aria-label", t("remindLang"));
    pick.onchange = () => { reminder = null; patchMeta(c.key, { lang: pick.value }).then(refresh); };
    if (reminder?.key !== c.key) {
      const go = button("main", t("hear"), () => onRemind(c, pick.value));
      go.prepend(icon("bell"));
      return tile("remind", t("remindTitle"), box("div", "ask", pick, go));
    }
    const phone = el("input");
    Object.assign(phone, { id: "rPhone", type: "tel", maxLength: 16, value: m.phone || "", placeholder: t("phone") });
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
    const asked = () => { patchMeta(c.key, { asked: todayIST(), asks: [...new Set([...(m.asks || []), todayIST()])].slice(-20) }).then(refresh); onAsked(c.key); };
    send.onclick = asked;
    let voice = null;
    if (reminder.file && navigator.canShare?.({ files: [reminder.file] })) voice = button("pill", t("shareVoice"), () => navigator.share({ files: [reminder.file] }).then(asked, () => {}));
    else if (reminder.file) {
      voice = el("a", "pill", t("saveVoice"));
      voice.href = reminder.url ||= URL.createObjectURL(reminder.file);
      voice.download = "reminder.wav";
    }
    voice?.prepend(icon("sound"));
    const words = el("blockquote", "", reminder.text);
    words.lang = pick.value;
    const hint = el("p", "small", `${t("phoneHint")} ${t("withLink")}`);
    hint.id = "rHint";
    return tile("remind ready", t("remindTitle"), words, box("div", "ask", phone, send, voice), hint);
  }

  const dayLabel = (date, today) => (date === today ? t("today1") : niceDate(date));

  function paintPerson(d) {
    const page = $("person");
    const ranked = [...d.ranked.ask, ...d.ranked.wait, ...d.ranked.rest];
    const c = open && (ranked.find((x) => x.key === open) || d.people.find((x) => x.key === open));
    page.hidden = !c;
    $("home").hidden = Boolean(c);
    if (!c) { open = null; page.replaceChildren(); return; }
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
    see.prepend(icon("open"));
    const copy = button("pill", t("copy"), () => navigator.clipboard.writeText(url).then(() => toast(t("copied")), () => toast(t("err"))));
    copy.prepend(icon("link"));
    const back = button("pill back", t("back"), () => (window.history.state?.c ? window.history.back() : show(null)));
    back.prepend(icon("back"));
    const history = box("ul", "rows log", ...[...c.list].sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1)).map((e) => {
      const pay = e.direction === "payment";
      return box("li", "entry" + (pay ? " pay" : ""), el("span", "day", dayLabel(e.date, d.today)), box("span", "who", el("span", "kind", t(pay ? "gave" : "took")), e.said ? el("q", "", e.said) : e.note ? el("span", "why", e.note) : null), rupees(e.amount, "amt" + (pay ? " in" : "")));
    }));
    page.replaceChildren(...[
      back,
      tile("w-hero", "", box("div", "line", face(c.name), name), box("p", "sum", roll(el("strong"), "p:" + c.key, Math.abs(c.balance)), el("span", "", t(c.balance > 0 ? "collectT" : c.balance < 0 ? "extra" : "paidUp"))),
        facts.length ? el("p", "sub", facts.join(". ")) : null, c.promise?.said ? el("q", "", c.promise.said) : null),
      c.balance > 0 ? remindTile(c, d.meta[c.key] || {}, d.today) : null, W.line(running(c.list), d.today), tries(t("triesOne")),
      tile("w-log", t("khata"), box("div", "acts2 left", copy, see), history),
    ].filter(Boolean));
  }

  function paintMine(d) {
    const page = $("mine");
    if (!d.mine.length) {
      page.replaceChildren(box("section", "tile w-empty", el("h1", "", t("mineEmptyT")), el("p", "sub", t("mineEmptyB"))), tries(t("triesMine")), toggles());
      return;
    }
    const m = monthOf(d.mine, d.today), owed = friends(d.mine);
    const limit = Number(localStorage.getItem(LIMIT_KEY)) || Math.max(1000, Math.ceil((m.spent * 1.25) / 500) * 500);
    const facts = [t("spentToday", { amt: money(m.today) })];
    if (m.byMonthEnd !== null && m.daysLeft > 0) facts.push(t("pace", { amt: money(m.byMonthEnd) }));
    if (m.left > m.spent) facts.push(t("leftHand", { left: money(m.left) }));
    page.replaceChildren(...[
      W.budget(m.spent, limit, Boolean(localStorage.getItem(LIMIT_KEY)), (v) => { localStorage.setItem(LIMIT_KEY, v); refresh(); }),
      W.heat(m.rows, consumed, d.today), tries(t("triesMine")),
      tile("w-facts", t("spentT", { month: monthName(d.today) }), ...facts.map((f) => el("p", "m", f))),
      owed.length ? tile("w-friends", t("friendsT"), box("ul", "rows", ...owed.map((f) => box("li", "entry", face(f.name), box("span", "who", el("span", "name", f.name), el("span", "why", t(f.owes > 0 ? "owesYou" : "youOwe"))), rupees(f.owes, "amt"))))) : null,
      m.cats.length ? W.where(m.cats) : null, toggles(),
      tile("w-log", t("entriesT"), box("ul", "rows log", ...m.rows.slice(0, 40).map((e) =>
        box("li", "entry" + (isBack(e) ? " pay" : ""), el("span", "day", dayLabel(e.date, d.today)),
          box("span", "who", el("span", "kind", isBack(e) ? t("gaveBack", { name: e.split.with }) : e.item),
            el("span", "why m", e.split && !isBack(e) ? `${e.split.with}. ${t("yourShare", { amt: money(consumed(e)) })}` : t("cats")[e.category] || t("cats").other)),
          rupees(e.amount, "amt" + (isBack(e) ? " in" : "")))))),
    ].filter(Boolean));
  }

  let painting = Promise.resolve();
  const paint = (d) => { paintPerson(d); paintHome(d); paintMine(d); };
  function refresh() {
    painting = painting.catch(() => {}).then(load).then(paint);
    return painting;
  }

  async function show(key, fromBack = false) {
    const was = open;
    if (key && !was) scrollBack = scrollY;
    if (key !== was) reminder = null;
    if (!fromBack && key) window.history[was && window.history.state?.c ? "replaceState" : "pushState"]({ c: key }, "");
    await painting.catch(() => {});
    const d = await load();
    open = key;
    onOpen(key || "");
    const swap = () => { paint(d); if (key !== was) scrollTo(0, key ? 0 : scrollBack); };
    if (key !== was && document.startViewTransition && !calm.matches) await document.startViewTransition(swap).updateCallbackDone;
    else swap();
    if (key && key !== was) $("person").querySelector("h1")?.focus({ preventScroll: true });
  }
  addEventListener("popstate", (e) => { if (open || e.state?.c) show(e.state?.c || null, true); });

  return {
    refresh, show, open: () => open,
    // On a laptop the customer just spoken about opens beside the conversation; on a phone the page stays put.
    spokeOf: (key) => (WIDE.matches && key && key !== open ? show(key) : refresh()),
    heardReminder: async (key, text, file) => {
      reminder = { key, text, file };
      await refresh();
      $("person").querySelector(".remind")?.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
    },
  };
}
