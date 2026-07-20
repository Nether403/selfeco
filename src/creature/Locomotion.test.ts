import { describe, expect, it } from "vitest";
import {
  autoEquip,
  emptyMorphology,
  rebuildMorphology,
} from "./Morphology";
import { dominantBiome, LOCOMOTION_PROFILES } from "./Locomotion";

describe("locomotion profiles", () => {
  it("picks dominant equipped biome with tile fallback on ties", () => {
    let m = emptyMorphology();
    m = autoEquip(m, "branch", "leg").state;
    m = autoEquip(m, "branch", "leg").state;
    m = autoEquip(m, "pipe", "leg").state;
    expect(dominantBiome(m, "desert")).toBe("forest");

    let tied = emptyMorphology();
    tied = autoEquip(tied, "branch", "leg").state;
    tied = autoEquip(tied, "pipe", "leg").state;
    expect(dominantBiome(tied, "industrial")).toBe("industrial");
  });

  it("assembles Forest bilateral vs Industrial rigid legs differently", () => {
    let forest = emptyMorphology();
    forest = autoEquip(forest, "branch", "leg").state;
    forest = autoEquip(forest, "branch", "leg").state;
    forest = autoEquip(forest, "stone", "shell").state;
    forest = autoEquip(forest, "leaf", "fluff").state;

    let industrial = emptyMorphology();
    industrial = autoEquip(industrial, "pipe", "leg").state;
    industrial = autoEquip(industrial, "pipe", "leg").state;
    industrial = autoEquip(industrial, "gear", "shell").state;
    industrial = autoEquip(industrial, "cable", "fluff").state;

    const f = rebuildMorphology(forest, 0.5, 0, "forest");
    const i = rebuildMorphology(industrial, 0.5, 0, "industrial");

    const fLegs = f.assembled.filter((p) => p.slot === "leg");
    const iLegs = i.assembled.filter((p) => p.slot === "leg");
    expect(fLegs.length).toBe(2);
    expect(iLegs.length).toBe(2);

    // Different layout → different base angles at same facing/time
    expect(fLegs[0]!.angle).not.toBeCloseTo(iLegs[0]!.angle, 2);
    expect(fLegs[0]!.lx).not.toBeCloseTo(iLegs[0]!.lx, 2);

    // Industrial shell spins faster in profile
    expect(LOCOMOTION_PROFILES.industrial.shellSpin).toBeGreaterThan(
      LOCOMOTION_PROFILES.forest.shellSpin,
    );
  });

  it("shortens worn legs", () => {
    let m = emptyMorphology();
    m = autoEquip(m, "branch", "leg").state;
    m.legs[0]!.durability = 0.2;
    const worn = rebuildMorphology(m, 0, 0, "forest");
    m.legs[0]!.durability = 1;
    const fresh = rebuildMorphology(m, 0, 0, "forest");
    const wornLeg = worn.assembled.find((p) => p.slot === "leg")!;
    const freshLeg = fresh.assembled.find((p) => p.slot === "leg")!;
    expect(wornLeg.length).toBeLessThan(freshLeg.length);
  });
});
