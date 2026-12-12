// Screenshot staging behind ?shot=title|play|deep|victory|complete (with &seed=N). Each scene
// is played forward through the real movement, pickup and door rules by steering the keeper
// along the level's solution path, so a frame is what a short honest run looks like and the
// same seed always gives the same frame. Portals are lifted out while a staged walk is under
// way and put back for the portrait, so a warp cannot strand the walk halfway.
import { STEP } from './config.js';

const STEPS_PER_TILE_BUDGET = 260;

function walkTiles(world, tiles, endIndex) {
  const s = world.state;
  let events = 0;
  const last = Math.min(endIndex, tiles.length - 1);
  for (let index = 1; index <= last; index += 1) {
    const target = tiles[index];
    const tx = target.x + 0.5;
    const ty = target.y + 0.5;
    for (let step = 0; step < STEPS_PER_TILE_BUDGET; step += 1) {
      const dx = tx - s.player.x;
      const dy = ty - s.player.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.09) break;
      events = world.stepPlaying(STEP, { x: dx / distance, y: dy / distance });
      if (events & (16 | 32)) return events;
    }
  }
  return events;
}

function walkSolution(world, fractionOrIndex) {
  const s = world.state;
  const savedPortals = s.portals;
  s.portals = [];
  const endIndex = fractionOrIndex <= 1 ? Math.floor((s.solution.length - 1) * fractionOrIndex) : fractionOrIndex;
  const events = walkTiles(world, s.solution, endIndex);
  s.portals = savedPortals;
  return events;
}

function solutionIndexOf(world, tile) {
  return world.state.solution.findIndex((entry) => entry.x === tile.x && entry.y === tile.y);
}

/** Pin a ghost on the first solution tile, walking away from the player's tile index, that lies
 *  at least minDist tiles from the keeper (the path backtracks through nearby tiles). */
function pinGhostAlongPath(world, ghost, startIndex, stepDir, minDist, progress) {
  const s = world.state;
  for (let index = startIndex; index >= 0 && index < s.solution.length; index += stepDir) {
    const tile = s.solution[index];
    const distance = Math.hypot(tile.x + 0.5 - s.player.x, tile.y + 0.5 - s.player.y);
    if (distance < minDist) continue;
    pinGhost(world, ghost, tile, s.solution[index - stepDir] || tile, progress);
    return;
  }
}

function pinGhost(world, ghost, tile, towardTile, progress) {
  ghost.from = { x: tile.x, y: tile.y };
  ghost.to = { x: towardTile.x, y: towardTile.y };
  ghost.dirX = Math.sign(towardTile.x - tile.x);
  ghost.dirY = Math.sign(towardTile.y - tile.y);
  ghost.t = progress;
  ghost.x = tile.x + 0.5 + (towardTile.x - tile.x) * progress;
  ghost.y = tile.y + 0.5 + (towardTile.y - tile.y) * progress;
}

export function stageShot(name, world) {
  const s = world.state;

  if (name === 'play') {
    world.resetRun();
    walkSolution(world, 0.45);
    world.useHint();
    s.elapsed += 31;
    s.levelTime += 31;
    return 'play';
  }

  if (name === 'deep' || name === 'late') {
    world.resetRun();
    world.loadLevel(3);
    const keyIndex = solutionIndexOf(world, s.key.tile);
    walkSolution(world, Math.max(3, keyIndex - 1));
    const playerTile = { x: Math.floor(s.player.x), y: Math.floor(s.player.y) };
    const playerIndex = solutionIndexOf(world, playerTile);
    if (s.ghosts[0]) pinGhostAlongPath(world, s.ghosts[0], playerIndex + 2, 1, 1.7, 0.4);
    if (s.ghosts[1]) pinGhostAlongPath(world, s.ghosts[1], playerIndex - 2, -1, 1.9, 0.5);
    s.elapsed += 132;
    s.levelTime += 132;
    return 'play';
  }

  if (name === 'victory' || name === 'win') {
    world.resetRun();
    for (let level = 1; level <= 4; level += 1) {
      if (level > 1) world.loadLevel(level);
      s.player.invuln = 9999;
      walkSolution(world, 1);
    }
    world.loadLevel(5);
    s.player.invuln = 9999;
    walkSolution(world, 1);
    s.player.invuln = 0;
    return 'victory';
  }

  if (name === 'complete' || name === 'end') {
    world.resetRun();
    world.loadLevel(2);
    s.player.invuln = 9999;
    walkSolution(world, 1);
    s.player.invuln = 0;
    s.elapsed += 64;
    s.levelTime += 64;
    return 'complete';
  }

  // Title: level one idles behind the panel, ghosts drifting, keeper at the gate.
  world.resetRun();
  for (let i = 0; i < 110; i += 1) world.stepIdle(STEP);
  return 'title';
}
