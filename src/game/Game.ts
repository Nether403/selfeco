import { audio } from "../audio/Audio";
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
import { materialDef } from "../data/materials";
import { tickFeedback, spawnShedFlash, spawnStatDeltas } from "../fx/Feedback";
import {
  bindControls,
  createControls,
  findCreatureAt,
  possessIntent,
  type ControlsState,
} from "../input/Controls";
import { randomSeed, seedFromUrl } from "../math/Rng";
import { Renderer } from "../render/Renderer";
import { Hud } from "../ui/Hud";
import { biomeAt } from "../world/Biome";
import {
  clampToWorld,
  createWorld,
  dropMaterial,
  tickWorldMaterials,
  type World,
} from "../world/World";
import {
  createSessionGoal,
  tickSessionGoal,
  type SessionGoal,
} from "./SessionGoal";

export class Game {
  private world: World;
  private controls: ControlsState;
  private renderer: Renderer;
  private hud: Hud;
  private goal: SessionGoal;
  private unbind: () => void;
  private last = performance.now();
  private running = false;
  private canvas: HTMLCanvasElement;
  private stingerPlayed = false;
  private lastPossessedId: number | null = null;

  constructor(canvas: HTMLCanvasElement, seed?: number) {
    this.canvas = canvas;
    this.world = createWorld(seed ?? seedFromUrl());
    this.controls = createControls();
    this.renderer = new Renderer(canvas);
    this.hud = new Hud();
    this.goal = createSessionGoal();
    this.unbind = bindControls(canvas, this.controls);
    this.renderer.resize();
    window.addEventListener("resize", () => this.renderer.resize());
    this.hud.bindSeedActions(
      () => this.copySeed(),
      (same) => this.restart(same),
      () => this.toggleMute(),
    );
    this.hud.setSeed(this.world.seed);
    this.bootAudio();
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

  private bootAudio(): void {
    const unlock = () => {
      void audio.ensureStarted().then(() => {
        audio.setBiome(biomeAt(this.controls.camera.x, this.controls.camera.y));
      });
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  private async copySeed(): Promise<void> {
    const text = String(this.world.seed);
    try {
      await navigator.clipboard.writeText(text);
      this.hud.flashSeedCopied();
    } catch {
      // Fallback: update URL so user can copy from address bar
      const url = new URL(location.href);
      url.searchParams.set("seed", text);
      history.replaceState(null, "", url.toString());
      this.hud.flashSeedCopied();
    }
  }

  private toggleMute(): void {
    void audio.ensureStarted();
    const muted = audio.toggleMute();
    this.hud.setMuted(muted);
  }

  private restart(sameSeed: boolean): void {
    const seed = sameSeed ? this.world.seed : randomSeed();
    const url = new URL(location.href);
    url.searchParams.set("seed", String(seed));
    history.replaceState(null, "", url.toString());

    this.world = createWorld(seed);
    this.goal = createSessionGoal();
    this.stingerPlayed = false;
    this.lastPossessedId = null;
    this.controls.possessId = null;
    this.controls.camera.x = this.world.width / 2;
    this.controls.camera.y = this.world.height / 2;
    this.hud.setSeed(this.world.seed);
    this.hud.hideOverlay();
  }

  private update(dt: number): void {
    if (this.goal.state === "playing") {
      this.world.time += dt;
      tickWorldMaterials(this.world);
      this.handleInput();

      const possessedBefore = this.getPossessed();
      this.lastPossessedId = possessedBefore?.id ?? this.lastPossessedId;

      for (const c of this.world.creatures) {
        if (c.hp <= 0) continue;
        c.possessed = possessedBefore?.id === c.id;

        if (c.possessed) {
          const intent = possessIntent(this.controls);
          applyMovement(c, intent.x, intent.y, dt, this.world.rng);
          clampToWorld(this.world, c);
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

      this.world.creatures = this.world.creatures.filter((c) => c.hp > 0);
      resolveCombat(this.world, dt);

      if (this.world.creatures.length < 12 && this.world.rng.chance(dt * 0.4)) {
        const x = 100 + this.world.rng.range(0, this.world.width - 200);
        const y = 100 + this.world.rng.range(0, this.world.height - 200);
        this.world.creatures.push(createCreature(x, y, this.world.rng));
      }

      tickFeedback(this.world.feedback, dt);

      const possessed = this.getPossessed();
      const lostPossessed =
        this.lastPossessedId !== null &&
        this.controls.possessId === this.lastPossessedId &&
        !this.world.creatures.some((c) => c.id === this.lastPossessedId);

      tickSessionGoal(
        this.goal,
        dt,
        this.controls.possessId,
        Boolean(possessed) && !lostPossessed,
      );

      if (lostPossessed && this.goal.state === "playing") {
        this.goal.state = "lost";
        this.goal.lostCreatureId = this.lastPossessedId;
      }
    } else {
      tickFeedback(this.world.feedback, dt);
    }

    if (this.goal.state !== "playing" && !this.stingerPlayed) {
      this.stingerPlayed = true;
      if (this.goal.state === "won") audio.win();
      else audio.lose();
      this.hud.showOverlay(this.goal.state);
    }

    audio.setBiome(biomeAt(this.controls.camera.x, this.controls.camera.y));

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
      this.getPossessed(),
      this.controls.worldMouseX,
      this.controls.worldMouseY,
      this.goal,
      this.world.seed,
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
        const before = { ...p.morph.stats };
        const result = manualDrop(p);
        if (result.dropped) {
          dropMaterial(this.world, result.dropped, p.x, p.y);
          spawnShedFlash(
            this.world.feedback,
            p.x,
            p.y,
            materialDef(result.dropped).render.color,
            result.slot,
          );
          spawnStatDeltas(this.world.feedback, p.x, p.y, before, p.morph.stats);
          p.shedFlash = 0.25;
          audio.shed();
        }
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
        this.lastPossessedId = target.id;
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
