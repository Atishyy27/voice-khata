import { describe, expect, it } from "vitest";
import { demoShop } from "../../public/demo.mjs";
import { COLLECT_LANGS } from "./collect-replies";
import { applyIntent } from "./ledger";
import { toIntent } from "./parse";
import { say } from "./replies";
import { validMeta } from "./session";
import type { SessionState } from "./types";

const today = "2026-12-28";
const demo = demoShop(today);
const state: SessionState = { entries: demo.entries.filter((e) => (e as { book?: string }).book !== "kharcha"), lastIds: [] };
const ctx = { today, now: today + "T10:00:00Z", newId: () => "x", meta: validMeta(demo.meta) };

describe("collecting by voice", () => {
  it("names the three to ask first, the broken promise on top", () => {
    const r = applyIntent(state, { kind: "query_collect" }, ctx).reply;
    expect(r.key === "collect" && r.items.map((i) => [i.name, i.promised])).toEqual([["Anil Yadav", true], ["Mohan Verma", false], ["Rajesh Tiwari", false]]);
  });
  it("notes a promise and stops asking until that day", () => {
    const r = applyIntent(state, toIntent({ kind: "promise", name: "Mohan", nameKey: "mohan", due: { weekday: "Friday" } }), ctx);
    expect(r.ops).toEqual([]);
    expect(r.promise).toEqual({ nameKey: "mohan verma", date: "2027-01-01", on: today });
    expect(say(r.reply, "en-IN")).toBe("Noted. Mohan Verma will pay ₹2,600 in 4 days.");
  });
  it("asks which Ramesh promised, then keeps the day", () => {
    const q = applyIntent(state, { kind: "promise", nameKey: "ramesh", due: { inDays: 1 } }, ctx);
    expect(q.reply.key).toBe("which");
    expect(applyIntent(q.state, { kind: "clarify_answer", nameKey: "sharma" }, ctx).promise).toMatchObject({ nameKey: "ramesh sharma", date: "2026-12-29" });
  });
  it("keeps both the udhaar and the promised day from one sentence", () => {
    const entries = [{ name: "Sita", nameKey: "sita", amount: 100, direction: "credit", dayOffset: 0 }];
    const r = applyIntent(state, toIntent({ kind: "add", entries, due: { inDays: 2 } }), ctx);
    expect(r.ops).toHaveLength(1);
    expect(r.promise).toEqual({ nameKey: "sita devi", date: "2026-12-30", on: today });
    expect(applyIntent(state, toIntent({ kind: "add", entries, due: {} }), ctx).promise).toBeUndefined();
  });
  it("writes nothing for a promise without a day", () => {
    const r = applyIntent(state, toIntent({ kind: "promise", nameKey: "mohan" }), ctx);
    expect([r.promise, r.reply.key]).toEqual([undefined, "again"]);
  });
  it("closes the day with today's own numbers", () => {
    expect(applyIntent(state, { kind: "close_day" }, ctx).reply).toMatchObject({ key: "closed", given: 410, got: 100, first: "Anil Yadav" });
  });
  it("fills every line in every language", () => {
    const replies = [
      { key: "collect" as const, items: [{ name: "A", amount: 5, days: 20, promised: false }, { name: "B", amount: 6, days: 0, promised: true }] },
      { key: "promised" as const, name: "A", amount: 5, days: 3 },
      { key: "closed" as const, given: 1, got: 2, due: 3, first: "A" },
    ];
    for (const lang of COLLECT_LANGS) for (const r of replies) {
      const text = say(r, lang);
      expect(text).not.toMatch(/[{}]|undefined/);
      expect(text).toContain("A");
    }
  });
});
