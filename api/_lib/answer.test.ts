import { describe, expect, it } from "vitest";
import { applyIntent, asAnswer, balance } from "./ledger";
import type { Entry, Intent, ParsedEntry, SessionState } from "./types";

const entry = (id: string, name: string): Entry => ({
  id, name, nameKey: name.toLowerCase(), amount: 200, direction: "credit", date: "2026-12-20", at: "2026-12-20T10:00:00Z",
});
const add = (nameKey: string, amount: number): ParsedEntry => ({ name: nameKey, nameKey, amount, direction: "credit", dayOffset: 0 });
let n = 0;
const ctx = { today: "2026-12-28", now: "2026-12-28T10:00:00Z", newId: () => `n${n++}` };
const start: SessionState = { entries: [entry("1", "Ramesh Sharma"), entry("2", "Ramesh Doodhwala")], lastIds: [] };
const asked = () => applyIntent(start, { kind: "add", entries: [add("ramesh", 340)] }, ctx).state;

describe("answering which Ramesh", () => {
  // The live failure of 28 Dec 2026: the answer came back as new entries and the money was written twice.
  const wrong: Intent[] = [
    { kind: "add", entries: [add("ramesh sharma", 0)] },
    { kind: "add", entries: [add("ramesh sharma", 340), add("ramesh sharma", 0)] },
    { kind: "correct", fix: { name: "Ramesh Sharma", nameKey: "ramesh sharma" } },
  ];
  it.each(wrong)("writes 340 once whatever shape the model returns", (intent) => {
    const s = asked();
    const r = applyIntent(s, asAnswer(s, intent, "शर्मा जी वाले"), ctx);
    expect(r.ops).toHaveLength(1);
    expect(balance(r.state.entries, "ramesh sharma")).toBe(540);
    const fixed = applyIntent(r.state, { kind: "correct", fix: { amount: 430 } }, ctx);
    expect(balance(fixed.state.entries, "ramesh sharma")).toBe(630);
  });
  it("leaves a turn with its own amount alone", () => {
    const intent: Intent = { kind: "add", entries: [add("ramesh sharma", 50)] };
    expect(asAnswer(asked(), intent, "रमेश शर्मा का 50 उधार")).toBe(intent);
  });
  it("leaves a balance question and an unclear name alone", () => {
    const total: Intent = { kind: "query_total", nameKey: "ramesh sharma" };
    expect(asAnswer(asked(), total, "रमेश शर्मा का टोटल")).toBe(total);
    const vague: Intent = { kind: "add", entries: [add("ramesh", 0)] };
    expect(asAnswer(asked(), vague, "रमेश")).toBe(vague);
  });
  it("does nothing when no question is open", () => {
    const intent: Intent = { kind: "add", entries: [add("ramesh sharma", 0)] };
    expect(asAnswer(start, intent, "शर्मा जी")).toBe(intent);
  });
});
