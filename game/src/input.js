// Everything a player can press: WASD and arrow keys, one-shot actions queued as flags,
// swipes on the maze canvas, and the on-screen pad buttons. Queued presses are taken once by
// the game loop, so a tap between frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const UP_KEYS = new Set(['ArrowUp', 'KeyW']);
const DOWN_KEYS = new Set(['ArrowDown', 'KeyS']);

export function createInput(canvas) {
  const held = new Set();
  const padHeld = new Set();
  let actions = 0;
  let swipe = null;
  let swipeOrigin = null;

  function isHeld(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code) || UP_KEYS.has(event.code) || DOWN_KEYS.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyH') {
      actions |= ACTION_HINT;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    padHeld.clear();
    swipe = null;
    swipeOrigin = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    swipeOrigin = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!swipeOrigin) return;
    const dx = event.clientX - swipeOrigin.x;
    const dy = event.clientY - swipeOrigin.y;
    if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
    swipe = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
    swipeOrigin = { x: event.clientX, y: event.clientY };
  });
  const endSwipe = () => {
    swipe = null;
    swipeOrigin = null;
  };
  canvas.addEventListener('pointerup', endSwipe);
  canvas.addEventListener('pointercancel', endSwipe);

  const padButtons = document.querySelectorAll('[data-move]');
  padButtons.forEach((button) => {
    const direction = button.getAttribute('data-move');
    const press = (event) => {
      event.preventDefault();
      padHeld.add(direction);
      button.classList.add('pressed');
    };
    const release = () => {
      padHeld.delete(direction);
      button.classList.remove('pressed');
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  });

  return {
    vector() {
      if (swipe) return swipe;
      let x = 0;
      let y = 0;
      if (isHeld(LEFT_KEYS) || padHeld.has('left')) x -= 1;
      if (isHeld(RIGHT_KEYS) || padHeld.has('right')) x += 1;
      if (isHeld(UP_KEYS) || padHeld.has('up')) y -= 1;
      if (isHeld(DOWN_KEYS) || padHeld.has('down')) y += 1;
      return { x, y };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    queueAction(flag) {
      actions |= flag;
    },
  };
}
