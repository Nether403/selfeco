import { BIOME_MATERIALS, type MaterialId } from "../data/materials";
import { Rng, randomSeed } from "../math/Rng";
import { createFeedback, type FeedbackBag } from "../fx/Feedback";
import { BIOME_HALF, WORLD_SIZE, biomeAt, type BiomeId } from "./Biome";
import { createMaterialEntity, type MaterialEntity } from "./Material";
import { createCreature, resetCreatureIds, type Creature } from "../creature/Creature";

const RESPAWN_DELAY = 8;
const MATERIALS_PER_BIOME = 55;
const CREATURE_COUNT = 32;

export interface World {
  width: number;
  height: number;
  materials: MaterialEntity[];
  creatures: Creature[];
  time: number;
  seed: number;
  rng: Rng;
  feedback: FeedbackBag;
}

export function createWorld(seed?: number): World {
  const resolved = seed ?? randomSeed();
  const rng = new Rng(resolved);
  resetCreatureIds();

  const world: World = {
    width: WORLD_SIZE,
    height: WORLD_SIZE,
    materials: [],
    creatures: [],
    time: 0,
    seed: resolved,
    rng,
    feedback: createFeedback(),
  };

  const biomes: BiomeId[] = ["forest", "desert", "industrial", "arctic"];
  for (const biome of biomes) {
    seedBiomeMaterials(world, biome, MATERIALS_PER_BIOME);
  }

  for (let i = 0; i < CREATURE_COUNT; i++) {
    const x = world.rng.range(80, WORLD_SIZE - 80);
    const y = world.rng.range(80, WORLD_SIZE - 80);
    world.creatures.push(createCreature(x, y, world.rng));
  }

  return world;
}

function biomeBounds(biome: BiomeId): { x0: number; y0: number; x1: number; y1: number } {
  switch (biome) {
    case "forest":
      return { x0: 40, y0: 40, x1: BIOME_HALF - 40, y1: BIOME_HALF - 40 };
    case "desert":
      return { x0: BIOME_HALF + 40, y0: 40, x1: WORLD_SIZE - 40, y1: BIOME_HALF - 40 };
    case "industrial":
      return { x0: 40, y0: BIOME_HALF + 40, x1: BIOME_HALF - 40, y1: WORLD_SIZE - 40 };
    case "arctic":
      return {
        x0: BIOME_HALF + 40,
        y0: BIOME_HALF + 40,
        x1: WORLD_SIZE - 40,
        y1: WORLD_SIZE - 40,
      };
  }
}

function seedBiomeMaterials(world: World, biome: BiomeId, count: number): void {
  const mats = BIOME_MATERIALS[biome];
  const b = biomeBounds(biome);
  for (let i = 0; i < count; i++) {
    const id = world.rng.pick(mats);
    world.materials.push(
      createMaterialEntity(id, world.rng.range(b.x0, b.x1), world.rng.range(b.y0, b.y1)),
    );
  }
}

export function dropMaterial(
  world: World,
  materialId: MaterialId,
  x: number,
  y: number,
): void {
  const jitter = 14;
  world.materials.push(
    createMaterialEntity(
      materialId,
      x + world.rng.range(-jitter, jitter),
      y + world.rng.range(-jitter, jitter),
    ),
  );
}

export function pickupNearest(
  world: World,
  x: number,
  y: number,
  range: number,
): MaterialEntity | null {
  let best: MaterialEntity | null = null;
  let bestD = range;
  for (const m of world.materials) {
    if (!m.alive) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d <= bestD) {
      bestD = d;
      best = m;
    }
  }
  if (!best) return null;
  best.alive = false;
  best.respawnAt = world.time + RESPAWN_DELAY + world.rng.range(0, 6);
  return best;
}

export function findNearestMaterial(
  world: World,
  x: number,
  y: number,
  range = Infinity,
  filter?: (m: MaterialEntity) => boolean,
): MaterialEntity | null {
  let best: MaterialEntity | null = null;
  let bestD = range;
  for (const m of world.materials) {
    if (!m.alive) continue;
    if (filter && !filter(m)) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

export function tickWorldMaterials(world: World): void {
  for (const m of world.materials) {
    if (!m.alive && m.respawnAt !== null && world.time >= m.respawnAt) {
      const biome = biomeAt(m.x, m.y);
      m.materialId = world.rng.pick(BIOME_MATERIALS[biome]);
      const b = biomeBounds(biome);
      m.x = world.rng.range(b.x0, b.x1);
      m.y = world.rng.range(b.y0, b.y1);
      m.alive = true;
      m.respawnAt = null;
    }
  }
}

export function clampToWorld(world: World, c: Creature): void {
  c.x = Math.max(20, Math.min(world.width - 20, c.x));
  c.y = Math.max(20, Math.min(world.height - 20, c.y));
}

/** Point AI toward a biome center richer in materials if starving. */
export function biomeCenter(biome: BiomeId): { x: number; y: number } {
  const b = biomeBounds(biome);
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
}

export function richestNearbyBiome(x: number, y: number, world: World): BiomeId {
  const counts: Record<BiomeId, number> = {
    forest: 0,
    desert: 0,
    industrial: 0,
    arctic: 0,
  };
  for (const m of world.materials) {
    if (!m.alive) continue;
    if (Math.hypot(m.x - x, m.y - y) < 500) {
      counts[biomeAt(m.x, m.y)]++;
    }
  }
  let best: BiomeId = biomeAt(x, y);
  let bestN = -1;
  for (const id of Object.keys(counts) as BiomeId[]) {
    if (counts[id] > bestN) {
      bestN = counts[id];
      best = id;
    }
  }
  return best;
}
