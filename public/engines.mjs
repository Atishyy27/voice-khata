// Engines carried over from Paisa, my own money tracker, onto a shop's khata. Its two rules hold here too: every line is
// arithmetic over real rows, and when there is too little to go on, nothing is said.
import { addDays, daysBetween } from "./book.mjs";

const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// How many days each udhaar took to be cleared, oldest paid first.
export function clearedIn(list) {
  const rows = [...list].sort((a, b) => (a.date + a.at < b.date + b.at ? -1 : 1));
  const open = rows.filter((e) => e.direction !== "payment").map((e) => ({ date: e.date, left: e.amount }));
  const out = [];
  let i = 0;
  for (const p of rows) {
    if (p.direction !== "payment") continue;
    let money = p.amount;
    while (money > 0 && i < open.length) {
      const used = Math.min(money, open[i].left);
      open[i].left -= used;
      money -= used;
      if (open[i].left === 0) out.push(Math.max(0, daysBetween(open[i++].date, p.date)));
    }
  }
  return out;
}

// "Usually pays in 9 days". Two cleared udhaars are the least that make a habit.
export function habit(list) {
  const d = clearedIn(list);
  return d.length >= 2 ? Math.round(median(d)) : null;
}

const running = (c, today) => (c.balance > 0 && c.open.length ? daysBetween(c.open[0].date, today) : 0);

// Money likely to come in: a promise with a day, or a customer who will reach the usual day by then.
export function expected(people, today, days) {
  const until = addDays(today, days), rows = [];
  for (const c of people) {
    if (c.balance <= 0) continue;
    const h = habit(c.list);
    if (c.promise && c.promise.date >= today && c.promise.date <= until) rows.push({ key: c.key, name: c.name, amount: c.balance, by: c.promise.date, why: "promise" });
    else if (!c.promise && h !== null) {
      const by = addDays(c.open[0].date, h);
      if (by >= today && by <= until) rows.push({ key: c.key, name: c.name, amount: c.balance, by, why: "habit", usual: h });
    }
  }
  rows.sort((a, b) => (a.by < b.by ? -1 : a.by > b.by ? 1 : b.amount - a.amount));
  return { total: rows.reduce((s, r) => s + r.amount, 0), rows };
}

const sumOf = (entries, from, to, pay) => entries.reduce((s, e) => s + ((e.direction === "payment") === pay && e.date >= from && e.date <= to ? e.amount : 0), 0);

// What changed, biggest rupees at stake first. Each line names its numbers so it can be checked in the khata.
export function insights(entries, people, today) {
  const out = [], owing = people.filter((c) => c.balance > 0), due = owing.reduce((s, c) => s + c.balance, 0);
  if (!due) return out;
  for (const c of owing) {
    const h = habit(c.list), age = running(c, today);
    if (h !== null && age > Math.max(h * 1.5, h + 7)) out.push({ id: "slow", key: c.key, at: c.balance * 1.5, name: c.name, usual: h, age, amount: c.balance });
  }
  const top = [...owing].sort((a, b) => b.balance - a.balance).slice(0, 3), held = top.reduce((s, c) => s + c.balance, 0);
  if (owing.length >= 6 && held / due >= 0.3) out.push({ id: "few", at: held, names: top.map((c) => c.name).join(", "), share: Math.round((held / due) * 100), amount: held });
  const old = owing.filter((c) => running(c, today) >= 45);
  if (old.length) out.push({ id: "stuck", at: old.reduce((s, c) => s + c.balance, 0), n: old.length, amount: old.reduce((s, c) => s + c.balance, 0) });
  const first = entries.reduce((m, e) => (e.date < m ? e.date : m), today), a = addDays(today, -29);
  const given = sumOf(entries, a, today, false), got = sumOf(entries, a, today, true);
  if (given - got > 0) out.push({ id: "gap", at: given - got, given, got, amount: given - got });
  if (daysBetween(first, today) >= 50) {
    const before = sumOf(entries, addDays(today, -59), addDays(today, -30), true);
    if (before > 0 && Math.abs(got - before) / before >= 0.15) out.push({ id: got > before ? "up" : "down", at: Math.abs(got - before), got, before, share: Math.round((Math.abs(got - before) / before) * 100) });
  }
  return out.sort((x, y) => y.at - x.at);
}
