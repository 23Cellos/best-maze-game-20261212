// Boot, the fixed-step loop, and the screens. The world knows the rules; this file knows the
// page: HUD numbers, title/pause/level-complete/victory/game-over panels, toasts, buttons and
// the mapping from world events to sound. ?shot=title|play|deep|victory|complete&seed=N stages
// a screenshot scene (see shots.js), paints it twice and sets window.__shotReady.
import { BEST_KEY, MAX_FRAME, STEP } from './config.js';
import { createWorld, EVENT_CLEAR, EVENT_GEM, EVENT_HIT, EVENT_KEY, EVENT_OVER, EVENT_PORTAL, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const minimapCanvas = document.getElementById('minimap');
const statusEl = document.getElementById('status');
const toastEl = document.getElementById('toast');
const flashEl = document.getElementById('flash');
const overlays = {
  title: document.getElementById('screen-title'),
  paused: document.getElementById('screen-pause'),
  complete: document.getElementById('screen-complete'),
  victory: document.getElementById('screen-victory'),
  over: document.getElementById('screen-over'),
};

const world = createWorld(seed);
const state = world.state;
const renderer = createRenderer(canvas, minimapCanvas);
const sound = createSoundBank();
const input = createInput(canvas);

let screen = 'title';
let best = readBest();
let levelSnapshot = null;
let toastTimer = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  if (state.score > best) {
    best = state.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage can be off: the best score then lasts this visit only.
    }
  }
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function announce(message) {
  statusEl.textContent = message;
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function flashHit() {
  flashEl.classList.add('hit');
  window.setTimeout(() => flashEl.classList.remove('hit'), 110);
}

function updateHud() {
  document.getElementById('hud-level').textContent = `${state.level} · ${state.levelName}`;
  document.getElementById('hud-score').textContent = String(state.score);
  document.getElementById('hud-time').textContent = formatTime(state.elapsed);
  document.getElementById('hud-moves').textContent = String(state.moves);
  document.getElementById('hud-gems').textContent = `${state.levelGems}/${state.gemsTotal}`;
  const hearts = Math.max(0, Math.min(3, state.hearts));
  const heartsEl = document.getElementById('hearts');
  heartsEl.textContent = '♥'.repeat(hearts) + '♡'.repeat(3 - hearts);
  heartsEl.setAttribute('aria-label', `${hearts} ${hearts === 1 ? 'heart' : 'hearts'} left`);
  const keyPill = document.getElementById('key-pill');
  keyPill.textContent = state.key.taken ? 'door open' : 'not found';
  keyPill.classList.toggle('has-key', state.key.taken);
  document.getElementById('hints-count').textContent = String(state.hints);
  document.getElementById('btn-hint').disabled = state.hints <= 0;
  const revealed = state.width > 0 ? Math.round((state.exploredCount / (state.width * state.height)) * 100) : 0;
  document.getElementById('map-percent').textContent = `${revealed}% revealed`;
  document.getElementById('objective').textContent = state.key.taken
    ? 'Key in hand — reach the glowing EXIT door.'
    : 'Find the brass key, then unlock the glowing door.';
}

function setScreen(next) {
  screen = next;
  for (const [name, element] of Object.entries(overlays)) element.hidden = name !== next;
  if (next === 'title') {
    document.getElementById('title-best').textContent = best > 0
      ? `Best escape so far: ${best} points. The lantern is lit and waiting.`
      : 'No escapes yet — your lantern awaits.';
  }
  updateHud();
}

function snapshotLevelStart() {
  levelSnapshot = {
    score: state.score,
    hearts: state.hearts,
    elapsed: state.elapsed,
    moves: state.moves,
    runGems: state.runGems,
  };
}

function startRun() {
  sound.ensure();
  world.resetRun();
  snapshotLevelStart();
  setScreen('play');
  showToast(`Level 1 · ${state.levelName} — find the brass key.`);
  announce(`Lantern Labyrinth. Level 1, ${state.levelName}. Find the brass key, then the door.`);
}

function enterLevel(levelNumber) {
  world.loadLevel(levelNumber);
  snapshotLevelStart();
  setScreen('play');
  showToast(`Level ${levelNumber} · ${state.levelName}`);
  announce(`Level ${levelNumber}, ${state.levelName}.`);
}

function restartLevel() {
  if (!levelSnapshot) return;
  state.score = levelSnapshot.score;
  state.hearts = levelSnapshot.hearts;
  state.elapsed = levelSnapshot.elapsed;
  state.moves = levelSnapshot.moves;
  state.runGems = levelSnapshot.runGems;
  world.loadLevel(state.level);
  setScreen('play');
  showToast('Level restarted — lantern relit.');
  announce('Level restarted.');
}

function fillCompleteStats() {
  document.getElementById('complete-title').textContent = `Through the door! · ${state.levelName} cleared`;
  document.getElementById('complete-stats').textContent =
    `Time ${formatTime(state.levelTime)} · ${state.moves} moves · ${state.levelGems}/${state.gemsTotal} gems · door bonus +${state.lastBonus}. Score ${state.score}.`;
  document.getElementById('btn-next').textContent = `Deeper still → Level ${state.level + 1}`;
}

function fillVictoryStats() {
  document.getElementById('victory-stats').textContent =
    `All five labyrinths conquered in ${formatTime(state.elapsed)} with ${state.moves} moves and ${state.runGems} gems. Final score ${state.score} · Best ${Math.max(best, state.score)}.`;
}

function fillOverStats() {
  document.getElementById('over-stats').textContent =
    `The ghosts carried the dark home on level ${state.level}, ${state.levelName}. Score ${state.score} · Best ${best}.`;
}

function handleWorldEvents(events) {
  if (events & EVENT_GEM) sound.gem();
  if (events & EVENT_KEY) {
    sound.key();
    showToast('Brass key! The EXIT door is unlocked.');
    announce('Brass key found. The door is unlocked; head for the glowing EXIT door.');
  }
  if (events & EVENT_PORTAL) {
    sound.portal();
    showToast('Portal! The maze folds in on itself.');
  }
  if (events & EVENT_HIT) {
    sound.hit();
    flashHit();
    if (state.hearts > 0) {
      showToast(`Caught! ${state.hearts} ${state.hearts === 1 ? 'heart' : 'hearts'} left — back to the gate.`);
      announce(`A ghost caught you. ${state.hearts} hearts left.`);
    }
  }
  if (events & EVENT_WIN) {
    sound.win();
    saveBest();
    fillVictoryStats();
    setScreen('victory');
    announce(`Victory! Final score ${state.score}.`);
    return;
  }
  if (events & EVENT_CLEAR) {
    sound.door();
    sound.clear();
    saveBest();
    fillCompleteStats();
    setScreen('complete');
    announce(`Level ${state.level} clear. Score ${state.score}.`);
    return;
  }
  if (events & EVENT_OVER) {
    sound.over();
    saveBest();
    fillOverStats();
    setScreen('over');
    announce(`Game over on level ${state.level}. Score ${state.score}. Best ${best}.`);
  }
}

function tryHint() {
  if (screen !== 'play') return;
  sound.ensure();
  if (world.useHint()) {
    sound.hint();
    showToast('Hint sparkles trace the true path for a few seconds.');
    announce('Hint sparkles show the path.');
  } else {
    showToast(state.hints <= 0 ? 'No hint sparkles left on this level.' : 'The sparkles are still settling…');
  }
  updateHud();
}

function togglePause() {
  if (screen === 'play') {
    setScreen('paused');
    announce('Paused.');
  } else if (screen === 'paused') {
    setScreen('play');
    announce('Playing.');
  }
}

function toggleMute() {
  sound.ensure();
  const muted = !sound.isMuted();
  sound.setMuted(muted);
  const button = document.getElementById('btn-mute');
  button.setAttribute('aria-pressed', String(muted));
  button.textContent = muted ? '♪ Muted' : '♪ Sound';
  if (!muted) sound.click();
}

function handleActions() {
  const actions = input.takeActions();
  if (!actions) return;
  if (actions & ACTION_MUTE) toggleMute();
  if (actions & ACTION_RESTART && (screen === 'play' || screen === 'paused')) restartLevel();
  if (actions & ACTION_HINT) tryHint();
  if (actions & ACTION_PAUSE) togglePause();
  if (actions & ACTION_CONFIRM) {
    if (screen === 'title' || screen === 'victory' || screen === 'over') startRun();
    else if (screen === 'complete') enterLevel(state.level + 1);
    else if (screen === 'paused') togglePause();
  }
}

function wireButton(id, action) {
  document.getElementById(id).addEventListener('click', () => {
    sound.ensure();
    action();
  });
}

function runShot(name) {
  const stagedScreen = stageShot(name, world);
  if (stagedScreen === 'complete') fillCompleteStats();
  if (stagedScreen === 'victory') {
    best = Math.max(best, state.score);
    fillVictoryStats();
  }
  setScreen(stagedScreen);
  let painted = 0;
  function paint() {
    renderer.resize();
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  wireButton('btn-start', () => { sound.click(); startRun(); });
  wireButton('btn-resume', () => { sound.click(); togglePause(); });
  wireButton('btn-restart-pause', () => { sound.click(); restartLevel(); });
  wireButton('btn-next', () => { sound.click(); enterLevel(state.level + 1); });
  wireButton('btn-again', () => { sound.click(); startRun(); });
  wireButton('btn-retry', () => { sound.click(); startRun(); });
  wireButton('btn-hint', tryHint);
  wireButton('touch-hint', tryHint);
  wireButton('btn-pause', togglePause);
  wireButton('touch-pause', togglePause);
  wireButton('btn-mute', toggleMute);
  wireButton('btn-restart', () => { if (screen === 'play' || screen === 'paused') restartLevel(); });

  window.addEventListener('pointerdown', () => sound.ensure());
  window.addEventListener('keydown', () => sound.ensure());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') setScreen('paused');
  });

  setScreen('title');
  announce('Lantern Labyrinth. Press Enter or use the button to light the lantern.');

  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'play') {
      while (accumulator >= STEP && screen === 'play') {
        handleWorldEvents(world.stepPlaying(STEP, input.vector()));
        accumulator -= STEP;
      }
      if (screen !== 'play') accumulator = 0;
    } else if (screen === 'paused') {
      accumulator = 0;
    } else {
      while (accumulator >= STEP) {
        world.stepIdle(STEP);
        accumulator -= STEP;
      }
    }
    updateHud();
    renderer.draw(state);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
