import { describe, expect, it } from "vitest";
import { enter, leave, sameSite } from "./guard";
import { amountsMakeSense } from "./session";
import { validMeta } from "./session";

describe("who may open a session", () => {
  it("refuses a page on another site and allows our own", () => {
    expect(sameSite("https://evil.example", "khata-bolo.vercel.app")).toBe(false);
    expect(sameSite("null", "khata-bolo.vercel.app")).toBe(false);
    expect(sameSite("https://khata-bolo.vercel.app", "khata-bolo.vercel.app")).toBe(true);
    expect(sameSite(undefined, "khata-bolo.vercel.app")).toBe(true);
  });
  it("holds one address to 25 at once and 250 an hour, exactly", () => {
    expect(Array.from({ length: 40 }, () => enter("a", 0)).filter(Boolean)).toHaveLength(25);
    leave("a");
    expect(enter("a", 1)).toBe(true);
    let n = 0;
    for (let i = 0; i < 300; i++) if (enter("b", 10)) { n++; leave("b"); }
    expect(n).toBe(250);
    expect(enter("b", 3600_011)).toBe(true);
  });
});

describe("amounts that make no sense", () => {
  const add = (amount: number) => ({ kind: "add" as const, entries: [{ name: "Mohan", nameKey: "mohan", amount, direction: "credit" as const, dayOffset: 0 }] });
  it("asks again instead of writing them", () => {
    for (const [a, said] of [[99999999999999, "मोहन का 99999999999999 उधार"], [500, "मोहन का -500 उधार"], [500, "मोहन का −500"], [13, "मोहन का 12.75 उधार"]] as const) {
      expect(amountsMakeSense(add(a), said).entries![0].amount).toBe(0);
    }
  });
  it("leaves normal ones alone", () => {
    for (const [a, said] of [[340, "रमेश का 340 उधार"], [1200, "डिनर 1,200"], [500, "mohan - 500 udhaar"], [100, "28.12 ko 100 diye"]] as const) {
      expect(amountsMakeSense(add(a), said).entries![0].amount).toBe(a);
    }
  });
});

it("keeps a prototype name from being special", () => {
  const m = validMeta([{ nameKey: "__proto__", asked: "2026-12-01" }]);
  expect(({} as { asked?: string }).asked).toBeUndefined();
  expect(Object.keys(m)).toEqual(["__proto__"]);
});
