// The fight itself: two fighters, rounds, timer, projectiles, particles and the
// phase machine (menu -> intro -> fight -> ko -> next round / match end).
// Everything here is pure step(dt) logic; rendering lives in render.js.
import { DASH_SPEED, FIGHTERS, FLOOR_Y, GRAVITY, H, JUMP_SPEED, ROUNDS_TO_WIN, ROUND_TIME, STEP, W, WALK_SPEED } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_KO = 2;

const MIN_X = 70;
const MAX_X = W - 70;
const BODY_HALF = 26;

function makeFighter(def, x, facing) {
  return {
    def, x, y: FLOOR_Y, vx: 0, vy: 0, facing,
    hp: 100, meter: 0, wins: 0,
    state: 'idle', stateT: 0,
    attack: null, attackT: 0, attackHit: false, specialFired: false,
    onGround: true, dashT: 0, dashDir: 0,
    walkCycle: 0, flash: 0, blockStun: 0,
  };
}

export function createWorld(rng) {
  const state = {
    phase: 'menu', mode: null, round: 1, timer: ROUND_TIME, phaseT: 0,
    fighters: [makeFighter(FIGHTERS[0], 430, 1), makeFighter(FIGHTERS[1], 850, -1)],
    projectiles: [], particles: [], floats: [],
    shake: 0, hitstop: 0, time: 0,
    roundWinner: -1, matchWinner: -1, banner: '', bannerSub: '',
    emberT: 0,
  };

  function spawnParticles(x, y, n, colors, speed, opts = {}) {
    for (let i = 0; i < n; i += 1) {
      const a = rng() * Math.PI * 2;
      const s = speed * (0.4 + rng() * 0.8);
      state.particles.push({
        x, y, vx: Math.cos(a) * s + (opts.vx ?? 0), vy: Math.sin(a) * s - (opts.up ?? 0),
        life: 0, maxLife: 0.25 + rng() * 0.45, size: 2 + rng() * 4,
        color: colors[Math.floor(rng() * colors.length)],
        type: opts.type ?? 'spark', grav: opts.grav ?? 500,
      });
    }
  }

  function addFloat(x, y, text, color, size = 26) {
    state.floats.push({ x, y, vy: -70, life: 0, maxLife: 0.9, text, color, size });
  }

  function startRound() {
    const [a, b] = state.fighters;
    a.x = 430; b.x = 850; a.y = b.y = FLOOR_Y;
    a.vx = b.vx = 0; a.vy = b.vy = 0;
    a.facing = 1; b.facing = -1;
    a.hp = b.hp = 100; a.meter = b.meter = 0;
    for (const f of state.fighters) {
      f.state = 'idle'; f.stateT = 0; f.attack = null; f.attackT = 0;
      f.onGround = true; f.dashT = 0; f.flash = 0;
    }
    state.projectiles = [];
    state.timer = ROUND_TIME;
    state.phase = 'intro';
    state.phaseT = 0;
    state.banner = `ROUND ${state.round}`;
    state.bannerSub = '';
    state.roundWinner = -1;
  }

  function startMatch(mode) {
    state.mode = mode;
    state.round = 1;
    state.matchWinner = -1;
    for (const f of state.fighters) f.wins = 0;
    startRound();
  }

  function toMenu() {
    state.phase = 'menu';
    state.mode = null;
    state.matchWinner = -1;
    state.round = 1;
    state.projectiles = [];
    const [a, b] = state.fighters;
    // Flank the menu cards so both fighters stay visible on the title screen.
    a.x = 185; b.x = W - 185; a.y = b.y = FLOOR_Y;
    a.hp = b.hp = 100; a.meter = b.meter = 0; a.wins = b.wins = 0;
    a.state = b.state = 'idle';
  }

  function endRound(winnerIdx) {
    state.roundWinner = winnerIdx;
    if (winnerIdx >= 0) state.fighters[winnerIdx].wins += 1;
    state.phase = 'ko';
    state.phaseT = 0;
    state.banner = winnerIdx >= 0 ? 'K.O.!' : 'TIME UP';
    state.bannerSub = winnerIdx >= 0
      ? `${state.fighters[winnerIdx].def.name} takes the round`
      : 'No winner this round';
    // Freeze both fighters: clear any attack in progress so no hit can land
    // after the round is decided and overwrite the banner.
    for (const f of state.fighters) { f.attack = null; f.attackT = 0; }
    if (winnerIdx >= 0) {
      const loser = state.fighters[1 - winnerIdx];
      loser.state = 'ko'; loser.stateT = 0; loser.vx = 220 * state.fighters[winnerIdx].facing;
      state.fighters[winnerIdx].state = 'win';
    } else {
      for (const f of state.fighters) { f.state = 'idle'; f.stateT = 0; f.vx = 0; }
    }
  }

  function applyHit(att, def, move, isProjectile) {
    const blocking = def.state === 'block' && def.facing === -att.facing;
    if (blocking) {
      def.hp = Math.max(0, def.hp - 1);
      def.vx = att.facing * 140;
      def.blockStun = 0.18;
      spawnParticles(def.x - att.facing * 30, def.y - 95, 8, ['#bfe3ff', '#ffffff', '#7fb8e8'], 260, { type: 'spark' });
      return { blocked: true, damage: 1 };
    }
    def.hp = Math.max(0, def.hp - move.damage);
    def.state = 'hit';
    def.stateT = 0;
    def.attack = null;
    def.flash = 0.16;
    def.vx = att.facing * (move.push ?? 150);
    def.vy = isProjectile ? 0 : -60;
    att.meter = Math.min(100, att.meter + (move.meter ?? 6));
    def.meter = Math.min(100, def.meter + 4);
    state.shake = Math.max(state.shake, move.damage >= 12 ? 9 : 5);
    state.hitstop = move.damage >= 12 ? 0.09 : 0.05;
    spawnParticles(def.x - att.facing * 20, def.y - 95, move.damage >= 12 ? 18 : 10,
      ['#ffd23e', '#ff7a2f', '#ffffff', '#ff3b30'], 420, { up: 120 });
    addFloat(def.x, def.y - 185, `-${move.damage}`, '#ffd23e', move.damage >= 12 ? 34 : 26);
    if (def.hp <= 0 && state.phase === 'fight') endRound(state.fighters.indexOf(att));
    return { blocked: false, damage: move.damage };
  }

  function tryAttackHit(att, def, move) {
    const dx = (def.x - att.x) * att.facing;
    if (dx < -10 || dx > move.reach + BODY_HALF) return;
    if (Math.abs(att.y - def.y) > 120) return;
    if (def.state === 'ko') return;
    applyHit(att, def, move, false);
  }

  function startAttack(f, kind) {
    const move = f.def.moves[kind];
    if (kind === 'special') {
      if (f.meter < move.cost) return false;
      f.meter -= move.cost;
    }
    f.state = 'attack';
    f.attack = kind;
    f.attackT = 0;
    f.attackHit = false;
    f.specialFired = false;
    f.vx = 0;
    return true;
  }

  function updateFighter(f, opp, pad, audio) {
    f.stateT += STEP;
    if (f.flash > 0) f.flash -= STEP;

    if (f.state === 'ko' || f.state === 'win') {
      // A knocked-out fighter slides to a stop; the winner holds a victory pose.
      f.vx *= 0.88;
      f.x += f.vx * STEP;
      f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
      return;
    }
    if (f.state === 'hit') {
      f.vx *= 0.86;
      f.x += f.vx * STEP;
      if (f.stateT > 0.32) { f.state = 'idle'; f.stateT = 0; }
      f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
      return;
    }
    if (f.blockStun > 0) {
      f.blockStun -= STEP;
      f.state = 'block';
      return;
    }

    if (f.state === 'attack') {
      const move = f.def.moves[f.attack];
      f.attackT += 1;
      const total = move.startup + (move.active ?? 0) + move.recovery;
      if (f.attack === 'special' && !f.specialFired && f.attackT >= move.startup) {
        f.specialFired = true;
        state.projectiles.push({
          x: f.x + f.facing * 46, y: f.y - 92, vx: f.facing * move.speed,
          owner: f, damage: move.damage, size: move.size, life: 2.2, def: f.def,
        });
        if (audio) audio.special();
        spawnParticles(f.x + f.facing * 46, f.y - 92, 10, [f.def.light, f.def.main, '#ffffff'], 200, { type: 'spark' });
      } else if (f.attack !== 'special' && !f.attackHit && f.attackT > move.startup && f.attackT <= move.startup + move.active) {
        tryAttackHit(f, opp, move);
        f.attackHit = true;
        if (audio) audio.whoosh();
      }
      if (f.attackT >= total) { f.state = 'idle'; f.stateT = 0; f.attack = null; }
      return;
    }

    // Facing: always turn toward the opponent while standing.
    if (f.onGround) f.facing = opp.x >= f.x ? 1 : -1;

    // Dash.
    if (f.dashT > 0) {
      f.dashT -= STEP;
      f.vx = f.dashDir * DASH_SPEED;
      f.x += f.vx * STEP;
    } else if (pad.dash && f.onGround) {
      f.dashT = 0.16;
      f.dashDir = pad.dir !== 0 ? pad.dir : f.facing;
      if (audio) audio.whoosh();
      spawnParticles(f.x, f.y - 8, 6, ['#cfc4b8', '#ffffff'], 120, { type: 'dust', grav: 60 });
    } else {
      // Walk / idle / block.
      const speed = f.def.speed;
      if (pad.block && f.onGround) {
        f.state = 'block';
        f.vx = 0;
      } else {
        f.vx = pad.dir * speed;
        f.x += f.vx * STEP;
        // Airborne fighters keep the jump pose; only grounded ones walk or idle.
        if (f.onGround) {
          f.state = pad.dir !== 0 ? 'walk' : 'idle';
          if (pad.dir !== 0) f.walkCycle += STEP * 11;
        }
      }
    }
    f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));

    // Jump.
    if (pad.jump && f.onGround && f.state !== 'block') {
      f.vy = -JUMP_SPEED;
      f.onGround = false;
      f.state = 'jump';
      if (audio) audio.whoosh();
      spawnParticles(f.x, f.y - 4, 5, ['#cfc4b8'], 100, { type: 'dust', grav: 60 });
    }

    // Attacks (ground only).
    if (f.onGround && f.state !== 'block') {
      if (pad.light) startAttack(f, 'light');
      else if (pad.heavy) startAttack(f, 'heavy');
      else if (pad.special) { if (!startAttack(f, 'special') && audio) audio.block(); }
    }
  }

  function updatePhysics(f) {
    if (!f.onGround) {
      f.vy += GRAVITY * STEP;
      f.y += f.vy * STEP;
      if (f.y >= FLOOR_Y) {
        f.y = FLOOR_Y;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
        spawnParticles(f.x, f.y - 4, 5, ['#cfc4b8'], 110, { type: 'dust', grav: 60 });
      }
    }
    if (f.state === 'jump') f.state = 'jump';
  }

  function separate(a, b) {
    const dx = b.x - a.x;
    const overlap = BODY_HALF * 2 - Math.abs(dx);
    if (overlap > 0 && Math.abs(a.y - b.y) < 120) {
      const push = overlap / 2 + 0.5;
      const dir = dx >= 0 ? 1 : -1;
      a.x = Math.max(MIN_X, a.x - push * dir);
      b.x = Math.min(MAX_X, b.x + push * dir);
    }
  }

  function step(dt, pads, audio) {
    state.time += dt;
    // Ambient embers drift up through the arena in every phase.
    state.emberT -= dt;
    if (state.emberT <= 0) {
      state.emberT = 0.12;
      state.particles.push({
        x: 40 + rng() * (W - 80), y: H + 6, vx: (rng() - 0.5) * 24, vy: -28 - rng() * 40,
        life: 0, maxLife: 5 + rng() * 4, size: 1.5 + rng() * 2.5,
        color: rng() < 0.5 ? '#ff9a3d' : '#ffc46b', type: 'ember', grav: 0,
      });
    }
    // Particles and floats always animate.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life += dt;
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife || p.y > H + 20) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const fl = state.floats[i];
      fl.life += dt;
      fl.y += fl.vy * dt;
      if (fl.life >= fl.maxLife) state.floats.splice(i, 1);
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.hitstop > 0) { state.hitstop -= dt; return 0; }

    if (state.phase === 'menu') {
      // Attract mode: the fighters idle and sway on the rooftop.
      for (const f of state.fighters) { f.state = 'idle'; f.stateT += dt; f.walkCycle += dt * 2; }
      return 0;
    }

    if (state.phase === 'intro') {
      state.phaseT += dt;
      state.banner = state.phaseT < 0.8 ? `ROUND ${state.round}` : 'FIGHT!';
      if (state.phaseT >= 1.35) {
        state.phase = 'fight';
        state.phaseT = 0;
        state.banner = '';
        if (audio) audio.round();
      }
      return 0;
    }

    if (state.phase === 'ko') {
      state.phaseT += dt;
      // The loser keeps sliding; the winner holds the pose.
      for (const f of state.fighters) updateFighter(f, state.fighters[1 - state.fighters.indexOf(f)], { dir: 0 }, null);
      if (state.phaseT >= 2.3) {
        const winner = state.roundWinner;
        if (winner >= 0 && state.fighters[winner].wins >= ROUNDS_TO_WIN) {
          state.phase = 'matchEnd';
          state.phaseT = 0;
          state.matchWinner = winner;
          state.banner = `${state.fighters[winner].def.name} WINS!`;
          state.bannerSub = state.mode === 'cpu' && winner === 1 ? 'The CPU takes the crown' : 'Champion of the rooftop';
        } else {
          state.round += 1;
          startRound();
        }
      }
      return 0;
    }

    if (state.phase === 'matchEnd') {
      state.phaseT += dt;
      return 0;
    }

    // phase === 'fight'
    state.phaseT += dt;
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      const [a, b] = state.fighters;
      const winner = a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1);
      endRound(winner);
      return EVENT_KO;
    }
    const [a, b] = state.fighters;
    updateFighter(a, b, pads[0], audio);
    updateFighter(b, a, pads[1], audio);
    separate(a, b);
    updatePhysics(a);
    updatePhysics(b);

    // Projectiles.
    for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
      const p = state.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      state.particles.push({
        x: p.x - Math.sign(p.vx) * p.size, y: p.y + (rng() - 0.5) * 20, vx: 0, vy: 0,
        life: 0, maxLife: 0.3, size: 3 + rng() * 3, color: p.def.light, type: 'spark', grav: 0,
      });
      const target = state.fighters[1 - state.fighters.indexOf(p.owner)];
      if (Math.abs(p.x - target.x) < 42 && Math.abs(p.y - (target.y - 90)) < 80 && target.state !== 'ko') {
        applyHit(p.owner, target, p.def.moves.special, true);
        if (audio) audio.hit(false);
        state.projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < -40 || p.x > W + 40) state.projectiles.splice(i, 1);
    }
    return 0;
  }

  return { state, step, startMatch, startRound, toMenu };
}
