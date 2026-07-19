import { COMBAT_RANGE } from "../data/formulas";
import { dist } from "../math/Vec2";
import type { Creature } from "../creature/Creature";
import { dropMaterial, type World } from "../world/World";
import { dropWorstPart, partCount } from "../creature/Morphology";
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

      // Engage if either is fighting the other or both have weapons and overlap
      const hostile =
        a.targetCreatureId === b.id ||
        b.targetCreatureId === a.id ||
        (a.morph.weapons.length > 0 && b.morph.weapons.length > 0 && d < COMBAT_RANGE * 0.75);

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
  const raw = atk * (0.7 + Math.random() * 0.6);
  const mitigated = raw / (0.65 + def * 0.55);
  const damage = mitigated * (8 + attacker.morph.weapons.length * 4) * Math.min(1, dt * 8);

  defender.hp -= damage;
  defender.hitFlash = 0.2;
  defender.energy -= damage * 0.15;
  attacker.energy -= 1.2;

  // Chance to knock a part loose
  if (Math.random() < 0.08 + damage * 0.01 && partCount(defender.morph) > 0) {
    const r = dropWorstPart(defender.morph);
    defender.morph = r.state;
    if (r.dropped) dropMaterial(world, r.dropped, defender.x, defender.y);
  }

  if (defender.hp <= 0) {
    killCreature(world, defender);
  }
}
