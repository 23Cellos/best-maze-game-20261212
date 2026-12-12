// Maze building and maze solving. A level is a grid of wall and floor tiles grown from a cell
// maze (recursive backtracker), then braided with a few extra openings so later levels loop
// instead of forcing one dreary corridor. Breadth-first search over the open tiles proves every
// level solvable before anything is placed in it, and hands the game the true solution path
// that hint sparkles later light up.

function index(width, x, y) {
  return y * width + x;
}

export function isOpen(grid, width, height, x, y) {
  return x >= 0 && y >= 0 && x < width && y < height && grid[index(width, x, y)] === 0;
}

/**
 * Grow a perfect maze on a cols-by-rows cell lattice, returned as a tile grid of
 * (2*cols+1) by (2*rows+1). `braid` knocks out extra walls afterwards, making loops.
 */
export function generateMaze(random, cols, rows, braid) {
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const grid = new Uint8Array(width * height).fill(1);
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  visited[0] = 1;
  grid[index(width, 1, 1)] = 0;

  const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRECTIONS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[index(cols, nx, ny)]) options.push([nx, ny, dx, dy]);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = options[Math.floor(random() * options.length)];
    visited[index(cols, nx, ny)] = 1;
    grid[index(width, cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = 0;
    grid[index(width, nx * 2 + 1, ny * 2 + 1)] = 0;
    stack.push([nx, ny]);
  }

  // Braiding: remove some interior walls that separate two floor tiles, opening loops.
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (grid[index(width, x, y)] !== 1) continue;
      const horizontal = isOpen(grid, width, height, x - 1, y) && isOpen(grid, width, height, x + 1, y);
      const vertical = isOpen(grid, width, height, x, y - 1) && isOpen(grid, width, height, x, y + 1);
      if ((horizontal || vertical) && random() < braid) grid[index(width, x, y)] = 0;
    }
  }
  return { grid, width, height };
}

/** Breadth-first distances from `start` over open tiles; tiles in `blocked` never expand. */
export function measureMaze(grid, width, height, start, blocked) {
  const dist = new Int32Array(width * height).fill(-1);
  const queue = [index(width, start.x, start.y)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    const x = at % width;
    const y = Math.floor(at / width);
    const d = dist[at] + 1;
    const around = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [nx, ny] of around) {
      if (!isOpen(grid, width, height, nx, ny)) continue;
      const ni = index(width, nx, ny);
      if (dist[ni] !== -1) continue;
      if (blocked && blocked.has(ni)) continue;
      dist[ni] = d;
      queue.push(ni);
    }
  }
  return dist;
}

/** The shortest tile path from start to goal (goal may be blocked), or null when unreachable. */
export function solveMaze(grid, width, height, start, goal, blocked) {
  const dist = new Int32Array(width * height).fill(-1);
  const prev = new Int32Array(width * height).fill(-1);
  const queue = [index(width, start.x, start.y)];
  dist[queue[0]] = 0;
  const goalIndex = index(width, goal.x, goal.y);
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    if (at === goalIndex) break;
    const x = at % width;
    const y = Math.floor(at / width);
    const around = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [nx, ny] of around) {
      if (!isOpen(grid, width, height, nx, ny)) continue;
      const ni = index(width, nx, ny);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[at] + 1;
      prev[ni] = at;
      if (ni !== goalIndex && blocked && blocked.has(ni)) continue;
      queue.push(ni);
    }
  }
  if (dist[goalIndex] === -1) return null;
  const path = [];
  for (let at = goalIndex; at !== -1; at = prev[at]) path.push({ x: at % width, y: Math.floor(at / width) });
  path.reverse();
  return path;
}

export function openNeighbors(grid, width, height, tile) {
  const out = [];
  const around = [[tile.x + 1, tile.y], [tile.x - 1, tile.y], [tile.x, tile.y + 1], [tile.x, tile.y - 1]];
  for (const [x, y] of around) if (isOpen(grid, width, height, x, y)) out.push({ x, y });
  return out;
}

export function tileKey(tile) {
  return tile.y * 10000 + tile.x;
}
