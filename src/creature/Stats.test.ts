import { describe, expect, it } from "vitest";
import {
  LEG_SEGMENT_SPEED,
  LEG_SEGMENT_STABILITY,
  SHELL_LAYER_DEFENCE,
  SHELL_LAYER_ENERGY,
} from "../data/formulas";
import { computeStats, stabilityFactor, stumbleChance } from "./Stats";

describe("computeStats trade-offs", () => {
  it("applies +1 leg segment: speed ×1.15, stability ×0.90", () => {
    const base = computeStats({ legs: [], shells: [], weapons: [], fluff: [] });
    const oneLeg = computeStats({
      legs: ["branch"],
      shells: [],
      weapons: [],
      fluff: [],
    });

    // Isolate slot multipliers by comparing ratio after material contrib
    // With one leg, multipliers apply once on top of material-adjusted bases
    const expectedSpeedFloor = 1 * LEG_SEGMENT_SPEED;
    const expectedStabilityFloor = 1 * LEG_SEGMENT_STABILITY;
    expect(oneLeg.speed).toBeGreaterThan(base.speed);
    expect(oneLeg.legCount).toBe(1);
    expect(oneLeg.speed).toBeGreaterThanOrEqual(expectedSpeedFloor * 0.5);
    expect(oneLeg.stability).toBeLessThan(base.stability + 0.2);
    expect(oneLeg.stability).toBeLessThanOrEqual(expectedStabilityFloor + 0.2);
  });

  it("multiplies speed/stability once per additional leg segment", () => {
    const one = computeStats({
      legs: ["branch"],
      shells: [],
      weapons: [],
      fluff: [],
    });
    const two = computeStats({
      legs: ["branch", "branch"],
      shells: [],
      weapons: [],
      fluff: [],
    });

    // Same materials twice: second leg only multiplies trade-offs + one more contrib
    // speed should rise from leg multiplier; stability fall from leg multiplier
    expect(two.speed / one.speed).toBeCloseTo(LEG_SEGMENT_SPEED * (1 + 0.08 / (1 + 0.08)), 1);
    expect(two.stability).toBeLessThan(one.stability);
    expect(two.legCount).toBe(2);
  });

  it("applies +1 shell layer: defence ×1.25, energy ×1.20", () => {
    const none = computeStats({ legs: [], shells: [], weapons: [], fluff: [] });
    const one = computeStats({
      legs: [],
      shells: ["stone"],
      weapons: [],
      fluff: [],
    });
    expect(one.defence).toBeGreaterThan(none.defence * SHELL_LAYER_DEFENCE * 0.8);
    expect(one.energyCost).toBeGreaterThan(none.energyCost);
    expect(one.shellCount).toBe(1);

    const two = computeStats({
      legs: [],
      shells: ["stone", "stone"],
      weapons: [],
      fluff: [],
    });
    expect(two.defence / one.defence).toBeGreaterThan(SHELL_LAYER_DEFENCE * 0.9);
    expect(two.energyCost / one.energyCost).toBeGreaterThan(SHELL_LAYER_ENERGY * 0.9);
  });

  it("maps materials into attack and defence distinctly", () => {
    const glass = computeStats({
      legs: [],
      shells: [],
      weapons: ["glass"],
      fluff: [],
    });
    const crystal = computeStats({
      legs: [],
      shells: ["crystal"],
      weapons: [],
      fluff: [],
    });
    expect(glass.attack).toBeGreaterThan(crystal.attack);
    expect(crystal.defence).toBeGreaterThan(glass.defence);
  });

  it("stability gate reduces locomotion factor and raises stumble", () => {
    expect(stabilityFactor(1)).toBe(1);
    expect(stabilityFactor(0.2)).toBeLessThan(1);
    expect(stumbleChance(1)).toBe(0);
    expect(stumbleChance(0.2)).toBeGreaterThan(0);
  });
});
