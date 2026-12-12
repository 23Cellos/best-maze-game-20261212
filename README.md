[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/23Cellos/best-maze-game-20261212/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/23Cellos/best-maze-game-20261212/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

# Lantern Labyrinth

**Lantern Labyrinth** is a complete, polished maze game about carrying one small lantern through five
seeded labyrinths at night. Every level is procedurally generated and guaranteed solvable: explore by the
light of your lantern, learn which corridors you have already walked on the minimap, find the brass key,
and unlock the glowing exit door before the ghosts find you. Deeper levels braid their corridors into
loops, add portal pairs that fold the maze in on itself, and send faster ghosts through narrower dark.

## How to play

- **Find the brass key** somewhere in the maze, then reach the locked door and slip through its EXIT.
- **Collect gems** (cyan and pink diamonds) for score — the true path is seeded with rewards.
- **Avoid the ghosts.** A touch costs a heart, bursts of red light, and a reset to the level's gate with
  a brief shield of invulnerability. Lose all three hearts and the lantern gutters out.
- **Spend hint sparkles wisely.** You carry three per level; one press briefly lights the true solution
  path from where you stand to the key (or the door, once you hold it).
- **Use portals** on levels 3–5: step into a swirling ring and step out of its twin somewhere distant.
- **Watch the map fill in.** The explored-map card reveals only where your lantern has been; unexplored
  stone stays dark on both the maze and the map.
- Clear all five levels for the victory screen. Score carries across levels, with a time bonus for
  slipping through each door quickly.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` or arrow keys | Move (smooth continuous motion, slides along walls) |
| Swipe on the maze, or the on-screen pad | Move on touch screens |
| `H` or the Hint button | Spend a hint sparkle to reveal the solution path |
| `P` or `Esc`, or the Pause button | Pause / resume |
| `M` or the Sound button | Mute / unmute |
| `R` or the Restart button | Restart the current level (score and hearts roll back to the level start) |
| `Enter` / `Space` | Start, advance, resume, retry |

## Features

- Five seeded, procedurally generated levels of growing size and difficulty, each proven solvable by
  breadth-first search before anything is placed in it — the same seed always builds the same labyrinth.
- Smooth continuous movement with wall collision and corner sliding; no grid-stepping.
- A lantern light radius with fog of war, a minimap that fills as you explore, a run timer, a move
  counter, hearts, score, gems, level progress, and an objective line that always tells you the next job.
- Patrolling ghosts that cost a heart and reset your position, brass keys locking each exit door,
  limited hint sparkles that trace the real solution, and portal pairs on deeper levels.
- Title screen with instructions, pause, level-complete, victory and game-over screens, particles,
  animated keeper and ghosts, and fully synthesised WebAudio sound effects — no external assets, fonts,
  or network requests anywhere. Everything loads from local static files under `game/`.
- Deterministic seeded randomness throughout, so screenshot scenes and speedruns reproduce exactly.

## Run it locally

```
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. No build step and nothing to install beyond
Node.js 22.18 or later.

To assemble the submission output (game, screenshots and `dossier.json`) the way the grader does:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell: HUD, minimap card, screens, touch controls.
- `game/style.css` — the night palette, glass HUD, animated title and panels.
- `game/src/config.js` — level table, palette and tuning numbers.
- `game/src/random.js` — seeded RNG and tile hashing.
- `game/src/maze.js` — maze generation, braiding, and BFS solving/measuring.
- `game/src/world.js` — run rules: movement and collision, ghosts, pickups, portals, hints, hearts.
- `game/src/input.js` — keyboard, swipe and on-screen pad input.
- `game/src/audio.js` — WebAudio-synthesised sound effects.
- `game/src/render.js` — canvas painting: textured walls, lantern fog, actors, particles, minimap.
- `game/src/shots.js` — staged screenshot scenes behind `?shot=` queries.
- `game/src/main.js` — boot, fixed-step loop, screens, HUD and event-to-sound wiring.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `serve.ts` — tiny local static server for `game/`.
- `shots.json` — the screenshot scenes captured into `screenshots/`.
