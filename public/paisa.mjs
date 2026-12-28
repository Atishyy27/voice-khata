// The "my money" book. The rules come from Paisa, my own money tracker: what you spent is not what left your hand.
// Dinner is 1200 and half is Rahul's: 1200 left your hand, you spent 600, and Rahul owes you 600.
export const isBack = (e) => e.category === "wapas"; // money a friend returned: clears a debt, never counts as spending
export const consumed = (e) => (isBack(e) ? 0 : e.split ? e.split.myShare : e.amount);
export const cashOut = (e) => (isBack(e) ? -e.amount : e.amount);
export const personKey = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

// Debts are per person and never cancel each other out: Arjun's money cannot pay for Rohit.
export function friends(expenses) {
  const map = new Map();
  for (const e of expenses) {
    const who = e.split?.with;
    if (!who) continue;
    const key = personKey(who);
    const f = map.get(key) || { key, name: who, owes: 0, last: "" };
    f.owes += isBack(e) ? -e.amount : e.amount - e.split.myShare;
    if (e.date > f.last) f.last = e.date;
    map.set(key, f);
  }
  return [...map.values()].filter((f) => f.owes !== 0).sort((a, b) => b.owes - a.owes);
}

const DAY = 86400000;
export function monthOf(expenses, today) {
  const month = today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = Number(today.slice(8, 10));
  const rows = expenses.filter((e) => e.date.startsWith(month) && e.date <= today);
  const spent = rows.reduce((s, e) => s + consumed(e), 0);
  const left = rows.reduce((s, e) => s + cashOut(e), 0);
  const todaySpent = rows.filter((e) => e.date === today).reduce((s, e) => s + consumed(e), 0);
  const cats = new Map();
  for (const e of rows) if (consumed(e)) cats.set(e.category, (cats.get(e.category) || 0) + consumed(e));
  // A guess from fewer than 5 days with spending would be noise, so none is given.
  const spentDays = new Set(rows.filter((e) => consumed(e)).map((e) => e.date)).size;
  const from = new Date(Date.parse(today + "T00:00:00Z") - 6 * DAY).toISOString().slice(0, 10);
  const week = expenses.filter((e) => e.date >= from && e.date <= today).reduce((s, e) => s + consumed(e), 0);
  return {
    spent, left, today: todaySpent, perDay: Math.round(week / 7), daysLeft: days - day,
    byMonthEnd: spentDays >= 5 ? Math.round(spent + (week / 7) * (days - day)) : null,
    cats: [...cats].sort((a, b) => b[1] - a[1]).map(([key, amount]) => ({ key, amount })),
    rows: rows.sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1)),
  };
}
