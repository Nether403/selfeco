import { describe, expect, it } from "vitest";
import {
  materialMatchesNiche,
  nicheDef,
  nicheForBiome,
  NICHES,
} from "./Niche";

describe("AI niches", () => {
  it("maps biomes to specialist niches", () => {
    expect(nicheForBiome("arctic")).toBe("arctic_tank");
    expect(nicheForBiome("desert")).toBe("desert_skirmisher");
    expect(nicheForBiome("forest")).toBe("forest_stabilizer");
    expect(nicheForBiome("industrial")).toBe("industrial_harvester");
  });

  it("prefers niche materials and tags", () => {
    const tank = nicheDef("arctic_tank");
    expect(materialMatchesNiche("crystal", tank)).toBe(true);
    expect(materialMatchesNiche("glass", tank)).toBe(false);

    const skirm = nicheDef("desert_skirmisher");
    expect(materialMatchesNiche("glass", skirm)).toBe(true);
    expect(materialMatchesNiche("bone", skirm)).toBe(true);
  });

  it("uses different fight/flee thresholds for tank vs skirmisher", () => {
    const tank = NICHES.arctic_tank;
    const skirm = NICHES.desert_skirmisher;
    expect(tank.fightRatio).toBeLessThan(skirm.fleeRatio + 0.5);
    expect(tank.fleeRatio).toBeGreaterThan(skirm.fleeRatio);
    expect(skirm.skirmish).toBe(true);
    expect(tank.skirmish).toBe(false);
    expect(tank.preferShell).toBe(true);
    expect(skirm.preferWeapon).toBe(true);
  });
});
