import { describe, expect, it } from "vitest";
import { advise, mostPaidBack, reach } from "./book";
import { ADVICE_LANGS, COLLECT_LANGS } from "./collect-replies";
import { applyIntent } from "./ledger";
import { say } from "./replies";
import { crossCheckKharcha, inOrder } from "./session";
import { asksToGive, asQuestion } from "./spoken";
import type { Entry } from "./types";

const TODAY = "2026-12-28";
let n = 0;
const e = (name: string, amount: number, direction: Entry["direction"], date: string): Entry => ({ id: "a" + ++n, name, nameKey: name.toLowerCase(), amount, direction, date, at: date + "T10:00:00Z" });
const book = [
  e("Good", 900, "credit", "2026-11-20"), e("Good", 500, "payment", "2026-12-01"), e("Good", 400, "payment", "2026-12-20"), e("Good", 300, "credit", "2026-12-25"),
  e("Old", 700, "credit", "2026-11-01"), e("Old", 100, "payment", "2026-12-20"), e("Never", 250, "credit", "2026-12-20"),
  e("Late", 400, "credit", "2026-12-10"), e("Late", 200, "payment", "2026-12-12"), e("Full", 200, "payment", "2026-12-01"), e("Full", 600, "credit", "2026-11-28"),
];
const meta = { late: { promise: { date: "2026-12-26", on: "2026-12-20" } } };
const ctx = { today: TODAY, now: TODAY + "T10:00:00Z", newId: () => "x" + ++n, meta };

describe("should I give this on udhaar?", () => {
  it("allows up to the most paid back in 30 days, less what is due", () => {
    expect(mostPaidBack(book.filter((x) => x.name === "Good"))).toBe(900);
    expect(advise(book, meta, TODAY, "good", 500)).toMatchObject({ verdict: "give", room: 600, balance: 300 });
    expect(advise(book, meta, TODAY, "good", 600).verdict).toBe("give");
    expect(advise(book, meta, TODAY, "good", 610)).toMatchObject({ verdict: "less", room: 600 });
  });
  it("payments more than 30 days apart are not one month", () => {
    expect(mostPaidBack([e("A", 100, "payment", "2026-11-01"), e("A", 100, "payment", "2026-12-01")])).toBe(100);
    expect(mostPaidBack([e("A", 100, "payment", "2026-11-02"), e("A", 100, "payment", "2026-12-01")])).toBe(200);
  });
  it("says collect first, with the reason", () => {
    for (const [k, why] of [["old", "old"], ["never", "never"], ["late", "late"], ["full", "full"]]) expect(advise(book, meta, TODAY, k, 100), k).toMatchObject({ verdict: "collect", why });
    expect(advise(book, meta, TODAY, "nobody", 100).verdict).toBe("new");
  });
  it("a question never writes, whatever the model called it", () => {
    for (const t of ["Mohan ko 500 udhaar doon?", "मोहन को पाँच सौ का उधार दूँ?", "मोहन को 500 उधार दूं या नहीं", "should I give Mohan 500 on credit", "Mohan ko udhaar dena chahiye kya", "mohan ko 500 de du kya"]) {
      expect(asksToGive(t), t).toBe(true);
      const q = asQuestion(book, { kind: "add", entries: [{ name: "Good", nameKey: "good", amount: 500, direction: "credit", dayOffset: 0 }] }, t);
      expect(q.kind, t).toBe("query_give");
      expect(applyIntent({ entries: book, lastIds: [] }, q, ctx).ops).toEqual([]);
    }
    for (const t of ["Mohan ka 500 udhaar likho", "मोहन को 500 उधार दिया", "मोहन को याद दिला दूँ", "Sita do sau de gayi", "मोहन 500 दूध ले गया"]) expect(asksToGive(t), t).toBe(false);
  });
});

describe("I need this much", () => {
  it("picks the fewest people who reach it and says when it cannot", () => {
    const r = reach(book, meta, TODAY, 600);
    expect(r.total).toBeGreaterThanOrEqual(600);
    expect(r.pick.length).toBe(1);
    expect(reach(book, meta, TODAY, 99999).short).toBeGreaterThan(0);
    expect(asQuestion(book, { kind: "other" }, "kal 5000 chahiye kisse maangu")).toEqual({ kind: "query_need", amount: 5000 });
    expect(applyIntent({ entries: book, lastIds: [] }, { kind: "query_need", amount: 600 }, ctx).ops).toEqual([]);
  });
});

it("every language has every line, with no hole left in it", () => {
  expect(ADVICE_LANGS).toEqual(COLLECT_LANGS);
  for (const l of ADVICE_LANGS) {
    for (const k of ["good", "old", "never", "late", "full", "nobody"]) for (const a of [0, 100, 5000]) expect(say({ key: "advice", name: "Mohan", amount: a, ...advise(book, meta, TODAY, k, a) }, l)).not.toMatch(/[{}]|undefined|NaN/);
    expect(say({ key: "need", amount: 500, total: 300, short: 200, items: [{ name: "A", amount: 300 }] }, l)).toMatch(/300/);
  }
});

it("each thing in a list keeps its own amount", () => {
  const text = "chai 20, auto 50 aur sabzi dhai sau";
  expect(inOrder([20, 250, 250], text)).toEqual([20, 50, 250]);
  expect(inOrder([20, 50, 250], text)).toEqual([20, 50, 250]);
  expect(inOrder([250, 50, 20], text)).toEqual([250, 50, 20]); // right amounts in another order are the model's to place
  expect(inOrder([20, 70], text)).toEqual([20, 70]);
  const items = [["chai", 20], ["auto", 250], ["sabzi", 250]].map(([item, amount]) => ({ item: String(item), amount: Number(amount), category: "other", dayOffset: 0 }));
  expect(crossCheckKharcha({ kind: "add", items }, text).items?.map((i) => i.amount)).toEqual([20, 50, 250]);
});

it("what it can do is said in every language, not in Hindi", async () => {
  const { canLine } = await import("./collect-replies");
  const all = COLLECT_LANGS.map(canLine);
  expect(new Set(all).size).toBe(COLLECT_LANGS.length);
});
