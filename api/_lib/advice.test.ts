import { describe, expect, it } from "vitest";
import { advise, mostPaidBack, reach } from "./book";
import { ADVICE_LANGS, COLLECT_LANGS } from "./collect-replies";
import { applyIntent } from "./ledger";
import { say } from "./replies";
import { crossCheckKharcha, inOrder } from "./session";
import { asksToGive, asQuestion, changedHisMind } from "./spoken";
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

describe("he corrects himself in one breath", () => {
  const en = (name: string, amount: number) => ({ name, nameKey: name.toLowerCase(), amount, direction: "credit" as const, dayOffset: 0 });
  const got = (text: string, ...es: ReturnType<typeof en>[]) => changedHisMind({ kind: "add", entries: es }, text).entries?.map((x) => `${x.nameKey} ${x.amount}`);
  it("only the last amount counts, and no is nobody's name", () => {
    expect(got("મોહનના પાંચસો, ના ના, ચારસો લખો", en("Mohan", 500), en("Nana", 400))).toEqual(["mohan 400"]);
    expect(got("Mohan ka 500 na na 400 likho", en("Mohan", 500), en("Mohan", 400))).toEqual(["mohan 400"]);
    expect(got("मोहन का पाँच सौ, नहीं, चार सौ लिखो", en("Mohan", 500))).toEqual(["mohan 400"]);
    expect(got("Mohan 500 rupaye nahi 400 likho", en("Mohan", 500))).toEqual(["mohan 400"]);
    expect(got("Mohan 500, sorry, Sita 400", en("Mohan", 500), en("Sita", 400))).toEqual(["sita 400"]);
  });
  it("a list with a no in it stays a list, and Nana can be a customer", () => {
    expect(got("Mohan ko 500 diye, Raju ko nahi diya, Sita 400", en("Mohan", 500), en("Sita", 400))).toEqual(["mohan 500", "sita 400"]);
    expect(got("Nana ka 400 udhaar likho", en("Nana", 400))).toEqual(["nana 400"]);
    expect(got("Mohan 500 aur Nana 400", en("Mohan", 500), en("Nana", 400))).toEqual(["mohan 500", "nana 400"]);
  });
});

it("a change of mind never moves an old entry, and never adds the two", () => {
  const old = [e("Mohan Verma", 200, "credit", "2026-12-10")];
  const add = (r: ReturnType<typeof changedHisMind>) => [r.kind, ...(r.entries ?? []).map((x) => `${x.nameKey} ${x.amount}`)];
  const fix = { kind: "correct" as const, of: { nameKey: "mohan", amount: 500 }, fix: { amount: 400 } };
  expect(add(changedHisMind(fix, "મોહનના પાંચસો, ના ના, ચારસો લખો", old))).toEqual(["add", "mohan 400"]);
  expect(add(changedHisMind(fix, "Mohan ka 500, na na, 400 likho", old))).toEqual(["add", "mohan 400"]);
  expect(changedHisMind({ kind: "correct", of: { nameKey: "mohan", amount: 200 }, fix: { amount: 20 } }, "Mohan ka 200 nahi 20 tha", old).kind).toBe("correct");
  expect(changedHisMind({ kind: "correct", fix: { amount: 430 } }, "nahi 430", old).kind).toBe("correct");
  const both = { kind: "add" as const, entries: [{ name: "Mohan", nameKey: "mohan", amount: 0, calc: "500+400", direction: "credit" as const, dayOffset: 0 }] };
  expect(add(changedHisMind(both, "મોહનના પાંચસો નાના ચારસો લખો", old))).toEqual(["add", "mohan 400"]);
});

it("when it kept the amount he took back, it asks instead of writing", () => {
  const kept = { kind: "add" as const, entries: [{ name: "Mohan", nameKey: "mohan", amount: 500, direction: "credit" as const, dayOffset: 0 }] };
  const text = "ಮೋಹನ್‌ಗೆ ಐನೂರು, ಅಲ್ಲ ಅಲ್ಲ, ನಾನೂರು ಸಾಲ ಬರೆಯಿರಿ", old = [e("Mohan Verma", 200, "credit", "2026-12-10")];
  const r = applyIntent({ entries: old, lastIds: [] }, changedHisMind(kept, text, old), ctx);
  expect(r.ops).toEqual([]);
  expect(r.reply.key).toBe("ask_amount");
  expect(changedHisMind({ ...kept, entries: [{ ...kept.entries[0], amount: 400 }] }, text, old).entries?.[0].amount).toBe(400);
});

it("telling is not asking", () => {
  const q = { kind: "query_give" as const, name: "Good", nameKey: "good", amount: 100 };
  expect(asQuestion(book, q, "Good ko 100 diye maine udhaar").kind).toBe("add");
  expect(asQuestion(book, q, "Good ko 100 udhaar dena theek rahega kya").kind).toBe("query_give");
});
