// The rules of a run, with no drawing and no browser in it: five seeded levels, a flame-keeper
// who glides through corridors, brass keys, locked doors, patrolling ghosts, portal pairs,
// limited hint sparkles, and the explored-map memory. main.ts turns the event flags returned
// here into sound and screen changes; the renderer only paints this state.
import { LEVELS, PLAYER, PORTAL, RUN } from './config.js';
import { generateMaze, measureMaze, openNeighbors, solveMaze } from './maze.js';
import { createRandom, pickRandom } from './random.js';

export const EVENT_GEM = 1;
export const EVENT_KEY = 2;
export const EVENT_PORTAL = 4;
export const EVENT_HIT = 8;
export const EVENT_CLEAR = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;

const EPS = 0.001;

export function tileCenter(tile) {
  return { x: tile.x + 0.5, y: tile.y + 0.5 };
}

export function createWorld(seed) {
  let runSeed = (seed | 0) || 1;
  let runtimeRandom = createRandom(runSeed ^ 0x51ab);

  const state = {
    time: 0,
    level: 1,
    levelName: LEVELS[0].name,
    lantern: LEVELS[0].lantern,
    score: 0,
    hearts: RUN.hearts,
    hints: RUN.hintsPerLevel,
    runGems: 0,
    levelGems: 0,
    gemsTotal: 0,
    moves: 0,
    elapsed: 0,
    levelTime: 0,
    lastBonus: 0,
    grid: null,
    width: 0,
    height: 0,
    explored: null,
    exploredCount: 0,
    player: { x: 1.5, y: 1.5, vx: 0, vy: 0, r: PLAYER.radius, face: 1, walkPhase: 0, moving: false, invuln: 0, cellX: 1, cellY: 1 },
    key: { tile: { x: 1, y: 1 }, taken: false },
    door: { tile: { x: 1, y: 1 }, unlocked: false, open: false },
    gems: [],
    ghosts: [],
    portals: [],
    particles: [],
    solution: [],
    hintPath: [],
    hintTimer: 0,
    portalCooldown: 0,
    startTile: { x: 1, y: 1 },
  };

  function gridIndex(x, y) {
    return y * state.width + x;
  }

  function isSolidTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return true;
    if (state.grid[gridIndex(tx, ty)] === 1) return true;
    if (!state.door.unlocked && tx === state.door.tile.x && ty === state.door.tile.y) return true;
    return false;
  }

  function revealAround(cx, cy, radius) {
    const reach = Math.ceil(radius);
    const px = Math.floor(cx);
    const py = Math.floor(cy);
    for (let ty = py - reach; ty <= py + reach; ty += 1) {
      for (let tx = px - reach; tx <= px + reach; tx += 1) {
        if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) continue;
        const dx = tx + 0.5 - cx;
        const dy = ty + 0.5 - cy;
        if (dx * dx + dy * dy > radius * radius) continue;
        const at = gridIndex(tx, ty);
        if (!state.explored[at]) {
          state.explored[at] = 1;
          state.exploredCount += 1;
        }
      }
    }
  }

  function burst(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i += 1) {
      const angle = runtimeRandom() * Math.PI * 2;
      const velocity = speed * (0.35 + runtimeRandom() * 0.85);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0,
        maxLife: life * (0.6 + runtimeRandom() * 0.7),
        color,
        size: 0.05 + runtimeRandom() * 0.09,
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function updateParticles(dt) {
    const list = state.particles;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
    }
  }

  function chooseGhostNext(ghost) {
    const options = openNeighbors(state.grid, state.width, state.height, ghost.to)
      .filter((tile) => !(tile.x === state.door.tile.x && tile.y === state.door.tile.y))
      .filter((tile) => !(tile.x === ghost.from.x && tile.y === ghost.from.y));
    const pool = options.length > 0 ? options : openNeighbors(state.grid, state.width, state.height, ghost.to);
    if (pool.length === 0) return;
    const straight = pool.find((tile) => tile.x - ghost.to.x === ghost.dirX && tile.y - ghost.to.y === ghost.dirY);
    const next = straight && runtimeRandom() < 0.65 ? straight : pickRandom(runtimeRandom, pool);
    ghost.from = { x: ghost.to.x, y: ghost.to.y };
    ghost.dirX = Math.sign(next.x - ghost.to.x);
    ghost.dirY = Math.sign(next.y - ghost.to.y);
    ghost.to = next;
    ghost.t = 0;
  }

  function resetGhostsToSpawns() {
    for (const ghost of state.ghosts) {
      ghost.from = { x: ghost.spawn.x, y: ghost.spawn.y };
      ghost.to = { x: ghost.spawn.x, y: ghost.spawn.y };
      ghost.t = 0;
      ghost.x = ghost.spawn.x + 0.5;
      ghost.y = ghost.spawn.y + 0.5;
      chooseGhostNext(ghost);
    }
  }

  function advanceGhosts(dt, speedScale) {
    for (const ghost of state.ghosts) {
      ghost.t += (dt * ghost.speed * speedScale) / 1;
      let guard = 0;
      while (ghost.t >= 1 && guard < 8) {
        ghost.t -= 1;
        chooseGhostNext(ghost);
        guard += 1;
      }
      const wobble = Math.sin(state.time * 3.1 + ghost.phase) * 0.035;
      const px = -ghost.dirY;
      const py = ghost.dirX;
      ghost.x = ghost.from.x + 0.5 + (ghost.to.x - ghost.from.x) * ghost.t + px * wobble;
      ghost.y = ghost.from.y + 0.5 + (ghost.to.y - ghost.from.y) * ghost.t + py * wobble;
    }
  }

  /** Axis-separated circle movement: sliding along a wall, never through it, corners included. */
  function movePlayer(dt, inputX, inputY) {
    const p = state.player;
    const accel = PLAYER.acceleration * dt;
    const clampStep = (velocity, target) => velocity + Math.max(-accel, Math.min(accel, target - velocity));
    p.vx = clampStep(p.vx, inputX * PLAYER.speed);
    p.vy = clampStep(p.vy, inputY * PLAYER.speed);

    const beforeX = p.x;
    const beforeY = p.y;

    p.x += p.vx * dt;
    if (p.vx !== 0) {
      const minTx = Math.floor(p.x - p.r);
      const maxTx = Math.floor(p.x + p.r);
      const minTy = Math.floor(p.y - p.r);
      const maxTy = Math.floor(p.y + p.r);
      let limit = null;
      for (let ty = minTy; ty <= maxTy; ty += 1) {
        for (let tx = minTx; tx <= maxTx; tx += 1) {
          if (!isSolidTile(tx, ty)) continue;
          const bound = p.vx > 0 ? tx - p.r - EPS : tx + 1 + p.r + EPS;
          limit = limit === null ? bound : p.vx > 0 ? Math.min(limit, bound) : Math.max(limit, bound);
        }
      }
      if (limit !== null) {
        p.x = limit;
        p.vx = 0;
      }
    }

    p.y += p.vy * dt;
    if (p.vy !== 0) {
      const minTx = Math.floor(p.x - p.r);
      const maxTx = Math.floor(p.x + p.r);
      const minTy = Math.floor(p.y - p.r);
      const maxTy = Math.floor(p.y + p.r);
      let limit = null;
      for (let ty = minTy; ty <= maxTy; ty += 1) {
        for (let tx = minTx; tx <= maxTx; tx += 1) {
          if (!isSolidTile(tx, ty)) continue;
          const bound = p.vy > 0 ? ty - p.r - EPS : ty + 1 + p.r + EPS;
          limit = limit === null ? bound : p.vy > 0 ? Math.min(limit, bound) : Math.max(limit, bound);
        }
      }
      if (limit !== null) {
        p.y = limit;
        p.vy = 0;
      }
    }

    const travelled = Math.hypot(p.x - beforeX, p.y - beforeY);
    p.moving = travelled > 0.0015;
    if (p.moving) {
      p.walkPhase += travelled * 4.2;
      if (Math.abs(p.vx) > 0.15) p.face = p.vx > 0 ? 1 : -1;
    }

    const cellX = Math.floor(p.x);
    const cellY = Math.floor(p.y);
    if (cellX !== p.cellX || cellY !== p.cellY) {
      p.cellX = cellX;
      p.cellY = cellY;
      state.moves += 1;
    }
  }

  function setPlayerTile(tx, ty) {
    const p = state.player;
    p.x = tx + 0.5;
    p.y = ty + 0.5;
    p.vx = 0;
    p.vy = 0;
    p.cellX = tx;
    p.cellY = ty;
    revealAround(p.x, p.y, 2.9);
  }

  function placeGhosts(rng, cfg, distNoDoor) {
    const taken = new Set();
    const ghosts = [];
    let attempts = 0;
    while (ghosts.length < cfg.ghosts && attempts < 600) {
      attempts += 1;
      const x = 1 + Math.floor(rng() * (state.width - 2));
      const y = 1 + Math.floor(rng() * (state.height - 2));
      if (state.grid[gridIndex(x, y)] !== 0) continue;
      if (distNoDoor[gridIndex(x, y)] < 9) continue;
      if (taken.has(gridIndex(x, y))) continue;
      taken.add(gridIndex(x, y));
      const tooClose = ghosts.some((g) => Math.abs(g.spawn.x - x) + Math.abs(g.spawn.y - y) < 5);
      if (tooClose) continue;
      ghosts.push({
        spawn: { x, y },
        from: { x, y },
        to: { x, y },
        dirX: 1,
        dirY: 0,
        t: 0,
        x: x + 0.5,
        y: y + 0.5,
        speed: cfg.ghostSpeed,
        hue: ghosts.length,
        phase: rng() * Math.PI * 2,
      });
    }
    return ghosts;
  }

  function loadLevel(levelNumber) {
    const cfg = LEVELS[levelNumber - 1];
    const rng = createRandom((runSeed ^ Math.imul(levelNumber, 0x9e3779b9)) | 0);
    const maze = generateMaze(rng, cfg.cols, cfg.rows, cfg.braid);
    state.grid = maze.grid;
    state.width = maze.width;
    state.height = maze.height;
    state.level = levelNumber;
    state.levelName = cfg.name;
    state.lantern = cfg.lantern;
    state.startTile = { x: 1, y: 1 };

    const distAll = measureMaze(state.grid, state.width, state.height, state.startTile, null);
    let doorTile = { x: state.width - 2, y: state.height - 2 };
    let farthest = -1;
    for (let y = 1; y < state.height - 1; y += 2) {
      for (let x = 1; x < state.width - 1; x += 2) {
        const d = distAll[gridIndex(x, y)];
        if (d > farthest) {
          farthest = d;
          doorTile = { x, y };
        }
      }
    }
    state.door = { tile: doorTile, unlocked: false, open: false };

    const doorBlocked = new Set([gridIndex(doorTile.x, doorTile.y)]);
    const distNoDoor = measureMaze(state.grid, state.width, state.height, state.startTile, doorBlocked);

    let maxKeyDist = 0;
    for (let i = 0; i < distNoDoor.length; i += 1) if (distNoDoor[i] > maxKeyDist) maxKeyDist = distNoDoor[i];
    const keyCandidates = [];
    for (let y = 1; y < state.height - 1; y += 1) {
      for (let x = 1; x < state.width - 1; x += 1) {
        const at = gridIndex(x, y);
        if (state.grid[at] !== 0 || doorBlocked.has(at)) continue;
        if (distNoDoor[at] >= Math.max(5, maxKeyDist - 4)) keyCandidates.push({ x, y });
      }
    }
    state.key = { tile: pickRandom(rng, keyCandidates), taken: false };

    const toKey = solveMaze(state.grid, state.width, state.height, state.startTile, state.key.tile, doorBlocked);
    const toDoor = solveMaze(state.grid, state.width, state.height, state.key.tile, doorTile, null);
    state.solution = [...toKey, ...toDoor.slice(1)];

    const occupied = new Set([
      gridIndex(state.startTile.x, state.startTile.y),
      gridIndex(state.key.tile.x, state.key.tile.y),
      gridIndex(doorTile.x, doorTile.y),
    ]);
    state.gems = [];
    const pathGems = 2;
    for (let n = 0; n < pathGems && state.solution.length > 8; n += 1) {
      const at = 2 + Math.floor(rng() * (state.solution.length - 5));
      const tile = state.solution[at];
      const key = gridIndex(tile.x, tile.y);
      if (occupied.has(key)) continue;
      occupied.add(key);
      state.gems.push({ tile: { x: tile.x, y: tile.y }, x: tile.x + 0.5, y: tile.y + 0.5, taken: false, pink: state.gems.length % 2 === 1, phase: rng() * 6.28 });
    }
    let gemAttempts = 0;
    while (state.gems.length < cfg.gems && gemAttempts < 900) {
      gemAttempts += 1;
      const x = 1 + Math.floor(rng() * (state.width - 2));
      const y = 1 + Math.floor(rng() * (state.height - 2));
      const at = gridIndex(x, y);
      if (state.grid[at] !== 0 || occupied.has(at) || distNoDoor[at] < 3) continue;
      occupied.add(at);
      state.gems.push({ tile: { x, y }, x: x + 0.5, y: y + 0.5, taken: false, pink: state.gems.length % 2 === 1, phase: rng() * 6.28 });
    }
    state.gemsTotal = state.gems.length;
    state.levelGems = 0;

    state.portals = [];
    for (let pair = 0; pair < cfg.portalPairs; pair += 1) {
      const ends = [];
      let portalAttempts = 0;
      while (ends.length < 2 && portalAttempts < 900) {
        portalAttempts += 1;
        const x = 1 + Math.floor(rng() * (state.width - 2));
        const y = 1 + Math.floor(rng() * (state.height - 2));
        const at = gridIndex(x, y);
        if (state.grid[at] !== 0 || occupied.has(at) || distNoDoor[at] < 8) continue;
        occupied.add(at);
        ends.push({ x, y });
      }
      if (ends.length === 2) {
        for (let end = 0; end < 2; end += 1) {
          state.portals.push({ tile: ends[end], x: ends[end].x + 0.5, y: ends[end].y + 0.5, link: ends[1 - end], pair, color: pair % 2 === 0 ? '#d97bff' : '#4dd8ff' });
        }
      }
    }

    state.ghosts = placeGhosts(rng, cfg, distNoDoor);
    for (const ghost of state.ghosts) chooseGhostNext(ghost);

    state.explored = new Uint8Array(state.width * state.height);
    state.exploredCount = 0;
    state.particles = [];
    state.hintPath = [];
    state.hintTimer = 0;
    state.portalCooldown = 0;
    state.lastBonus = 0;
    state.levelTime = 0;
    state.hints = RUN.hintsPerLevel;
    state.player.invuln = 0;
    setPlayerTile(state.startTile.x, state.startTile.y);
    return state;
  }

  function resetRun() {
    runtimeRandom = createRandom(runSeed ^ 0x51ab);
    state.score = 0;
    state.hearts = RUN.hearts;
    state.hints = RUN.hintsPerLevel;
    state.runGems = 0;
    state.moves = 0;
    state.elapsed = 0;
    state.time = 0;
    loadLevel(1);
    return state;
  }

  function useHint() {
    if (state.hints <= 0 || state.hintTimer > 0) return false;
    const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
    const target = state.key.taken ? state.door.tile : state.key.tile;
    const blocked = state.key.taken ? null : new Set([gridIndex(state.door.tile.x, state.door.tile.y)]);
    const path = solveMaze(state.grid, state.width, state.height, from, target, blocked);
    if (!path || path.length < 2) return false;
    state.hints -= 1;
    state.hintPath = path;
    state.hintTimer = RUN.hintSeconds;
    return true;
  }

  function stepPlaying(dt, input) {
    let events = 0;
    const p = state.player;
    state.time += dt;
    state.elapsed += dt;
    state.levelTime += dt;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (state.hintTimer > 0) state.hintTimer = Math.max(0, state.hintTimer - dt);
    if (state.portalCooldown > 0) state.portalCooldown = Math.max(0, state.portalCooldown - dt);

    let ix = input ? input.x : 0;
    let iy = input ? input.y : 0;
    const magnitude = Math.hypot(ix, iy);
    if (magnitude > 1) {
      ix /= magnitude;
      iy /= magnitude;
    }
    movePlayer(dt, ix, iy);
    revealAround(p.x, p.y, 2.9);
    advanceGhosts(dt, 1);
    updateParticles(dt);

    for (const gem of state.gems) {
      if (gem.taken) continue;
      if (Math.hypot(p.x - gem.x, p.y - gem.y) < 0.58) {
        gem.taken = true;
        state.score += RUN.gemPoints;
        state.levelGems += 1;
        state.runGems += 1;
        burst(gem.x, gem.y, gem.pink ? '#ff7ad9' : '#57e6ff', 10, 1.6, 0.55);
        events |= EVENT_GEM;
      }
    }

    if (!state.key.taken && Math.hypot(p.x - (state.key.tile.x + 0.5), p.y - (state.key.tile.y + 0.5)) < 0.62) {
      state.key.taken = true;
      state.door.unlocked = true;
      state.score += RUN.keyPoints;
      burst(state.key.tile.x + 0.5, state.key.tile.y + 0.5, '#ffc94d', 18, 2.0, 0.8);
      events |= EVENT_KEY;
    }

    if (state.portalCooldown <= 0) {
      for (const portal of state.portals) {
        if (Math.hypot(p.x - portal.x, p.y - portal.y) < PORTAL.reach) {
          burst(portal.x, portal.y, portal.color, 14, 1.8, 0.6);
          p.x = portal.link.x + 0.5;
          p.y = portal.link.y + 0.5;
          p.vx = 0;
          p.vy = 0;
          p.cellX = portal.link.x;
          p.cellY = portal.link.y;
          state.portalCooldown = PORTAL.cooldownSeconds;
          burst(p.x, p.y, portal.color, 14, 1.8, 0.6);
          revealAround(p.x, p.y, 2.9);
          events |= EVENT_PORTAL;
          break;
        }
      }
    }

    const doorCenter = tileCenter(state.door.tile);
    if (state.door.unlocked && Math.hypot(p.x - doorCenter.x, p.y - doorCenter.y) < 0.52) {
      state.door.open = true;
      const rawBonus = RUN.doorBonusMax - Math.floor(state.levelTime) * RUN.doorBonusPerSecond;
      state.lastBonus = Math.max(RUN.doorBonusMin, Math.min(RUN.doorBonusMax, rawBonus));
      state.score += RUN.doorPoints + state.lastBonus;
      burst(doorCenter.x, doorCenter.y, '#7dffb0', 26, 2.4, 1.0);
      events |= state.level >= LEVELS.length ? EVENT_WIN : EVENT_CLEAR;
      return events;
    }

    if (p.invuln <= 0) {
      for (const ghost of state.ghosts) {
        if (Math.hypot(p.x - ghost.x, p.y - ghost.y) < 0.58) {
          state.hearts -= 1;
          burst(p.x, p.y, '#ff6b7a', 22, 2.6, 0.8);
          events |= EVENT_HIT;
          if (state.hearts <= 0) {
            events |= EVENT_OVER;
          } else {
            setPlayerTile(state.startTile.x, state.startTile.y);
            p.invuln = PLAYER.invulnerableSeconds;
            resetGhostsToSpawns();
          }
          break;
        }
      }
    }
    return events;
  }

  function stepIdle(dt) {
    state.time += dt;
    advanceGhosts(dt, 0.55);
    updateParticles(dt);
    // Ambient lantern dust drifting inside the light.
    if (runtimeRandom() < dt * 6) {
      const p = state.player;
      state.particles.push({
        x: p.x + (runtimeRandom() - 0.5) * 4,
        y: p.y + (runtimeRandom() - 0.5) * 4,
        vx: (runtimeRandom() - 0.5) * 0.25,
        vy: -0.12 - runtimeRandom() * 0.2,
        life: 0,
        maxLife: 1.4,
        color: '#ffd28a',
        size: 0.035,
      });
    }
  }

  resetRun();
  return { state, resetRun, loadLevel, stepPlaying, stepIdle, useHint, setPlayerTile, revealAround, burst };
}
