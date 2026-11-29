// Tunables for Ember Clash: the arena, the two original fighters and their moves.
// All times are in 1/60 s frames; all distances in canvas pixels (1280 x 720).
export const W = 1280;
export const H = 720;
export const FLOOR_Y = 612; // the rooftop floor line the fighters stand on
export const STEP = 1 / 60;
export const ROUND_TIME = 60; // seconds on the round clock
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const DASH_SPEED = 720;
export const JUMP_SPEED = 980;

// P1: Kira, the ember fox — fast, lighter hits. P2: Bram, the stone giant — slow, heavy hits.
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Fox',
    main: '#ff7a2f',
    dark: '#c73e12',
    light: '#ffc46b',
    accent: '#ffe9a8',
    trim: '#7a1e0e',
    speed: 330,
    // move table: startup / active / recovery frames, damage, reach, pushback, hitstun, meter gain
    moves: {
      light: { startup: 5, active: 4, recovery: 10, damage: 6, reach: 84, push: 90, hitstun: 13, meter: 7, height: 96 },
      heavy: { startup: 11, active: 5, recovery: 19, damage: 12, reach: 104, push: 260, hitstun: 21, meter: 11, height: 100 },
      special: { startup: 13, recovery: 22, damage: 14, cost: 50, speed: 560, size: 26, push: 220, meter: 12 },
    },
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'Stone Giant',
    main: '#4f8fd0',
    dark: '#274a75',
    light: '#9cc8f0',
    accent: '#d7e9ff',
    trim: '#1c2f47',
    speed: 265,
    moves: {
      light: { startup: 7, active: 4, recovery: 12, damage: 7, reach: 88, push: 110, hitstun: 14, meter: 7, height: 96 },
      heavy: { startup: 14, active: 6, recovery: 24, damage: 15, reach: 110, push: 320, hitstun: 24, meter: 12, height: 100 },
      special: { startup: 16, recovery: 26, damage: 16, cost: 50, speed: 470, size: 34, push: 260, meter: 12 },
    },
  },
];

export const BEST_KEY = 'ember-clash-best';
