import { GATHER_ENERGY_COST, GATHER_RANGE, PART_DEGRADE_PER_SECOND } from "../data/formulas";
import { materialDef } from "../data/materials";
import { audio } from "../audio/Audio";
import { spawnParticles, spawnShedFlash, spawnStatDeltas } from "../fx/Feedback";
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
import { biomeAt } from "../world/Biome";
import {
  applyMovement,
  drainEnergy,
  equipMaterial,
  processShed,
  scatterAllParts,
  type Creature,
} from "./Creature";
import {
  avgShellDurability,
  degradeParts,
  dropWorstPart,
  emptyMorphology,
  partCount,
} from "./Morphology";
import { materialMatchesNiche, nicheDef } from "./Niche";

export function updateCreatureAI(world: World, c: Creature, dt: number): void {
  if (c.possessed) return;

  c.cooldown = Math.max(0, c.cooldown - dt);
  if (c.skirmishTimer > 0) c.skirmishTimer = Math.max(0, c.skirmishTimer - dt);
  chooseMode(world, c);

  let intentX = 0;
  let intentY = 0;
  const niche = nicheDef(c.niche);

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
      // Skirmishers circle then peel off
      if (niche.skirmish && c.skirmishTimer <= 0) {
        intentX = c.x - foe.x;
        intentY = c.y - foe.y;
        c.ai = "flee";
      } else {
        intentX = foe.x - c.x;
        intentY = foe.y - c.y;
      }
    }
  }

  applyMovement(c, intentX, intentY, dt, world.rng);
  clampToWorld(world, c);

  if (c.energy > 8 && (c.ai === "forage" || partCount(c.morph) < 3)) {
    tryGather(world, c);
  }
}

export function updateCreatureShared(world: World, c: Creature, dt: number): void {
  c.age += dt;
  c.hitFlash = Math.max(0, c.hitFlash - dt);
  c.shedFlash = Math.max(0, c.shedFlash - dt);
  const moving = Math.hypot(c.vx, c.vy) > 8;
  drainEnergy(c, dt, moving);

  const wear = PART_DEGRADE_PER_SECOND * dt * (moving ? 1.2 : 0.35);
  c.morph = degradeParts(c.morph, wear);

  // Cracked shells flake continuously when very worn
  const shellAvg = avgShellDurability(c.morph);
  if (c.morph.shells.length > 0 && shellAvg < 0.2 && world.rng.chance(dt * 4)) {
    const shell = c.morph.shells[0]!;
    const color = materialDef(shell.materialId).render.accent;
    spawnParticles(world.feedback, c.x, c.y, color, 2, 40);
  }

  for (const id of processShed(c)) {
    dropMaterial(world, id, c.x, c.y);
    const color = materialDef(id).render.color;
    spawnShedFlash(world.feedback, c.x, c.y, color, null);
    c.shedFlash = 0.25;
    audio.shed();
  }

  // Starvation: shed a part, then die if nothing left
  if (c.energy <= 0) {
    if (partCount(c.morph) > 0) {
      const before = { ...c.morph.stats };
      const r = dropWorstPart(c.morph);
      c.morph = r.state;
      if (r.dropped) {
        dropMaterial(world, r.dropped, c.x, c.y);
        spawnShedFlash(
          world.feedback,
          c.x,
          c.y,
          materialDef(r.dropped).render.color,
          r.slot,
        );
        spawnStatDeltas(world.feedback, c.x, c.y, before, c.morph.stats);
        c.shedFlash = 0.25;
        audio.shed();
      }
      c.energy = 12;
    } else {
      c.hp = 0;
    }
  }

  if (!moving && c.energy > 20) {
    c.hp = Math.min(c.maxHp, c.hp + dt * (0.8 + c.morph.stats.fluffCount * 0.3));
    c.energy = Math.min(c.maxEnergy, c.energy + dt * 1.2);
  }
}

