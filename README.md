[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/rohmanaskng69/ink-and-lantern-drowning-atlas/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/rohmanaskng69/ink-and-lantern-drowning-atlas/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Ink & Lantern: The Drowning Atlas

A maze game about charting a flooded archive before the water takes the
shelves. You are the cartographer: your ink map fills in where you walk,
three brass chart-keys hide in the deep dead ends, and the brass EXIT
gate stays locked until you hold all three. The flood rises the whole
run — wading through submerged corridors is slow, so a wrong turn costs
real time.

Built for make.fun's "Make the best maze game" bounty:
https://make.fun/bounty/best-maze-game-20261212-1200

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

No network requests, no build step, no assets — plain static files.

- **WASD / arrow keys** move (hold to keep walking), **Shift** runs
- **Click a corridor** and the cartographer pathfinds there (A*)
- **H** consults the compass: it highlights the route to the next key up
  to the second junction, and costs **+5 seconds**
- **P / Esc** pause, **R** restart, **M** mute
- Every desk button (compass, pause, restart, sound) is clickable too

## The three floors

Each floor is harder for a stated reason. Mazes are carved with the
growing-tree algorithm, whose newest-cell probability `p` is a dial
between the busy Prim texture (p→0) and the long snaking DFS river
(p→1); a fraction of dead ends is then braided into loops so timed runs
reward route choice over memorised backtracking. Entrance and exit sit
at the ends of the graph diameter (double BFS), and the brass keys are
placed by graph distance in the deepest dead ends off the solution path.

| Floor | Grid | p | Braid | Flood | Solution (default seed) | Optimal run |
| --- | --- | --- | --- | --- | --- | --- |
| I. The Reading Room | 17×13 | 0.55 | 0.5 | 260s | 48 steps (2.67× Manhattan) | 90 steps |
| II. The Flooded Stacks | 21×15 | 0.75 | 0.4 | 215s | 70 steps (5.83× Manhattan) | 138 steps |
| III. The Sunken Vault | 25×17 | 0.90 | 0.3 | 180s | 82 steps (3.73× Manhattan) | 180 steps |

Verified over 200 seeds per floor: every maze is a perfect spanning
tree before braiding, the exit and all keys stay reachable after
braiding, and the solution is always at least 1.35× the Manhattan
distance (floors that braid into a corridor are rejected and re-carved
from a salted seed, deterministically). The HUD shows the seed; add
`?seed=N` to the URL to replay any archive.

## What is in the run

- A timed, counted run: big clock, step counter against the computed
  optimal route (entrance → all three keys in best order → gate), and a
  1–3 lantern-star finish screen
- An ink minimap that fills only where you have walked, with map percent
- Rising flood water over the low shelves; submerged cells slow you to
  55% speed, and the flood gauge is always on the desk rail
- Procedural WebAudio cues (footsteps, splashes, key chimes, the gate
  bolt) — no audio files
- Best time per floor in `localStorage`

## Source layout

One job per file under `game/src/`: `config.js` (floors, palettes),
`random.js` (seeded mulberry32), `maze-generator.js` (growing-tree,
braiding, diameter, key placement, metrics), `pathfinding.js` (A* and
the compass hint), `game-state.js` (run, flood, keys, gate),
`input.js` (keyboard + mouse), `render-maze.js` (shelf-walls, water,
gate, cartographer), `render-hud.js` (desk rail, ink map, screens),
`audio.js` (synthesized cues), `shots.js` (deterministic screenshot
staging), `main.js` (fixed-timestep loop).

`main.ts` at the root is the hand-in program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library.

## License

MIT — see `LICENSE`.
