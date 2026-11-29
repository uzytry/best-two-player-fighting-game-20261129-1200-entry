// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between three screens: menu, fight and
// match end, with a pause overlay on top of a fight.
//
// ?seed=N fixes the random stream. ?shot=menu|fight|special|ko (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MODE_2P, ACTION_MODE_CPU, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAI } from './ai.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const world = createWorld(rng);
// Debug handle for automated play-tests (read-only snapshot of the live state).
window.__ember = { get state() { return world.state; } };
const renderer = createRenderer(canvas);
const audio = createAudio();
const cpu = [createAI(rng), createAI(rng)];

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  stageShot(name, world, rng);
  renderer.resize();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  // Paint once synchronously too, so a headless screenshot taken right after
  // load already sees the staged frame.
  renderer.draw(world.state, false);
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  renderer.resize();
  window.addEventListener('resize', () => renderer.resize());
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function startMatch(mode) {
    audio.unlock();
    audio.click();
    world.startMatch(mode);
    announce(mode === 'cpu' ? 'Versus CPU. Round 1.' : 'Two players. Round 1.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();
    if (actions.has(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions.has(ACTION_PAUSE) && world.state.phase === 'fight') {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Resumed.');
    }
    const phase = world.state.phase;
    if (phase === 'menu') {
      if (actions.has(ACTION_MODE_CPU)) startMatch('cpu');
      else if (actions.has(ACTION_MODE_2P)) startMatch('2p');
      else if (actions.has(ACTION_CONFIRM)) startMatch('cpu');
    } else if (phase === 'matchEnd') {
      if (actions.has(ACTION_CONFIRM)) {
        world.toMenu();
        announce('Menu. Press 1 for versus CPU, 2 for two players.');
      }
    }

    if (paused) {
      renderer.draw(world.state, true);
      return;
    }
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const pads = input.read();
      if (world.state.mode === 'cpu' && world.state.phase === 'fight') {
        pads[1] = cpu[1].pad(world.state, 1);
      }
      world.step(STEP, pads, audio);
      if (world.state.phase === 'fight' && world.state.phaseT < STEP * 2 && world.state.timer > 59.9) {
        announce(`Round ${world.state.round}. Fight!`);
      }
    }
    renderer.draw(world.state, false);
  }

  // Any key wakes the audio context (autoplay policy) and starts the loop.
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (world.state.phase === 'menu') startMatch('cpu');
    else if (world.state.phase === 'matchEnd') world.toMenu();
  });
  announce('Ember Clash. Press 1 for versus CPU, 2 for two players.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
