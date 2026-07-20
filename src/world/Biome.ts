export type BiomeId = "forest" | "desert" | "industrial" | "arctic";

export interface BiomeDef {
  id: BiomeId;
  name: string;
  ground: string;
  groundAlt: string;
  particle: string;
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  forest: {
    id: "forest",
    name: "Forest",
    ground: "#2a3a28",
    groundAlt: "#344832",
    particle: "#4a6a40",
  },
  desert: {
    id: "desert",
    name: "Desert",
    ground: "#8a6a3a",
    groundAlt: "#a07a48",
    particle: "#c4a46a",
  },
  industrial: {
    id: "industrial",
    name: "Industrial",
    ground: "#2c3238",
    groundAlt: "#3a424a",
    particle: "#6a7880",
  },
  arctic: {
    id: "arctic",
    name: "Arctic",
    ground: "#6a8494",
    groundAlt: "#8aa4b4",
    particle: "#d0e4f0",
  },
};

export const WORLD_SIZE = 2400;
export const BIOME_HALF = WORLD_SIZE / 2;

/** Quadrants: NW forest, NE desert, SW industrial, SE arctic. */
export function biomeAt(x: number, y: number): BiomeId {
  const east = x >= BIOME_HALF;
  const south = y >= BIOME_HALF;
  if (!east && !south) return "forest";
  if (east && !south) return "desert";
  if (!east && south) return "industrial";
  return "arctic";
}

export function biomeDefAt(x: number, y: number): BiomeDef {
  return BIOMES[biomeAt(x, y)];
}
