import {
  MAX_FLUFF,
  MAX_LEG_SEGMENTS,
  MAX_SHELL_LAYERS,
  MAX_WEAPONS,
} from "../data/formulas";
import {
  materialDef,
  suggestSlot,
  type MaterialId,
  type SlotKind,
} from "../data/materials";
import type { BiomeId } from "../world/Biome";
import { legBaseAngle, locomotionFor } from "./Locomotion";
import { computeStats, type CreatureStats, type EquippedParts } from "./Stats";

export interface PartInstance {
  materialId: MaterialId;
  durability: number; // 0..1
}

export interface AssembledPart {
  slot: SlotKind;
  index: number;
  materialId: MaterialId;
  /** Local offset relative to creature center. */
  lx: number;
  ly: number;
  angle: number;
  length: number;
  size: number;
  durability: number;
  swayPhase: number;
  /** Extra wobble for worn weapons. */
  wobble: number;
}

export interface MorphologyState {
  legs: PartInstance[];
  shells: PartInstance[];
  weapons: PartInstance[];
  fluff: PartInstance[];
  stats: CreatureStats;
  assembled: AssembledPart[];
}

export function emptyMorphology(): MorphologyState {
  const parts: EquippedParts = { legs: [], shells: [], weapons: [], fluff: [] };
  return {
    legs: [],
    shells: [],
    weapons: [],
    fluff: [],
    stats: computeStats(parts),
    assembled: [],
  };
}

export function equippedFrom(state: MorphologyState): EquippedParts {
  return {
    legs: state.legs.map((p) => p.materialId),
    shells: state.shells.map((p) => p.materialId),
    weapons: state.weapons.map((p) => p.materialId),
    fluff: state.fluff.map((p) => p.materialId),
  };
}

export function occupancyOf(state: MorphologyState) {
  return {
    legs: state.legs.length,
    shells: state.shells.length,
    weapons: state.weapons.length,
    fluff: state.fluff.length,
  };
}

export const SLOT_LIMITS = {
  legs: MAX_LEG_SEGMENTS,
  shells: MAX_SHELL_LAYERS,
  weapons: MAX_WEAPONS,
  fluff: MAX_FLUFF,
};

/** Per-frame rebuild of draw/collision tree from equipped parts. */
export function rebuildMorphology(
  state: MorphologyState,
  time: number,
  facing: number,
  tileBiome: BiomeId = "forest",
): MorphologyState {
  const stats = computeStats(equippedFrom(state));
  const profile = locomotionFor(state, tileBiome);
  const assembled: AssembledPart[] = [];

  // Shell layers as concentric rings — spin/scale from profile
  state.shells.forEach((part, i) => {
    const def = materialDef(part.materialId);
    assembled.push({
      slot: "shell",
      index: i,
      materialId: part.materialId,
      lx: 0,
      ly: 0,
      angle: facing + time * profile.shellSpin + i * 0.4,
      length: (14 + i * 5) * profile.shellScale,
      size: (def.render.size + i * 2) * profile.shellScale,
      durability: part.durability,
      swayPhase: i * 1.7,
      wobble: 0,
    });
  });

  // Legs — layout + gait from profile; worn legs shorten
  const legCount = Math.max(1, state.legs.length);
  state.legs.forEach((part, i) => {
    const def = materialDef(part.materialId);
    const baseAngle = legBaseAngle(profile.legLayout, i, legCount, facing);
    const wearAmp = 0.4 + part.durability * 0.6;
    const stride =
      Math.sin(time * profile.strideFreq + i * 1.3) * profile.strideAmp * wearAmp;
    // Rigid industrial: almost no sine, slight square step
    const strideAngle =
      profile.legLayout === "rigid"
        ? Math.sign(Math.sin(time * profile.strideFreq + i)) * profile.strideAmp * 0.5 * wearAmp
        : stride;
    const wearLen = 0.55 + part.durability * 0.45;
    const stance = profile.stanceRadius;
    assembled.push({
      slot: "leg",
      index: i,
      materialId: part.materialId,
      lx: Math.cos(baseAngle) * stance * 0.7,
      ly: Math.sin(baseAngle) * stance * 0.7,
      angle: baseAngle + strideAngle,
      length: (16 + def.render.size * 0.6) * profile.legLengthScale * wearLen,
      size: def.render.size,
      durability: part.durability,
      swayPhase: i,
      wobble: 0,
    });
  });

  // Weapons forward-biased; worn weapons wobble
  state.weapons.forEach((part, i) => {
    const def = materialDef(part.materialId);
    const side = i === 0 ? -profile.weaponSpread : profile.weaponSpread;
    const wobble = (1 - part.durability) * 0.35 * Math.sin(time * 14 + i);
    assembled.push({
      slot: "weapon",
      index: i,
      materialId: part.materialId,
      lx: Math.cos(facing) * profile.weaponBias,
      ly: Math.sin(facing) * profile.weaponBias,
      angle: facing + side + wobble,
      length: 14 + def.render.size,
      size: def.render.size,
      durability: part.durability,
      swayPhase: i * 2.1,
      wobble,
    });
  });

  // Soft fluff / sensors with idle sway
  state.fluff.forEach((part, i) => {
    const def = materialDef(part.materialId);
    const a = facing + Math.PI + (i - (state.fluff.length - 1) / 2) * 0.55;
    const sway = Math.sin(time * 3 + i) * profile.fluffSway;
    assembled.push({
      slot: "fluff",
      index: i,
      materialId: part.materialId,
      lx: Math.cos(a) * (profile.stanceRadius * 0.85),
      ly: Math.sin(a) * (profile.stanceRadius * 0.85),
      angle: a + sway,
      length: 10 + def.render.size * 0.4,
      size: def.render.size,
      durability: part.durability,
      swayPhase: i * 0.9,
      wobble: 0,
    });
  });

  return { ...state, stats, assembled };
}

