import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { cameBack, collect, customersOf, flow, packStatement, promiseDate, readStatement, running, statementOf, toCsv, totals, unpaid, type MetaMap } from "../../public/book.mjs";
import { demoShop } from "../../public/demo.mjs";
import type { Entry } from "./types";

const today = "2026-12-28"; // a Monday
let n = 0;
const e = (name: string, amount: number, date: string, direction: Entry["direction"] = "credit"): Entry =>
  ({ id: `e${n++}`, name, nameKey: name.toLowerCase(), amount, direction, date, at: `${date}T05:00:00Z` });
const names = (list: { name: string }[]) => list.map((c) => c.name);

describe("whom to ask today", () => {
  it("clears the oldest udhaar first", () => {
    expect(unpaid([e("A", 500, "2026-11-01"), e("A", 300, "2026-12-20"), e("A", 600, "2026-12-22", "payment")])).toEqual([{ date: "2026-12-20", amount: 200 }]);
  });
  it("ranks by money and age, and leaves fresh or settled udhaar alone", () => {
    const list = [e("Small Old", 100, "2026-10-29"), e("Big Old", 900, "2026-11-28"), e("Fresh", 5000, "2026-12-25"), e("Paid", 400, "2026-11-01"), e("Paid", 400, "2026-12-01", "payment")];
    const r = collect(list, {}, today);
    expect(names(r.ask)).toEqual(["Big Old", "Small Old"]);
    expect(names(r.rest)).toEqual(["Fresh"]);
  });
  it("does not ask twice within three days, and waits for a promised day", () => {
    const list = [e("A", 100, "2026-11-01"), e("B", 100, "2026-11-01"), e("C", 100, "2026-12-26")];
    const meta: MetaMap = { a: { asked: "2026-12-26" }, b: { promise: { on: "2026-12-27", date: "2026-12-30" } }, c: { promise: { on: "2026-12-26", date: "2026-12-28" } } };
    const r = collect(list, meta, today);
    expect(names(r.ask)).toEqual(["C"]);
    expect(r.wait.map((c) => [c.name, c.why, c.days])).toEqual([["A", "asked", 2], ["B", "promised", 2]]);
    expect(names(collect(list, meta, "2026-12-29").ask)).toEqual(["C", "A"]);
  });
  it("drops a promise once money came in", () => {
    const list = [e("B", 100, "2026-11-01"), e("B", 40, "2026-12-27", "payment")];
    expect(customersOf(list, { b: { promise: { on: "2026-12-27", date: "2026-12-30" } } }, today)[0].promise).toBeUndefined();
  });
  it("turns a spoken day into a date", () => {
    expect(promiseDate(today, { weekday: "friday" })).toBe("2027-01-01");
    expect(promiseDate(today, { weekday: "mon" })).toBe("2027-01-04");
    expect(promiseDate(today, { inDays: 0 })).toBe(today);
    for (const bad of [undefined, {}, { inDays: -2 }, { inDays: 4000 }]) expect(promiseDate(today, bad)).toBeNull();
  });
});

describe("charts", () => {
  it("puts each day in its own column and ignores older days", () => {
    const f = flow([e("A", 100, today), e("A", 40, today, "payment"), e("A", 70, "2026-12-22"), e("A", 900, "2026-12-21")], today, 7);
    expect(f).toHaveLength(7);
    expect(f[6]).toEqual({ date: today, given: 100, got: 40 });
    expect(f[0]).toEqual({ date: "2026-12-22", given: 70, got: 0 });
    expect(f.reduce((s, d) => s + d.given, 0)).toBe(170);
  });
  it("ends the line on the balance", () => {
    const list = [e("A", 40, "2026-12-05", "payment"), e("A", 100, "2026-12-01")];
    expect(running(list).map((p) => p.balance)).toEqual([100, 60]);
  });
});

describe("the demo shop", () => {
  const { entries, meta } = demoShop(today);
  const byKey = Object.fromEntries(meta.map((m) => [m.nameKey, m]));
  it("adds up everywhere", () => {
    const t = totals(entries, byKey, today);
    const owing = customersOf(entries, byKey, today).filter((c) => c.balance > 0);
    expect(t.due).toBe(owing.reduce((s, c) => s + c.balance, 0));
    expect(t.bands.reduce((a, b) => a + b, 0)).toBe(t.due);
    const r = collect(entries, byKey, today);
    expect(r.ask.length + r.wait.length + r.rest.length).toBe(owing.length);
    expect(r.ask[0].name).toBe("Anil Yadav");
  });
});

describe("money that came back", () => {
  it("counts a payment once, only within a week after asking", () => {
    const list = [e("A", 500, "2026-12-01"), e("A", 100, "2026-12-08", "payment"), e("A", 50, "2026-12-20", "payment"), e("B", 70, "2026-12-08", "payment")];
    expect(cameBack(list, { a: { asks: ["2026-12-05", "2026-12-07"] } }, "2026-12-01")).toEqual([{ key: "a", name: "A", amount: 100, asked: "2026-12-07", paid: "2026-12-08" }]);
    expect(cameBack(list, { a: { asks: ["2026-12-09"] } }, "2026-12-01")).toEqual([]);
  });
});

describe("sharing", () => {
  const { entries } = demoShop(today);
  const mohan = customersOf(entries, {}, today).find((c) => c.key === "mohan verma")!;
  it("carries the same balance in the link", () => {
    const back = readStatement(packStatement(statementOf(mohan, { name: "गुप्ता किराना", upi: "shop@bank" }, today)));
    expect(back).toMatchObject({ shop: "गुप्ता किराना", upi: "shop@bank", balance: mohan.balance });
  });
  it("keeps the balance right when old rows are folded away", () => {
    const list = Array.from({ length: 60 }, (_, i) => e("Z", i + 1, "2026-12-01"));
    expect(readStatement(packStatement(statementOf(customersOf(list, {}, today)[0], {}, today)))?.balance).toBe(1830);
  });
  it("refuses a broken link or a bad UPI ID", () => {
    expect(readStatement("nonsense")).toBeNull();
    expect(statementOf(mohan, { upi: "javascript:alert(1)" }, today).upi).toBe("");
  });
  it("writes a CSV no spreadsheet will run", () => {
    expect(toCsv([{ ...e("=SUM(A1)", 5, today), said: 'a "b"' }]).split("\r\n")[1]).toBe(`${today},"'=SUM(A1)",5,,"","a ""b"""`);
  });
});

it.each(["book", "paisa"])("the server copy of %s matches the browser file", (name) => {
  const src = readFileSync(`public/${name}.mjs`, "utf8").replace(/\r\n/g, "\n");
  const { outputText } = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const copy = readFileSync(`api/_lib/${name}.js`, "utf8").replace(/\r\n/g, "\n");
  expect(copy.slice(copy.indexOf("\n") + 1)).toBe(outputText.replace(/\r\n/g, "\n"));
});
