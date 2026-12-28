// Generated from public/book.mjs by scripts/sync-book.mjs. Do not edit.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validUpi = exports.CAME_BACK_DAYS = exports.OLD_DAYS = exports.addDays = exports.daysBetween = exports.AGE_BANDS = exports.ASK_AGAIN_DAYS = exports.ASK_AFTER_DAYS = void 0;
exports.unpaid = unpaid;
exports.customersOf = customersOf;
exports.mostPaidBack = mostPaidBack;
exports.advise = advise;
exports.reach = reach;
exports.collect = collect;
exports.totals = totals;
exports.flow = flow;
exports.cameBack = cameBack;
exports.running = running;
exports.promiseDate = promiseDate;
exports.lastWeekday = lastWeekday;
exports.statementOf = statementOf;
exports.packStatement = packStatement;
exports.readStatement = readStatement;
exports.toCsv = toCsv;
exports.readBackup = readBackup;
// The money rules, used by the page and by the voice server, so the screen and the spoken answer never disagree.
exports.ASK_AFTER_DAYS = 15; // udhaar younger than this is left alone
exports.ASK_AGAIN_DAYS = 3; // nobody is reminded twice within this many days
exports.AGE_BANDS = [15, 30, 60];
const DAY = 86400000;
const daysBetween = (from, to) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / DAY);
exports.daysBetween = daysBetween;
const addDays = (date, n) => new Date(Date.parse(date + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
exports.addDays = addDays;
// Payments clear the oldest udhaar first. What is left is the unpaid part of each entry.
function unpaid(list) {
    const rows = list.filter((e) => e.direction !== "payment").sort((a, b) => (a.date + a.at < b.date + b.at ? -1 : 1));
    let paid = list.reduce((s, e) => s + (e.direction === "payment" ? e.amount : 0), 0);
    const out = [];
    for (const e of rows) {
        const used = Math.min(paid, e.amount);
        paid -= used;
        if (e.amount > used)
            out.push({ date: e.date, amount: e.amount - used });
    }
    return out;
}
// meta[nameKey] = { asked?: "YYYY-MM-DD", promise?: { date, on, said } }
function customersOf(entries, meta, today) {
    const map = new Map();
    for (const e of entries) {
        if (e.book === "kharcha")
            continue;
        let c = map.get(e.nameKey);
        if (!c)
            map.set(e.nameKey, (c = { key: e.nameKey, name: e.name, balance: 0, list: [], last: "" }));
        c.balance += e.direction === "payment" ? -e.amount : e.amount;
        c.list.push(e);
        if (e.at >= c.last) {
            c.last = e.at;
            c.name = e.name;
        }
    }
    for (const c of map.values()) {
        const m = (meta && meta[c.key]) || {};
        const open = c.balance > 0 ? unpaid(c.list) : [];
        c.open = open;
        c.age = open.length ? Math.max(0, (0, exports.daysBetween)(open[0].date, today)) : 0;
        c.weight = open.reduce((s, r) => s + r.amount * Math.max(1, (0, exports.daysBetween)(r.date, today)), 0);
        c.asked = m.asked;
        // A payment on or after the day of the promise settles it.
        const p = m.promise;
        c.promise = p && c.balance > 0 && !c.list.some((e) => e.direction === "payment" && e.date >= p.on) ? p : undefined;
    }
    return [...map.values()];
}
// "Should I give him this on udhaar?" Four rules, in this order, all from his own rows. The model never decides.
// 1 no khata yet: start small. 2 a promised day went by unpaid, or 3 the oldest udhaar is 45 days old, or he has never paid: collect first.
// 4 otherwise up to the most he has ever paid back within 30 days, less what he owes now.
exports.OLD_DAYS = 45;
function mostPaidBack(list, days = 30) {
    const pays = list.filter((e) => e.direction === "payment");
    return Math.max(0, ...pays.map((p) => pays.reduce((s, q) => s + (q.date <= p.date && (0, exports.daysBetween)(q.date, p.date) < days ? q.amount : 0), 0)));
}
function advise(entries, meta, today, key, amount) {
    const c = customersOf(entries, meta, today).find((x) => x.key === key);
    if (!c)
        return { verdict: "new", balance: 0, days: 0, back: 0, room: 0 };
    const back = mostPaidBack(c.list), balance = Math.max(0, c.balance), base = { balance, days: c.age, back, room: 0 };
    if (balance > 0 && c.promise && c.promise.date < today)
        return { ...base, verdict: "collect", why: "late" };
    if (balance > 0 && c.age >= exports.OLD_DAYS)
        return { ...base, verdict: "collect", why: "old" };
    if (!back)
        return { ...base, verdict: "collect", why: "never" };
    const room = Math.max(0, Math.floor((back - c.balance) / 10) * 10);
    if (!room)
        return { ...base, verdict: "collect", why: "full" };
    return { ...base, room, verdict: !amount || amount <= room ? "give" : "less" };
}
// "I need 5,000 tomorrow, whom do I ask?" The fewest people whose dues reach it; nobody asked lately or with a later promise.
function reach(entries, meta, today, need) {
    const { ask, rest } = collect(entries, meta, today);
    const pick = [];
    let total = 0;
    for (const c of [...[...ask].sort((a, b) => b.balance - a.balance), ...rest]) {
        if (total >= need)
            break;
        pick.push(c);
        total += c.balance;
    }
    for (const c of [...pick].reverse())
        if (total - c.balance >= need) {
            pick.splice(pick.indexOf(c), 1);
            total -= c.balance;
        }
    return { pick, total, short: Math.max(0, need - total) };
}
// Whom to ask today, and why. ask = now, wait = asked lately or promised a later day, rest = too early.
function collect(entries, meta, today) {
    const ask = [], wait = [], rest = [];
    for (const c of customersOf(entries, meta, today)) {
        if (c.balance <= 0)
            continue;
        const late = c.promise ? (0, exports.daysBetween)(c.promise.date, today) : null;
        const askedAgo = c.asked ? (0, exports.daysBetween)(c.asked, today) : null;
        if (askedAgo !== null && askedAgo < exports.ASK_AGAIN_DAYS)
            wait.push({ ...c, why: "asked", days: askedAgo });
        else if (late !== null && late < 0)
            wait.push({ ...c, why: "promised", days: -late });
        else if (late !== null)
            ask.push({ ...c, why: "promise_due", days: late });
        else if (c.age >= exports.ASK_AFTER_DAYS)
            ask.push({ ...c, why: "old", days: c.age });
        else
            rest.push({ ...c, why: "early", days: c.age });
    }
    const heavy = (a, b) => b.weight - a.weight || (a.key < b.key ? -1 : 1);
    ask.sort((a, b) => (b.why === "promise_due") - (a.why === "promise_due") || heavy(a, b));
    wait.sort((a, b) => a.days - b.days || heavy(a, b));
    rest.sort((a, b) => b.balance - a.balance || heavy(a, b));
    return { ask, wait, rest };
}
function totals(entries, meta, today) {
    const all = customersOf(entries, meta, today);
    const month = today.slice(0, 7);
    const t = { due: 0, owing: 0, given: 0, got: 0, givenCount: 0, gotCount: 0, monthGot: 0, bands: exports.AGE_BANDS.concat(Infinity).map(() => 0) };
    for (const c of all) {
        if (c.balance <= 0)
            continue;
        t.due += c.balance;
        t.owing++;
        for (const r of c.open) {
            const age = (0, exports.daysBetween)(r.date, today);
            t.bands[exports.AGE_BANDS.concat(Infinity).findIndex((max) => age < max)] += r.amount;
        }
    }
    for (const e of entries) {
        if (e.book === "kharcha")
            continue;
        const pay = e.direction === "payment";
        if (pay && e.date.startsWith(month))
            t.monthGot += e.amount;
        if (e.date !== today)
            continue;
        if (pay) {
            t.got += e.amount;
            t.gotCount++;
        }
        else {
            t.given += e.amount;
            t.givenCount++;
        }
    }
    return t;
}
// What went out and what came back, day by day, oldest first.
function flow(entries, today, days) {
    const out = Array.from({ length: days }, (_, i) => ({ date: (0, exports.addDays)(today, i - days + 1), given: 0, got: 0 }));
    for (const e of entries) {
        if (e.book === "kharcha")
            continue;
        const d = out[days - 1 - (0, exports.daysBetween)(e.date, today)];
        if (d)
            d[e.direction === "payment" ? "got" : "given"] += e.amount;
    }
    return out;
}
// Money that came back within a week of asking. Each payment is counted once.
exports.CAME_BACK_DAYS = 7;
function cameBack(entries, meta, from) {
    const out = [];
    for (const e of entries) {
        if (e.book === "kharcha" || e.direction !== "payment" || e.date < from)
            continue;
        const m = (meta && meta[e.nameKey]) || {};
        const asks = [...(m.asks || []), ...(m.asked ? [m.asked] : [])].filter((d) => d <= e.date && (0, exports.daysBetween)(d, e.date) <= exports.CAME_BACK_DAYS).sort();
        if (asks.length)
            out.push({ key: e.nameKey, name: e.name, amount: e.amount, asked: asks[asks.length - 1], paid: e.date });
    }
    return out.sort((a, b) => (a.paid < b.paid ? 1 : -1));
}
// The balance after each entry, for a customer's line.
function running(list) {
    let sum = 0;
    return [...list].sort((a, b) => (a.date + a.at < b.date + b.at ? -1 : 1)).map((e) => ({ date: e.date, balance: (sum += e.direction === "payment" ? -e.amount : e.amount) }));
}
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
// "शुक्रवार को" is the next Friday; said on a Friday it means a week later.
function promiseDate(today, due) {
    const at = DAYS.indexOf(String(due?.weekday ?? "").slice(0, 3).toLowerCase());
    if (at >= 0)
        return (0, exports.addDays)(today, (at - new Date(today + "T00:00:00Z").getUTCDay() + 7) % 7 || 7);
    // "agle mahine ki 5 tareekh": day 5, one month on. A day already gone this month means the next one.
    const dom = Number(due?.dayOfMonth);
    if (dom >= 1 && dom <= 31) {
        const [y, m, d] = today.split("-").map(Number);
        const ahead = Number(due.months) > 0 ? Math.min(3, Math.round(Number(due.months))) : dom < d ? 1 : 0;
        const last = new Date(Date.UTC(y, m + ahead, 0)).getUTCDate();
        return new Date(Date.UTC(y, m - 1 + ahead, Math.min(dom, last))).toISOString().slice(0, 10);
    }
    const n = Math.round(Number(due?.inDays));
    return due?.inDays != null && n >= 0 && n <= 120 ? (0, exports.addDays)(today, n) : null;
}
// "pichle somvar": the last Monday before today.
function lastWeekday(today, weekday) {
    const at = DAYS.indexOf(String(weekday ?? "").slice(0, 3).toLowerCase());
    return at < 0 ? null : (0, exports.addDays)(today, -((new Date(today + "T00:00:00Z").getUTCDay() - at + 7) % 7 || 7));
}
const validUpi = (s) => /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}$/.test(String(s || ""));
exports.validUpi = validUpi;
// A statement travels inside the link itself, after the #, which browsers never send to a server.
const MAX_ROWS = 25;
const WITH_WORDS = 8; // the newest rows also carry the words that made them
function statementOf(c, shop, today) {
    const rows = [...c.list].sort((a, b) => (a.date + a.at < b.date + b.at ? -1 : 1)).map((e) => [e.date, e.direction === "payment" ? -e.amount : e.amount, ...(e.said ? [e.said.slice(0, 60)] : [])]);
    const before = rows.slice(0, -MAX_ROWS).reduce((s, r) => s + r[1], 0);
    return { v: 1, shop: shop.name || "", upi: (0, exports.validUpi)(shop.upi) ? shop.upi : "", demo: shop.demo ? 1 : 0, name: c.name, on: today, before, rows: rows.slice(-MAX_ROWS).map((r, i, all) => (i < all.length - WITH_WORDS ? r.slice(0, 2) : r)) };
}
function packStatement(s) {
    const bytes = new TextEncoder().encode(JSON.stringify(s));
    return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function readStatement(text) {
    try {
        const bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
        const s = JSON.parse(new TextDecoder().decode(bytes));
        const day = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
        if (s.v !== 1 || typeof s.name !== "string" || typeof s.shop !== "string" || !day(s.on) || !Number.isInteger(s.before))
            return null;
        if (!Array.isArray(s.rows) || s.rows.length > MAX_ROWS || !s.rows.every((r) => Array.isArray(r) && day(r[0]) && Number.isInteger(r[1]) && (r[2] === undefined || (typeof r[2] === "string" && r[2].length <= 80))))
            return null;
        return { ...s, upi: (0, exports.validUpi)(s.upi) ? s.upi : "", balance: s.rows.reduce((sum, r) => sum + r[1], s.before) };
    }
    catch {
        return null;
    }
}
function toCsv(entries) {
    // A leading = + - @ would run as a formula in a spreadsheet.
    const cell = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const rows = entries.filter((e) => e.book !== "kharcha").sort((a, b) => (a.date + a.at < b.date + b.at ? -1 : 1));
    return ["Date,Customer,Udhaar,Jama,Note,Words spoken"].concat(rows.map((e) => [e.date, cell(e.name), e.direction === "payment" ? "" : e.amount, e.direction === "payment" ? e.amount : "", cell(e.note), cell(e.said)].join(","))).join("\r\n");
}
function readBackup(text) {
    try {
        const b = JSON.parse(text);
        const day = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
        const has = (e, keys) => keys.every((k) => typeof e[k] === "string" && e[k]);
        const ok = (e) => e && has(e, ["id", "at"]) && day(e.date) && Number.isInteger(e.amount) && e.amount > 0 &&
            (e.book === "kharcha" ? has(e, ["item", "category"]) : has(e, ["name", "nameKey"]) && (e.direction === "credit" || e.direction === "payment"));
        if (b.app !== "voice-khata" || !Array.isArray(b.entries) || !b.entries.every(ok))
            return null;
        return { entries: b.entries, meta: (Array.isArray(b.meta) ? b.meta : []).filter((m) => m && typeof m.nameKey === "string") };
    }
    catch {
        return null;
    }
}
