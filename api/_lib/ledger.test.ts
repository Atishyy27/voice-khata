import { describe, expect, it } from "vitest";
import { answerPending, applyIntent, balance, customers, dropEntry, dateFromOffset, matchCustomers, normKey, todayCredit } from "./ledger";
import type { Entry, Intent, SessionState } from "./types";

const TODAY = "2026-11-22";
let n = 0;
const ctx = () => ({ today: TODAY, now: "2026-11-22T10:00:00.000Z", newId: () => `id${++n}` });

const e = (name: string, amount: number, direction: Entry["direction"], date = TODAY): Entry => ({
  id: `seed-${name}-${amount}-${date}`,
  name,
  nameKey: normKey(name),
  amount,
  direction,
  date,
  at: "2026-11-20T10:00:00.000Z",
});

const seed = (): SessionState => ({
  entries: [e("Ramesh Sharma", 500, "credit", "2026-11-10"), e("Sita", 100, "credit", "2026-11-10")],
  lastIds: [],
});

const twoRameshes = (): SessionState => ({
  entries: [
    e("Ramesh Sharma", 500, "credit", "2026-11-10"),
    e("Ramesh Doodhwala", 300, "credit", "2026-11-10"),
    e("Sita", 100, "credit", "2026-11-10"),
  ],
  lastIds: [],
});

describe("normKey / customers / dateFromOffset", () => {
  it("normalises", () => {
    expect(normKey("  Ramesh,   SHARMA! ")).toBe("ramesh sharma");
  });
  it("customers are unique by nameKey, latest display name", () => {
    const list = customers([e("ramesh", 1, "credit"), e("Ramesh", 2, "credit"), e("Sita", 3, "credit")]);
    expect(list).toEqual([
      { nameKey: "ramesh", name: "Ramesh" },
      { nameKey: "sita", name: "Sita" },
    ]);
  });
  it("dateFromOffset crosses month and year", () => {
    expect(dateFromOffset("2026-11-22", -1)).toBe("2026-11-21");
    expect(dateFromOffset("2026-01-01", -2)).toBe("2025-12-30");
    expect(dateFromOffset("2026-02-28", 1)).toBe("2026-03-01");
  });
});

describe("matchCustomers", () => {
  // 29 Dec 2026: on the fallback, the model sent "रमेश" back in Hindi script and the shop's Ramesh was offered as new.
  it("finds a customer named in Indian script", () => {
    const book: Entry[] = [["Ramesh Sharma"], ["Ramesh Doodhwala"], ["Mohan Verma"]].map(([n], i) => ({ id: "m" + i, name: n, nameKey: n.toLowerCase(), amount: 100, direction: "credit" as const, date: "2026-12-20", at: "2026-12-20T10:00:00Z" }));
    expect(matchCustomers(book, "रमेश").map((c) => c.name).sort()).toEqual(["Ramesh Doodhwala", "Ramesh Sharma"]);
    expect(matchCustomers(book, "रमेश शर्मा").map((c) => c.name)).toEqual(["Ramesh Sharma"]);
    expect(matchCustomers(book, "मोहन").map((c) => c.name)).toEqual(["Mohan Verma"]);
    expect(matchCustomers(book, "ಮೋಹನ್").map((c) => c.name)).toEqual(["Mohan Verma"]);
    expect(matchCustomers(book, "सीता")).toEqual([]);
  });
  const entries = twoRameshes().entries;
  it("exact key wins", () => {
    expect(matchCustomers(entries, "ramesh sharma").map((c) => c.name)).toEqual(["Ramesh Sharma"]);
  });
  it("first token returns all", () => {
    expect(matchCustomers(entries, "ramesh").map((c) => c.name)).toEqual(["Ramesh Sharma", "Ramesh Doodhwala"]);
  });
  it("fuzzy on first token when length >= 4", () => {
    expect(matchCustomers(entries, "rameesh").length).toBe(2);
    expect(matchCustomers(entries, "sit")).toEqual([]);
  });
  it("short tokens are not fuzzy matched", () => {
    expect(matchCustomers([e("Anil", 1, "credit")], "ani")).toEqual([]);
  });
  it("no match", () => {
    expect(matchCustomers(entries, "mohan")).toEqual([]);
  });
  it("trailing honorifics are ignored", () => {
    const es = [e("Ramesh", 1, "credit"), e("Sita", 1, "credit"), e("रमेश", 1, "credit")];
    for (const said of ["ramesh ji", "Ramesh bhaiya", "ramesh bhai", "ramesh sir", "ramesh uncle", "ramesh ji bhai"]) {
      expect(matchCustomers(es, said).map((c) => c.name), said).toEqual(["Ramesh"]);
    }
    expect(matchCustomers(es, "sita didi").map((c) => c.name)).toEqual(["Sita"]);
    expect(matchCustomers(es, "sita aunty").map((c) => c.name)).toEqual(["Sita"]);
    expect(matchCustomers(es, "रमेश जी").map((c) => c.name)).toEqual(["रमेश"]);
    expect(matchCustomers(es, "रमेश भैया").map((c) => c.name)).toEqual(["रमेश"]);
    // Since 29 Dec a name in Indian script also finds the same name written in English letters.
    expect(matchCustomers(es, "सीता दीदी").map((c) => c.name)).toEqual(["Sita"]);
  });
  it("an honorific picks the exact customer over a longer name sharing the first word", () => {
    const es = [e("Ramesh", 1, "credit"), e("Ramesh Sharma", 1, "credit")];
    expect(matchCustomers(es, "ramesh ji").map((c) => c.name)).toEqual(["Ramesh"]);
  });
  it("a stored name with an honorific still matches the bare name, and a lone honorific is kept", () => {
    expect(matchCustomers([e("Sita ji", 1, "credit")], "sita").map((c) => c.name)).toEqual(["Sita ji"]);
    expect(matchCustomers([e("Sir", 1, "credit")], "sir").map((c) => c.name)).toEqual(["Sir"]);
  });
});

