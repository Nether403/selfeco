import { materialDef, type MaterialId } from "../data/materials";

let nextMaterialEntityId = 1;

export interface MaterialEntity {
  id: number;
  materialId: MaterialId;
  x: number;
  y: number;
  /** Seconds until this spawn slot can respawn after pickup. */
  respawnAt: number | null;
  alive: boolean;
}

export function createMaterialEntity(
  materialId: MaterialId,
  x: number,
  y: number,
): MaterialEntity {
  return {
    id: nextMaterialEntityId++,
    materialId,
    x,
    y,
    respawnAt: null,
    alive: true,
  };
}

export function materialColor(materialId: MaterialId): string {
  return materialDef(materialId).render.color;
}
