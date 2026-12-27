import { describe, expect, it } from "vitest";
import { level, SILENCE_RMS, sttCode, ttsCode } from "./sarvam";

const frame = (v: number) => {
  const b = Buffer.alloc(1024);
  for (let i = 0; i < 512; i++) b.writeInt16LE(i % 2 ? v : -v, i * 2);
  return b;
};

describe("silence guard", () => {
  it("treats digital silence and faint hiss as nothing said", () => {
    expect(level(Buffer.alloc(1024))).toBeLessThan(SILENCE_RMS);
    expect(level(frame(20))).toBeLessThan(SILENCE_RMS);
  });
  it("lets quiet speech through", () => expect(level(frame(300))).toBeGreaterThan(SILENCE_RMS));
  it("copes with an empty frame", () => expect(level(Buffer.alloc(0))).toBe(0));
});

describe("Sarvam language codes", () => {
  it("uses a different Odia code for hearing and speaking", () => {
    expect(sttCode("or-IN", "bn-IN")).toBe("or-IN");
    expect(ttsCode("or-IN", "bn-IN")).toBe("od-IN");
  });
  it("hears Urdu directly but borrows a voice for it", () => {
    expect(sttCode("ur-IN", "hi-IN")).toBe("ur-IN");
    expect(ttsCode("ur-IN", "hi-IN")).toBe("hi-IN");
  });
  it("borrows both for a language Sarvam does not list", () => {
    expect(sttCode("tcy-IN", "kn-IN")).toBe("kn-IN");
    expect(ttsCode("tcy-IN", "kn-IN")).toBe("kn-IN");
  });
});