describe("balance / todayCredit", () => {
  it("balance = credit - payment", () => {
    const es = [e("Sita", 300, "credit"), e("Sita", 100, "payment"), e("Mohan", 50, "credit")];
    expect(balance(es, "sita")).toBe(200);
  });
  it("todayCredit ignores payments and other days", () => {
    const es = [
      e("Sita", 300, "credit"),
      e("Sita", 100, "payment"),
      e("Mohan", 50, "credit", "2026-11-21"),
      e("Anil", 70, "credit"),
    ];
    expect(todayCredit(es, TODAY)).toEqual({ amount: 370, count: 2 });
  });
});

describe("applyIntent add", () => {
  it("copies the note onto the added entry", () => {
    const intent: Intent = {
      kind: "add",
      entries: [{ name: "Sita", nameKey: "sita", amount: 50, direction: "credit", dayOffset: 0, note: "cheeni" }],
    };
    const r = applyIntent(seed(), intent, ctx());
    expect(r.ops[0]).toMatchObject({ op: "add", entry: { nameKey: "sita", amount: 50, note: "cheeni" } });
  });
  const intent: Intent = {
    kind: "add",
    entries: [
      { name: "Ramesh Sharma", nameKey: "ramesh sharma", amount: 340, direction: "credit", dayOffset: 0 },
      { name: "Ramesh Sharma", nameKey: "ramesh sharma", amount: 200, direction: "payment", dayOffset: -1 },
    ],
  };
  it("two entries, dayOffset -1, balance after all (+140 vs before)", () => {
    const s = seed();
    const before = balance(s.entries, "ramesh sharma");
    const r = applyIntent(s, intent, ctx());
    expect(r.ops).toHaveLength(2);
    expect(r.ops[1]).toMatchObject({ op: "add", entry: { amount: 200, direction: "payment", date: "2026-11-21" } });
    expect(r.ops[0]).toMatchObject({ op: "add", entry: { amount: 340, direction: "credit", date: TODAY } });
    expect(r.reply).toEqual({
      key: "added",
      items: [
        { name: "Ramesh Sharma", amount: 340, direction: "credit", balance: before + 140 },
        { name: "Ramesh Sharma", amount: 200, direction: "payment", balance: before + 140 },
      ],
    });
    expect(r.state.lastIds).toHaveLength(2);
    expect(r.state.entries).toHaveLength(4);
  });
  it("does not mutate input state", () => {
    const s = seed();
    const snap = JSON.stringify(s);
    applyIntent(s, intent, ctx());
    expect(JSON.stringify(s)).toBe(snap);
  });
  describe("unknown name asks before creating a customer", () => {
    const pinky: Intent = {
      kind: "add",
      entries: [{ name: "Pinky", nameKey: "pinky", amount: 90, direction: "credit", dayOffset: 0 }],
    };
    it("holds the entry and asks", () => {
      const s = seed();
      const r = applyIntent(s, pinky, ctx());
      expect(r.reply).toEqual({ key: "ask_new_customer", names: ["Pinky"] });
      expect(r.ops).toEqual([]);
      expect(r.state.entries).toEqual(s.entries);
      expect(r.state.pending).toMatchObject({ ask: "new_customer", intent: { kind: "add" } });
    });
    it.each(["haan", "Ha", "yes", "हाँ", "ಹೌದು", "haan bana do", "ok"])("%s creates the customer and writes", (said) => {
      const q = applyIntent(seed(), pinky, ctx());
      const r = answerPending(q.state, said, ctx())!;
      expect(r.reply).toEqual({ key: "added", items: [{ name: "Pinky", amount: 90, direction: "credit", balance: 90 }] });
      expect(r.ops).toHaveLength(1);
      expect(r.state.pending).toBeUndefined();
    });
    it.each(["nahi", "no", "नहीं", "ಇಲ್ಲ", "nahi rehne do"])("%s writes nothing", (said) => {
      const s = seed();
      const q = applyIntent(s, pinky, ctx());
      const r = answerPending(q.state, said, ctx())!;
      expect(r.reply).toEqual({ key: "cancelled" });
      expect(r.ops).toEqual([]);
      expect(r.state.entries).toEqual(s.entries);
      expect(r.state.pending).toBeUndefined();
    });
    it("a longer sentence is not a yes: it goes to the parser", () => {
      const q = applyIntent(seed(), pinky, ctx());
      expect(answerPending(q.state, "haan Sita ka 50 udhaar likho", ctx())).toBeNull();
      expect(answerPending(q.state, "kuch aur", ctx())).toBeNull();
    });
    it("nothing pending means not for us", () => {
      expect(answerPending(seed(), "haan", ctx())).toBeNull();
    });
    it("a known customer and a new one in one go: asks only about the new one, keeps the known name", () => {
      const q = applyIntent(
        seed(),
        {
          kind: "add",
          entries: [
            { name: "Sita", nameKey: "sita", amount: 10, direction: "credit", dayOffset: 0 },
            { name: "Pinky", nameKey: "pinky", amount: 90, direction: "credit", dayOffset: 0 },
          ],
        },
        ctx(),
      );
      expect(q.reply).toEqual({ key: "ask_new_customer", names: ["Pinky"] });
      const r = answerPending(q.state, "haan", ctx())!;
      expect(r.ops).toHaveLength(2);
    });
  });
  it("single match uses stored name", () => {
    const r = applyIntent(
      seed(),
      { kind: "add", entries: [{ name: "Ramesh", nameKey: "ramesh", amount: 60, direction: "credit", dayOffset: 0 }] },
      ctx(),
    );
    expect(r.ops[0]).toMatchObject({ entry: { name: "Ramesh Sharma", nameKey: "ramesh sharma" } });
  });
});

