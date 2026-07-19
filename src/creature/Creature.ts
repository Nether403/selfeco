import type { MaterialId, SlotKind } from "../data/materials";
import { pick, randRange } from "../math/Vec2";
import { BIOME_MATERIALS } from "../data/materials";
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
import { stabilityFactor, stumbleChance } from "./Stats";

let nextCreatureId = 1;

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
  targetX: number;
  targetY: number;
  targetCreatureId: number | null;
  cooldown: number;
  age: number;
  possessed: boolean;
  preferredSlot: SlotKind;
  hitFlash: number;
}

export function createCreature(x: number, y: number): Creature {
  const biome = biomeAt(x, y);
  const mats = BIOME_MATERIALS[biome];
  let morph = emptyMorphology();

  // Starter scraps from local biome
  const starters = [
    pick(mats),
    pick(mats),
    pick(mats),
    Math.random() > 0.4 ? pick(mats) : null,
  ].filter(Boolean) as MaterialId[];

  for (const id of starters) {
    morph = autoEquip(morph, id).state;
  }

  const maxEnergy = 100;
  const maxHp = 80 + morph.stats.defence * 10;

  return {
    id: nextCreatureId++,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: randRange(0, Math.PI * 2),
    energy: maxEnergy * randRange(0.55, 1),
    maxEnergy,
    hp: maxHp,
    maxHp,
    morph,
    ai: "forage",
    targetX: x,
    targetY: y,
    targetCreatureId: null,
    cooldown: 0,
    age: 0,
    possessed: false,
    preferredSlot: "leg",
    hitFlash: 0,
  };
}

export function tickCreatureVisual(c: Creature, time: number): void {
  c.morph = rebuildMorphology(c.morph, time, c.facing);
}

export function applyMovement(
  c: Creature,
  intentX: number,
  intentY: number,
  dt: number,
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
  if (len > 0.001 && Math.random() < stumbleChance(stats.stability) * dt * 3) {
    ix += randRange(-0.8, 0.8);
    iy += randRange(-0.8, 0.8);
  }

  const accel = 220 * factor;
  c.vx += ix * accel * dt;
  c.vy += iy * accel * dt;

  // Drag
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
): MaterialId | null {
  const result = autoEquip(c.morph, materialId, forcedSlot ?? c.preferredSlot);
  c.morph = result.state;
  c.maxHp = 80 + c.morph.stats.defence * 10;
  c.hp = Math.min(c.hp, c.maxHp);
  return result.dropped;
}

export function manualDrop(c: Creature, slot?: SlotKind): MaterialId | null {
  if (slot) {
    const r = dropPart(c.morph, slot);
    c.morph = r.state;
    return r.dropped;
  }
  const r = dropWorstPart(c.morph);
  c.morph = r.state;
  return r.dropped;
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