export function tryGather(world: World, c: Creature): boolean {
  const m = pickupNearest(world, c.x, c.y, GATHER_RANGE);
  if (!m) return false;
  c.energy -= GATHER_ENERGY_COST;
  const result = equipMaterial(c, m.materialId, c.preferredSlot);
  if (result.dropped) {
    dropMaterial(world, result.dropped, c.x, c.y);
    spawnShedFlash(
      world.feedback,
      c.x,
      c.y,
      materialDef(result.dropped).render.color,
      null,
    );
  }
  spawnStatDeltas(world.feedback, c.x, c.y, result.before, result.after, result.slot);
  audio.gather();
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
  const niche = nicheDef(c.niche);
  const nearestThreat = nearestHostile(world, c, niche.threatRange);
  if (nearestThreat) {
    const myPower = c.morph.stats.attack * c.morph.stats.defence;
    const theirPower =
      nearestThreat.morph.stats.attack * nearestThreat.morph.stats.defence;

    // Arctic tanks fight when defence-favored
    const defenceFavored =
      c.niche === "arctic_tank" &&
      c.morph.stats.defence > nearestThreat.morph.stats.defence * 1.05;

    if (
      ((myPower > theirPower * niche.fightRatio) || defenceFavored) &&
      c.energy > niche.minFightEnergy
    ) {
      c.ai = "fight";
      c.targetCreatureId = nearestThreat.id;
      if (niche.skirmish && c.skirmishTimer <= 0) {
        c.skirmishTimer = 1.4 + world.rng.range(0, 0.8);
      }
      return;
    }
    if (theirPower > myPower * niche.fleeRatio) {
      c.ai = "flee";
      c.targetCreatureId = nearestThreat.id;
      return;
    }
  }

  // Migrate toward home biome when peeled / starving
  const home = niche.homeBiome;
  if (
    c.energy < 30 ||
    partCount(c.morph) < 2 ||
    (c.niche === "arctic_tank" && c.morph.shells.length === 0)
  ) {
    const rich =
      c.niche === "arctic_tank" && c.morph.shells.length === 0
        ? home
        : richestNearbyBiome(c.x, c.y, world);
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

export function retargetForage(world: World, c: Creature): void {
  const niche = nicheDef(c.niche);
  const needWeapon = niche.preferWeapon && c.morph.weapons.length === 0;
  const needShell =
    niche.preferShell && c.morph.shells.length < (c.niche === "arctic_tank" ? 2 : 1);
  const needLeg = niche.preferLeg && c.morph.legs.length < 2;
  const needFluff = niche.preferFluff && c.morph.fluff.length === 0;

  let m = findNearestMaterial(world, c.x, c.y, niche.forageRange, (ent) => {
    if (!ent.alive) return false;
    if (materialMatchesNiche(ent.materialId, niche)) return true;
    const tags = materialDef(ent.materialId).tags;
    if (needWeapon && tags.includes("sharp")) return true;
    if (needShell && tags.includes("shell")) return true;
    if (needLeg && tags.includes("structural")) return true;
    if (needFluff && tags.includes("soft")) return true;
    return false;
  });
  if (!m) m = findNearestMaterial(world, c.x, c.y, niche.forageRange);

  if (m) {
    c.targetX = m.x;
    c.targetY = m.y;
    if (needLeg) c.preferredSlot = "leg";
    else if (needShell) c.preferredSlot = "shell";
    else if (needWeapon) c.preferredSlot = "weapon";
    else if (needFluff) c.preferredSlot = "fluff";
    else c.preferredSlot = materialDef(m.materialId).preferredSlot;
  } else {
    // Drift toward home biome center if nothing nearby
    const center = biomeCenter(niche.homeBiome);
    if (biomeAt(c.x, c.y) !== niche.homeBiome && world.rng.chance(0.4)) {
      c.targetX = center.x + world.rng.range(-120, 120);
      c.targetY = center.y + world.rng.range(-120, 120);
    } else {
      c.targetX = c.x + world.rng.range(-130, 130);
      c.targetY = c.y + world.rng.range(-130, 130);
    }
  }
}

function nearestHostile(world: World, c: Creature, range: number): Creature | null {
  let best: Creature | null = null;
  let bestD = range;
  for (const o of world.creatures) {
    if (o.id === c.id || o.hp <= 0) continue;
    const d = dist(c, o);
    if (d < bestD) {
      if (o.morph.weapons.length > 0 || o.morph.stats.attack > c.morph.stats.attack * 1.15) {
        bestD = d;
        best = o;
      }
    }
  }
  return best;
}