describe("applyIntent correct", () => {
  it("changes only the last entry", () => {
    const s = seed();
    const first = applyIntent(
      s,
      {
        kind: "add",
        entries: [
          { name: "Ramesh Sharma", nameKey: "ramesh sharma", amount: 340, direction: "credit", dayOffset: 0 },
          { name: "Sita", nameKey: "sita", amount: 200, direction: "credit", dayOffset: 0 },
        ],
      },
      ctx(),
    );
    const ids = first.state.lastIds;
    const r = applyIntent(first.state, { kind: "correct", fix: { amount: 430 } }, ctx());
    expect(r.ops).toEqual([{ op: "update", id: ids[1], patch: { amount: 430 } }]);
    expect(r.reply).toEqual({ key: "corrected", name: "Sita", amount: 430, direction: "credit", balance: 530 });
    expect(r.state.entries.find((x) => x.id === ids[0])!.amount).toBe(340);
  });
  it("can flip direction", () => {
    const a = applyIntent(
      seed(),
      { kind: "add", entries: [{ name: "Sita", nameKey: "sita", amount: 50, direction: "credit", dayOffset: 0 }] },
      ctx(),
    );
    const r = applyIntent(a.state, { kind: "correct", fix: { direction: "payment" } }, ctx());
    expect(r.reply).toMatchObject({ key: "corrected", direction: "payment", balance: 50 });
  });
  it("nothing to fix without a previous entry", () => {
    const r = applyIntent(seed(), { kind: "correct", fix: { amount: 5 } }, ctx());
    expect(r.reply).toEqual({ key: "nothing_to_fix" });
    expect(r.ops).toEqual([]);
  });
});

