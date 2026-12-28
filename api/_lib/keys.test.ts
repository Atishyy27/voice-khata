import { afterEach, describe, expect, it, vi } from "vitest";
import { keyFault, keyOrder, keysOf, restKey } from "./keys";

afterEach(() => vi.unstubAllEnvs());

describe("key rotation", () => {
  it("takes one key or a comma list, without blanks or repeats", () => {
    vi.stubEnv("SARVAM_API_KEYS", "");
    vi.stubEnv("SARVAM_API_KEY", "one");
    expect(keysOf("SARVAM")).toEqual(["one"]);
    vi.stubEnv("SARVAM_API_KEYS", "a, b,,a");
    expect(keysOf("SARVAM")).toEqual(["a", "b"]);
  });
  it("starts each session on the next key and always offers every key", () => {
    vi.stubEnv("SARVAM_API_KEYS", "k1,k2,k3");
    const firsts = [1, 2, 3].map(() => keyOrder("SARVAM")[0]);
    expect(new Set(firsts)).toEqual(new Set(["k1", "k2", "k3"]));
    expect(keyOrder("SARVAM").sort()).toEqual(["k1", "k2", "k3"]);
  });
  it("puts a refused key last for a minute, then uses it again", () => {
    vi.stubEnv("SARVAM_API_KEYS", "x1,x2");
    restKey("x1", 1000);
    for (let i = 0; i < 4; i++) expect(keyOrder("SARVAM", 2000)).toEqual(["x2", "x1"]);
    expect(new Set([keyOrder("SARVAM", 70_000)[0], keyOrder("SARVAM", 70_000)[0]])).toEqual(new Set(["x1", "x2"]));
  });
  it("changes key only for faults another key can fix", () => {
    expect([401, 402, 403, 429].every(keyFault)).toBe(true);
    expect([400, 404, 500, 503].some(keyFault)).toBe(false);
  });
});