export function addPart(
  state: MorphologyState,
  materialId: MaterialId,
  slot: SlotKind,
  replaceIfFull = true,
): { state: MorphologyState; dropped: MaterialId | null } {
  const next = cloneMorph(state);
  const list = listFor(next, slot);
  const limit = limitFor(slot);
  let dropped: MaterialId | null = null;

  if (list.length >= limit) {
    if (!replaceIfFull) return { state, dropped: null };
    const old = list.shift();
    if (old) dropped = old.materialId;
  }
  list.push({ materialId, durability: 1 });
  next.stats = computeStats(equippedFrom(next));
  return { state: next, dropped };
}

export function dropPart(
  state: MorphologyState,
  slot: SlotKind,
  index?: number,
): { state: MorphologyState; dropped: MaterialId | null } {
  const next = cloneMorph(state);
  const list = listFor(next, slot);
  if (list.length === 0) return { state, dropped: null };
  const i = index ?? list.length - 1;
  if (i < 0 || i >= list.length) return { state, dropped: null };
  const [removed] = list.splice(i, 1);
  next.stats = computeStats(equippedFrom(next));
  return { state: next, dropped: removed?.materialId ?? null };
}

/** Drop the lowest-durability or least useful part. */
export function dropWorstPart(
  state: MorphologyState,
): { state: MorphologyState; dropped: MaterialId | null; slot: SlotKind | null } {
  type Cand = { slot: SlotKind; index: number; score: number };
  const cands: Cand[] = [];
  const push = (slot: SlotKind, parts: PartInstance[]) => {
    parts.forEach((p, index) => {
      const c = materialDef(p.materialId).contrib;
      const usefulness = c.defence + c.speed + c.attack + c.stability - c.energyCost;
      cands.push({ slot, index, score: p.durability * 2 + usefulness });
    });
  };
  push("fluff", state.fluff);
  push("weapon", state.weapons);
  push("shell", state.shells);
  push("leg", state.legs);
  if (cands.length === 0) return { state, dropped: null, slot: null };
  cands.sort((a, b) => a.score - b.score);
  const worst = cands[0]!;
  const result = dropPart(state, worst.slot, worst.index);
  return { ...result, slot: worst.slot };
}

export function autoEquip(
  state: MorphologyState,
  materialId: MaterialId,
  forcedSlot?: SlotKind,
): { state: MorphologyState; dropped: MaterialId | null; slot: SlotKind } {
  const slot =
    forcedSlot ??
    suggestSlot(materialId, occupancyOf(state), SLOT_LIMITS) ??
    materialDef(materialId).preferredSlot;
  const result = addPart(state, materialId, slot, true);
  return { ...result, slot };
}

export function degradeParts(state: MorphologyState, amount: number): MorphologyState {
  const next = cloneMorph(state);
  const apply = (parts: PartInstance[]) => {
    for (const p of parts) {
      p.durability = Math.max(0, p.durability - amount);
    }
  };
  apply(next.legs);
  apply(next.shells);
  apply(next.weapons);
  apply(next.fluff);

  const shedIds: MaterialId[] = [];
  const filterTrack = (parts: PartInstance[]) => {
    const kept: PartInstance[] = [];
    for (const p of parts) {
      if (p.durability > 0.02) kept.push(p);
      else shedIds.push(p.materialId);
    }
    return kept;
  };
  next.legs = filterTrack(next.legs);
  next.shells = filterTrack(next.shells);
  next.weapons = filterTrack(next.weapons);
  next.fluff = filterTrack(next.fluff);
  next.stats = computeStats(equippedFrom(next));
  (next as MorphologyState & { _shed?: MaterialId[] })._shed = shedIds;
  return next;
}

export function takeShed(state: MorphologyState): MaterialId[] {
  const s = state as MorphologyState & { _shed?: MaterialId[] };
  const ids = s._shed ?? [];
  s._shed = [];
  return ids;
}

/** Average shell durability for combat flake checks. */
export function avgShellDurability(state: MorphologyState): number {
  if (state.shells.length === 0) return 1;
  return state.shells.reduce((s, p) => s + p.durability, 0) / state.shells.length;
}

function cloneMorph(state: MorphologyState): MorphologyState {
  return {
    legs: state.legs.map((p) => ({ ...p })),
    shells: state.shells.map((p) => ({ ...p })),
    weapons: state.weapons.map((p) => ({ ...p })),
    fluff: state.fluff.map((p) => ({ ...p })),
    stats: { ...state.stats },
    assembled: [...state.assembled],
  };
}

function listFor(state: MorphologyState, slot: SlotKind): PartInstance[] {
  switch (slot) {
    case "leg":
      return state.legs;
    case "shell":
      return state.shells;
    case "weapon":
      return state.weapons;
    case "fluff":
      return state.fluff;
  }
}

function limitFor(slot: SlotKind): number {
  switch (slot) {
    case "leg":
      return SLOT_LIMITS.legs;
    case "shell":
      return SLOT_LIMITS.shells;
    case "weapon":
      return SLOT_LIMITS.weapons;
    case "fluff":
      return SLOT_LIMITS.fluff;
  }
}

export function partCount(state: MorphologyState): number {
  return state.legs.length + state.shells.length + state.weapons.length + state.fluff.length;
}

export function allMaterialIds(state: MorphologyState): MaterialId[] {
  return [
    ...state.legs.map((p) => p.materialId),
    ...state.shells.map((p) => p.materialId),
    ...state.weapons.map((p) => p.materialId),
    ...state.fluff.map((p) => p.materialId),
  ];
}