describe("missing amount asks", () => {
  const noAmt: Intent = {
    kind: "add",
    entries: [{ name: "Sita", nameKey: "sita", amount: 0, direction: "credit", dayOffset: 0 }],
  };
  it("writes nothing and asks how much", () => {
    const s = seed();
    const r = applyIntent(s, noAmt, ctx());
    expect(r.reply).toEqual({ key: "ask_amount" });
    expect(r.ops).toEqual([]);
    expect(r.state.entries).toEqual(s.entries);
    expect(r.state.pending).toMatchObject({ ask: "amount" });
  });
  it("the next utterance with a number completes it", () => {
    const q = applyIntent(seed(), noAmt, ctx());
    const r = answerPending(q.state, "teen sau", ctx())!;
    expect(r.reply).toEqual({ key: "added", items: [{ name: "Sita", amount: 300, direction: "credit", balance: 400 }] });
    expect(r.state.pending).toBeUndefined();
    expect(answerPending(q.state, "250", ctx())!.ops[0]).toMatchObject({ entry: { amount: 250 } });
  });
  it("an utterance with no number does not complete it", () => {
    const q = applyIntent(seed(), noAmt, ctx());
    expect(answerPending(q.state, "Ramesh ka udhaar", ctx())).toBeNull();
  });
  it("a no drops it", () => {
    const q = applyIntent(seed(), noAmt, ctx());
    const r = answerPending(q.state, "nahi", ctx())!;
    expect(r.reply).toEqual({ key: "cancelled" });
    expect(r.state.pending).toBeUndefined();
    expect(r.ops).toEqual([]);
  });
  it("with two entries, nothing is written until every amount is known", () => {
    const two: Intent = {
      kind: "add",
      entries: [
        { name: "Sita", nameKey: "sita", amount: 50, direction: "credit", dayOffset: 0 },
        { name: "Sita", nameKey: "sita", amount: 0, direction: "payment", dayOffset: 0 },
      ],
    };
    const q = applyIntent(seed(), two, ctx());
    expect(q.ops).toEqual([]);
    const r = answerPending(q.state, "20", ctx())!;
    expect(r.ops).toHaveLength(2);
    expect(r.ops[1]).toMatchObject({ entry: { amount: 20, direction: "payment" } });
  });
  it("then a new customer is still asked about", () => {
    const q = applyIntent(
      seed(),
      { kind: "add", entries: [{ name: "Pinky", nameKey: "pinky", amount: 0, direction: "credit", dayOffset: 0 }] },
      ctx(),
    );
    const a = answerPending(q.state, "90", ctx())!;
    expect(a.reply).toEqual({ key: "ask_new_customer", names: ["Pinky"] });
    expect(answerPending(a.state, "haan", ctx())!.reply).toMatchObject({ key: "added" });
  });
  it("keeps a chosen Ramesh while waiting for the amount", () => {
    const q = applyIntent(
      twoRameshes(),
      { kind: "add", entries: [{ name: "Ramesh", nameKey: "ramesh", amount: 0, direction: "credit", dayOffset: 0 }] },
      ctx(),
    );
    expect(q.reply.key).toBe("which");
    const w = applyIntent(q.state, { kind: "clarify_answer", name: "doodh wale" }, ctx());
    expect(w.reply).toEqual({ key: "ask_amount" });
    expect(answerPending(w.state, "100", ctx())!.reply).toMatchObject({ items: [{ name: "Ramesh Doodhwala" }] });
  });
});

