import {
  BASE_ATTACK,
  BASE_DEFENCE,
  BASE_ENERGY_COST,
  BASE_SPEED,
  BASE_STABILITY,
  LEG_SEGMENT_SPEED,
  LEG_SEGMENT_STABILITY,
  SHELL_LAYER_DEFENCE,
  SHELL_LAYER_ENERGY,
  STABILITY_THRESHOLD,
} from "../data/formulas";
import { materialDef, type MaterialId } from "../data/materials";

export interface CreatureStats {
  speed: number;
  stability: number;
  defence: number;
  energyCost: number;
  attack: number;
  legCount: number;
  shellCount: number;
  weaponCount: number;
  fluffCount: number;
}

export interface EquippedParts {
  legs: MaterialId[];
  shells: MaterialId[];
  weapons: MaterialId[];
  fluff: MaterialId[];
}

export function computeStats(parts: EquippedParts): CreatureStats {
  let speed = BASE_SPEED;
  let stability = BASE_STABILITY;
  let defence = BASE_DEFENCE;
  let energyCost = BASE_ENERGY_COST;
  let attack = BASE_ATTACK;

  const all = [...parts.legs, ...parts.shells, ...parts.weapons, ...parts.fluff];
  for (const id of all) {
    const c = materialDef(id).contrib;
    speed += c.speed;
    stability += c.stability;
    defence += c.defence;
    energyCost += c.energyCost;
    attack += c.attack;
  }

  const legCount = parts.legs.length;
  const shellCount = parts.shells.length;

  // Explicit trade-offs from plan
  for (let i = 0; i < legCount; i++) {
    speed *= LEG_SEGMENT_SPEED;
    stability *= LEG_SEGMENT_STABILITY;
  }
  for (let i = 0; i < shellCount; i++) {
    defence *= SHELL_LAYER_DEFENCE;
    energyCost *= SHELL_LAYER_ENERGY;
  }

  // Floor energy cost so creatures always burn something
  energyCost = Math.max(0.25, energyCost);
  speed = Math.max(0.15, speed);
  stability = Math.max(0.05, stability);
  defence = Math.max(0.1, defence);
  attack = Math.max(0.05, attack);

  return {
    speed,
    stability,
    defence,
    energyCost,
    attack,
    legCount,
    shellCount,
    weaponCount: parts.weapons.length,
    fluffCount: parts.fluff.length,
  };
}

export function stabilityFactor(stability: number): number {
  if (stability >= STABILITY_THRESHOLD) return 1;
  return Math.max(0.25, stability / STABILITY_THRESHOLD);
}

export function stumbleChance(stability: number): number {
  if (stability >= STABILITY_THRESHOLD) return 0;
  return Math.min(0.55, (STABILITY_THRESHOLD - stability) * 1.2);
}
