import { materialDef } from "../data/materials";
import type { AssembledPart } from "../creature/Morphology";
import type { Creature } from "../creature/Creature";
import type { FeedbackBag } from "../fx/Feedback";
import { BIOMES, WORLD_SIZE, biomeAt, type BiomeId } from "../world/Biome";
import type { MaterialEntity } from "../world/Material";
import type { Camera } from "../input/Controls";
import type { World } from "../world/World";

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");
    this.ctx = ctx;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(world: World, camera: Camera, hoverId: number | null, possessId: number | null): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    ctx.save();
    ctx.translate(this.w / 2, this.h / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    this.drawBiomes(ctx);
    this.drawMaterials(ctx, world.materials);
    for (const c of world.creatures) {
      if (c.hp <= 0) continue;
      this.drawCreature(ctx, c, c.id === hoverId || c.id === possessId, c.id === possessId);
    }
    this.drawFeedback(ctx, world.feedback);

    ctx.restore();

    const g = ctx.createRadialGradient(
      this.w / 2,
      this.h / 2,
      this.h * 0.2,
      this.w / 2,
      this.h / 2,
      this.h * 0.85,
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(8,12,10,0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  private drawBiomes(ctx: CanvasRenderingContext2D): void {
    const half = WORLD_SIZE / 2;
    const quads: { id: BiomeId; x: number; y: number }[] = [
      { id: "forest", x: 0, y: 0 },
      { id: "desert", x: half, y: 0 },
      { id: "industrial", x: 0, y: half },
      { id: "arctic", x: half, y: half },
    ];

    for (const q of quads) {
      const b = BIOMES[q.id];
      const grad = ctx.createLinearGradient(q.x, q.y, q.x + half, q.y + half);
      grad.addColorStop(0, b.ground);
      grad.addColorStop(1, b.groundAlt);
      ctx.fillStyle = grad;
      ctx.fillRect(q.x, q.y, half, half);

      ctx.globalAlpha = 0.08;
      ctx.fillStyle = b.particle;
      for (let i = 0; i < 40; i++) {
        const sx = q.x + ((i * 97) % half);
        const sy = q.y + ((i * 53) % half);
        ctx.beginPath();
        ctx.arc(sx, sy, 18 + (i % 5) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(half, WORLD_SIZE);
    ctx.moveTo(0, half);
    ctx.lineTo(WORLD_SIZE, half);
    ctx.stroke();
  }

  private drawMaterials(ctx: CanvasRenderingContext2D, materials: MaterialEntity[]): void {
    for (const m of materials) {
      if (!m.alive) continue;
      const def = materialDef(m.materialId);
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.globalAlpha = 0.9;
      this.drawShape(
        ctx,
        def.render.shape,
        def.render.color,
        def.render.accent,
        def.render.size * 0.7,
        0,
        def.render.size,
        m.materialId,
        1,
      );
      ctx.restore();
    }
  }

  private drawCreature(
    ctx: CanvasRenderingContext2D,
    c: Creature,
    highlight: boolean,
    possessed: boolean,
  ): void {
    ctx.save();
    ctx.translate(c.x, c.y);

    if (highlight) {
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.strokeStyle = possessed ? "rgba(196,163,90,0.85)" : "rgba(232,240,230,0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (c.shedFlash > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 22 + (0.25 - c.shedFlash) * 40, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(232,192,144,${c.shedFlash * 2})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const order = ["shell", "leg", "weapon", "fluff"] as const;
    for (const slot of order) {
      for (const part of c.morph.assembled) {
        if (part.slot !== slot) continue;
        this.drawAssembledPart(ctx, part, c.hitFlash);
      }
    }

    const pulse = 1 + Math.sin(c.age * 4) * 0.06;
    const coreR = c.coreRadius * pulse;
    const biome = biomeAt(c.x, c.y);
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fillStyle = c.hitFlash > 0 ? "#f0d0a0" : BIOMES[biome].particle;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(Math.cos(c.facing) * 4, Math.sin(c.facing) * 4);
    ctx.lineTo(Math.cos(c.facing) * 12, Math.sin(c.facing) * 12);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  private drawAssembledPart(
    ctx: CanvasRenderingContext2D,
    part: AssembledPart,
    hitFlash: number,
  ): void {
    const def = materialDef(part.materialId);
    ctx.save();
    ctx.translate(part.lx, part.ly);
    ctx.rotate(part.angle);
    const alpha = 0.55 + part.durability * 0.45;
    ctx.globalAlpha = alpha;
    if (hitFlash > 0 && part.slot === "shell") {
      ctx.globalAlpha = Math.min(1, alpha + 0.3);
    }

    const sizeBoost = part.slot === "shell" && hitFlash > 0 ? 1.15 : 1;
    this.drawShape(
      ctx,
      def.render.shape,
      def.render.color,
      def.render.accent,
      part.size * sizeBoost,
      part.length,
      part.size,
      part.materialId,
      part.durability,
    );

    // Crack lines on worn shells
    if (part.slot === "shell" && part.durability < 0.45) {
      const r = (part.length || part.size) * 0.5;
      ctx.globalAlpha = 0.55 + (0.45 - part.durability);
      ctx.strokeStyle = "rgba(20,24,28,0.75)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.2);
      ctx.lineTo(r * 0.35, r * 0.4);
      ctx.moveTo(r * 0.1, -r * 0.45);
      ctx.lineTo(-r * 0.2, r * 0.35);
      if (part.durability < 0.25) {
        ctx.moveTo(-r * 0.4, r * 0.1);
        ctx.lineTo(r * 0.45, -r * 0.15);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawFeedback(ctx: CanvasRenderingContext2D, fx: FeedbackBag): void {
    for (const p of fx.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = "600 11px 'DM Sans', sans-serif";
    ctx.textAlign = "center";
    for (const t of fx.texts) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = t.color;
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawShape(
    ctx: CanvasRenderingContext2D,
    shape: string,
    color: string,
    accent: string,
    size: number,
    length: number,
    baseSize: number,
    materialId?: string,
    durability = 1,
  ): void {
    ctx.strokeStyle = color;
    ctx.fillStyle = accent;

    // Material silhouette tweaks: pipe thickness, branch taper
    const isPipe = materialId === "pipe";
    const isBranch = materialId === "branch";
    const isBone = materialId === "bone";

    switch (shape) {
      case "line": {
        let lineW = Math.max(2, baseSize * 0.35);
        if (isPipe) lineW = Math.max(3.5, baseSize * 0.55);
        if (isBranch) lineW = Math.max(1.8, baseSize * 0.28);
        if (isBone) lineW = Math.max(2.2, baseSize * 0.32);
        ctx.lineWidth = lineW * (0.7 + durability * 0.3);
        ctx.lineCap = isPipe ? "butt" : "round";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const len = length || size * 1.6;
        if (isBranch) {
          // Organic taper via second stroke
          ctx.lineTo(len, 0);
          ctx.stroke();
          ctx.lineWidth = lineW * 0.45;
          ctx.beginPath();
          ctx.moveTo(len * 0.55, 0);
          ctx.lineTo(len, -lineW * 0.8);
          ctx.stroke();
        } else {
          ctx.lineTo(len, 0);
          ctx.stroke();
          if (isPipe) {
            ctx.strokeStyle = accent;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(2, -lineW * 0.25);
            ctx.lineTo(len - 2, -lineW * 0.25);
            ctx.stroke();
          }
        }
        break;
      }
      case "soft": {
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = -0.6 + i * 0.3;
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(
            Math.cos(a) * size * 0.6,
            Math.sin(a) * size * 0.8,
            Math.cos(a) * (length || size),
            Math.sin(a) * size * 0.4,
          );
        }
        ctx.stroke();
        break;
      }
      case "polygon": {
        const r = (length || size) * 0.55;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.globalAlpha *= 0.85;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        break;
      }
      case "disc": {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "gear": {
        const r = size * 0.5;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const rad = i % 2 === 0 ? r : r * 0.65;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      }
      default: {
        ctx.fillRect(-size / 2, -size / 2, size, size);
      }
    }
  }
}