describe("missing name asks", () => {
  const noName: Intent = {
    kind: "add",
    entries: [{ name: "", nameKey: "", amount: 500, direction: "credit", dayOffset: 0 }],
  };
  const named = (name: string): Intent => ({ kind: "clarify_answer", name, nameKey: name.toLowerCase() });
  it("writes nothing and asks whose", () => {
    const s = seed();
    const r = applyIntent(s, noName, ctx());
    expect(r.reply).toEqual({ key: "ask_name" });
    expect(r.ops).toEqual([]);
    expect(r.state.entries).toEqual(s.entries);
    expect(r.state.pending).toMatchObject({ ask: "name" });
  });
  it("naming an existing customer writes the entry", () => {
    const q = applyIntent(seed(), noName, ctx());
    const r = applyIntent(q.state, named("Sita"), ctx());
    expect(r.reply).toEqual({ key: "added", items: [{ name: "Sita", amount: 500, direction: "credit", balance: 600 }] });
    expect(r.state.pending).toBeUndefined();
  });
  it("naming an unknown customer goes through the new customer question", () => {
    const q = applyIntent(seed(), noName, ctx());
    const r = applyIntent(q.state, named("Mohan"), ctx());
    expect(r.reply).toEqual({ key: "ask_new_customer", names: ["Mohan"] });
    expect(r.ops).toEqual([]);
    const done = answerPending(r.state, "haan", ctx())!;
    expect(done.ops[0]).toMatchObject({ entry: { name: "Mohan", amount: 500 } });
  });
  it("naming an ambiguous first name asks which one", () => {
    const q = applyIntent(twoRameshes(), noName, ctx());
    const r = applyIntent(q.state, named("Ramesh"), ctx());
    expect(r.reply.key).toBe("which");
  });
  it("a missing name and amount asks the name first, then the amount", () => {
    const both: Intent = { kind: "add", entries: [{ name: "", nameKey: "", amount: 0, direction: "payment", dayOffset: 0 }] };
    const q = applyIntent(seed(), both, ctx());
    expect(q.reply).toEqual({ key: "ask_name" });
    expect(applyIntent(q.state, named("Sita"), ctx()).reply).toEqual({ key: "ask_amount" });
  });
  it("a no drops it, other talk keeps it waiting", () => {
    const q = applyIntent(seed(), noName, ctx());
    expect(answerPending(q.state, "nahi", ctx())!.reply).toEqual({ key: "cancelled" });
    expect(answerPending(q.state, "Mohan ka", ctx())).toBeNull();
    expect(applyIntent(q.state, { kind: "other" }, ctx()).state.pending).toMatchObject({ ask: "name" });
  });
});

describe("applyIntent remove_last", () => {
  const add = (s: SessionState) =>
    applyIntent(
      s,
      {
        kind: "add",
        entries: [
          { name: "Ramesh Sharma", nameKey: "ramesh sharma", amount: 340, direction: "credit", dayOffset: 0 },
          { name: "Sita", nameKey: "sita", amount: 200, direction: "credit", dayOffset: 0 },
        ],
      },
      ctx(),
    );
  it("removes only the last entry and says what it was", () => {
    const first = add(seed());
    const ids = first.state.lastIds;
    const r = applyIntent(first.state, { kind: "remove_last" }, ctx());
    expect(r.ops).toEqual([{ op: "remove", id: ids[1] }]);
    expect(r.reply).toEqual({ key: "removed", name: "Sita", amount: 200, direction: "credit" });
    expect(r.state.entries.some((x) => x.id === ids[1])).toBe(false);
    expect(r.state.entries.some((x) => x.id === ids[0])).toBe(true);
    expect(balance(r.state.entries, "sita")).toBe(100);
  });
  it("a second remove takes the one before it, then nothing is left", () => {
    const first = add(seed());
    const second = applyIntent(first.state, { kind: "remove_last" }, ctx());
    const third = applyIntent(second.state, { kind: "remove_last" }, ctx());
    expect(third.reply).toMatchObject({ key: "removed", name: "Ramesh Sharma", amount: 340 });
    const none = applyIntent(third.state, { kind: "remove_last" }, ctx());
    expect(none.reply).toEqual({ key: "nothing_to_remove" });
    expect(none.ops).toEqual([]);
    expect(none.state.entries).toHaveLength(2);
  });
  it("nothing to remove in a fresh conversation, state unchanged", () => {
    const s = seed();
    const r = applyIntent(s, { kind: "remove_last" }, ctx());
    expect(r.reply).toEqual({ key: "nothing_to_remove" });
    expect(r.ops).toEqual([]);
    expect(r.state.entries).toEqual(s.entries);
  });
});

describe("dropEntry", () => {
  it("forgets the entry and its place in lastIds, input untouched", () => {
    const first = applyIntent(
      seed(),
      { kind: "add", entries: [{ name: "Sita", nameKey: "sita", amount: 50, direction: "credit", dayOffset: 0 }] },
      ctx(),
    );
    const id = first.state.lastIds[0];
    const snap = JSON.stringify(first.state);
    const s = dropEntry(first.state, id);
    expect(s.entries.some((x) => x.id === id)).toBe(false);
    expect(s.lastIds).toEqual([]);
    expect(balance(s.entries, "sita")).toBe(100);
    expect(JSON.stringify(first.state)).toBe(snap);
    expect(applyIntent(s, { kind: "remove_last" }, ctx()).reply).toEqual({ key: "nothing_to_remove" });
  });
  it("an unknown id changes nothing", () => {
    expect(dropEntry(seed(), "nope").entries).toHaveLength(2);
  });
});

