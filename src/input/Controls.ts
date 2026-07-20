import type { SlotKind } from "../data/materials";
import type { Creature } from "../creature/Creature";
import { WORLD_SIZE } from "../world/Biome";

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface ControlsState {
  camera: Camera;
  keys: Set<string>;
  dragging: boolean;
  lastMouseX: number;
  lastMouseY: number;
  worldMouseX: number;
  worldMouseY: number;
  possessId: number | null;
  hoverId: number | null;
  gatherPressed: boolean;
  dropPressed: boolean;
  slotRequest: SlotKind | null;
  releasePossess: boolean;
  clickWorldX: number | null;
  clickWorldY: number | null;
}

export function createControls(): ControlsState {
  return {
    camera: { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2, zoom: 1 },
    keys: new Set(),
    dragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    worldMouseX: WORLD_SIZE / 2,
    worldMouseY: WORLD_SIZE / 2,
    possessId: null,
    hoverId: null,
    gatherPressed: false,
    dropPressed: false,
    slotRequest: null,
    releasePossess: false,
    clickWorldX: null,
    clickWorldY: null,
  };
}

export function bindControls(
  canvas: HTMLCanvasElement,
  state: ControlsState,
): () => void {
  const keydown = (e: KeyboardEvent) => {
    state.keys.add(e.key.toLowerCase());
    if (e.key === "Escape") state.releasePossess = true;
    if (e.key.toLowerCase() === "e") state.gatherPressed = true;
    if (e.key.toLowerCase() === "q") state.dropPressed = true;
    if (e.key === "1") state.slotRequest = "leg";
    if (e.key === "2") state.slotRequest = "shell";
    if (e.key === "3") state.slotRequest = "weapon";
    if (e.key === "4") state.slotRequest = "fluff";
  };
  const keyup = (e: KeyboardEvent) => {
    state.keys.delete(e.key.toLowerCase());
  };

  const toWorld = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const x = state.camera.x + (sx - rect.width / 2) / state.camera.zoom;
    const y = state.camera.y + (sy - rect.height / 2) / state.camera.zoom;
    return { x, y };
  };

  const mousedown = (e: MouseEvent) => {
    if (e.button === 0) {
      state.dragging = true;
      state.lastMouseX = e.clientX;
      state.lastMouseY = e.clientY;
      canvas.classList.add("dragging");
      const w = toWorld(e.clientX, e.clientY);
      state.clickWorldX = w.x;
      state.clickWorldY = w.y;
    }
  };
  const mouseup = () => {
    state.dragging = false;
    canvas.classList.remove("dragging");
  };
  const mousemove = (e: MouseEvent) => {
    const w = toWorld(e.clientX, e.clientY);
    state.worldMouseX = w.x;
    state.worldMouseY = w.y;
    if (state.dragging && state.possessId === null) {
      const dx = e.clientX - state.lastMouseX;
      const dy = e.clientY - state.lastMouseY;
      state.camera.x -= dx / state.camera.zoom;
      state.camera.y -= dy / state.camera.zoom;
      state.lastMouseX = e.clientX;
      state.lastMouseY = e.clientY;
    }
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    state.camera.zoom = Math.max(0.35, Math.min(2.4, state.camera.zoom * factor));
  };

  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  canvas.addEventListener("mousedown", mousedown);
  window.addEventListener("mouseup", mouseup);
  canvas.addEventListener("mousemove", mousemove);
  canvas.addEventListener("wheel", wheel, { passive: false });

  return () => {
    window.removeEventListener("keydown", keydown);
    window.removeEventListener("keyup", keyup);
    canvas.removeEventListener("mousedown", mousedown);
    window.removeEventListener("mouseup", mouseup);
    canvas.removeEventListener("mousemove", mousemove);
    canvas.removeEventListener("wheel", wheel);
  };
}

export function possessIntent(state: ControlsState): { x: number; y: number } {
  let x = 0;
  let y = 0;
  if (state.keys.has("w") || state.keys.has("arrowup")) y -= 1;
  if (state.keys.has("s") || state.keys.has("arrowdown")) y += 1;
  if (state.keys.has("a") || state.keys.has("arrowleft")) x -= 1;
  if (state.keys.has("d") || state.keys.has("arrowright")) x += 1;
  return { x, y };
}

export function findCreatureAt(
  creatures: Creature[],
  x: number,
  y: number,
  radius = 22,
): Creature | null {
  let best: Creature | null = null;
  let bestD = radius;
  for (const c of creatures) {
    if (c.hp <= 0) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}
