import { materialDef, type MaterialId, type MaterialTag } from "../data/materials";
import type { BiomeId } from "../world/Biome";
import { dominantBiome } from "./Locomotion";
import type { MorphologyState } from "./Morphology";

export type NicheId =
  | "arctic_tank"
  | "desert_skirmisher"
  | "forest_stabilizer"
  | "industrial_harvester";

export interface NicheDef {
  id: NicheId;
  homeBiome: BiomeId;
  /** Preferred material tags when foraging. */
  preferTags: MaterialTag[];
  /** Preferred material ids (stronger than tags). */
  preferIds: MaterialId[];
  /** Avoid equipping these tags when possible. */
  avoidTags: MaterialTag[];
  forageRange: number;
  threatRange: number;
  /** Fight if myPower > theirPower * fightRatio and energy ok. */
  fightRatio: number;
  /** Flee if theirPower > myPower * fleeRatio. */
  fleeRatio: number;
  minFightEnergy: number;
  /** Skirmishers fight briefly then flee. */
  skirmish: boolean;
  preferShell: boolean;
  preferWeapon: boolean;
  preferLeg: boolean;
  preferFluff: boolean;
}

export const NICHES: Record<NicheId, NicheDef> = {
  arctic_tank: {
    id: "arctic_tank",
    homeBiome: "arctic",
    preferTags: ["shell"],
    preferIds: ["crystal", "ice", "fur"],
    avoidTags: [],
    forageRange: 380,
    threatRange: 100,
    fightRatio: 0.85,
    fleeRatio: 1.35,
    minFightEnergy: 20,
    skirmish: false,
    preferShell: true,
    preferWeapon: false,
    preferLeg: true,
    preferFluff: true,
  },
  desert_skirmisher: {
    id: "desert_skirmisher",
    homeBiome: "desert",
    preferTags: ["sharp"],
    preferIds: ["glass", "bone"],
    avoidTags: ["shell"],
    forageRange: 460,
    threatRange: 140,
    fightRatio: 0.95,
    fleeRatio: 0.75,
    minFightEnergy: 18,
    skirmish: true,
    preferShell: false,
    preferWeapon: true,
    preferLeg: true,
    preferFluff: false,
  },
  forest_stabilizer: {
    id: "forest_stabilizer",
    homeBiome: "forest",
    preferTags: ["structural", "soft"],
    preferIds: ["branch", "leaf", "stone"],
    avoidTags: ["sharp"],
    forageRange: 360,
    threatRange: 130,
    fightRatio: 1.35,
    fleeRatio: 0.7,
    minFightEnergy: 35,
    skirmish: false,
    preferShell: false,
    preferWeapon: false,
    preferLeg: true,
    preferFluff: true,
  },
  industrial_harvester: {
    id: "industrial_harvester",
    homeBiome: "industrial",
    preferTags: ["structural", "shell"],
    preferIds: ["pipe", "gear", "cable"],
    avoidTags: [],
    forageRange: 520,
    threatRange: 110,
    fightRatio: 1.0,
    fleeRatio: 1.05,
    minFightEnergy: 22,
    skirmish: false,
    preferShell: true,
    preferWeapon: false,
    preferLeg: true,
    preferFluff: false,
  },
};

const BIOME_TO_NICHE: Record<BiomeId, NicheId> = {
  arctic: "arctic_tank",
  desert: "desert_skirmisher",
  forest: "forest_stabilizer",
  industrial: "industrial_harvester",
};

export function nicheForBiome(biome: BiomeId): NicheId {
  return BIOME_TO_NICHE[biome];
}

export function nicheDef(id: NicheId): NicheDef {
  return NICHES[id];
}

/** Refresh niche from dominant morphology when body shifts hard. */
export function resolveNiche(state: MorphologyState, tileBiome: BiomeId, current: NicheId): NicheId {
  const dom = dominantBiome(state, tileBiome);
  const next = nicheForBiome(dom);
  // Stick to current unless dominant biome clearly changed
  if (next === current) return current;
  const counts: Record<BiomeId, number> = {
    forest: 0,
    desert: 0,
    industrial: 0,
    arctic: 0,
  };
  const ids = [
    ...state.legs,
    ...state.shells,
    ...state.weapons,
    ...state.fluff,
  ].map((p) => p.materialId);
  for (const id of ids) counts[materialDef(id).biome]++;
  const home = NICHES[current].homeBiome;
  if (counts[dom] >= counts[home] + 2) return next;
  return current;
}

export function materialMatchesNiche(materialId: MaterialId, niche: NicheDef): boolean {
  if (niche.preferIds.includes(materialId)) return true;
  const tags = materialDef(materialId).tags;
  if (niche.avoidTags.some((t) => tags.includes(t)) && !niche.preferIds.includes(materialId)) {
    return false;
  }
  return niche.preferTags.some((t) => tags.includes(t));
}
