# Selfeco

A browser ecosystem simulation where creatures have no fixed character models. Each frame they procedurally assemble bodies from locally scavenged materials. Morphology drives locomotion, combat, and survival.

## Run

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
```

## Biomes

| Biome | Materials |
| --- | --- |
| Forest | branches, leaves, stones |
| Desert | bones, glass, sand |
| Industrial | pipes, gears, cables |
| Arctic | ice, fur-like fibres, crystal |

## Trade-offs

- **+1 leg segment:** speed ×1.15, stability ×0.90
- **+1 shell layer:** defence ×1.25, energy cost ×1.20
- Materials add further speed / stability / defence / energy / attack contributions (see `src/data/materials.ts`).

Low stability causes stumbling. High energy cost drains reserves faster; at empty energy creatures shed parts, then die and scatter materials back into the world.

## Controls

**Observe (default)**

- Drag to pan, scroll to zoom
- Hover a creature for stats
- Click a creature to possess

**Possess**

- `WASD` / arrows — move
- `E` — gather nearest material into the selected slot
- `1` leg · `2` shell · `3` weapon · `4` fluff
- `Q` — drop the worst equipped part
- `Esc` — release possess

## Architecture

- `src/data/` — material defs and explicit formulas
- `src/creature/` — morphology assembly, stats, AI
- `src/world/` — biomes, material spawn/respawn
- `src/combat/` — morphology-driven fights
- `src/render/` — per-frame procedural body drawing
