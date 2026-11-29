// Screenshot scenes: each one plays the real rules forward from a fresh world
// with both fighters driven by the CPU brain, so every frame is what a real
// game looks like — the same seed always gives the same frame.
//   ?shot=menu    — title screen over the idle fighters
//   ?shot=fight   — mid-fight: both fighters trading blows, health chipped
//   ?shot=special — a special projectile crossing the arena
//   ?shot=ko      — the round-ending K.O. banner over the fallen fighter
import { STEP } from './config.js';
import { createAI } from './ai.js';

const IDLE_PAD = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false, dash: false };

function runSteps(world, ai, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const pads = [ai[0].pad(world.state, 0), ai[1].pad(world.state, 1)];
    world.step(STEP, pads, null);
    if (until && until(world.state)) return true;
  }
  return false;
}

export function stageShot(name, world, rng) {
  const ai = [createAI(rng), createAI(rng)];
  if (name === 'fight') {
    world.startMatch('cpu');
    // Fight until both have taken some damage and an attack is flying.
    runSteps(world, ai, 40, (s) => s.phase === 'fight' && s.fighters[0].hp < 92 && s.fighters[1].hp < 95
      && (s.fighters[0].state === 'attack' || s.fighters[1].state === 'attack'));
    // One more beat so the hit lands visibly.
    runSteps(world, ai, 0.25);
    return;
  }
  if (name === 'special') {
    world.startMatch('cpu');
    // Fight until a projectile is on screen.
    const found = runSteps(world, ai, 60, (s) => s.phase === 'fight' && s.projectiles.length > 0);
    if (!found) {
      // Force the moment honestly through the real rules: full meter, fire.
      const s = world.state;
      s.fighters[0].meter = 100;
      s.fighters[0].x = 380;
      s.fighters[1].x = 900;
      runSteps(world, ai, 3, (st) => st.projectiles.length > 0);
    }
    return;
  }
  if (name === 'ko') {
    world.startMatch('cpu');
    // Play until a round ends by knockout.
    runSteps(world, ai, 180, (s) => s.phase === 'ko');
    // Let the banner settle and the loser slide.
    runSteps(world, ai, 0.7);
    return;
  }
  // menu (default): fighters idle on the rooftop under the title.
  world.toMenu();
  runSteps(world, ai, 2, null);
  // Keep the pads idle: the menu never reads them.
  void IDLE_PAD;
}
