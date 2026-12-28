import { describe, expect, it } from "vitest";
import { answerPending, applyIntent, balance, matchCustomers, sound } from "./ledger";
import { workOut } from "./numbers";
import { crossCheck, directions } from "./session";
import { chosenCustomer, isUndo, namesOther, onlySaidNames } from "./spoken";
import type { Entry, SessionState } from "./types";

const c = (name: string): Entry => ({ id: name, name, nameKey: name.toLowerCase(), amount: 100, direction: "credit", date: "2026-12-20", at: "2026-12-20T05:00:00Z" });
const book = [c("Ramesh Sharma"), c("Sita Devi"), c("Lakshmi Reddy"), c("Mohan Verma")];
let n = 0;
const ctx = { today: "2026-12-28", now: "2026-12-28T10:00:00Z", newId: () => `p${n++}` };
const add = (state: SessionState, name: string, amount = 500) =>
  applyIntent(state, { kind: "add", entries: [{ name, nameKey: name.toLowerCase(), amount, direction: "credit", dayOffset: 0 }] }, ctx);
const start: SessionState = { entries: book, lastIds: [] };

describe("money never lands on the wrong person", () => {
  it("does not take another surname or a near name for a known customer", () => {
    for (const name of ["Ramesh Gupta", "Rita", "Mona", "Rohan", "Sita Sharma", "Mohan Yadav"]) {
      const r = add(start, name);
      expect([name, r.ops.length, r.reply.key]).toEqual([name, 0, "ask_new_customer"]);
    }
  });
  it("still knows the same name in other spellings, and a bare first name", () => {
    for (const [said, is] of [["Seeta", "Sita Devi"], ["Laxmi", "Lakshmi Reddy"], ["Mohan", "Mohan Verma"], ["Ramesh ji", "Ramesh Sharma"], ["ramesh sarma", "Ramesh Sharma"]]) {
      expect(matchCustomers(book, said).map((x) => x.name)).toEqual([is]);
    }
    expect(sound("meena")).toBe(sound("mina"));
    expect(sound("rita")).not.toBe(sound("sita"));
  });
  it("offers the near name, and writes to whichever is chosen", () => {
    const asked = add(start, "Rita").state;
    expect(asked.pending?.candidates.map((x) => x.name)).toEqual(["Sita Devi"]);
    const hers = applyIntent(asked, chosenCustomer(asked, "Sita Devi")!, ctx);
    expect(balance(hers.state.entries, "sita devi")).toBe(600);
    const fresh = answerPending(asked, "हाँ", ctx)!;
    expect(fresh.state.entries.at(-1)).toMatchObject({ name: "Rita", amount: 500 });
    expect(balance(fresh.state.entries, "sita devi")).toBe(100);
  });
});

describe("what the counter really says", () => {
  it("works out quantity times rate itself, only from numbers that were said", () => {
    expect(workOut("2*45", "2 kilo cheeni 45 rupaye kilo")).toBe(90);
    expect(workOut("3*32+40", "3 packet doodh 32 wala aur ek bread 40")).toBe(136);
    expect(workOut("2*50", "do kilo pachaas wali")).toBe(100);
    for (const bad of ["2*99", "2**45", "45;alert(1)", "-2*45", ""]) expect(workOut(bad, "2 kilo 45 wala")).toBeNull();
  });
  it("changes the entry he named, not the last one", () => {
    const state = { entries: book, lastIds: ["Sita Devi"] };
    const intent = crossCheck({ kind: "correct", fix: { amount: 20, nameKey: "mohan", name: "Mohan" } }, "Mohan ka 100 nahi 20 tha");
    const r = applyIntent(state, intent, ctx);
    expect(r.ops).toEqual([{ op: "update", id: "Mohan Verma", patch: { amount: 20 } }]);
  });
  it("takes udhaar or jama from the words beside the amount when the model swaps them", () => {
    const e = (amount: number, direction: "credit" | "payment") => ({ name: "Raju", nameKey: "raju", amount, direction, dayOffset: 0 });
    const fix = (t: string, ...es: ReturnType<typeof e>[]) => directions({ kind: "add", entries: es }, t).entries!.map((x) => `${x.amount} ${x.direction}`);
    expect(fix("Raju ne 50 jama kiye aur 70 ka naya saman liya", e(70, "payment"), e(50, "credit"))).toEqual(["70 credit", "50 payment"]);
    expect(fix("Raju ne 50 jama kiye aur 70 ka naya saman liya", e(70, "credit"), e(0, "payment"))).toEqual(["70 credit", "50 payment"]);
    expect(fix("राजू का ५०० उधार, कल 200 दिया था", e(500, "credit"), e(200, "payment"))).toEqual(["500 credit", "200 payment"]);
    expect(fix("udhaar 500 aur jama 200", e(500, "credit"), e(200, "payment"))).toEqual(["500 credit", "200 payment"]);
    expect(fix("Raju ko 50 diye", e(50, "credit"))).toEqual(["50 credit"]);
  });
  it("settles the whole balance", () => {
    const r = applyIntent(start, { kind: "settle", nameKey: "sita" }, ctx);
    expect(balance(r.state.entries, "sita devi")).toBe(0);
    expect(applyIntent(r.state, { kind: "settle", nameKey: "sita" }, ctx).ops).toEqual([]);
  });
  it("lets go of how much? when another customer is named", () => {
    const held = add(start, "Mohan", 0).state;
    expect(namesOther(held, "Sita ko 175 ka udhaar")).toBe(true);
    expect(namesOther(held, "Mohan ko 175")).toBe(false);
    expect(namesOther(held, "175 rupaye")).toBe(false);
  });
  it("takes hata do as undo, and a longer sentence as not", () => {
    for (const t of ["undo", "hata do", "हटा दो", "ye hata do"]) expect(isUndo(t)).toBe(true);
    for (const t of ["Sunita ki entry hata do", "hata do 200", "Mohan"]) expect(isUndo(t)).toBe(false);
  });
  it("never picks a customer for someone only pointed at", () => {
    const e = (nameKey: string) => ({ kind: "add" as const, entries: [{ name: nameKey, nameKey, amount: 60, direction: "credit" as const, dayOffset: 0 }] });
    for (const k of ["udhar wale bhaiya", "lakshmi"]) expect(onlySaidNames(book, e(k), "udhar wale bhaiya ko 60 likh do").entries![0].nameKey).toBe("");
    expect(onlySaidNames(book, e("lakshmi reddy"), "लक्ष्मी को 60").entries![0].nameKey).toBe("lakshmi reddy");
  });
  it("does not merge two customers by renaming", () => {
    expect(applyIntent(start, { kind: "rename", nameKey: "mohan", to: "Sita Devi" }, ctx).ops).toEqual([]);
    expect(applyIntent(start, { kind: "rename", nameKey: "mohan", to: "Mohan Lal" }, ctx).ops).toHaveLength(1);
  });
});
