// GELANGGANG keyboard input for two local players plus UI keys.
// P1: A/D move, W jump, S block, F light, G heavy, H special.
// P2: arrows move/jump/block, K light, L heavy, O special. Enter confirm, Esc back, M mute.
export const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' };
export const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'KeyK', heavy: 'KeyL', special: 'KeyO' };

export function createInput() {
  const down = new Set();
  const pressedQueue = { p1: new Set(), p2: new Set() };
  const ui = { confirm: false, back: false, mute: false };

  function onKeyDown(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    for (const [who, map] of [['p1', P1_KEYS], ['p2', P2_KEYS]]) {
      for (const [action, code] of Object.entries(map)) {
        if (e.code === code) pressedQueue[who].add(action);
      }
    }
    if (e.code === 'Enter') ui.confirm = true;
    if (e.code === 'Escape') ui.back = true;
    if (e.code === 'KeyM') ui.mute = true;
  }
  function onKeyUp(e) { down.delete(e.code); }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function read(map, queue) {
    const input = {
      left: down.has(map.left), right: down.has(map.right),
      jump: down.has(map.jump), block: down.has(map.block),
      pressed: queue,
    };
    return input;
  }

  return {
    // Per-frame fighter inputs; pressed sets are consumed by the caller each frame.
    frame() {
      const a = read(P1_KEYS, pressedQueue.p1);
      const b = read(P2_KEYS, pressedQueue.p2);
      pressedQueue.p1 = new Set();
      pressedQueue.p2 = new Set();
      return [a, b];
    },
    ui() {
      const u = { ...ui };
      ui.confirm = false; ui.back = false; ui.mute = false;
      return u;
    },
    isDown(code) { return down.has(code); },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
