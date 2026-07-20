import { describe, expect, it } from "vitest";
import { Rng, parseSeed } from "./Rng";

describe("Rng", () => {
  it("is deterministic for the same seed", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const seqA = [a.next(), a.next(), a.range(0, 10), a.pick(["x", "y", "z"])];
    const seqB = [b.next(), b.next(), b.range(0, 10), b.pick(["x", "y", "z"])];
    expect(seqA).toEqual(seqB);
  });

  it("diverges for different seeds", () => {
    const a = new Rng(1);
    const b = new Rng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it("parses numeric and string seeds", () => {
    expect(parseSeed("12345")).toBe(12345);
    expect(parseSeed("forest-weird")).toBeTypeOf("number");
    expect(parseSeed(null)).toBeNull();
  });
});
