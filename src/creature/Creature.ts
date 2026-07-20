import type { MaterialId, SlotKind } from "../data/materials";
import { BIOME_MATERIALS } from "../data/materials";
import type { Rng } from "../math/Rng";
import { biomeAt } from "../world/Biome";
import {
  allMaterialIds,
  autoEquip,
  dropPart,
  dropWorstPart,
  emptyMorphology,
  partCount,
  rebuildMorphology,
  takeShed,
  type MorphologyState,
} from "./Morphology";
import { nicheForBiome, resolveNiche, type NicheId } from "./Niche";
import { locomotionFor } from "./Locomotion";
import { stabilityFactor, stumbleChance } from "./Stats";

let nextCreatureId = 1;

export function resetCreatureIds(): void {
  nextCreatureId = 1;
}

export type AiMode = "forage" | "migrate" | "flee" | "fight" | "idle";

export interface Creature {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  energy: number;
  maxEnergy: number;
  hp: number;
  maxHp: number;
  morph: MorphologyState;
  ai: AiMode;
  niche: NicheId;
  targetX: number;
  targetY: number;
  targetCreatureId: number | null;
  cooldown: number;
  age: number;
  possessed: boolean;
  preferredSlot: SlotKind;
  hitFlash: number;
  shedFlash: number;
  /** Skirmish fight timer. */
  skirmishTimer: number;
  /** Core radius from locomotion profile (for render). */
  coreRadius: number;
}

export function createCreature(x: number, y: number, rng: Rng): Creature {
  const biome = biomeAt(x, y);
  const mats = BIOME_MATERIALS[biome];
  let morph = emptyMorphology();

  const starters = [
    rng.pick(mats),
    rng.pick(mats),
    rng.pick(mats),
    rng.chance(0.6) ? rng.pick(mats) : null,
  ].filter(Boolean) as MaterialId[];

  for (const id of starters) {
    morph = autoEquip(morph, id).state;
  }

  const maxEnergy = 100;
  const maxHp = 80 + morph.stats.defence * 10;
  const niche = nicheForBiome(biome);
  const profile = locomotionFor(morph, biome);

  return {
    id: nextCreatureId++,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: rng.range(0, Math.PI * 2),
    energy: maxEnergy * rng.range(0.55, 1),
    maxEnergy,
    hp: maxHp,
    maxHp,
    morph,
    ai: "forage",
    niche,
    targetX: x,
    targetY: y,
    targetCreatureId: null,
    cooldown: 0,
    age: 0,
    possessed: false,
    preferredSlot: "leg",
    hitFlash: 0,
    shedFlash: 0,
    skirmishTimer: 0,
    coreRadius: profile.coreRadius,
  };
}

export function tickCreatureVisual(c: Creature, time: number): void {
  const tile = biomeAt(c.x, c.y);
  c.morph = rebuildMorphology(c.morph, time, c.facing, tile);
  c.niche = resolveNiche(c.morph, tile, c.niche);
  c.coreRadius = locomotionFor(c.morph, tile).coreRadius;
}

export function applyMovement(
  c: Creature,
  intentX: number,
  intentY: number,
  dt: number,
  rng?: Rng,
): void {
  const stats = c.morph.stats;
  const factor = stabilityFactor(stats.stability);
  const maxSpeed = 55 * stats.speed * factor;
  const len = Math.hypot(intentX, intentY);
  let ix = 0;
  let iy = 0;
  if (len > 0.001) {
    ix = intentX / len;
    iy = intentY / len;
    c.facing = Math.atan2(iy, ix);
  }

  // Stumble
  const stumbleRoll = rng ? rng.next() : Math.random();
  if (len > 0.001 && stumbleRoll < stumbleChance(stats.stability) * dt * 3) {
    const jx = rng ? rng.range(-0.8, 0.8) : (Math.random() - 0.5) * 1.6;
    const jy = rng ? rng.range(-0.8, 0.8) : (Math.random() - 0.5) * 1.6;
    ix += jx;
    iy += jy;
  }

  const accel = 220 * factor;
  c.vx += ix * accel * dt;
  c.vy += iy * accel * dt;

  const drag = 1 - Math.min(0.98, 4.5 * dt);
  c.vx *= drag;
  c.vy *= drag;

  const sp = Math.hypot(c.vx, c.vy);
  if (sp > maxSpeed) {
    c.vx = (c.vx / sp) * maxSpeed;
    c.vy = (c.vy / sp) * maxSpeed;
  }

  c.x += c.vx * dt;
  c.y += c.vy * dt;
}

export function drainEnergy(c: Creature, dt: number, moving: boolean): void {
  const moveEffort = moving ? 0.8 : 0;
  const burn = c.morph.stats.energyCost * (1 + moveEffort) * 0.35 * dt;
  c.energy -= burn;
}

export function tryGatherSlot(c: Creature, slot: SlotKind): void {
  c.preferredSlot = slot;
}

export function equipMaterial(
  c: Creature,
  materialId: MaterialId,
  forcedSlot?: SlotKind,
): { dropped: MaterialId | null; slot: SlotKind; before: typeof c.morph.stats; after: typeof c.morph.stats } {
  const before = { ...c.morph.stats };
  const result = autoEquip(c.morph, materialId, forcedSlot ?? c.preferredSlot);
  c.morph = result.state;
  c.maxHp = 80 + c.morph.stats.defence * 10;
  c.hp = Math.min(c.hp, c.maxHp);
  return { dropped: result.dropped, slot: result.slot, before, after: { ...c.morph.stats } };
}

export function manualDrop(c: Creature, slot?: SlotKind): { dropped: MaterialId | null; slot: SlotKind | null } {
  if (slot) {
    const r = dropPart(c.morph, slot);
    c.morph = r.state;
    return { dropped: r.dropped, slot };
  }
  const r = dropWorstPart(c.morph);
  c.morph = r.state;
  return { dropped: r.dropped, slot: r.slot };
}

export function scatterAllParts(c: Creature): MaterialId[] {
  return allMaterialIds(c.morph);
}

export function processShed(c: Creature): MaterialId[] {
  return takeShed(c.morph);
}

export function isAlive(c: Creature): boolean {
  return c.hp > 0 && (c.energy > 0 || partCount(c.morph) > 0);
}

export function describeParts(c: Creature): string {
  const m = c.morph;
  return `L${m.legs.length} S${m.shells.length} W${m.weapons.length} F${m.fluff.length}`;
}
