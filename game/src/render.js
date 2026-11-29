// Everything the eye sees: the sunset rooftop arena, the two fighters drawn from
// their state (walk, jump, block, punch, kick, special, hit, KO, victory), the
// projectiles and particles, and the HUD (health, meter, timer, round pips).
import { FLOOR_Y, H, ROUNDS_TO_WIN, W } from './config.js';

const MOUNTAINS_FAR = [[0, 470], [90, 420], [190, 452], [300, 398], [420, 448], [540, 405], [660, 455], [780, 412], [900, 450], [1020, 400], [1140, 446], [1280, 415], [1280, 560], [0, 560]];
const MOUNTAINS_NEAR = [[0, 510], [120, 462], [260, 505], [400, 470], [560, 512], [720, 468], [880, 508], [1040, 472], [1180, 505], [1280, 488], [1280, 620], [0, 620]];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dispHp = new WeakMap();

  function hpShown(f) {
    const target = f.hp;
    let shown = dispHp.get(f);
    if (shown === undefined) shown = target;
    shown += (target - shown) * 0.08;
    if (Math.abs(shown - target) < 0.3) shown = target;
    dispHp.set(f, shown);
    return shown;
  }

  function drawSky(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    g.addColorStop(0, '#1c0b33');
    g.addColorStop(0.45, '#6d2a6e');
    g.addColorStop(0.75, '#c94b4b');
    g.addColorStop(1, '#ff8a3d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FLOOR_Y + 2);
    // Low sun.
    const sunY = 428 + Math.sin(state.time * 0.1) * 3;
    const sg = ctx.createRadialGradient(640, sunY, 10, 640, sunY, 190);
    sg.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    sg.addColorStop(0.35, 'rgba(255, 170, 80, 0.75)');
    sg.addColorStop(1, 'rgba(255, 120, 50, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(400, sunY - 200, 480, 400);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(640, sunY, 58, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 190, 150, 0.28)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + state.time * (8 + i * 3)) % (W + 320)) - 160;
      const cy = 90 + i * 52;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 55, cy + 8, 60, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mountain layers.
    ctx.fillStyle = '#3a1c5c';
    ctx.beginPath();
    ctx.moveTo(MOUNTAINS_FAR[0][0], MOUNTAINS_FAR[0][1]);
    for (const [x, y] of MOUNTAINS_FAR) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1445';
    ctx.beginPath();
    ctx.moveTo(MOUNTAINS_NEAR[0][0], MOUNTAINS_NEAR[0][1]);
    for (const [x, y] of MOUNTAINS_NEAR) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawFloor(state) {
    // Rooftop tiles with a warm front edge.
    const g = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    g.addColorStop(0, '#8a4a2d');
    g.addColorStop(0.25, '#6e3520');
    g.addColorStop(1, '#3d1c12');
    ctx.fillStyle = g;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      const y = FLOOR_Y + 8 + row * 26;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let i = 0; i < 16; i += 1) {
      const x = i * 80 + (i % 2) * 40;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 8);
      ctx.lineTo(x - 24, H);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 170, 90, 0.16)';
    ctx.fillRect(0, FLOOR_Y, W, 4);
    // Stone lanterns at both ends.
    for (const lx of [96, W - 96]) {
      ctx.fillStyle = '#5d4a68';
      ctx.fillRect(lx - 16, FLOOR_Y - 96, 32, 96);
      ctx.fillStyle = '#7a6390';
      ctx.fillRect(lx - 26, FLOOR_Y - 108, 52, 14);
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(lx - 12, FLOOR_Y - 132, 24, 24);
      ctx.fillStyle = '#5d4a68';
      ctx.fillRect(lx - 20, FLOOR_Y - 140, 40, 10);
      const flick = 0.75 + Math.sin(state.time * 9 + lx) * 0.25;
      ctx.fillStyle = `rgba(255, 200, 90, ${0.25 * flick})`;
      ctx.beginPath();
      ctx.arc(lx, FLOOR_Y - 120, 34 * flick, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFighter(f, time) {
    const d = f.def;
    const airH = FLOOR_Y - f.y; // 0 on the ground
    const crouch = f.state === 'block' ? 20 : 0;
    const lean = f.state === 'hit' ? -0.28 * f.facing : f.state === 'walk' ? 0.08 * f.facing : 0;
    const bob = f.state === 'idle' ? Math.sin(time * 2.4) * 2 : 0;

    // Ground shadow.
    const shScale = Math.max(0.45, 1 - airH / 500);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * shScale})`;
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 6, 52 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.state === 'ko') {
      // Lying flat, head away from the opponent.
      ctx.translate(-f.facing * 8, -14);
      ctx.scale(f.facing, 1);
      ctx.rotate(0.06);
      drawLying(f);
      ctx.restore();
      return;
    }
    ctx.scale(f.facing, 1);
    ctx.rotate(lean);
    ctx.translate(0, -crouch + bob - (f.state === 'jump' ? 0 : 0));
    drawStanding(f, time);
    ctx.restore();

    // Hit flash.
    if (f.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, f.flash * 6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 85, 46, 82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawLying(f) {
    const d = f.def;
    ctx.fillStyle = d.dark;
    rr(ctx, -70, -16, 120, 30, 12);
    ctx.fill();
    ctx.fillStyle = d.main;
    rr(ctx, -70, -20, 62, 26, 10);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(-84, -14, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.main;
    ctx.beginPath();
    ctx.arc(-84, -20, 17, Math.PI, 0);
    ctx.fill();
    // Legs stretched out.
    ctx.fillStyle = d.trim;
    rr(ctx, 46, -14, 46, 12, 6);
    ctx.fill();
    rr(ctx, 46, -2, 40, 12, 6);
    ctx.fill();
    // Dizzy stars.
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(-84 + Math.cos(a) * 26, -46 + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStanding(f, time) {
    const d = f.def;
    const isKira = d.id === 'kira';
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 14 : 0;
    const jumpTuck = f.state === 'jump' ? 1 : 0;
    const atk = f.attack;
    const atkT = f.attackT;
    const move = atk ? d.moves[atk] : null;
    const atkProg = move ? Math.min(1, atkT / (move.startup + (move.active ?? 0))) : 0;
    const striking = atk && atkT > move.startup && atkT <= move.startup + (move.active ?? 0) + 4;

    // Back leg, front leg.
    ctx.fillStyle = d.trim;
    const legSpread = 14 + Math.abs(walkSwing) * 0.4;
    leg(f, -legSpread - walkSwing * 0.5, -78, 10 + walkSwing * 0.5, jumpTuck);
    leg(f, legSpread + walkSwing * 0.5, -78, -8 - walkSwing * 0.5, jumpTuck);

    // Torso.
    const torsoLean = atk === 'heavy' && striking ? 0.22 : atk === 'light' && striking ? 0.14 : 0;
    ctx.save();
    ctx.translate(0, -78);
    ctx.rotate(torsoLean);
    ctx.fillStyle = d.main;
    rr(ctx, -24, -56, 48, 58, 14);
    ctx.fill();
    // Belt / trim.
    ctx.fillStyle = d.dark;
    ctx.fillRect(-24, -8, 48, 9);
    ctx.fillStyle = d.accent;
    ctx.fillRect(-6, -8, 12, 9);
    // Chest emblem.
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    if (isKira) {
      ctx.moveTo(0, -50);
      ctx.lineTo(10, -34);
      ctx.lineTo(0, -28);
      ctx.lineTo(-10, -34);
    } else {
      ctx.arc(0, -38, 9, 0, Math.PI * 2);
    }
    ctx.fill();
    // Back arm.
    ctx.fillStyle = d.dark;
    arm(ctx, -14, -46, -30, -18, 7);
    // Head.
    ctx.translate(0, -56);
    drawHead(f, time);
    ctx.restore();

    // Front arm: punches forward, heavy kicks with the leg instead.
    if (atk === 'heavy' && striking) {
      // Extended kick leg.
      ctx.fillStyle = d.trim;
      ctx.save();
      ctx.translate(6, -72);
      ctx.rotate(-0.12);
      rr(ctx, 0, -8, 78, 16, 8);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = d.main;
      arm(ctx, 10, -118, 34, -108, 7);
    } else if (atk === 'light' && striking) {
      ctx.fillStyle = d.dark;
      arm(ctx, 12, -118, 46 + atkProg * 22, -122, 8);
      // Fist.
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(46 + atkProg * 22, -122, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (atk === 'special') {
      // Both palms forward, charging a fireball / rock orb.
      const glow = 0.5 + 0.5 * Math.sin(time * 14);
      ctx.fillStyle = d.dark;
      arm(ctx, 12, -118, 52, -112, 8);
      arm(ctx, 12, -106, 50, -96, 8);
      ctx.fillStyle = d.light;
      ctx.globalAlpha = 0.65 + 0.35 * glow;
      ctx.beginPath();
      ctx.arc(62, -104, 14 + glow * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (f.state === 'block') {
      ctx.fillStyle = d.dark;
      arm(ctx, 12, -118, 34, -128, 8);
      arm(ctx, 12, -106, 32, -100, 8);
    } else if (f.state === 'win') {
      // Raised fist.
      ctx.fillStyle = d.dark;
      arm(ctx, 12, -118, 26, -168, 8);
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(27, -170, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Guard: front fist up.
      const guardBob = Math.sin(time * 3 + 1) * 2;
      ctx.fillStyle = d.dark;
      arm(ctx, 12, -118, 30, -128 + guardBob, 7);
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath();
      ctx.arc(31, -128 + guardBob, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function leg(f, x, hipY, swing, tuck) {
    const d = f.def;
    ctx.save();
    ctx.translate(x, hipY);
    ctx.rotate((swing * Math.PI) / 180 + (tuck ? 0.7 : 0));
    rr(ctx, -7, 0, 14, 76 - (tuck ? 26 : 0), 6);
    ctx.fill();
    ctx.restore();
  }

  function arm(ctx, x1, y1, x2, y2, w) {
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = w * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawHead(f, time) {
    const d = f.def;
    const isKira = d.id === 'kira';
    const hitLean = f.state === 'hit' ? -0.3 : 0;
    ctx.save();
    ctx.rotate(hitLean);
    // Face.
    ctx.fillStyle = '#f0c08e';
    ctx.beginPath();
    ctx.arc(2, -14, 19, 0, Math.PI * 2);
    ctx.fill();
    // Hair / headgear.
    ctx.fillStyle = d.main;
    if (isKira) {
      // Fox ears.
      ctx.beginPath();
      ctx.moveTo(-12, -26);
      ctx.lineTo(-18, -48);
      ctx.lineTo(-2, -34);
      ctx.closePath();
      ctx.moveTo(10, -28);
      ctx.lineTo(16, -50);
      ctx.lineTo(22, -30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d.light;
      ctx.beginPath();
      ctx.moveTo(-12, -30);
      ctx.lineTo(-15, -42);
      ctx.lineTo(-6, -33);
      ctx.closePath();
      ctx.fill();
      // Hair sweep + ponytail.
      ctx.fillStyle = d.main;
      ctx.beginPath();
      ctx.arc(0, -20, 19, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, -26);
      ctx.quadraticCurveTo(-34, -20 + Math.sin(time * 3) * 4, -30, 2);
      ctx.quadraticCurveTo(-20, -8, -14, -18);
      ctx.closePath();
      ctx.fill();
      // Scarf.
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.quadraticCurveTo(-38, 8 + Math.sin(time * 4) * 5, -44, 22);
      ctx.quadraticCurveTo(-28, 20, -16, 12);
      ctx.closePath();
      ctx.fill();
    } else {
      // Stone crest mohawk.
      ctx.fillStyle = d.light;
      ctx.beginPath();
      ctx.moveTo(-14, -28);
      ctx.quadraticCurveTo(0, -52, 14, -28);
      ctx.lineTo(8, -26);
      ctx.quadraticCurveTo(0, -40, -8, -26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d.dark;
      ctx.beginPath();
      ctx.arc(0, -20, 19, Math.PI, Math.PI * 2);
      ctx.fill();
      // Pauldron hint behind the head.
      ctx.fillStyle = d.dark;
      ctx.beginPath();
      ctx.arc(-16, 4, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyes: determined, looking forward.
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(10, -16, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (f.state === 'hit') {
      // X eyes when stunned.
      ctx.strokeStyle = '#1c1c22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, -20);
      ctx.lineTo(14, -12);
      ctx.moveTo(14, -20);
      ctx.lineTo(6, -12);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.size + 14);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, p.def.light);
      g.addColorStop(0.7, p.def.main);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.def.main;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = p.type === 'ember' ? a * 0.9 : a;
      ctx.fillStyle = p.color;
      if (p.type === 'dust') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + p.life * 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(state) {
    ctx.textAlign = 'center';
    for (const fl of state.floats) {
      const a = Math.max(0, 1 - fl.life / fl.maxLife);
      ctx.globalAlpha = a;
      ctx.font = `900 ${fl.size}px Arial, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 7);
    ctx.fill();
    ctx.fillStyle = '#3d0a0a';
    rr(ctx, x, y, w, h, 5);
    ctx.fill();
    const fw = Math.max(0, Math.min(1, frac)) * w;
    const g = ctx.createLinearGradient(flip ? x + w : x, 0, flip ? x : x + w, 0);
    g.addColorStop(0, color);
    g.addColorStop(1, '#ffd23e');
    ctx.fillStyle = g;
    if (fw > 0) {
      if (flip) { rr(ctx, x + w - fw, y, fw, h, 5); } else { rr(ctx, x, y, fw, h, 5); }
      ctx.fill();
    }
  }

  function drawHUD(state) {
    const [a, b] = state.fighters;
    const bw = 480;
    const by = 26;
    // P1 (left) and P2 (right) health.
    bar(40, by, bw, 26, hpShown(a) / 100, a.hp <= 25 ? '#ff3b30' : '#7ee081', false);
    bar(W - 40 - bw, by, bw, 26, hpShown(b) / 100, b.hp <= 25 ? '#ff3b30' : '#7ee081', true);
    // Names and round pips.
    ctx.textAlign = 'left';
    ctx.font = '900 22px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${a.def.name} · ${a.def.title}`, 40, by + 52);
    ctx.textAlign = 'right';
    ctx.fillText(`${b.def.name} · ${b.def.title}`, W - 40, by + 52);
    ctx.shadowBlur = 0;
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      ctx.fillStyle = i < a.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(52 + i * 24, by + 68, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < b.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(W - 52 - i * 24, by + 68, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(W / 2, by + 13, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2, by + 13, 34, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * state.timer) / 60);
    ctx.stroke();
    ctx.fillStyle = state.timer <= 10 ? '#ff5a4e' : '#ffffff';
    ctx.font = '900 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(state.timer))), W / 2, by + 24);
    // Meter bars.
    bar(40, by + 84, 300, 10, a.meter / 100, '#ff9a3d', false);
    bar(W - 340, by + 84, 300, 10, b.meter / 100, '#ff9a3d', true);
    ctx.font = '700 13px Arial, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'left';
    ctx.fillText('SPECIAL (H)', 40, by + 112);
    ctx.textAlign = 'right';
    ctx.fillText('SPECIAL (L)', W - 40, by + 112);
    // Mode tag.
    ctx.textAlign = 'center';
    ctx.font = '700 14px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(state.mode === 'cpu' ? 'VS CPU' : state.mode === '2p' ? '2 PLAYERS' : '', W / 2, by + 100);
    // Controls hint during a fight.
    if (state.phase === 'fight' && state.phaseT < 8) {
      ctx.globalAlpha = Math.max(0, 0.85 - state.phaseT / 8);
      ctx.font = '700 15px Arial, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick · H special · E dash', 330, H - 22);
      ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · J punch · K kick · L special · / dash', 950, H - 22);
      ctx.globalAlpha = 1;
    }
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const pop = state.phase === 'intro' ? Math.min(1, state.phaseT * 5) : Math.min(1, state.phaseT * 3);
    const scale = 0.7 + 0.3 * pop;
    ctx.save();
    ctx.translate(W / 2, 300);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, pop * 1.4);
    ctx.textAlign = 'center';
    ctx.font = '900 92px Arial, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 4, 10, 0.9)';
    ctx.strokeText(state.banner, 0, 0);
    const g = ctx.createLinearGradient(0, -70, 0, 20);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(0.5, '#ff8a3d');
    g.addColorStop(1, '#ff3b30');
    ctx.fillStyle = g;
    ctx.fillText(state.banner, 0, 0);
    if (state.bannerSub) {
      ctx.font = '700 26px Arial, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(state.bannerSub, 0, 52);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.bannerSub, 0, 52);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawMenuShade() {
    ctx.fillStyle = 'rgba(12, 4, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);
  }

  function drawMenu(state) {
    ctx.textAlign = 'center';
    // Title.
    const g = ctx.createLinearGradient(0, 90, 0, 190);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(0.5, '#ff8a3d');
    g.addColorStop(1, '#ff3b30');
    ctx.font = '900 104px Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20, 4, 10, 0.9)';
    ctx.strokeText('EMBER CLASH', W / 2, 175);
    ctx.fillStyle = g;
    ctx.fillText('EMBER CLASH', W / 2, 175);
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('A two-player rooftop duel — fox fire against living stone', W / 2, 218);
    // Fighter cards.
    const cards = [
      { f: state.fighters[0], x: W / 2 - 350, desc: 'Fast fists, quick dashes,', desc2: 'a fireball when her meter burns full.' },
      { f: state.fighters[1], x: W / 2 + 90, desc: 'Slow, heavy blows, huge reach,', desc2: 'a rock orb that shakes the roof.' },
    ];
    for (const c of cards) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      rr(ctx, c.x, 258, 260, 210, 16);
      ctx.fill();
      ctx.strokeStyle = c.f.def.main;
      ctx.lineWidth = 3;
      rr(ctx, c.x, 258, 260, 210, 16);
      ctx.stroke();
      ctx.font = '900 34px Arial, sans-serif';
      ctx.fillStyle = c.f.def.light;
      ctx.fillText(c.f.def.name, c.x + 130, 306);
      ctx.font = '700 18px Arial, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.f.def.title, c.x + 130, 332);
      ctx.font = '400 15px Arial, sans-serif';
      ctx.fillStyle = '#e8dcc8';
      ctx.fillText(c.desc, c.x + 130, 368);
      ctx.fillText(c.desc2, c.x + 130, 390);
      ctx.font = '700 15px Arial, sans-serif';
      ctx.fillStyle = c.f.def.accent;
      ctx.fillText(c.f === state.fighters[0] ? 'P1 — left side' : 'P2 — right side', c.x + 130, 428);
    }
    // Mode + controls.
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.font = '900 30px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press  1  VS CPU      ·      2  TWO PLAYERS', W / 2, 528);
    ctx.globalAlpha = 1;
    ctx.font = '400 17px Arial, sans-serif';
    ctx.fillStyle = '#e8dcc8';
    ctx.fillText('P1:  A/D move · W jump · S block · F punch · G kick · H special · E dash', W / 2, 572);
    ctx.fillText('P2:  ←/→ move · ↑ jump · ↓ block · J punch · K kick · L special · / dash', W / 2, 600);
    ctx.fillText('Best of 3 rounds · 60 second clock · first to 2 round wins takes the rooftop', W / 2, 640);
    ctx.font = '700 15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('M mute · P pause · Enter to start', W / 2, 678);
  }

  function drawMatchEnd(state) {
    ctx.fillStyle = 'rgba(12, 4, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);
    const winner = state.fighters[state.matchWinner];
    ctx.textAlign = 'center';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 4, 10, 0.9)';
    ctx.strokeText(`${winner.def.name} WINS!`, W / 2, 300);
    const g = ctx.createLinearGradient(0, 230, 0, 310);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(1, winner.def.main);
    ctx.fillStyle = g;
    ctx.fillText(`${winner.def.name} WINS!`, W / 2, 300);
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.bannerSub || 'Champion of the rooftop', W / 2, 350);
    ctx.font = '700 22px Arial, sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('Press Enter to return to the menu', W / 2, 420);
    ctx.globalAlpha = 1;
  }

  function draw(state, paused) {
    // Fit the 1280x720 scene into the canvas whatever its size.
    const scale = Math.min(canvas.width / W, canvas.height / H);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
    ctx.clearRect(0, 0, W, H);
    if (state.shake > 0.4) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawSky(state);
    drawFloor(state);
    // On the menu the shade goes down first so the fighters stand in front of it.
    if (state.phase === 'menu') drawMenuShade();
    // Fighters: the one further back (higher y) draws first; both share the floor.
    const [a, b] = state.fighters;
    drawFighter(a, state.time);
    drawFighter(b, state.time + 1.7);
    drawProjectiles(state);
    drawParticles(state);
    drawFloats(state);
    if (state.phase !== 'menu') drawHUD(state);
    drawBanner(state);
    if (state.phase === 'menu') drawMenu(state);
    if (state.phase === 'matchEnd') drawMatchEnd(state);
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = '900 64px Arial, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.font = '700 22px Arial, sans-serif';
      ctx.fillText('Press P to resume', W / 2, H / 2 + 44);
    }
  }

  return {
    draw,
    /** Size the canvas to the window (device pixels) for crisp play. */
    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    },
  };
}
