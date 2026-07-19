import { resolveCombat } from "../combat/Combat";
import {
  applyMovement,
  createCreature,
  manualDrop,
  tickCreatureVisual,
  tryGatherSlot,
  type Creature,
} from "../creature/Creature";
import {
  killCreature,
  tryGather,
  updateCreatureAI,
  updateCreatureShared,
} from "../creature/Behavior";
import {
  bindControls,
  createControls,
  findCreatureAt,
  possessIntent,
  type ControlsState,
} from "../input/Controls";
import { Renderer } from "../render/Renderer";
import { Hud } from "../ui/Hud";
import { clampToWorld, createWorld, dropMaterial, tickWorldMaterials, type World } from "../world/World";

export class Game {
  private world: World;
  private controls: ControlsState;
  private renderer: Renderer;
  private hud: Hud;
  private unbind: () => void;
  private last = performance.now();
  private running = false;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.world = createWorld();
    this.controls = createControls();
    this.renderer = new Renderer(canvas);
    this.hud = new Hud();
    this.unbind = bindControls(canvas, this.controls);
    this.renderer.resize();
    window.addEventListener("resize", () => this.renderer.resize());
  }

  start(): void {
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    this.unbind();
  }

  private update(dt: number): void {
    this.world.time += dt;
    tickWorldMaterials(this.world);
    this.handleInput();

    const possessed = this.getPossessed();

    for (const c of this.world.creatures) {
      if (c.hp <= 0) continue;
      c.possessed = possessed?.id === c.id;

      if (c.possessed) {
        const intent = possessIntent(this.controls);
        applyMovement(c, intent.x, intent.y, dt);
        clampToWorld(this.world, c);
        // Soft camera follow
        this.controls.camera.x += (c.x - this.controls.camera.x) * Math.min(1, 4 * dt);
        this.controls.camera.y += (c.y - this.controls.camera.y) * Math.min(1, 4 * dt);
      } else {
        updateCreatureAI(this.world, c, dt);
      }

      updateCreatureShared(this.world, c, dt);
      tickCreatureVisual(c, this.world.time);

      if (c.hp <= 0) {
        killCreature(this.world, c);
      }
    }

    // Remove dead shells from active list after scatter (keep array compact)
    this.world.creatures = this.world.creatures.filter((c) => c.hp > 0);

    resolveCombat(this.world, dt);

    // Occasionally seed a new creature if population collapses
    if (this.world.creatures.length < 12 && Math.random() < dt * 0.4) {
      const x = 100 + Math.random() * (this.world.width - 200);
      const y = 100 + Math.random() * (this.world.height - 200);
      this.world.creatures.push(createCreature(x, y));
    }

    const hover = findCreatureAt(
      this.world.creatures,
      this.controls.worldMouseX,
      this.controls.worldMouseY,
      26,
    );
    this.controls.hoverId = hover?.id ?? null;

    this.hud.update(
      this.controls.possessId,
      hover,
      possessed,
      this.controls.worldMouseX,
      this.controls.worldMouseY,
    );

    this.canvas.classList.toggle("possessing", this.controls.possessId !== null);
  }

  private handleInput(): void {
    if (this.controls.releasePossess) {
      this.controls.possessId = null;
      this.controls.releasePossess = false;
    }

    if (this.controls.slotRequest) {
      const p = this.getPossessed();
      if (p) tryGatherSlot(p, this.controls.slotRequest);
      this.controls.slotRequest = null;
    }

    if (this.controls.gatherPressed) {
      const p = this.getPossessed();
      if (p) tryGather(this.world, p);
      this.controls.gatherPressed = false;
    }

    if (this.controls.dropPressed) {
      const p = this.getPossessed();
      if (p) {
        const dropped = manualDrop(p);
        if (dropped) dropMaterial(this.world, dropped, p.x, p.y);
      }
      this.controls.dropPressed = false;
    }

    if (this.controls.clickWorldX !== null && this.controls.clickWorldY !== null) {
      const target = findCreatureAt(
        this.world.creatures,
        this.controls.clickWorldX,
        this.controls.clickWorldY,
        24,
      );
      if (target) {
        this.controls.possessId = target.id;
      }
      this.controls.clickWorldX = null;
      this.controls.clickWorldY = null;
    }
  }

  private getPossessed(): Creature | null {
    if (this.controls.possessId === null) return null;
    return this.world.creatures.find((c) => c.id === this.controls.possessId) ?? null;
  }

  private draw(): void {
    this.renderer.draw(
      this.world,
      this.controls.camera,
      this.controls.hoverId,
      this.controls.possessId,
    );
  }
}
