import type { Creature } from "../creature/Creature";
import { describeParts } from "../creature/Creature";
import {
  formatSurviveTimer,
  type SessionGoal,
} from "../game/SessionGoal";
import { BIOMES, biomeAt } from "../world/Biome";

export class Hud {
  private modeBadge = el("mode-badge");
  private modeHelp = el("mode-help");
  private biomeLabel = el("biome-label");
  private statsPanel = el("stats-panel");
  private statsTitle = el("stats-title");
  private statSpeed = el("stat-speed");
  private statStability = el("stat-stability");
  private statDefence = el("stat-defence");
  private statEnergyCost = el("stat-energy-cost");
  private statAttack = el("stat-attack");
  private statParts = el("stat-parts");
  private energyText = el("stat-energy-text");
  private energyBar = el("stat-energy-bar");
  private hpText = el("stat-hp-text");
  private hpBar = el("stat-hp-bar");
  private surviveTimer = el("survive-timer");
  private seedValue = el("seed-value");
  private seedStatus = el("seed-status");
  private overlay = el("session-overlay");
  private overlayTitle = el("overlay-title");
  private overlayBody = el("overlay-body");
  private muteBtn = el("mute-btn") as HTMLButtonElement;

  bindSeedActions(
    onCopy: () => void,
    onRestart: (sameSeed: boolean) => void,
    onMute: () => void,
  ): void {
    el("copy-seed-btn").addEventListener("click", (e) => {
      e.preventDefault();
      onCopy();
    });
    el("restart-same-btn").addEventListener("click", (e) => {
      e.preventDefault();
      onRestart(true);
    });
    el("restart-new-btn").addEventListener("click", (e) => {
      e.preventDefault();
      onRestart(false);
    });
    this.muteBtn.addEventListener("click", (e) => {
      e.preventDefault();
      onMute();
    });
  }

  setSeed(seed: number): void {
    this.seedValue.textContent = String(seed);
  }

  flashSeedCopied(): void {
    this.seedStatus.textContent = "Copied!";
    setTimeout(() => {
      this.seedStatus.textContent = "";
    }, 1200);
  }

  setMuted(muted: boolean): void {
    this.muteBtn.textContent = muted ? "Unmute" : "Mute";
  }

  showOverlay(state: "won" | "lost"): void {
    this.overlay.classList.remove("hidden");
    if (state === "won") {
      this.overlayTitle.textContent = "Lineage held";
      this.overlayBody.textContent =
        "You survived 3 minutes possessed. The body held together long enough.";
    } else {
      this.overlayTitle.textContent = "Body failed";
      this.overlayBody.textContent =
        "Your possessed creature died. Restart with the same seed or roll a new world.";
    }
  }

  hideOverlay(): void {
    this.overlay.classList.add("hidden");
  }

  update(
    possessId: number | null,
    hover: Creature | null,
    possessed: Creature | null,
    worldMouseX: number,
    worldMouseY: number,
    goal: SessionGoal,
    seed: number,
  ): void {
    const biome = BIOMES[biomeAt(worldMouseX, worldMouseY)];
    this.biomeLabel.textContent = `Biome: ${biome.name}`;
    this.seedValue.textContent = String(seed);

    if (goal.state === "playing" && possessId !== null) {
      this.surviveTimer.classList.remove("hidden");
      this.surviveTimer.textContent = `Survive ${formatSurviveTimer(goal)}`;
    } else if (goal.state === "playing") {
      this.surviveTimer.classList.add("hidden");
    } else {
      this.surviveTimer.classList.remove("hidden");
      this.surviveTimer.textContent = goal.state === "won" ? "Survived!" : "Failed";
    }

    if (possessId !== null && possessed) {
      this.modeBadge.textContent = "Possess";
      this.modeHelp.textContent =
        "WASD move · E gather · 1–4 slot · Q drop · Esc release";
      this.showStats(possessed, true);
    } else {
      this.modeBadge.textContent = "Observe";
      this.modeHelp.textContent =
        "Drag to pan · scroll to zoom · click a creature to possess";
      if (hover) this.showStats(hover, false);
      else this.statsPanel.classList.add("hidden");
    }
  }

  private showStats(c: Creature, possessed: boolean): void {
    this.statsPanel.classList.remove("hidden");
    const nicheLabel = c.niche.replace(/_/g, " ");
    this.statsTitle.textContent = possessed
      ? `Possessed #${c.id} · ${nicheLabel}`
      : `Creature #${c.id} · ${c.ai} · ${nicheLabel}`;
    const s = c.morph.stats;
    this.statSpeed.textContent = s.speed.toFixed(2);
    this.statStability.textContent = s.stability.toFixed(2);
    this.statDefence.textContent = s.defence.toFixed(2);
    this.statEnergyCost.textContent = s.energyCost.toFixed(2);
    this.statAttack.textContent = s.attack.toFixed(2);
    this.statParts.textContent = describeParts(c);

    const ePct = Math.max(0, Math.min(100, (c.energy / c.maxEnergy) * 100));
    const hPct = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
    this.energyText.textContent = `${c.energy.toFixed(0)} / ${c.maxEnergy.toFixed(0)}`;
    this.energyBar.style.width = `${ePct}%`;
    this.hpText.textContent = `${c.hp.toFixed(0)} / ${c.maxHp.toFixed(0)}`;
    this.hpBar.style.width = `${hPct}%`;
  }
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}
