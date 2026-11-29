// The CPU opponent: a simple reactive brain that re-decides every few frames.
// It walks into range, mixes light and heavy attacks, fires its special when the
// meter is full, sometimes blocks an incoming attack and sometimes jumps in.
// The same brain drives both fighters for the deterministic screenshot scenes.
export function createAI(rng) {
  let thinkT = 0;
  let plan = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false, dash: false };

  function decide(me, opp) {
    const dist = Math.abs(opp.x - me.x);
    const toward = opp.x > me.x ? 1 : -1;
    const oppAttacking = opp.state === 'attack';
    const p = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false, dash: false };

    // Block an incoming attack some of the time.
    if (oppAttacking && dist < 150 && rng() < 0.4) {
      p.block = true;
      return p;
    }
    // Out of range: close the distance, sometimes with a dash or a jump-in.
    if (dist > 150) {
      p.dir = toward;
      const r = rng();
      if (r < 0.08) p.dash = true;
      else if (r < 0.16) p.jump = true;
      return p;
    }
    // In range: attack, with a bias to the faster light punch.
    if (dist <= 150) {
      const r = rng();
      if (me.meter >= 50 && r < 0.22) p.special = true;
      else if (r < 0.55) p.light = true;
      else if (r < 0.85) p.heavy = true;
      else { p.dir = -toward; } // step back and breathe
      return p;
    }
    return p;
  }

  return {
    /** A pad-shaped input for fighter `index` in `state`; call once per step. */
    pad(state, index) {
      const me = state.fighters[index];
      const opp = state.fighters[1 - index];
      thinkT -= 1;
      if (thinkT <= 0) {
        plan = decide(me, opp);
        thinkT = 7 + Math.floor(rng() * 8);
      }
      // Edge-triggered buttons fire once per plan, then clear.
      const out = { ...plan };
      plan.light = false;
      plan.heavy = false;
      plan.special = false;
      plan.dash = false;
      plan.jump = false;
      if (me.state !== 'idle' && me.state !== 'walk' && me.state !== 'jump') {
        out.light = out.heavy = out.special = out.dash = false;
      }
      return out;
    },
    reset() { thinkT = 0; plan = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false, dash: false }; },
  };
}
