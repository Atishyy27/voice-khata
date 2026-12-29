import { addDays, advise, AGE_BANDS, cameBack, collect, customersOf, daysBetween, flow, packStatement, running, statementOf, totals } from "./book.mjs";
import { monthName, niceDate, t } from "./i18n.js";
import { box, button, calm, el, face, icon, money, pickOne, roll, rupees, tile, WIDE } from "./kit.js";
import { expected, habit, insights } from "./engines.mjs";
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
// "Good evening, Guptaji": the sample shop has an owner; your own shop greets its owner by name, or else by the shop name.
function hello() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(new Date())) % 24;
  let name = "";
  try { const sh = JSON.parse(localStorage.getItem("vk-shop")); name = sh?.owner || sh?.name || ""; } catch {}
  const who = new URLSearchParams(location.search).get("shop") === "demo" ? t("guptaji") : name;
  const line = t(h < 4 || h >= 17 ? "goodEve" : h < 12 ? "goodMorn" : "goodNoon");
  return who ? `${line}, ${who}` : line;
}

export function createViews({ onScan, onAdd, onEdit, onCustomer, onTab, setup, shop, say, onRemind, onClose, onAsked, onOpen, toast }) {
  let open = null; // nameKey of the customer on screen
  let query = "", group = "ask", band = null, carry = null, span = 7, ahead = 7, all = false, tab = "today";
  let reminder = null; // { key, text, file } last reminder heard
  let scrollBack = 0, side = "all", word = "", shownDays = 14;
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
    const seg = pickOne(t("people"), Object.entries(groups).map(([id, g]) => [id, t("f_" + id), g.length]), band === null ? group : "", (id) => { group = id; band = null; all = false; paint(data); });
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

  // The money this khata saves him, on the first screen: what came back after asking, and what is getting too old.
  function kept(d) {
    const back = cameBack(d.entries, d.meta, addDays(d.today, -30)).reduce((s, r) => s + r.amount, 0);
    const late = d.people.reduce((s, c) => s + (c.balance > 0 ? c.open.filter((r) => daysBetween(r.date, d.today) >= 45).reduce((x, r) => x + r.amount, 0) : 0), 0);
    if (!back && !late) return null;
    return box("p", "kept", back ? el("span", "in m", t("kept", { k: money(back) })) : null, late ? el("span", "late m", t("keptLate", { l: money(late) })) : null);
  }

  const tries = (lines) => box("div", "tries inline", ...lines.map((line) => { const b = button("chip", line, () => say(line)); b.lang = "hi"; return b; }));

  const pages = {
    today(d) {
      if (!d.people.length) return setup();
      const ask = d.ranked.ask;
      return [
        box("section", "tile w-say", el("p", "hello", hello()), box("p", "sum", roll(el("strong"), "due", d.sums.due), el("span", "", `${t("collectT")}, ${t("from", { n: d.sums.owing })}`)), kept(d), el("p", "sub sayhint", t("sayT")), tries(t("tries"))),
        // How old the money is, at a glance: a part of the ring opens whose it is.
        d.sums.due ? W.ring(d.sums.bands, d.sums.due, null, (i) => { carry = i; all = false; onTab("reports"); }) : null,
        ask.length ? W.deck(ask, reason, remind) : null, W.book(d.entries, () => onTab("entries")), W.today(d.sums, onClose),
        W.back(cameBack(d.entries, d.meta, addDays(d.today, -30)), show), W.notes(insights(d.entries, d.people, d.today), show, 3),
      ];
    },
    customers(d) {
      if (!d.people.length) return pages.today(d);
      const add = button("main", t("addEntry"), () => onAdd());
      add.prepend(icon("plus"));
      const every = button("pill", t("allOf"), () => onTab("entries"));
      every.prepend(icon("list"));
      return [box("div", "bar2", add, every), people(d), W.promises(d.people.filter((c) => c.balance > 0), d.today, show), W.scanTile(onScan)];
    },
    reports(d) {
      if (!d.people.length) return pages.today(d);
      return [
        W.coming(expected(d.people, d.today, ahead), ahead, (n) => { ahead = n; paint(data); }, show), W.notes(insights(d.entries, d.people, d.today), show),
        d.sums.due ? W.ring(d.sums.bands, d.sums.due, band, (i) => { band = i; all = false; paint(data); }) : null,
        W.bars(flow(d.entries, d.today, span), span, (n) => { span = n; paint(data); }),
        d.ranked.ask.length ? W.slider(d.ranked.ask, d.sums.due) : null, band !== null ? people(d) : null, tries(t("triesReports")),
      ];
    },
    money: (d) => mine(d),
    // Every entry in the shop's khata, newest day first. Tap one to change or remove it.
    entries(d) {
      if (!d.people.length) return pages.today(d);
      const add = button("main", t("addEntry"), () => onAdd());
      add.prepend(icon("plus"));
      const input = el("input"), days = el("div", "days"), foot = el("div");
      input.type = "search";
      input.placeholder = t("findEntry");
      input.setAttribute("aria-label", t("findEntry"));
      input.value = word;
      const fill = () => {
        const q = word.trim().toLowerCase(), by = new Map();
        for (const e of d.entries) {
          if (side !== "all" && e.direction !== side) continue;
          if (q && !`${e.name} ${e.nameKey} ${e.note || ""} ${e.said || ""}`.toLowerCase().includes(q)) continue;
          (by.get(e.date) || by.set(e.date, []).get(e.date)).push(e);
        }
        const all = [...by].sort((a, b) => (a[0] < b[0] ? 1 : -1));
        days.replaceChildren(...all.slice(0, shownDays).map(([date, list]) => {
          const sum = (k) => list.reduce((s, e) => s + (e.direction === k ? e.amount : 0), 0);
          return box("section", "", box("div", "dayrow", el("h3", "", dayLabel(date, d.today)), el("span", "small m", t("dayTotal", { given: money(sum("credit")), got: money(sum("payment")) }))),
            box("ul", "rows", ...list.sort((a, b) => (a.at < b.at ? 1 : -1)).map((e) => {
              const b = button("row", undefined, () => onEdit(e)), pay = e.direction === "payment";
              b.append(face(e.name), box("span", "who", el("span", "name", e.name), el("span", "why", [t(pay ? "gave" : "took"), e.note].filter(Boolean).join(", "))), rupees(e.amount, "amt" + (pay ? " in" : "")));
              return box("li", "", b);
            })));
        }));
        foot.replaceChildren(all.length ? (all.length > shownDays ? button("pill wide", t("showAll", { n: all.length }), () => { shownDays = 9999; fill(); }) : "") : el("p", "sub", t("noEntry")));
      };
      input.oninput = () => { word = input.value; fill(); };
      fill();
      return [box("div", "bar2", add), tile("w-entries", t("tab_entries"), box("div", "tools2", pickOne(t("sideL"), [["all", t("f_all")], ["credit", t("udhaar")], ["payment", t("jama")]], side, (v) => { side = v; paint(data); }), input), days, foot)];
    },
  };
  const remind = async (c) => { await show(c.key); onRemind(c, data.meta[c.key]?.lang || "hi-IN"); };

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
    if (!c) { open = null; page.replaceChildren(); return; }
    const name = el("h1", "", c.name);
    name.tabIndex = -1;
    const facts = [];
    if (c.balance > 0 && c.promise) facts.push(t(c.promise.date <= d.today ? "why_promise_due" : "why_promised", { d: niceDate(c.promise.date) }));
    if (c.balance > 0 && c.age > 1) facts.push(t("why_old", { n: c.age }));
    const usual = habit(c.list);
    if (usual !== null) facts.push(t("usual", { n: usual }));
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
      const b = button("entry rowb", undefined, () => onEdit(e));
      b.append(el("span", "day", dayLabel(e.date, d.today)), box("span", "who", el("span", "kind", t(pay ? "gave" : "took")), e.said ? el("q", "", e.said) : e.note ? el("span", "why", e.note) : null), rupees(e.amount, "amt" + (pay ? " in" : "")));
      return box("li", "", b);
    }));
    page.replaceChildren(...[
      back,
      tile("w-hero", "", box("div", "line", face(c.name), name, (() => { const b = button("pill editc", t("editBtn"), () => onCustomer(c)); b.prepend(icon("pen")); return b; })()), box("p", "sum", roll(el("strong"), "p:" + c.key, Math.abs(c.balance)), el("span", "", t(c.balance > 0 ? "collectT" : c.balance < 0 ? "extra" : "paidUp"))),
        facts.length ? el("p", "sub", facts.join(". ")) : null, c.promise?.said ? el("q", "", c.promise.said) : null),
      adviceTile(c, d), c.balance > 0 ? remindTile(c, d.meta[c.key] || {}, d.today) : null, W.line(running(c.list), d.today), tries(t("triesOne")),
      tile("w-log", t("khata"), box("div", "acts2 left", (() => { const b = button("main", t("addEntry"), () => onAdd(c)); b.prepend(icon("plus")); return b; })(), copy, see), history),
    ].filter(Boolean));
  }

  // The same rule the voice answer uses, always on view before the next udhaar.
  function adviceTile(c, d) {
    const a = advise(c.list, d.meta, d.today, c.key, 0), ok = a.verdict === "give";
    const v = { name: c.name, room: money(a.room), due: money(a.balance), back: money(a.back), n: a.days };
    const w = tile("w-advice" + (ok ? " ok" : ""), t("advT"), el("p", "verdict", t(ok ? "adv_give" : "adv_collect", v)), el("p", "sub", t(ok ? "adv_back" : "adv_" + a.why, v)));
    w.querySelector(".verdict").prepend(icon(ok ? "check" : "wait"));
    return w;
  }

  function mine(d) {
    if (!d.mine.length) return [box("section", "tile w-empty", el("h1", "", t("mineEmptyT")), el("p", "sub", t("mineEmptyB"))), tries(t("triesMine"))];
    const m = monthOf(d.mine, d.today), owed = friends(d.mine);
    const limit = Number(localStorage.getItem(LIMIT_KEY)) || Math.max(1000, Math.ceil((m.spent * 1.25) / 500) * 500);
    const facts = [t("spentToday", { amt: money(m.today) })];
    if (m.byMonthEnd !== null && m.daysLeft > 0) facts.push(t("pace", { amt: money(m.byMonthEnd) }));
    if (m.left > m.spent) facts.push(t("leftHand", { left: money(m.left) }));
    return [
      W.budget(m.spent, limit, Boolean(localStorage.getItem(LIMIT_KEY)), (v) => { localStorage.setItem(LIMIT_KEY, v); refresh(); }),
      W.heat(m.rows, consumed, d.today), tries(t("triesMine")),
      tile("w-facts", t("spentT", { month: monthName(d.today) }), ...facts.map((f) => el("p", "m", f))),
      owed.length ? tile("w-friends", t("friendsT"), box("ul", "rows", ...owed.map((f) => box("li", "entry", face(f.name), box("span", "who", el("span", "name", f.name), el("span", "why", t(f.owes > 0 ? "owesYou" : "youOwe"))), rupees(f.owes, "amt"))))) : null,
      m.cats.length ? W.where(m.cats) : null,
      tile("w-log", t("entriesT"), box("ul", "rows log", ...m.rows.slice(0, 40).map((e) =>
        box("li", "entry" + (isBack(e) ? " pay" : ""), el("span", "day", dayLabel(e.date, d.today)),
          box("span", "who", el("span", "kind", isBack(e) ? t("gaveBack", { name: e.split.with }) : e.item),
            el("span", "why m", e.split && !isBack(e) ? `${e.split.with}. ${t("yourShare", { amt: money(consumed(e)) })}` : t("cats")[e.category] || t("cats").other)),
          rupees(e.amount, "amt" + (isBack(e) ? " in" : "")))))),
    ];
  }

  let painting = Promise.resolve();
  // Only the page on screen is built.
  function paint(d) {
    paintPerson(d);
    for (const id of ["today", "customers", "entries", "reports", "money", "settings"]) $(id).hidden = Boolean(open) || id !== tab;
    if (open || tab === "settings") return;
    const page = $(tab);
    page.style.minHeight = page.offsetHeight + "px"; // no jump while the widgets are rebuilt
    page.replaceChildren(...pages[tab](d).filter(Boolean));
    page.style.minHeight = "";
  }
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
    refresh, show, facts: load, open: () => open, tab: () => tab,
    async go(next) {
      const swap = () => { tab = next; open = null; band = carry; carry = null; if (data) paint(data); scrollTo(0, 0); };
      if (open) onOpen("");
      if (data && document.startViewTransition && !calm.matches) await document.startViewTransition(swap).updateCallbackDone;
      else swap();
      return refresh();
    },
    point: (cls) => { const n = document.querySelector(cls); n?.scrollIntoView({ block: "center" }); n?.classList.add("look"); setTimeout(() => n?.classList.remove("look"), 2600); },
    // On a laptop the customer just spoken about opens beside the conversation; on a phone the page stays put.
    spokeOf: (key) => (WIDE.matches && key && key !== open ? show(key) : refresh()),
    heardReminder: async (key, text, file) => {
      reminder = { key, text, file };
      await refresh();
      $("person").querySelector(".remind")?.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
    },
  };
}
