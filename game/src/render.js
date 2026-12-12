// Painting only: the night backdrop, stone floor, rounded brick walls, the lantern light that
// cuts through fog, animated keeper and ghosts, pickups, portals, hint sparkles, particles and
// the explored-area minimap. Everything is drawn from world state in tile units, scaled to fit.
import { FONT, PALETTE } from './config.js';
import { tileHash } from './random.js';

const GHOST_COLORS = [PALETTE.ghostViolet, PALETTE.ghostTeal, PALETTE.ghostRose, PALETTE.ghostAmber];

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x + radius, y + h, x, y + h, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x, y + radius, radius);
  ctx.closePath();
}

export function createRenderer(canvas, minimapCanvas) {
  const ctx = canvas.getContext('2d');
  const mapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
  let dpr = 1;
  let cssW = 1;
  let cssH = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth || window.innerWidth;
    cssH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    if (mapCtx && minimapCanvas) {
      const mw = minimapCanvas.clientWidth || 168;
      const mh = minimapCanvas.clientHeight || 120;
      minimapCanvas.width = Math.max(1, Math.round(mw * dpr));
      minimapCanvas.height = Math.max(1, Math.round(mh * dpr));
    }
  }

  function boardGeometry(state) {
    const padTop = Math.max(78, cssH * 0.115);
    const padBottom = 16;
    const padLeft = 16;
    const padRight = cssW >= 980 ? 196 : 16;
    const availW = Math.max(80, cssW - padLeft - padRight);
    const availH = Math.max(80, cssH - padTop - padBottom);
    const tile = Math.min(availW / state.width, availH / state.height);
    const boardW = tile * state.width;
    const boardH = tile * state.height;
    return {
      tile,
      x: padLeft + (availW - boardW) / 2,
      y: padTop + (availH - boardH) / 2,
      w: boardW,
      h: boardH,
    };
  }

  function visibleDim(state, tx, ty) {
    const p = state.player;
    const dx = tx + 0.5 - p.x;
    const dy = ty + 0.5 - p.y;
    const distSq = dx * dx + dy * dy;
    if (distSq <= state.lantern * state.lantern) return 1;
    if (state.explored && state.explored[ty * state.width + tx]) return 0.42;
    return 0;
  }

  function drawBackdrop(state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, cssH);
    gradient.addColorStop(0, PALETTE.nightTop);
    gradient.addColorStop(0.55, '#101830');
    gradient.addColorStop(1, PALETTE.nightBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, cssW, cssH);
    // Starfield: fixed hash positions, twinkling slowly, kept out of the board's bright centre.
    ctx.fillStyle = '#cdd8ff';
    for (let i = 0; i < 110; i += 1) {
      const sx = tileHash(i, 7, 1) * cssW;
      const sy = tileHash(i, 13, 2) * cssH;
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(state.time * 0.9 + i * 1.7));
      ctx.globalAlpha = twinkle * (sy < cssH * 0.2 ? 1 : 0.45);
      const size = tileHash(i, 3, 4) < 0.12 ? 2.2 : 1.2;
      ctx.fillRect(sx, sy, size, size);
    }
    ctx.globalAlpha = 1;
    const moonGlow = ctx.createRadialGradient(cssW * 0.82, cssH * 0.1, 8, cssW * 0.82, cssH * 0.1, cssW * 0.28);
    moonGlow.addColorStop(0, 'rgba(190,205,255,0.16)');
    moonGlow.addColorStop(1, 'rgba(190,205,255,0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  function drawFloorAndWalls(state, geom) {
    ctx.save();
    roundedRectPath(ctx, geom.x - 7, geom.y - 7, geom.w + 14, geom.h + 14, 16);
    ctx.fillStyle = 'rgba(4,6,18,0.85)';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = PALETTE.floorA;
    ctx.fillRect(geom.x, geom.y, geom.w, geom.h);

    const tile = geom.tile;
    for (let ty = 0; ty < state.height; ty += 1) {
      for (let tx = 0; tx < state.width; tx += 1) {
        const dim = visibleDim(state, tx, ty);
        if (dim === 0) continue;
        const sx = geom.x + tx * tile;
        const sy = geom.y + ty * tile;
        ctx.globalAlpha = dim;
        if (state.grid[ty * state.width + tx] === 1) {
          const shade = tileHash(tx, ty, 1);
          const body = shade < 0.3 ? PALETTE.wallDark : shade < 0.75 ? PALETTE.wallMid : '#46538f';
          ctx.fillStyle = PALETTE.wallShadow;
          roundedRectPath(ctx, sx + 1, sy + tile * 0.1, tile - 2, tile - 2, tile * 0.2);
          ctx.fill();
          ctx.fillStyle = body;
          roundedRectPath(ctx, sx + 1, sy + 1, tile - 2, tile - 3, tile * 0.2);
          ctx.fill();
          ctx.fillStyle = PALETTE.wallLight;
          roundedRectPath(ctx, sx + tile * 0.08, sy + tile * 0.06, tile * 0.84, tile * 0.3, tile * 0.12);
          ctx.fill();
          ctx.fillStyle = 'rgba(18,24,52,0.55)';
          const brickY = sy + tile * (0.42 + tileHash(tx, ty, 5) * 0.28);
          ctx.fillRect(sx + tile * 0.12, brickY, tile * 0.76, Math.max(1, tile * 0.045));
          const jointX = sx + tile * (0.3 + tileHash(tx, ty, 6) * 0.4);
          ctx.fillRect(jointX, sy + tile * 0.38, Math.max(1, tile * 0.045), tile * 0.5);
          if (tileHash(tx, ty, 9) < 0.2) {
            ctx.fillStyle = 'rgba(120,225,190,0.20)';
            ctx.beginPath();
            ctx.arc(sx + tile * (0.2 + tileHash(tx, ty, 11) * 0.6), sy + tile * 0.82, tile * 0.07, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = (tx + ty) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
          ctx.fillRect(sx, sy, tile, tile);
          ctx.strokeStyle = PALETTE.floorLine;
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, tile - 1, tile - 1);
          if (tileHash(tx, ty, 3) < 0.28) {
            ctx.fillStyle = 'rgba(160,175,230,0.14)';
            ctx.beginPath();
            ctx.arc(sx + tile * (0.25 + tileHash(tx, ty, 4) * 0.5), sy + tile * (0.25 + tileHash(tx, ty, 8) * 0.5), tile * 0.045, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function actorVisible(state, x, y) {
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    if (dx * dx + dy * dy <= (state.lantern + 0.6) * (state.lantern + 0.6)) return true;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    return tx >= 0 && ty >= 0 && tx < state.width && ty < state.height && state.explored && state.explored[ty * state.width + tx] === 1;
  }

  function drawHintPath(state, geom) {
    if (state.hintTimer <= 0 || state.hintPath.length === 0) return;
    const fade = Math.min(1, state.hintTimer);
    ctx.save();
    for (let i = 0; i < state.hintPath.length; i += 1) {
      const tile = state.hintPath[i];
      const sx = geom.x + (tile.x + 0.5) * geom.tile;
      const sy = geom.y + (tile.y + 0.5) * geom.tile;
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 6 - i * 0.55);
      ctx.globalAlpha = fade * pulse;
      ctx.fillStyle = i % 2 === 0 ? '#ffd76a' : '#6df2ff';
      ctx.shadowColor = '#ffd76a';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sx, sy, geom.tile * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawPortals(state, geom) {
    for (const portal of state.portals) {
      if (!actorVisible(state, portal.x, portal.y)) continue;
      const sx = geom.x + portal.x * geom.tile;
      const sy = geom.y + portal.y * geom.tile;
      const radius = geom.tile * 0.34;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.shadowColor = portal.color;
      ctx.shadowBlur = 16;
      for (let ring = 0; ring < 2; ring += 1) {
        ctx.strokeStyle = portal.color;
        ctx.lineWidth = Math.max(2, geom.tile * 0.07);
        ctx.globalAlpha = ring === 0 ? 0.95 : 0.55;
        ctx.beginPath();
        const start = state.time * (ring === 0 ? 2.4 : -3.4) + portal.pair * 1.3;
        ctx.arc(0, 0, radius * (ring === 0 ? 1 : 0.68), start, start + Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = portal.color;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.3 + Math.sin(state.time * 5) * radius * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawDoor(state, geom) {
    const tile = state.door.tile;
    const cx = tile.x + 0.5;
    const cy = tile.y + 0.5;
    if (!actorVisible(state, cx, cy)) return;
    const sx = geom.x + tile.x * geom.tile;
    const sy = geom.y + tile.y * geom.tile;
    const t = geom.tile;
    ctx.save();
    if (state.door.unlocked) {
      ctx.shadowColor = PALETTE.doorOpen;
      ctx.shadowBlur = 18;
    }
    const gradient = ctx.createLinearGradient(sx, sy, sx, sy + t);
    gradient.addColorStop(0, state.door.unlocked ? '#8a6a2f' : PALETTE.doorBrass);
    gradient.addColorStop(1, state.door.unlocked ? '#5c7a3f' : '#7a551f');
    ctx.fillStyle = gradient;
    roundedRectPath(ctx, sx + t * 0.13, sy + t * 0.08, t * 0.74, t * 0.86, t * 0.12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(40,26,6,0.6)';
    ctx.lineWidth = Math.max(1, t * 0.04);
    for (const frac of [0.37, 0.62]) {
      ctx.beginPath();
      ctx.moveTo(sx + t * frac, sy + t * 0.12);
      ctx.lineTo(sx + t * frac, sy + t * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9a8';
    roundedRectPath(ctx, sx + t * 0.4, sy + t * 0.42, t * 0.2, t * 0.24, t * 0.05);
    ctx.fill();
    ctx.fillStyle = '#3a2808';
    ctx.beginPath();
    ctx.arc(sx + t * 0.5, sy + t * 0.52, t * 0.045, 0, Math.PI * 2);
    ctx.fill();
    if (state.door.unlocked) {
      ctx.fillStyle = PALETTE.doorOpen;
      ctx.font = `700 ${Math.max(9, t * 0.2)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', sx + t * 0.5, sy + t * 0.3);
    } else {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = Math.max(1.5, t * 0.055);
      ctx.beginPath();
      ctx.arc(sx + t * 0.5, sy + t * 0.42, t * 0.11, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawKeyAndGems(state, geom) {
    for (const gem of state.gems) {
      if (gem.taken || !actorVisible(state, gem.x, gem.y)) continue;
      const sx = geom.x + gem.x * geom.tile;
      const sy = geom.y + (gem.y + Math.sin(state.time * 2.6 + gem.phase) * 0.045) * geom.tile;
      const r = geom.tile * (0.17 + 0.028 * Math.sin(state.time * 3.4 + gem.phase));
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(state.time * 1.8 + gem.phase) * 0.35);
      ctx.shadowColor = gem.pink ? PALETTE.gemPink : PALETTE.gemCyan;
      ctx.shadowBlur = 13;
      ctx.fillStyle = gem.pink ? PALETTE.gemPink : PALETTE.gemCyan;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.85, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, geom.tile * 0.035);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(0, r * 1.15);
      ctx.stroke();
      const sparkle = 0.5 + 0.5 * Math.sin(state.time * 5 + gem.phase * 2);
      ctx.globalAlpha = sparkle;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.25, -r * 0.35, Math.max(1, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    if (!state.key.taken) {
      const kx = state.key.tile.x + 0.5;
      const ky = state.key.tile.y + 0.5;
      if (actorVisible(state, kx, ky)) {
        const sx = geom.x + kx * geom.tile;
        const sy = geom.y + (ky + Math.sin(state.time * 2.2) * 0.05) * geom.tile;
        const r = geom.tile * 0.3;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.sin(state.time * 1.6) * 0.22 - 0.5);
        ctx.shadowColor = PALETTE.keyGold;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = PALETTE.keyGold;
        ctx.lineWidth = Math.max(2, geom.tile * 0.09);
        ctx.beginPath();
        ctx.arc(-r * 0.45, 0, r * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.08, 0);
        ctx.lineTo(r * 0.85, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(r * 0.55, r * 0.42);
        ctx.moveTo(r * 0.82, 0);
        ctx.lineTo(r * 0.82, r * 0.3);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawGhost(state, geom, ghost) {
    if (!actorVisible(state, ghost.x, ghost.y)) return;
    const sx = geom.x + ghost.x * geom.tile;
    const bob = Math.sin(state.time * 3.4 + ghost.phase) * geom.tile * 0.045;
    const sy = geom.y + ghost.y * geom.tile + bob;
    const w = geom.tile * 0.34;
    const h = geom.tile * 0.42;
    const color = GHOST_COLORS[ghost.hue % GHOST_COLORS.length];
    ctx.save();
    ctx.translate(sx, sy);
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(0, -h * 0.25, w, Math.PI, 0);
    ctx.lineTo(w, h * 0.75);
    for (let i = 0; i < 4; i += 1) {
      const x1 = w - (i + 0.5) * ((2 * w) / 4);
      const wave = Math.sin(state.time * 7 + ghost.phase + i * 1.6) * h * 0.09;
      ctx.quadraticCurveTo(x1 + (w / 4), h * 0.75 + wave - h * 0.22, x1 - w / 4, h * 0.75 + wave * 0.4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    const lookX = ghost.dirX * w * 0.18;
    const lookY = ghost.dirY * h * 0.14;
    ctx.fillStyle = '#ffffff';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * w * 0.38 + lookX, -h * 0.32 + lookY, w * 0.24, h * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1633';
      ctx.beginPath();
      ctx.arc(side * w * 0.38 + lookX * 1.9, -h * 0.3 + lookY * 1.8, w * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
    }
    ctx.strokeStyle = 'rgba(27,22,51,0.75)';
    ctx.lineWidth = Math.max(1.2, geom.tile * 0.045);
    ctx.beginPath();
    ctx.arc(lookX, h * 0.06, w * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(state, geom) {
    const p = state.player;
    const blinkOff = p.invuln > 0 && p.invuln < 2.5 && Math.floor(state.time * 9) % 2 === 0;
    const sx = geom.x + p.x * geom.tile;
    const bob = p.moving ? Math.sin(p.walkPhase * 2) * geom.tile * 0.035 : Math.sin(state.time * 2.2) * geom.tile * 0.02;
    const sy = geom.y + p.y * geom.tile + bob;
    const t = geom.tile;
    ctx.save();
    ctx.fillStyle = 'rgba(2,4,12,0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, geom.y + (p.y + 0.3) * t, t * 0.28, t * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!blinkOff) {
      ctx.translate(sx, sy);
      ctx.scale(t, t);
      // Lantern arm and swinging lantern first, so the cloak overlaps its handle.
      const swing = p.moving ? Math.sin(p.walkPhase * 2) * 0.07 : Math.sin(state.time * 2.2) * 0.035;
      const lanternX = p.face * 0.4;
      const lanternY = 0.16 + swing;
      ctx.strokeStyle = PALETTE.playerCloakDark;
      ctx.lineWidth = 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.face * 0.12, 0.08);
      ctx.quadraticCurveTo(p.face * 0.28, 0.2, lanternX, lanternY - 0.12);
      ctx.stroke();
      // Cloak: a domed teardrop that sways opposite the stride.
      const sway = p.moving ? Math.sin(p.walkPhase * 2) * 0.05 : 0;
      ctx.fillStyle = PALETTE.playerCloak;
      ctx.shadowColor = 'rgba(18,112,93,0.55)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-0.3, 0.32);
      ctx.quadraticCurveTo(-0.34, -0.12, 0, -0.34);
      ctx.quadraticCurveTo(0.34, -0.12, 0.3, 0.32);
      ctx.quadraticCurveTo(0.08 - sway, 0.42, -0.14 - sway, 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = PALETTE.playerCloakDark;
      ctx.beginPath();
      ctx.ellipse(0, -0.2, 0.25, 0.2, 0, Math.PI, 0);
      ctx.fill();
      // Face, eyes looking the way the keeper walks, and a warm scarf.
      ctx.fillStyle = PALETTE.playerSkin;
      ctx.beginPath();
      ctx.arc(p.face * 0.05, -0.13, 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#221a2e';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(p.face * 0.05 + side * 0.075 + p.face * 0.03, -0.13, 0.028, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.accent;
      roundedRectPath(ctx, -0.2, 0.02, 0.4, 0.09, 0.04);
      ctx.fill();
      // The lantern itself.
      ctx.save();
      ctx.translate(lanternX, lanternY);
      ctx.rotate(swing * 1.6);
      ctx.strokeStyle = '#8a6420';
      ctx.lineWidth = 0.045;
      ctx.beginPath();
      ctx.arc(0, -0.14, 0.09, Math.PI, 0);
      ctx.stroke();
      const glass = ctx.createLinearGradient(0, -0.16, 0, 0.18);
      glass.addColorStop(0, '#ffe49a');
      glass.addColorStop(1, '#ff9d2e');
      ctx.fillStyle = glass;
      ctx.shadowColor = '#ffb347';
      ctx.shadowBlur = 14;
      roundedRectPath(ctx, -0.12, -0.16, 0.24, 0.34, 0.07);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#6b4d1f';
      ctx.fillRect(-0.14, -0.2, 0.28, 0.07);
      ctx.fillRect(-0.14, 0.16, 0.28, 0.06);
      ctx.restore();
    }
    if (p.invuln > 0 && p.invuln < 2.5) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = 'rgba(255,211,106,0.85)';
      ctx.lineWidth = Math.max(1.5, t * 0.05);
      ctx.beginPath();
      ctx.arc(sx, sy, t * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawLanternLight(state, geom) {
    const p = state.player;
    const px = geom.x + p.x * geom.tile;
    const py = geom.y + p.y * geom.tile;
    const radius = state.lantern * geom.tile * (1 + Math.sin(state.time * 2.4) * 0.018);
    ctx.save();
    roundedRectPath(ctx, geom.x - 7, geom.y - 7, geom.w + 14, geom.h + 14, 16);
    ctx.clip();
    const darkness = ctx.createRadialGradient(px, py, radius * 0.42, px, py, radius);
    darkness.addColorStop(0, 'rgba(3,5,16,0)');
    darkness.addColorStop(0.68, 'rgba(3,5,16,0.10)');
    darkness.addColorStop(1, PALETTE.darkness);
    ctx.fillStyle = darkness;
    ctx.fillRect(geom.x - 7, geom.y - 7, geom.w + 14, geom.h + 14);
    ctx.globalCompositeOperation = 'lighter';
    const warm = ctx.createRadialGradient(px, py, 2, px, py, geom.tile * 1.7);
    warm.addColorStop(0, PALETTE.lanternCore);
    warm.addColorStop(1, 'rgba(255,183,71,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(px - geom.tile * 1.7, py - geom.tile * 1.7, geom.tile * 3.4, geom.tile * 3.4);
    ctx.restore();
  }

  /** Explored stone remembered beyond the lantern: a faint blue ghost of the walked maze, so the
   *  journey stays readable in the dark without giving away what is still ahead. */
  function drawMemory(state, geom) {
    const p = state.player;
    const lanternSq = state.lantern * state.lantern;
    ctx.save();
    roundedRectPath(ctx, geom.x - 7, geom.y - 7, geom.w + 14, geom.h + 14, 16);
    ctx.clip();
    for (let ty = 0; ty < state.height; ty += 1) {
      for (let tx = 0; tx < state.width; tx += 1) {
        if (!state.explored[ty * state.width + tx]) continue;
        const dx = tx + 0.5 - p.x;
        const dy = ty + 0.5 - p.y;
        if (dx * dx + dy * dy <= lanternSq) continue;
        const sx = geom.x + tx * geom.tile;
        const sy = geom.y + ty * geom.tile;
        ctx.fillStyle = state.grid[ty * state.width + tx] === 1 ? 'rgba(30,38,76,0.60)' : 'rgba(98,112,192,0.38)';
        ctx.fillRect(sx + 1, sy + 1, geom.tile - 2, geom.tile - 2);
      }
    }
    ctx.restore();
  }

  function drawParticles(state, geom) {
    for (const particle of state.particles) {
      const fade = 1 - particle.life / particle.maxLife;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(geom.x + particle.x * geom.tile, geom.y + particle.y * geom.tile, Math.max(1, particle.size * geom.tile), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(state) {
    if (!mapCtx) return;
    const mw = minimapCanvas.clientWidth || 168;
    const mh = minimapCanvas.clientHeight || 120;
    mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mapCtx.clearRect(0, 0, mw, mh);
    const pad = 7;
    const cell = Math.min((mw - pad * 2) / state.width, (mh - pad * 2) / state.height);
    const ox = (mw - cell * state.width) / 2;
    const oy = (mh - cell * state.height) / 2;
    mapCtx.fillStyle = '#0d1328';
    roundedRectPath(mapCtx, ox - 2, oy - 2, cell * state.width + 4, cell * state.height + 4, 6);
    mapCtx.fill();
    for (let ty = 0; ty < state.height; ty += 1) {
      for (let tx = 0; tx < state.width; tx += 1) {
        if (!state.explored[ty * state.width + tx]) continue;
        mapCtx.fillStyle = state.grid[ty * state.width + tx] === 1 ? '#3d4780' : '#8b9dd6';
        mapCtx.fillRect(ox + tx * cell, oy + ty * cell, Math.max(1, cell - 0.4), Math.max(1, cell - 0.4));
      }
    }
    const dot = (x, y, color, radius) => {
      mapCtx.fillStyle = color;
      mapCtx.beginPath();
      mapCtx.arc(ox + x * cell, oy + y * cell, radius, 0, Math.PI * 2);
      mapCtx.fill();
    };
    for (const gem of state.gems) {
      if (!gem.taken && state.explored[Math.floor(gem.y) * state.width + Math.floor(gem.x)]) dot(gem.x, gem.y, gem.pink ? PALETTE.gemPink : PALETTE.gemCyan, Math.max(1.6, cell * 0.34));
    }
    for (const portal of state.portals) {
      if (state.explored[Math.floor(portal.y) * state.width + Math.floor(portal.x)]) dot(portal.x, portal.y, portal.color, Math.max(2, cell * 0.4));
    }
    if (!state.key.taken && state.explored[state.key.tile.y * state.width + state.key.tile.x]) dot(state.key.tile.x + 0.5, state.key.tile.y + 0.5, PALETTE.keyGold, Math.max(2.4, cell * 0.5));
    if (state.explored[state.door.tile.y * state.width + state.door.tile.x]) {
      mapCtx.fillStyle = state.door.unlocked ? PALETTE.doorOpen : '#e05a4e';
      mapCtx.fillRect(ox + state.door.tile.x * cell, oy + state.door.tile.y * cell, Math.max(2, cell), Math.max(2, cell));
    }
    for (const ghost of state.ghosts) {
      if (state.explored[Math.floor(ghost.y) * state.width + Math.floor(ghost.x)]) dot(ghost.x, ghost.y, GHOST_COLORS[ghost.hue % GHOST_COLORS.length], Math.max(2, cell * 0.46));
    }
    const p = state.player;
    dot(p.x, p.y, '#ffcf5e', Math.max(2.6, cell * 0.55));
    mapCtx.strokeStyle = 'rgba(255,207,94,0.8)';
    mapCtx.lineWidth = 1.4;
    mapCtx.beginPath();
    mapCtx.arc(ox + p.x * cell, oy + p.y * cell, Math.max(4, cell * 0.9) + Math.sin(state.time * 4) * 1.2, 0, Math.PI * 2);
    mapCtx.stroke();
  }

  function draw(state) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackdrop(state);
    const geom = boardGeometry(state);
    drawFloorAndWalls(state, geom);
    drawPortals(state, geom);
    drawDoor(state, geom);
    drawKeyAndGems(state, geom);
    for (const ghost of state.ghosts) drawGhost(state, geom, ghost);
    drawLanternLight(state, geom);
    drawMemory(state, geom);
    drawHintPath(state, geom);
    drawPlayer(state, geom);
    drawParticles(state, geom);
    const vignette = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.42, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.78);
    vignette.addColorStop(0, 'rgba(2,4,12,0)');
    vignette.addColorStop(1, 'rgba(2,4,12,0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, cssW, cssH);
    drawMinimap(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize };
}
