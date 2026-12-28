import { describe, expect, it } from "vitest";
import { consumed, friends, monthOf } from "./paisa";
import { applyKharcha } from "./kharcha";
import { toKharchaIntent } from "./parse";
import { say } from "./replies";
import type { Expense } from "./types";

let n = 0;
const x = (item: string, amount: number, date: string, split?: Expense["split"], category = "khana"): Expense =>
  ({ id: `x${n++}`, book: "kharcha", item, category, amount, date, at: `${date}T05:00:00Z`, ...(split ? { split } : {}) });
const today = "2026-12-28";
const ctx = { today, now: today + "T10:00:00Z", newId: () => `n${n++}` };
const dinner = x("dinner", 1200, "2026-12-20", { with: "Rahul", myShare: 600 });

describe("my money, on Paisa's rules", () => {
  it("counts only your share as spent, though the whole bill left your hand", () => {
    const m = monthOf([dinner], today);
    expect([m.spent, m.left, consumed(dinner)]).toEqual([600, 1200, 600]);
  });
  it("never nets one friend against another", () => {
    const list = [dinner, x("wapas", 900, "2026-12-22", { with: "Amit", myShare: 0 }, "wapas")];
    expect(friends(list).map((f) => [f.name, f.owes])).toEqual([["Rahul", 600], ["Amit", -900]]);
  });
  it("clears the debt when the friend pays back, without touching spending", () => {
    const intent = toKharchaIntent({ kind: "settle", items: [{ item: "wapas", amount: 400, split: { with: "rahul", myShare: 0 } }] });
    const r = applyKharcha({ expenses: [dinner], lastIds: [] }, intent, ctx);
    expect(r.reply).toEqual({ key: "kh_settled", name: "Rahul", amount: 400, owes: 200 });
    expect(monthOf(r.state.expenses, today)).toMatchObject({ spent: 600, left: 800 });
    expect(say(r.reply, "en-IN")).toBe("Rahul gave back ₹400. ₹200 still to come.");
    expect(say(applyKharcha(r.state, { kind: "query_owed" }, ctx).reply, "en-IN")).toBe("Rahul owes you ₹200.");
  });
  it("gives no month-end guess from too few days", () => {
    expect(monthOf([dinner], today).byMonthEnd).toBeNull();
    const daily = Array.from({ length: 7 }, (_, i) => x("chai", 70, `2026-12-${22 + i}`));
    expect(monthOf(daily, today).byMonthEnd).toBe(490 + 70 * 3);
  });
});
