import { materialDef, type MaterialId } from "../data/materials";
import type { BiomeId } from "../world/Biome";
import type { MorphologyState } from "./Morphology";

export type LegLayout = "radial" | "bilateral" | "staggered" | "rigid";

export interface LocomotionProfile {
  biome: BiomeId;
  strideFreq: number;
  strideAmp: number;
  legLayout: LegLayout;
  stanceRadius: number;
  shellSpin: number;
  shellScale: number;
  weaponBias: number;
  weaponSpread: number;
  coreRadius: number;
  legLengthScale: number;
  fluffSway: number;
}

export const LOCOMOTION_PROFILES: Record<BiomeId, LocomotionProfile> = {
  forest: {
    biome: "forest",
    strideFreq: 5,
    strideAmp: 0.28,
    legLayout: "bilateral",
    stanceRadius: 9,
    shellSpin: 0.08,
    shellScale: 1,
    weaponBias: 10,
    weaponSpread: 0.4,
    coreRadius: 7.5,
    legLengthScale: 1,
    fluffSway: 0.45,
  },
  industrial: {
    biome: "industrial",
    strideFreq: 10,
    strideAmp: 0.12,
    legLayout: "rigid",
    stanceRadius: 7,
    shellSpin: 1.2,
    shellScale: 0.95,
    weaponBias: 11,
    weaponSpread: 0.55,
    coreRadius: 6.5,
    legLengthScale: 0.9,
    fluffSway: 0.15,
  },
  desert: {
    biome: "desert",
    strideFreq: 9,
    strideAmp: 0.45,
    legLayout: "staggered",
    stanceRadius: 8,
    shellSpin: 0.15,
    shellScale: 0.85,
    weaponBias: 14,
    weaponSpread: 0.35,
    coreRadius: 6,
    legLengthScale: 1.35,
    fluffSway: 0.35,
  },
  arctic: {
    biome: "arctic",
    strideFreq: 3.5,
    strideAmp: 0.18,
    legLayout: "radial",
    stanceRadius: 11,
    shellSpin: 0.05,
    shellScale: 1.25,
    weaponBias: 9,
    weaponSpread: 0.5,
    coreRadius: 9,
    legLengthScale: 0.85,
    fluffSway: 0.25,
  },
};

/** Majority material biome; ties fall back to tile biome. */
export function dominantBiome(
  state: MorphologyState,
  tileBiome: BiomeId,
): BiomeId {
  const counts: Record<BiomeId, number> = {
    forest: 0,
    desert: 0,
    industrial: 0,
    arctic: 0,
  };
  const ids: MaterialId[] = [
    ...state.legs.map((p) => p.materialId),
    ...state.shells.map((p) => p.materialId),
    ...state.weapons.map((p) => p.materialId),
    ...state.fluff.map((p) => p.materialId),
  ];
  if (ids.length === 0) return tileBiome;
  for (const id of ids) {
    counts[materialDef(id).biome]++;
  }
  let best: BiomeId = tileBiome;
  let bestN = -1;
  let tie = false;
  for (const id of Object.keys(counts) as BiomeId[]) {
    if (counts[id] > bestN) {
      bestN = counts[id];
      best = id;
      tie = false;
    } else if (counts[id] === bestN && counts[id] > 0) {
      tie = true;
    }
  }
  return tie ? tileBiome : best;
}

export function locomotionFor(
  state: MorphologyState,
  tileBiome: BiomeId,
): LocomotionProfile {
  return LOCOMOTION_PROFILES[dominantBiome(state, tileBiome)];
}

/** Leg base angle for a layout profile. */
export function legBaseAngle(
  layout: LegLayout,
  index: number,
  legCount: number,
  facing: number,
): number {
  const n = Math.max(1, legCount);
  switch (layout) {
    case "bilateral": {
      // Pair left/right along facing axis
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      const rows = Math.ceil(n / 2);
      const along = ((row + 0.5) / rows - 0.5) * 1.1;
      return facing + side * (Math.PI / 2 + 0.15) + along * 0.35;
    }
    case "staggered": {
      const t = (index + 0.5) / n;
      return facing + Math.PI * 0.55 + t * Math.PI * 1.1 + (index % 2) * 0.2;
    }
    case "rigid": {
      // Mechanical radial with fixed 90° snaps bias
      const step = (Math.PI * 2) / n;
      return facing + index * step + Math.PI / 4;
    }
    case "radial":
    default:
      return facing + (index / n) * Math.PI * 2 + Math.PI / 2;
  }
}
