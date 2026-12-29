import { describe, expect, it } from "vitest";
import { chosenCustomer, onlySaidNames, saidName, skeleton } from "./spoken";
import { forOpen } from "./session";
import type { Entry } from "./types";

const c = (name: string): Entry => ({ id: name, name, nameKey: name.toLowerCase(), amount: 1, direction: "credit", date: "2026-12-20", at: "x" });
const two = [c("Ramesh Sharma"), c("Ramesh Doodhwala"), c("Anil")];

describe("skeleton", () => {
  it("compares a name across scripts", () => {
    for (const w of ["शर्मा", "ಶರ್ಮಾ", "శర్మ", "শর্মা", "Sharma"]) expect(skeleton(w)).toBe("srm");
    expect(skeleton("रमेश")).toBe(skeleton("ramesh"));
    expect(skeleton("दूधवाला")).toBe(skeleton("doodhwala"));
  });
});

describe("names the shopkeeper did not say", () => {
  it("drops an invented surname when two customers fit, so the ledger asks", () => {
    for (const t of ["रमेश का 340 उधार लिखो", "ರಮೇಶ್ ಅವರಿಗೆ 340 ಸಾಲ", "Ramesh ka 340 udhaar"]) expect(saidName(two, "ramesh sharma", t)).toBe("ramesh");
  });
  it("keeps a surname that was said", () => {
    expect(saidName(two, "ramesh sharma", "रमेश शर्मा का 340 उधार")).toBe("ramesh sharma");
    expect(saidName(two, "ramesh doodhwala", "रमेश दूध वाला 50")).toBe("ramesh doodhwala");
    // The model said only "ramesh" though the full name was spoken (fallback models, 29 Dec 2026).
    expect(saidName(two, "ramesh", "रमेश शर्मा का टोटल कितना है")).toBe("ramesh sharma");
    expect(saidName(two, "ramesh", "Ramesh Doodhwala ka total")).toBe("ramesh doodhwala");
    expect(saidName(two, "ramesh", "रमेश का टोटल")).toBe("ramesh");
  });
  it("keeps the full name when only one customer fits", () => {
    expect(saidName([c("Ramesh Sharma")], "ramesh sharma", "रमेश का 340")).toBe("ramesh sharma");
  });
  it("fixes entries and balance questions, nothing else", () => {
    const q = onlySaidNames(two, { kind: "query_total", name: "Ramesh Sharma", nameKey: "ramesh sharma" }, "रमेश का टोटल");
    expect(q.nameKey).toBe("ramesh");
    const r = { kind: "remove_last" as const };
    expect(onlySaidNames(two, r, "हटा दो")).toBe(r);
  });
});

describe("the khata open on the page", () => {
  const mohan = { name: "Mohan Verma", nameKey: "mohan verma" };
  const e = (nameKey: string) => ({ name: nameKey, nameKey, amount: 340, direction: "credit" as const, dayOffset: 0 });
  it("takes an entry with no name, and never one with a name", () => {
    expect(forOpen({ kind: "add", entries: [e("")] }, mohan).entries![0].nameKey).toBe("mohan verma");
    expect(forOpen({ kind: "add", entries: [e("sita")] }, mohan).entries![0].nameKey).toBe("sita");
    expect(forOpen({ kind: "add", entries: [e("")] }).entries![0].nameKey).toBe("");
  });
  it("never takes इसने or uske for a name", () => {
    expect(forOpen({ kind: "promise", name: "इसने", nameKey: "isne", due: { weekday: "friday" } }, mohan).nameKey).toBe("mohan verma");
    expect(forOpen({ kind: "query_total", name: "", nameKey: "" }, mohan).nameKey).toBe("mohan verma");
    expect(forOpen({ kind: "promise", name: "Anil", nameKey: "anil" }, mohan).nameKey).toBe("anil");
    expect(forOpen({ kind: "add", entries: [e("uske")] }).entries![0].nameKey).toBe("");
  });
});

describe("one spoken amount", () => {
  const e = (nameKey: string, amount: number) => ({ name: nameKey, nameKey, amount, direction: "credit" as const, dayOffset: 0 });
  it("is one entry even when the model lists every Ramesh", () => {
    for (const second of [340, 0]) {
      const r = onlySaidNames(two, { kind: "add", entries: [e("ramesh sharma", 340), e("ramesh doodhwala", second)] }, "रमेश का 340 उधार लिखो");
      expect(r.entries).toEqual([e("ramesh", 340)]);
    }
  });
  it("keeps two people and two amounts apart", () => {
    const both = [e("anil", 500), e("anil", 200)];
    expect(onlySaidNames(two, { kind: "add", entries: both }, "अनिल का 500 उधार, कल 200 दिया था").entries).toEqual(both);
  });
});

describe("a bare name answering which Ramesh", () => {
  const cs = [{ name: "Ramesh Sharma", nameKey: "ramesh sharma" }, { name: "Ramesh Doodhwala", nameKey: "ramesh doodhwala" }];
  const state = { entries: two, lastIds: [], pending: { intent: { kind: "add" as const, entries: [] }, candidates: cs } };
  it("is read without the model", () => {
    for (const t of ["शर्मा जी वाले", "Sharma ji", "ರಮೇಶ್ ಶರ್ಮಾ"]) expect(chosenCustomer(state, t)?.nameKey).toBe("ramesh sharma");
    expect(chosenCustomer(state, "दूध वाला")?.nameKey).toBe("ramesh doodhwala");
  });
  it("leaves anything longer or unclear to the model", () => {
    for (const t of ["रमेश", "शर्मा का टोटल कितना है", "शर्मा का 50 लिखो", "हटा दो"]) expect(chosenCustomer(state, t)).toBeNull();
  });
});