describe("two Rameshes", () => {
  const add: Intent = {
    kind: "add",
    entries: [{ name: "Ramesh", nameKey: "ramesh", amount: 250, direction: "credit", dayOffset: 0 }],
  };
  it("asks which, then resolves from 'doodh wale'", () => {
    const s = twoRameshes();
    const q = applyIntent(s, add, ctx());
    expect(q.ops).toEqual([]);
    expect(q.reply).toEqual({ key: "which", names: ["Ramesh Sharma", "Ramesh Doodhwala"] });
    expect(q.state.pending?.candidates).toHaveLength(2);
    expect(s.pending).toBeUndefined();
    const a = applyIntent(q.state, { kind: "clarify_answer", name: "doodh wale" }, ctx());
    expect(a.reply).toEqual({
      key: "added",
      items: [{ name: "Ramesh Doodhwala", amount: 250, direction: "credit", balance: 550 }],
    });
    expect(a.state.pending).toBeUndefined();
    expect(a.ops).toHaveLength(1);
  });
  it("resolves 'sharma' and 'doodhwala'", () => {
    const q = applyIntent(twoRameshes(), add, ctx());
    const s = applyIntent(q.state, { kind: "clarify_answer", nameKey: "sharma" }, ctx());
    expect(s.reply).toMatchObject({ items: [{ name: "Ramesh Sharma", balance: 750 }] });
    const d = applyIntent(q.state, { kind: "clarify_answer", name: "Doodhwala" }, ctx());
    expect(d.reply).toMatchObject({ items: [{ name: "Ramesh Doodhwala" }] });
  });
  it("query_total asks, then answers", () => {
    const q = applyIntent(twoRameshes(), { kind: "query_total", name: "Ramesh", nameKey: "ramesh" }, ctx());
    expect(q.reply.key).toBe("which");
    const a = applyIntent(q.state, { kind: "clarify_answer", name: "sharma" }, ctx());
    expect(a.reply).toEqual({ key: "total", name: "Ramesh Sharma", balance: 500 });
  });
  it("clarify with no pending or no pick -> help", () => {
    expect(applyIntent(twoRameshes(), { kind: "clarify_answer", name: "sharma" }, ctx()).reply).toEqual({ key: "help" });
    const q = applyIntent(twoRameshes(), add, ctx());
    expect(applyIntent(q.state, { kind: "clarify_answer", name: "ramesh" }, ctx()).reply).toEqual({ key: "help" });
    expect(applyIntent(q.state, { kind: "clarify_answer", name: "xyz" }, ctx()).reply).toEqual({ key: "help" });
  });
});

describe("queries and other", () => {
  it("query_total unknown name", () => {
    const r = applyIntent(seed(), { kind: "query_total", name: "Mohan", nameKey: "mohan" }, ctx());
    expect(r.reply).toEqual({ key: "unknown", name: "Mohan" });
  });
  it("query_total known", () => {
    const r = applyIntent(seed(), { kind: "query_total", name: "Sita", nameKey: "sita" }, ctx());
    expect(r.reply).toEqual({ key: "total", name: "Sita", balance: 100 });
  });
  it("query_today", () => {
    const s = seed();
    s.entries.push(e("Sita", 40, "credit"), e("Sita", 10, "payment"));
    expect(applyIntent(s, { kind: "query_today" }, ctx()).reply).toEqual({ key: "today", amount: 40, count: 1 });
  });
  it("other -> ask again, nothing written", () => {
    const s = seed();
    const r = applyIntent(s, { kind: "other" }, ctx());
    expect(r.reply).toEqual({ key: "again" });
    expect(r.ops).toEqual([]);
    expect(r.state.entries).toEqual(s.entries);
  });
  it("other keeps a held question alive", () => {
    const q = applyIntent(
      seed(),
      { kind: "add", entries: [{ name: "Pinky", nameKey: "pinky", amount: 90, direction: "credit", dayOffset: 0 }] },
      ctx(),
    );
    const r = applyIntent(q.state, { kind: "other" }, ctx());
    expect(r.reply).toEqual({ key: "again" });
    expect(answerPending(r.state, "haan", ctx())!.reply).toMatchObject({ key: "added" });
  });
});
