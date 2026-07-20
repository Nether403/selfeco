import { COMBAT_RANGE } from "../data/formulas";
import { materialDef } from "../data/materials";
import { audio } from "../audio/Audio";
import { spawnParticles, spawnShedFlash, spawnStatDeltas } from "../fx/Feedback";
import { dist } from "../math/Vec2";
import type { Creature } from "../creature/Creature";
import { dropMaterial, type World } from "../world/World";
import {
  avgShellDurability,
  dropWorstPart,
  partCount,
} from "../creature/Morphology";
import { killCreature } from "../creature/Behavior";

export function resolveCombat(world: World, dt: number): void {
  const living = world.creatures.filter((c) => c.hp > 0);
  for (let i = 0; i < living.length; i++) {
    const a = living[i]!;
    if (a.cooldown > 0) continue;
    for (let j = i + 1; j < living.length; j++) {
      const b = living[j]!;
      const d = dist(a, b);
      if (d > COMBAT_RANGE) continue;

      const hostile =
        a.targetCreatureId === b.id ||
        b.targetCreatureId === a.id ||
        (a.morph.weapons.length > 0 &&
          b.morph.weapons.length > 0 &&
          d < COMBAT_RANGE * 0.75);

      if (!hostile && !(a.ai === "fight" || b.ai === "fight")) continue;

      exchangeBlow(world, a, b, dt);
      exchangeBlow(world, b, a, dt);
      a.cooldown = 0.45;
      b.cooldown = 0.45;
      break;
    }
  }
}

function exchangeBlow(world: World, attacker: Creature, defender: Creature, dt: number): void {
  const atk = attacker.morph.stats.attack;
  const def = defender.morph.stats.defence;
  const raw = atk * (0.7 + world.rng.range(0, 0.6));
  const mitigated = raw / (0.65 + def * 0.55);
  const damage = mitigated * (8 + attacker.morph.weapons.length * 4) * Math.min(1, dt * 8);

  defender.hp -= damage;
  defender.hitFlash = 0.2;
  defender.energy -= damage * 0.15;
  attacker.energy -= 1.2;
  audio.impact();

  // Worn shells flake on impact
  const shellDur = avgShellDurability(defender.morph);
  if (defender.morph.shells.length > 0 && shellDur < 0.45) {
    const shell = defender.morph.shells[0]!;
    spawnParticles(
      world.feedback,
      defender.x,
      defender.y,
      materialDef(shell.materialId).render.accent,
      shellDur < 0.2 ? 10 : 5,
      90,
    );
  }

  // Higher knockoff chance when shells are cracked
  const knockChance =
    0.08 + damage * 0.01 + (shellDur < 0.2 ? 0.12 : shellDur < 0.45 ? 0.05 : 0);
  if (world.rng.chance(knockChance) && partCount(defender.morph) > 0) {
    const before = { ...defender.morph.stats };
    const r = dropWorstPart(defender.morph);
    defender.morph = r.state;
    if (r.dropped) {
      dropMaterial(world, r.dropped, defender.x, defender.y);
      spawnShedFlash(
        world.feedback,
        defender.x,
        defender.y,
        materialDef(r.dropped).render.color,
        r.slot,
      );
      spawnStatDeltas(world.feedback, defender.x, defender.y, before, defender.morph.stats);
      defender.shedFlash = 0.25;
      audio.shed();
    }
  }

  if (defender.hp <= 0) {
    killCreature(world, defender);
  }
}
