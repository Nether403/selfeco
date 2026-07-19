import { GATHER_ENERGY_COST, GATHER_RANGE, PART_DEGRADE_PER_SECOND } from "../data/formulas";
import { materialDef } from "../data/materials";
import { dist } from "../math/Vec2";
import {
  biomeCenter,
  clampToWorld,
  dropMaterial,
  findNearestMaterial,
  pickupNearest,
  richestNearbyBiome,
  type World,
} from "../world/World";
import {
  applyMovement,
  drainEnergy,
  equipMaterial,
  processShed,
  scatterAllParts,
  type Creature,
} from "./Creature";
import { degradeParts, dropWorstPart, emptyMorphology, partCount } from "./Morphology";

export function updateCreatureAI(world: World, c: Creature, dt: number): void {
  if (c.possessed) return;

  c.cooldown = Math.max(0, c.cooldown - dt);
  chooseMode(world, c);

  let intentX = 0;
  let intentY = 0;

  if (c.ai === "forage" || c.ai === "migrate") {
    intentX = c.targetX - c.x;
    intentY = c.targetY - c.y;
    if (Math.hypot(intentX, intentY) < 18) {
      retargetForage(world, c);
    }
  } else if (c.ai === "flee" && c.targetCreatureId !== null) {
    const threat = world.creatures.find((o) => o.id === c.targetCreatureId);
    if (threat) {
      intentX = c.x - threat.x;
      intentY = c.y - threat.y;
    }
  } else if (c.ai === "fight" && c.targetCreatureId !== null) {
    const foe = world.creatures.find((o) => o.id === c.targetCreatureId);
    if (foe) {
      intentX = foe.x - c.x;
      intentY = foe.y - c.y;
    }
  }

  applyMovement(c, intentX, intentY, dt);
  clampToWorld(world, c);

  // Auto-gather when near materials
  if (c.energy > 8 && (c.ai === "forage" || partCount(c.morph) < 3)) {
    tryGather(world, c);
  }
}

export function updateCreatureShared(world: World, c: Creature, dt: number): void {
  c.age += dt;
  c.hitFlash = Math.max(0, c.hitFlash - dt);
  const moving = Math.hypot(c.vx, c.vy) > 8;
  drainEnergy(c, dt, moving);

  // Wear parts through motion/combat activity
  const wear = PART_DEGRADE_PER_SECOND * dt * (moving ? 1.2 : 0.35);
  c.morph = degradeParts(c.morph, wear);
  for (const id of processShed(c)) {
    dropMaterial(world, id, c.x, c.y);
  }

  // Starvation: shed a part, then die if nothing left
  if (c.energy <= 0) {
    if (partCount(c.morph) > 0) {
      const r = dropWorstPart(c.morph);
      c.morph = r.state;
      if (r.dropped) dropMaterial(world, r.dropped, c.x, c.y);
      c.energy = 12;
    } else {
      c.hp = 0;
    }
  }

  // Soft regen when idle with fluff insulation
  if (!moving && c.energy > 20) {
    c.hp = Math.min(c.maxHp, c.hp + dt * (0.8 + c.morph.stats.fluffCount * 0.3));
    c.energy = Math.min(c.maxEnergy, c.energy + dt * 1.2);
  }
}

export function tryGather(world: World, c: Creature): boolean {
  const m = pickupNearest(world, c.x, c.y, GATHER_RANGE);
  if (!m) return false;
  c.energy -= GATHER_ENERGY_COST;
  const dropped = equipMaterial(c, m.materialId, c.preferredSlot);
  if (dropped) dropMaterial(world, dropped, c.x, c.y);
  return true;
}

export function killCreature(world: World, c: Creature): void {
  for (const id of scatterAllParts(c)) {
    dropMaterial(world, id, c.x, c.y);
  }
  c.hp = 0;
  c.morph = emptyMorphology();
}

function chooseMode(world: World, c: Creature): void {
  const nearestThreat = nearestHostile(world, c, 120);
  if (nearestThreat) {
    const myPower = c.morph.stats.attack * c.morph.stats.defence;
    const theirPower = nearestThreat.morph.stats.attack * nearestThreat.morph.stats.defence;
    if (myPower > theirPower * 1.1 && c.energy > 25) {
      c.ai = "fight";
      c.targetCreatureId = nearestThreat.id;
      return;
    }
    if (theirPower > myPower * 0.9) {
      c.ai = "flee";
      c.targetCreatureId = nearestThreat.id;
      return;
    }
  }

  if (c.energy < 30 || partCount(c.morph) < 2) {
    const rich = richestNearbyBiome(c.x, c.y, world);
    const center = biomeCenter(rich);
    if (dist(c, center) > 280 && c.energy < 40) {
      c.ai = "migrate";
      c.targetX = center.x;
      c.targetY = center.y;
      c.targetCreatureId = null;
      return;
    }
  }

  c.ai = "forage";
  c.targetCreatureId = null;
  if (dist(c, { x: c.targetX, y: c.targetY }) < 20) {
    retargetForage(world, c);
  }
}

function retargetForage(world: World, c: Creature): void {
  const needWeapon = c.morph.weapons.length === 0;
  const needShell = c.morph.shells.length === 0;
  const needLeg = c.morph.legs.length < 2;

  // Prefer materials that fill morphological gaps
  let m = findNearestMaterial(world, c.x, c.y, 420, (ent) => {
    if (!ent.alive) return false;
    const tags = materialDef(ent.materialId).tags;
    if (needWeapon && tags.includes("sharp")) return true;
    if (needShell && tags.includes("shell")) return true;
    if (needLeg && tags.includes("structural")) return true;
    return false;
  });
  if (!m) m = findNearestMaterial(world, c.x, c.y, 420);

  if (m) {
    c.targetX = m.x;
    c.targetY = m.y;
    // Align preferred slot with need
    if (needLeg) c.preferredSlot = "leg";
    else if (needShell) c.preferredSlot = "shell";
    else if (needWeapon) c.preferredSlot = "weapon";
  } else {
    c.targetX = c.x + (Math.random() - 0.5) * 260;
    c.targetY = c.y + (Math.random() - 0.5) * 260;
  }
}

function nearestHostile(world: World, c: Creature, range: number): Creature | null {
  let best: Creature | null = null;
  let bestD = range;
  for (const o of world.creatures) {
    if (o.id === c.id || o.hp <= 0) continue;
    const d = dist(c, o);
    if (d < bestD) {
      // Only treat as hostile if they have weapons or are much tougher
      if (o.morph.weapons.length > 0 || o.morph.stats.attack > c.morph.stats.attack * 1.15) {
        bestD = d;
        best = o;
      }
    }
  }
  return best;
}
