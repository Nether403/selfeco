import type { CreatureStats } from "../creature/Stats";
import type { SlotKind } from "../data/materials";

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  vy: number;
}

export interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FeedbackBag {
  texts: FloatingText[];
  particles: FxParticle[];
}

export function createFeedback(): FeedbackBag {
  return { texts: [], particles: [] };
}

export function spawnFloating(
  fx: FeedbackBag,
  x: number,
  y: number,
  text: string,
  color = "#e8f0e6",
): void {
  fx.texts.push({
    x: x + (Math.random() - 0.5) * 10,
    y: y - 12,
    text,
    color,
    life: 1.1,
    maxLife: 1.1,
    vy: -28 - Math.random() * 12,
  });
}

export function spawnParticles(
  fx: FeedbackBag,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 60,
): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.35 + Math.random() * 0.8);
    fx.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.35 + Math.random() * 0.35,
      maxLife: 0.7,
      color,
      size: 1.5 + Math.random() * 2.5,
    });
  }
}

const STAT_KEYS = ["speed", "stability", "defence", "energyCost", "attack"] as const;
type StatKey = (typeof STAT_KEYS)[number];

const STAT_LABEL: Record<StatKey, string> = {
  speed: "speed",
  stability: "stability",
  defence: "defence",
  energyCost: "energy",
  attack: "attack",
};

/** Emit up to two most significant stat deltas as floating labels. */
export function spawnStatDeltas(
  fx: FeedbackBag,
  x: number,
  y: number,
  before: CreatureStats,
  after: CreatureStats,
  slotHint?: SlotKind | null,
): void {
  if (slotHint === "leg") spawnFloating(fx, x, y - 6, "+leg", "#9ecf8a");
  else if (slotHint === "shell") spawnFloating(fx, x, y - 6, "+shell", "#8ab4c8");
  else if (slotHint === "weapon") spawnFloating(fx, x, y - 6, "+weapon", "#e0a060");
  else if (slotHint === "fluff") spawnFloating(fx, x, y - 6, "+fluff", "#c8d8a8");

  type Delta = { key: StatKey; d: number };
  const deltas: Delta[] = [];
  for (const key of STAT_KEYS) {
    const d = after[key] - before[key];
    if (Math.abs(d) >= 0.04) deltas.push({ key, d });
  }
  deltas.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  const top = deltas.slice(0, slotHint ? 1 : 2);
  let offset = slotHint ? 14 : 0;
  for (const { key, d } of top) {
    const sign = d > 0 ? "+" : "−";
    const label = `${sign}${STAT_LABEL[key]}`;
    const color =
      key === "energyCost"
        ? d > 0
          ? "#d08070"
          : "#8ecf9a"
        : d > 0
          ? "#9ecf8a"
          : "#d08070";
    // Minus sign uses Unicode −; flip energyCost intuition (lower is good)
    spawnFloating(fx, x, y - 8 - offset, label, color);
    offset += 14;
  }
}

export function spawnShedFlash(
  fx: FeedbackBag,
  x: number,
  y: number,
  color: string,
  slot: SlotKind | null,
): void {
  const label =
    slot === "leg"
      ? "shed leg"
      : slot === "shell"
        ? "shed shell"
        : slot === "weapon"
          ? "shed weapon"
          : slot === "fluff"
            ? "shed fluff"
            : "shed";
  spawnFloating(fx, x, y, label, "#e8c090");
  spawnParticles(fx, x, y, color, 8, 80);
}

export function tickFeedback(fx: FeedbackBag, dt: number): void {
  for (const t of fx.texts) {
    t.life -= dt;
    t.y += t.vy * dt;
    t.vy *= 1 - Math.min(0.9, 2 * dt);
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);

  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - Math.min(0.95, 3 * dt);
    p.vy *= 1 - Math.min(0.95, 3 * dt);
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
}
