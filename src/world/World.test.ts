import { describe, expect, it } from "vitest";
import { createWorld } from "../world/World";

describe("seeded world", () => {
  it("reproduces the same opening landscape for a seed", () => {
    const a = createWorld(424242);
    const b = createWorld(424242);
    expect(a.seed).toBe(424242);
    expect(a.materials.length).toBe(b.materials.length);
    expect(a.creatures.length).toBe(b.creatures.length);
    expect(a.materials[0]!.materialId).toBe(b.materials[0]!.materialId);
    expect(a.materials[0]!.x).toBeCloseTo(b.materials[0]!.x, 8);
    expect(a.creatures[0]!.x).toBeCloseTo(b.creatures[0]!.x, 8);
    expect(a.creatures[0]!.niche).toBe(b.creatures[0]!.niche);
    expect(a.creatures[0]!.morph.legs.map((p) => p.materialId)).toEqual(
      b.creatures[0]!.morph.legs.map((p) => p.materialId),
    );
  });

  it("differs across seeds", () => {
    const a = createWorld(1);
    const b = createWorld(999);
    expect(a.creatures[0]!.x).not.toBeCloseTo(b.creatures[0]!.x, 5);
  });
});
