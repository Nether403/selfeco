import { describe, expect, it } from "vitest";
import {
  autoEquip,
  dropWorstPart,
  emptyMorphology,
  partCount,
  rebuildMorphology,
} from "./Morphology";

describe("morphology assembly", () => {
  it("rebuilds assembled parts each call from equipped materials only", () => {
    let m = emptyMorphology();
    m = autoEquip(m, "branch", "leg").state;
    m = autoEquip(m, "stone", "shell").state;
    m = autoEquip(m, "glass", "weapon").state;
    m = autoEquip(m, "leaf", "fluff").state;

    const a = rebuildMorphology(m, 0, 0);
    const b = rebuildMorphology(m, 1.5, Math.PI / 4);

    expect(a.assembled.length).toBe(4);
    expect(b.assembled.length).toBe(4);
    expect(a.assembled.every((p) => ["branch", "stone", "glass", "leaf"].includes(p.materialId))).toBe(
      true,
    );
    // Per-frame: angles/offsets change with time/facing
    const legA = a.assembled.find((p) => p.slot === "leg")!;
    const legB = b.assembled.find((p) => p.slot === "leg")!;
    expect(legA.angle).not.toBe(legB.angle);
  });

  it("replaces and returns dropped material when slot is full", () => {
    let m = emptyMorphology();
    for (let i = 0; i < 3; i++) {
      m = autoEquip(m, "stone", "shell").state;
    }
    expect(m.shells.length).toBe(3);
    const result = autoEquip(m, "crystal", "shell");
    expect(result.dropped).toBe("stone");
    expect(result.state.shells.length).toBe(3);
    expect(result.state.shells.some((p) => p.materialId === "crystal")).toBe(true);
  });

  it("drops worst part back for ecosystem recycling", () => {
    let m = emptyMorphology();
    m = autoEquip(m, "sand", "fluff").state;
    m = autoEquip(m, "crystal", "shell").state;
    const before = partCount(m);
    const r = dropWorstPart(m);
    expect(r.dropped).not.toBeNull();
    expect(partCount(r.state)).toBe(before - 1);
  });
});
