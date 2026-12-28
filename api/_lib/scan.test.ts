import { describe, expect, it } from "vitest";
import { isPhoto, rowDate, toRows } from "./scan";

const today = "2026-12-28";
describe("rows from a photographed khata", () => {
  const text = "Date Naam Udhaar Jama\n2/12 Ramesh Sharma 340\n5/12 Sunita chai 1,250 udhaar\n9/12 Ramesh 200 jama";
  it("keeps only amounts that are on the page", () => {
    const rows = toRows({ rows: [{ name: "Ramesh Sharma", amount: 340, side: "unknown", date: "2/12" }, { name: "Sunita", amount: 1250, side: "udhaar", note: "chai" }, { name: "Ghost", amount: 999, side: "udhaar" }] }, text, today);
    expect(rows).toEqual([
      { name: "Ramesh Sharma", amount: 340, direction: "credit", sure: false, date: "2026-12-02" },
      { name: "Sunita", amount: 1250, direction: "credit", sure: true, note: "chai" },
    ]);
  });
  it("believes the words on the line, not the model, about jama", () => {
    expect(toRows({ rows: [{ name: "Ramesh", amount: 200, side: "udhaar" }] }, text, today)[0]).toMatchObject({ direction: "payment", sure: true });
    expect(toRows({ rows: [{ name: "Ramesh Sharma", amount: 340, side: "jama" }] }, text, today)[0]).toMatchObject({ direction: "credit", sure: false });
  });
  it("survives nonsense from the model", () => {
    for (const bad of [null, {}, { rows: "x" }, { rows: [null, 5, { name: "<b>", amount: "340" }, { name: "A", amount: -340 }, { name: "A", amount: 3.4 }] }]) expect(toRows(bad, text, today)).toEqual([]);
  });
  it("reads a day and month as the latest one not in the future", () => {
    expect(rowDate("9/12", today)).toBe("2026-12-09");
    expect(rowDate("30/12", today)).toBe("2025-12-30");
    expect(rowDate("5-1-25", today)).toBe("2025-01-05");
    for (const bad of ["31/2", "40/1", "", "kal", "1/1/2050", undefined]) expect(rowDate(bad, today)).toBeUndefined();
  });
  it("accepts photos by their bytes, not their name", () => {
    expect(isPhoto(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true);
    expect(isPhoto(Buffer.from("<svg onload=alert(1)>"))).toBe(false);
  });
});
