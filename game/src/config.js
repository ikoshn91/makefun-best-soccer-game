// Merapi Kickoff — configuration: pitch, teams, match and physics constants.
// Everything the game tunes lives here so the other files only read it.
export const CANVAS = { width: 1280, height: 720 };

// The pitch, in canvas pixels. The crowd ring lives in the margin around it.
export const PITCH = {
  x0: 110, y0: 92, x1: 1170, y1: 628,
  get width() { return this.x1 - this.x0; },
  get height() { return this.y1 - this.y0; },
  get cx() { return (this.x0 + this.x1) / 2; },
  get cy() { return (this.y0 + this.y1) / 2; },
};

// A goal mouth is a vertical opening in the end line; the net is drawn behind it.
export const GOAL = { mouthHalf: 56, depth: 26, barHeight: 60 };

// A 2:00 match: short enough to finish in a screenshot session, long enough to feel real.
export const MATCH_SECONDS = 120;

export const TEAMS = {
  home: { key: 'home', name: 'MERAPI FC', short: 'MER', kit: '#e11d48', kitDark: '#9f1239', trim: '#ffffff' },
  away: { key: 'away', name: 'SAMUDRA FC', short: 'SAM', kit: '#2563eb', kitDark: '#1e40af', trim: '#ffffff' },
};

// Five a side: one keeper and four outfielders. Anchors are formation spots,
// given as fractions of the pitch (x from the team's own goal, y across it).
export const FORMATION = [
  { role: 'keeper', number: 1, ax: 0.045, ay: 0.5 },
  { role: 'defender', number: 2, ax: 0.24, ay: 0.26 },
  { role: 'defender', number: 3, ax: 0.24, ay: 0.74 },
  { role: 'midfielder', number: 4, ax: 0.48, ay: 0.5 },
  { role: 'forward', number: 5, ax: 0.68, ay: 0.5 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 195,
  sprintSpeed: 268,
  accel: 1500,
  // A tackle is a gamble: a standing defender wins the ball about half the time.
  tackleChance: 0.6,
  tackleCooldown: 0.7,
};

export const BALL = {
  radius: 8,
  friction: 240, // px/s^2 of drag on the ground
  passSpeed: 540,
  shootSpeed: 760,
  gravity: 900, // px/s^2 pulling a rising ball back down
  shotRise: 270, // initial upward speed of a shot
};

// Stamina: sprinting drains it, standing still refills it fastest.
export const STAMINA = {
  max: 100,
  sprintDrain: 20, // per second while sprinting
  walkDrain: 3,
  regenIdle: 14,
  regenWalk: 8,
  tiredBelow: 30, // below this a player runs noticeably slower
  tiredFactor: 0.78,
};

export const AI = {
  shootRange: 175, // shoot when closer than this to the goal
  pressRange: 320, // a defender chases the carrier inside this
  decisionEvery: 0.25, // seconds between the carrier's choices
};

export const STEP = 1 / 60; // fixed simulation step, keeps shots deterministic
