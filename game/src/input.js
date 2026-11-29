// Keyboard input: two players on one keyboard, plus menu keys.
// P1: A/D move, W jump, S block, F light, G heavy, H special, E dash.
// P2: arrows move/jump/block, J light, K heavy, L special, / dash.
// 1 = vs CPU, 2 = two players, Enter = confirm / next, M = mute, P = pause.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_MODE_CPU = 'cpu';
export const ACTION_MODE_2P = '2p';
export const ACTION_MUTE = 'mute';
export const ACTION_PAUSE = 'pause';

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH', dash: 'KeyE',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'KeyJ', heavy: 'KeyK', special: 'KeyL', dash: 'Slash',
};

export function createInput() {
  const down = new Set();
  const pressed = new Set(); // edge-triggered: consumed once per frame
  const actions = new Set();

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions.add(ACTION_CONFIRM);
    if (event.code === 'Digit1') actions.add(ACTION_MODE_CPU);
    if (event.code === 'Digit2') actions.add(ACTION_MODE_2P);
    if (event.code === 'KeyM') actions.add(ACTION_MUTE);
    if (event.code === 'KeyP') actions.add(ACTION_PAUSE);
    // Keep the page from scrolling on game keys.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function pad(keys) {
    const dir = (down.has(keys.right) ? 1 : 0) - (down.has(keys.left) ? 1 : 0);
    const out = {
      dir,
      jump: down.has(keys.jump),
      block: down.has(keys.block),
      light: pressed.has(keys.light),
      heavy: pressed.has(keys.heavy),
      special: pressed.has(keys.special),
      dash: pressed.has(keys.dash),
    };
    return out;
  }

  return {
    /** Read both pads for this frame; call once per step. */
    read() {
      const p1 = pad(P1_KEYS);
      const p2 = pad(P2_KEYS);
      pressed.clear();
      return [p1, p2];
    },
    /** One-shot menu actions since the last poll. */
    takeActions() {
      const out = new Set(actions);
      actions.clear();
      return out;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
