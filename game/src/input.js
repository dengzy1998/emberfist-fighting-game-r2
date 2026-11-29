// EMBERFIST — input: keyboard state for both players plus mouse clicks.
// One job: turn raw key events into held/pressed sets the combat engine reads.
import { P1_KEYS, P2_KEYS } from './config.js';

const held = new Set();
const pressed = new Set();
let click = null; // {x, y} in canvas pixels, consumed by the menu screens.

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
}

function keysToInput(map, pressedSet) {
  return {
    left: held.has(map.left),
    right: held.has(map.right),
    jump: held.has(map.jump),
    block: held.has(map.block),
    jabPressed: pressedSet.has(map.jab),
    heavyPressed: pressedSet.has(map.heavy),
    specialPressed: pressedSet.has(map.special),
    jumpPressed: pressedSet.has(map.jump),
  };
}

export function playerInputs() {
  const in1 = keysToInput(P1_KEYS, pressed);
  const in2 = keysToInput(P2_KEYS, pressed);
  return [in1, in2];
}

export function consumeClick() {
  const c = click;
  click = null;
  return c;
}

export function wasPressed(code) { return pressed.has(code); }

/** True when any key went down this frame (used to exit the demo). */
export function anyKeyPressed() { return pressed.size > 0; }

/** Clear the edge-triggered set at the end of each frame. */
export function endFrame() { pressed.clear(); }
