import { describe, expect, it } from "vitest";
import { REMINDER_LANGS, reminder } from "./reminder";
import { stampWords } from "./session";
import type { Entry, Op } from "./types";

describe("payment reminder", () => {
  it("covers 11 languages, each with the name and the exact amount once", () => {
    expect(REMINDER_LANGS).toHaveLength(11);
    for (const lang of REMINDER_LANGS) {
      const r = reminder("Ramesh", 340, lang);
      expect(r.lang).toBe(lang);
      expect(r.text).toContain("Ramesh");
      expect(r.text.match(/\d+/g)).toEqual(["340"]);
    }
  });
  it("falls back to Hindi for anything else", () => {
    for (const bad of ["ur-IN", "toString", undefined, 5]) expect(reminder("Ramesh", 340, bad).lang).toBe("hi-IN");
  });
});

describe("spoken words kept with an entry", () => {
  const entry = { id: "a", name: "Ramesh", nameKey: "ramesh", amount: 340, direction: "credit", date: "2026-12-28", at: "x" } as Entry;
  it("stamps added entries only, in the ops and in the session's copy", () => {
    const ops: Op[] = [{ op: "add", entry }, { op: "remove", id: "b" }];
    const out = stampWords(ops, [entry, { ...entry, id: "old" }], "रमेश का 340 उधार");
    expect((out.ops[0] as { entry: Entry }).entry.said).toBe("रमेश का 340 उधार");
    expect(out.ops[1]).toEqual({ op: "remove", id: "b" });
    expect(out.entries.map((e) => e.said)).toEqual(["रमेश का 340 उधार", undefined]);
  });
  it("cuts very long speech", () => {
    expect(stampWords([{ op: "add", entry }], [entry], "क".repeat(500)).entries[0].said).toHaveLength(240);
  });
});

it("the home page shows the same lines the app sends", async () => {
  const { LINES } = (await import("../../public/reminders.mjs" as string)) as { LINES: Record<string, string> };
  expect(LINES).toEqual(Object.fromEntries(REMINDER_LANGS.map((l) => [l, reminder("Mohan", 2600, l).text])));
});
