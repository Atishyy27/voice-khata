import { describe, expect, it } from "vitest";
import { customersOf } from "../../public/book.mjs";
import { demoShop } from "../../public/demo.mjs";
import { clearedIn, expected, habit, insights } from "../../public/engines.mjs";
import type { Entry } from "./types";

const today = "2026-12-28";
let n = 0;
const e = (name: string, amount: number, date: string, direction: Entry["direction"] = "credit"): Entry => ({ id: `g${n++}`, name, nameKey: name.toLowerCase(), amount, direction, date, at: `${date}T05:00:00Z` });
const regular = [e("Asha", 100, "2026-11-01"), e("Asha", 100, "2026-11-09", "payment"), e("Asha", 200, "2026-11-20"), e("Asha", 50, "2026-11-25", "payment"), e("Asha", 150, "2026-11-30", "payment")];

describe("engines from Paisa", () => {
  it("counts days until each udhaar was fully cleared", () => {
    expect(clearedIn(regular)).toEqual([8, 10]);
    expect(habit(regular)).toBe(9);
    expect(habit(regular.slice(0, 2))).toBeNull();
  });
  it("expects money on the usual day, or the promised one", () => {
    const list = [...regular, e("Asha", 300, "2026-12-22"), e("Bala", 70, "2026-12-27")];
    const people = customersOf(list, { bala: { promise: { on: "2026-12-27", date: "2027-01-02" } } }, today);
    expect(expected(people, today, 7)).toMatchObject({ total: 370, rows: [{ name: "Asha", by: "2026-12-31", why: "habit", usual: 9 }, { name: "Bala", by: "2027-01-02", why: "promise" }] });
    expect(expected(people, today, 1).rows).toEqual([]);
  });
  it("notices someone slower than usual, and says nothing without a habit", () => {
    const late = customersOf([...regular, e("Asha", 300, "2026-12-01"), e("New", 300, "2026-12-01")], {}, today);
    expect(insights([], late, today).filter((i) => i.id === "slow").map((i) => [i.name, i.usual, i.age])).toEqual([["Asha", 9, 27]]);
    expect(insights([], [], today)).toEqual([]);
  });
  it("has something true to say about the demo shop", () => {
    const { entries, meta } = demoShop(today), khata = entries.filter((x) => (x as { book?: string }).book !== "kharcha");
    const people = customersOf(khata, Object.fromEntries(meta.map((m) => [m.nameKey, m])), today);
    expect(insights(khata, people, today).length).toBeGreaterThanOrEqual(3);
    expect(expected(people, today, 7).rows.map((r) => r.why)).toEqual(expect.arrayContaining(["promise", "habit"]));
  });
});
