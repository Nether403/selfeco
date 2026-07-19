import type { BiomeId } from "../world/Biome";

export type MaterialId =
  | "branch"
  | "leaf"
  | "stone"
  | "bone"
  | "glass"
  | "sand"
  | "pipe"
  | "gear"
  | "cable"
  | "ice"
  | "fur"
  | "crystal";

export type MaterialTag = "structural" | "sharp" | "soft" | "shell" | "filler";

export type SlotKind = "leg" | "shell" | "weapon" | "fluff";

export type ShapeKind = "line" | "polygon" | "soft" | "disc" | "gear";

export interface MaterialDef {
  id: MaterialId;
  biome: BiomeId;
  tags: MaterialTag[];
  /** Preferred slot when auto-assigning. */
  preferredSlot: SlotKind;
  /** Additive contribution before slot trade-offs. */
  contrib: {
    speed: number;
    stability: number;
    defence: number;
    energyCost: number;
    attack: number;
  };
  render: {
    shape: ShapeKind;
    color: string;
    accent: string;
    size: number;
  };
}

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  branch: {
    id: "branch",
    biome: "forest",
    tags: ["structural"],
    preferredSlot: "leg",
    contrib: { speed: 0.08, stability: 0.04, defence: 0.02, energyCost: 0.05, attack: 0.05 },
    render: { shape: "line", color: "#6b4a2e", accent: "#8d6640", size: 10 },
  },
  leaf: {
    id: "leaf",
    biome: "forest",
    tags: ["soft"],
    preferredSlot: "fluff",
    contrib: { speed: 0.02, stability: 0.06, defence: 0.01, energyCost: -0.04, attack: 0 },
    render: { shape: "soft", color: "#3f7a45", accent: "#6aaa55", size: 8 },
  },
  stone: {
    id: "stone",
    biome: "forest",
    tags: ["shell", "structural"],
    preferredSlot: "shell",
    contrib: { speed: -0.03, stability: 0.08, defence: 0.18, energyCost: 0.14, attack: 0.04 },
    render: { shape: "polygon", color: "#6e7168", accent: "#9a9d93", size: 9 },
  },
  bone: {
    id: "bone",
    biome: "desert",
    tags: ["structural", "sharp"],
    preferredSlot: "leg",
    contrib: { speed: 0.1, stability: 0.02, defence: 0.04, energyCost: 0.06, attack: 0.12 },
    render: { shape: "line", color: "#d9c8a0", accent: "#f0e6c8", size: 10 },
  },
  glass: {
    id: "glass",
    biome: "desert",
    tags: ["sharp"],
    preferredSlot: "weapon",
    contrib: { speed: 0.03, stability: -0.08, defence: 0.02, energyCost: 0.07, attack: 0.22 },
    render: { shape: "polygon", color: "#7ec8c4", accent: "#c8f2ef", size: 8 },
  },
  sand: {
    id: "sand",
    biome: "desert",
    tags: ["filler", "soft"],
    preferredSlot: "fluff",
    contrib: { speed: 0.01, stability: 0.02, defence: 0.01, energyCost: 0.01, attack: 0 },
    render: { shape: "disc", color: "#c4a46a", accent: "#e0c48a", size: 7 },
  },
  pipe: {
    id: "pipe",
    biome: "industrial",
    tags: ["structural"],
    preferredSlot: "leg",
    contrib: { speed: 0.14, stability: 0.01, defence: 0.06, energyCost: 0.12, attack: 0.06 },
    render: { shape: "line", color: "#5a6670", accent: "#8a96a0", size: 11 },
  },
  gear: {
    id: "gear",
    biome: "industrial",
    tags: ["structural", "shell"],
    preferredSlot: "shell",
    contrib: { speed: 0.12, stability: 0.03, defence: 0.1, energyCost: 0.15, attack: 0.08 },
    render: { shape: "gear", color: "#8a7350", accent: "#c4a86a", size: 9 },
  },
  cable: {
    id: "cable",
    biome: "industrial",
    tags: ["soft", "filler"],
    preferredSlot: "fluff",
    contrib: { speed: 0.04, stability: 0.03, defence: 0.02, energyCost: 0.02, attack: 0.03 },
    render: { shape: "soft", color: "#3a4a3e", accent: "#6a8a55", size: 8 },
  },
  ice: {
    id: "ice",
    biome: "arctic",
    tags: ["sharp", "shell"],
    preferredSlot: "weapon",
    contrib: { speed: 0.05, stability: -0.1, defence: 0.08, energyCost: 0.09, attack: 0.2 },
    render: { shape: "polygon", color: "#a8d4e8", accent: "#e8f6ff", size: 9 },
  },
  fur: {
    id: "fur",
    biome: "arctic",
    tags: ["soft"],
    preferredSlot: "fluff",
    contrib: { speed: 0.02, stability: 0.1, defence: 0.04, energyCost: -0.05, attack: 0 },
    render: { shape: "soft", color: "#d8d2c8", accent: "#f4efe8", size: 9 },
  },
  crystal: {
    id: "crystal",
    biome: "arctic",
    tags: ["shell", "sharp"],
    preferredSlot: "shell",
    contrib: { speed: -0.02, stability: 0.05, defence: 0.22, energyCost: 0.18, attack: 0.1 },
    render: { shape: "polygon", color: "#6aa0c8", accent: "#b8dcf0", size: 10 },
  },
};

export const BIOME_MATERIALS: Record<BiomeId, MaterialId[]> = {
  forest: ["branch", "leaf", "stone"],
  desert: ["bone", "glass", "sand"],
  industrial: ["pipe", "gear", "cable"],
  arctic: ["ice", "fur", "crystal"],
};

export function materialDef(id: MaterialId): MaterialDef {
  return MATERIALS[id];
}

/** Suggest a slot for a material given current morphology occupancy. */
export function suggestSlot(
  id: MaterialId,
  occupancy: { legs: number; shells: number; weapons: number; fluff: number },
  limits: { legs: number; shells: number; weapons: number; fluff: number },
): SlotKind | null {
  const def = MATERIALS[id];
  const order: SlotKind[] = [def.preferredSlot];
  for (const tag of def.tags) {
    if (tag === "structural") order.push("leg", "shell");
    if (tag === "shell") order.push("shell");
    if (tag === "sharp") order.push("weapon", "leg");
    if (tag === "soft" || tag === "filler") order.push("fluff");
  }
  const seen = new Set<SlotKind>();
  for (const slot of order) {
    if (seen.has(slot)) continue;
    seen.add(slot);
    if (slot === "leg" && occupancy.legs < limits.legs) return "leg";
    if (slot === "shell" && occupancy.shells < limits.shells) return "shell";
    if (slot === "weapon" && occupancy.weapons < limits.weapons) return "weapon";
    if (slot === "fluff" && occupancy.fluff < limits.fluff) return "fluff";
  }
  // Replace-friendly: allow shell/leg if preferred and at cap (caller may replace)
  return def.preferredSlot;
}
