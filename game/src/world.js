// Merapi Kickoff — the match simulation: players, ball, stamina, goals, clock.
// Pure state in, pure state out: stepWorld advances a fixed step, so the same seed
// and the same inputs always give the same match. Nothing here reads the clock.
import { AI, BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, STAMINA, STEP, TEAMS } from './config.js';
import { clamp, dist, makeRng, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;

// The crowd is a ring of dots around the pitch; excitement makes them jump.
const CROWD_COLORS = ['#f8fafc', '#fde68a', '#fca5a5', '#93c5fd', '#86efac', '#f0abfc', '#fcd34d'];

function makeCrowd(rng) {
  const dots = [];
  const step = 26;
  for (let x = 24; x < 1256; x += step) {
    dots.push({ x, y: 74 + range(rng, -6, 6), c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], p: rng() * 6.28 });
    dots.push({ x, y: 652 + range(rng, -6, 6), c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], p: rng() * 6.28 });
  }
  for (let y = 110; y < 620; y += step) {
    dots.push({ x: 44 + range(rng, -6, 6), y, c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], p: rng() * 6.28 });
    dots.push({ x: 1236 + range(rng, -6, 6), y, c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], p: rng() * 6.28 });
  }
  return dots;
}

function makePlayers(teamKey, rng) {
  const team = TEAMS[teamKey];
  const attackingRight = teamKey === 'home';
  return FORMATION.map((slot) => {
    const ax = attackingRight ? slot.ax : 1 - slot.ax;
    return {
      id: `${teamKey}-${slot.number}`,
      team: teamKey,
      role: slot.role,
      number: slot.number,
      kit: team.kit,
      kitDark: team.kitDark,
      x: PITCH.x0 + ax * PITCH.width,
      y: PITCH.y0 + slot.ay * PITCH.height,
      anchorX: PITCH.x0 + ax * PITCH.width,
      anchorY: PITCH.y0 + slot.ay * PITCH.height,
      vx: 0, vy: 0,
      face: attackingRight ? 0 : Math.PI,
      stamina: STAMINA.max,
      tackleTimer: 0,
      decisionTimer: range(rng, 0, AI.decisionEvery),
      decide: null,
    };
  });
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    time: 0,
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    score: { home: 0, away: 0 },
    players: [...makePlayers('home', rng), ...makePlayers('away', rng)],
    ball: { x: PITCH.cx, y: PITCH.cy, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastTouch: 'home' },
    goalScorer: null,
    goalText: '',
    crowd: makeCrowd(rng),
    excitement: 0,
    controlledId: 'home-5',
    events: 0,
    // Counters for tuning (and for the maker to see what the match did).
    stats: { shots: 0, passes: 0, tacklesWon: 0, saves: 0, blocks: 0, goals: 0, wides: 0 },
  };
  return world;
}

function otherTeam(team) {
  return team === 'home' ? 'away' : 'home';
}

function goalX(team) {
  // The goal a team attacks: home attacks the right end, away the left.
  return team === 'home' ? PITCH.x1 : PITCH.x0;
}

function ownGoalX(team) {
  return team === 'home' ? PITCH.x0 : PITCH.x1;
}

function teamPlayers(world, team) {
  return world.players.filter((p) => p.team === team);
}

function nearestPlayer(world, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (team && p.team !== team) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function ballCarrier(world) {
  return world.ball.owner;
}

// ---- stamina: sprinting drains it, standing still refills it fastest ----
export function staminaDrain(player, dt, sprinting, moving) {
  if (sprinting && moving) player.stamina -= STAMINA.sprintDrain * dt;
  else if (moving) player.stamina -= STAMINA.walkDrain * dt;
  else player.stamina += STAMINA.regenIdle * dt;
  if (!sprinting && moving) player.stamina += (STAMINA.regenWalk - STAMINA.walkDrain) * dt;
  player.stamina = clamp(player.stamina, 0, STAMINA.max);
}

function speedOf(player, sprinting) {
  const base = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  return player.stamina < STAMINA.tiredBelow ? base * STAMINA.tiredFactor : base;
}

// ---- passing: the ball travels to a teammate, leading their run ----
export function passBall(world, carrier, targetX, targetY) {
  const mates = teamPlayers(world, carrier.team).filter((p) => p !== carrier);
  let target = null;
  let bestD = Infinity;
  for (const p of mates) {
    const d = dist(p.x, p.y, targetX, targetY);
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target) return false;
  world.stats.passes += 1;
  const flight = dist(carrier.x, carrier.y, target.x, target.y) / BALL.passSpeed;
  const tx = target.x + target.vx * flight * 0.7;
  const ty = target.y + target.vy * flight * 0.7;
  const d = dist(carrier.x, carrier.y, tx, ty) || 1;
  world.ball.owner = null;
  // The passer cannot take their own pass straight back: the ball must travel.
  world.ball.noClaimBy = carrier.id;
  world.ball.noClaimUntil = world.time + 0.5;
  world.ball.vx = ((tx - carrier.x) / d) * BALL.passSpeed;
  world.ball.vy = ((ty - carrier.y) / d) * BALL.passSpeed;
  world.ball.x = carrier.x;
  world.ball.y = carrier.y;
  world.ball.lastTouch = carrier.team;
  carrier.face = Math.atan2(ty - carrier.y, tx - carrier.x);
  return true;
}

// ---- shooting: a rising shot at a corner of the goal ----
// Aim error grows with distance: a long shot can miss the mouth entirely.
// A defender standing on the shot's line can block it: the ball deflects and
// stays in play instead of flying at the keeper.
export function shootBall(world, carrier, aimY) {
  const gx = goalX(carrier.team);
  const distToGoal = dist(carrier.x, carrier.y, gx, PITCH.cy);
  const corner = aimY !== undefined ? aimY : PITCH.cy + (world.rng() < 0.5 ? -1 : 1) * (GOAL.mouthHalf - 14);
  const spread = (world.rng() - 0.5) * (12 + distToGoal * 0.1);
  const gy = corner + spread;
  const d = dist(carrier.x, carrier.y, gx, gy) || 1;
  world.stats.shots += 1;
  const foes = teamPlayers(world, otherTeam(carrier.team));
  for (const foe of foes) {
    // Distance from the foe to the shot's line, in the segment's range.
    const t = clamp(((foe.x - carrier.x) * (gx - carrier.x) + (foe.y - carrier.y) * (gy - carrier.y)) / (d * d), 0, 1);
    const px = carrier.x + (gx - carrier.x) * t;
    const py = carrier.y + (gy - carrier.y) * t;
    if (dist(foe.x, foe.y, px, py) < 30 && world.rng() < 0.5) {
      world.stats.blocks += 1;
      world.ball.owner = null;
      world.ball.vx = -((gx - carrier.x) / d) * BALL.shootSpeed * 0.3;
      world.ball.vy = (world.rng() - 0.5) * 520;
      world.ball.vz = 100;
      world.ball.x = carrier.x;
      world.ball.y = carrier.y;
      world.ball.noClaimBy = carrier.id;
      world.ball.noClaimUntil = world.time + 0.6;
      world.ball.lastTouch = carrier.team;
      return false;
    }
  }
  world.ball.owner = null;
  world.ball.noClaimBy = carrier.id;
  world.ball.noClaimUntil = world.time + 0.5;
  world.ball.shotBy = carrier.id;
  world.ball.vx = ((gx - carrier.x) / d) * BALL.shootSpeed;
  world.ball.vy = ((gy - carrier.y) / d) * BALL.shootSpeed;
  world.ball.vz = BALL.shotRise;
  world.ball.x = carrier.x;
  world.ball.y = carrier.y;
  world.ball.lastTouch = carrier.team;
  carrier.face = Math.atan2(gy - carrier.y, gx - carrier.x);
  return true;
}

// ---- tackling: a defender next to the carrier gambles for the ball ----
export function tackleBall(world, defender, carrier) {
  if (defender.tackleTimer > 0) return false;
  defender.tackleTimer = PLAYER.tackleCooldown;
  if (world.rng() < PLAYER.tackleChance) {
    world.stats.tacklesWon += 1;
    world.ball.owner = defender;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.lastTouch = defender.team;
    return true;
  }
  return false;
}

// ---- pressing: the nearest defender chases the ball carrier ----
export function pressOpponent(world, team) {
  const carrier = ballCarrier(world);
  if (!carrier) return null;
  const defenders = teamPlayers(world, team).filter((p) => p.role !== 'keeper');
  let best = null;
  let bestD = Infinity;
  for (const p of defenders) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best && bestD < AI.pressRange) return best;
  return null;
}

// ---- build-up play: teammates drift into open space ahead of the ball ----
// `skip` is a Set of players already steered this step (the pressing defender,
// a loose-ball chaser): they move once, never twice.
export function buildUpPlay(world, team, skip) {
  const carrier = ballCarrier(world);
  const mates = teamPlayers(world, team).filter((p) => p.role !== 'keeper');
  for (const p of mates) {
    if (skip && skip.has(p)) continue;
    if (carrier && p === carrier) continue;
    const dir = team === 'home' ? 1 : -1;
    // Anchor shifted toward the ball, pushed up the pitch when we own it.
    let tx = p.anchorX + (world.ball.x - PITCH.cx) * 0.35;
    let ty = p.anchorY + (world.ball.y - PITCH.cy) * 0.3;
    if (carrier && carrier.team === team) {
      tx += dir * 70;
      // The forward furthest from the nearest opponent is the open lane.
      const foes = teamPlayers(world, otherTeam(team));
      let nearestFoe = Infinity;
      for (const f of foes) nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, f.x, f.y));
      if (nearestFoe > 120) tx += dir * 60;
    }
    moveToward(world, p, tx, ty, STEP, false);
  }
}

function moveToward(world, player, tx, ty, dt, sprinting) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 4) { player.vx = 0; player.vy = 0; return false; }
  const speed = speedOf(player, sprinting);
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.face = Math.atan2(dy, dx);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  staminaDrain(player, dt, sprinting, true);
  return true;
}

function keeperUpdate(world, keeper, dt) {
  const gx = ownGoalX(keeper.team);
  const ball = world.ball;
  // Track the ball's height when it comes near our goal; otherwise hold the line.
  const nearGoal = Math.abs(ball.x - gx) < 300;
  const tx = gx + (keeper.team === 'home' ? 26 : -26);
  let ty = keeper.anchorY;
  if (nearGoal) ty = clamp(ball.y, PITCH.cy - GOAL.mouthHalf - 46, PITCH.cy + GOAL.mouthHalf + 46);
  const dx = tx - keeper.x;
  const dy = ty - keeper.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > 3) {
    const speed = nearGoal ? 250 : 150;
    keeper.vx = (dx / d) * speed;
    keeper.vy = (dy / d) * speed;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    staminaDrain(keeper, dt, false, true);
  } else {
    keeper.vx = 0; keeper.vy = 0;
    staminaDrain(keeper, dt, false, false);
  }
  keeper.face = keeper.team === 'home' ? 0 : Math.PI;
}

// The carrier's brain: shoot in range, pass to the open lane, else dribble at goal.
function carrierDecide(world, carrier, dt) {
  carrier.decisionTimer -= dt;
  if (carrier.decisionTimer > 0) return carrier.decide || { action: 'dribble' };
  carrier.decisionTimer = AI.decisionEvery;
  const gx = goalX(carrier.team);
  const goalDist = dist(carrier.x, carrier.y, gx, PITCH.cy);
  if (goalDist < AI.shootRange) {
    // Shoot only at an open corner: the keeper shadows the ball, so a shot
    // straight at them is a save. Pick the corner further from the keeper.
    const keeper = teamPlayers(world, otherTeam(carrier.team)).find((p) => p.role === 'keeper');
    const topCorner = PITCH.cy - (GOAL.mouthHalf - 14);
    const bottomCorner = PITCH.cy + (GOAL.mouthHalf - 14);
    const keeperY = keeper ? keeper.y : PITCH.cy;
    const openCorner = Math.abs(topCorner - keeperY) > Math.abs(bottomCorner - keeperY) ? topCorner : bottomCorner;
    if (Math.abs(openCorner - keeperY) > 55) {
      carrier.decide = { action: 'shoot', aimY: openCorner };
      return carrier.decide;
    }
    // No open corner: keep the ball moving instead of shooting at the keeper.
    carrier.decide = { action: 'dribble' };
    return carrier.decide;
  }
  // Find the most advanced teammate with room around them.
  const mates = teamPlayers(world, carrier.team).filter((p) => p !== carrier && p.role !== 'keeper');
  const dir = carrier.team === 'home' ? 1 : -1;
  let bestMate = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const ahead = (m.x - carrier.x) * dir;
    if (ahead < 20) continue;
    let foeD = Infinity;
    for (const f of teamPlayers(world, otherTeam(carrier.team))) foeD = Math.min(foeD, dist(m.x, m.y, f.x, f.y));
    const score = ahead + foeD;
    if (score > bestScore) { bestScore = score; bestMate = m; }
  }
  if (bestMate && bestScore > 160) {
    carrier.decide = { action: 'pass', x: bestMate.x, y: bestMate.y };
    return carrier.decide;
  }
  carrier.decide = { action: 'dribble' };
  return carrier.decide;
}

function autopilotInput(world, team) {
  const carrier = ballCarrier(world);
  if (!carrier || carrier.team !== team) return { move: null, pass: false, shoot: false, sprint: false };
  const choice = carrierDecide(world, carrier, STEP);
  // A pass or a shot is one action, not one per step: once it is taken the
  // carrier goes back to dribbling until the next decision, or the ball would
  // be kicked sixty times a second and never leave their feet.
  if (choice && choice.action === 'shoot') {
    carrier.decide = { action: 'dribble' };
    carrier.decisionTimer = AI.decisionEvery;
    return { move: null, pass: false, shoot: true, sprint: false, aimY: choice.aimY };
  }
  if (choice && choice.action === 'pass') {
    carrier.decide = { action: 'dribble' };
    carrier.decisionTimer = AI.decisionEvery;
    return { move: null, pass: true, shoot: false, sprint: false, passX: choice.x, passY: choice.y };
  }
  // Dribble: at the goal, steering around the nearest defender.
  const gx = goalX(team);
  const foes = teamPlayers(world, otherTeam(team));
  let foe = null;
  let foeD = Infinity;
  for (const f of foes) {
    const d = dist(carrier.x, carrier.y, f.x, f.y);
    if (d < foeD) { foeD = d; foe = f; }
  }
  let mx = gx - carrier.x;
  let my = PITCH.cy - carrier.y;
  if (foe && foeD < 90) {
    const away = Math.atan2(carrier.y - foe.y, carrier.x - foe.x);
    mx += Math.cos(away) * 120;
    my += Math.sin(away) * 120;
  }
  const len = Math.sqrt(mx * mx + my * my) || 1;
  return { move: { x: mx / len, y: my / len }, pass: false, shoot: false, sprint: foeD < 130 };
}

function applyCarrierInput(world, carrier, input, dt) {
  if (!carrier) return;
  if (input.shoot) { shootBall(world, carrier, input.aimY); return; }
  if (input.pass) {
    if (input.passX !== undefined) passBall(world, carrier, input.passX, input.passY);
    else {
      // Pass to the teammate nearest the click, or the most advanced one.
      const mates = teamPlayers(world, carrier.team).filter((p) => p !== carrier && p.role !== 'keeper');
      const dir = carrier.team === 'home' ? 1 : -1;
      let best = null;
      let bestAhead = -Infinity;
      for (const m of mates) {
        const ahead = (m.x - carrier.x) * dir;
        if (ahead > bestAhead) { bestAhead = ahead; best = m; }
      }
      if (best) passBall(world, carrier, best.x, best.y);
    }
    return;
  }
  if (input.move) {
    const len = Math.sqrt(input.move.x * input.move.x + input.move.y * input.move.y) || 1;
    const sprinting = !!input.sprint && carrier.stamina > 1;
    // Dribbling slows a player down: the ball is at their feet, not ahead.
    const speed = speedOf(carrier, sprinting) * 0.88;
    carrier.vx = (input.move.x / len) * speed;
    carrier.vy = (input.move.y / len) * speed;
    carrier.face = Math.atan2(input.move.y, input.move.x);
    carrier.x += carrier.vx * dt;
    carrier.y += carrier.vy * dt;
    staminaDrain(carrier, dt, sprinting, true);
  } else {
    carrier.vx = 0; carrier.vy = 0;
    staminaDrain(carrier, dt, false, false);
  }
}

function clampToPitch(player) {
  player.x = clamp(player.x, PITCH.x0 + PLAYER.radius, PITCH.x1 - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y0 + PLAYER.radius, PITCH.y1 - PLAYER.radius);
}

function separatePlayers(world) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

function resetKickoff(world, kickingTeam) {
  const rng = world.rng;
  world.players = [...makePlayers('home', rng), ...makePlayers('away', rng)];
  const kicker = teamPlayers(world, kickingTeam).find((p) => p.role === 'forward');
  world.ball.x = PITCH.cx;
  world.ball.y = PITCH.cy;
  world.ball.z = 0; world.ball.vz = 0;
  world.ball.vx = 0; world.ball.vy = 0;
  world.ball.owner = kicker;
  world.ball.lastTouch = kickingTeam;
  world.controlledId = kickingTeam === 'home' ? kicker.id : world.controlledId;
}

function checkGoal(world) {
  const b = world.ball;
  if (b.z >= GOAL.barHeight) return false;
  const inMouth = b.y > PITCH.cy - GOAL.mouthHalf && b.y < PITCH.cy + GOAL.mouthHalf;
  if (b.x < PITCH.x0 && inMouth) return 'away'; // away attacked the left goal
  if (b.x > PITCH.x1 && inMouth) return 'home';
  return false;
}

function goalKick(world, defendingTeam) {
  const keeper = teamPlayers(world, defendingTeam).find((p) => p.role === 'keeper');
  world.ball.x = keeper.x + (defendingTeam === 'home' ? 30 : -30);
  world.ball.y = keeper.y;
  world.ball.z = 0; world.ball.vz = 0;
  world.ball.vx = 0; world.ball.vy = 0;
  world.ball.owner = keeper;
  world.ball.lastTouch = defendingTeam;
}

function updateBall(world, dt) {
  const b = world.ball;
  if (b.owner) {
    b.x = b.owner.x + Math.cos(b.owner.face) * 16;
    b.y = b.owner.y + Math.sin(b.owner.face) * 16;
    b.z = 0; b.vz = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // Height: a shot rises, then gravity pulls it back down.
  if (b.z > 0 || b.vz > 0) {
    b.vz -= BALL.gravity * dt;
    b.z += b.vz * dt;
    if (b.z < 0) { b.z = 0; b.vz = 0; }
  }
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  if (speed > 0) {
    const next = Math.max(0, speed - BALL.friction * dt);
    b.vx = (b.vx / speed) * next;
    b.vy = (b.vy / speed) * next;
  }
  // The touchlines bounce the ball back in; the ends are goals or goal kicks.
  if (b.y < PITCH.y0 + BALL.radius) { b.y = PITCH.y0 + BALL.radius; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > PITCH.y1 - BALL.radius) { b.y = PITCH.y1 - BALL.radius; b.vy = -Math.abs(b.vy) * 0.6; }
  // The keeper's save: a shot flying at the goal is stopped when the keeper
  // is close to where it crosses the line — and even then only sometimes, so
  // a well-placed corner still beats them. Without this every shot scores.
  // One attempt per shot: re-rolling every step would save nearly everything.
  if (world.phase === PHASE_PLAY && b.z < 45 && b.owner === null && !b.saveChecked) {
    const speedTowardGoal = b.vx;
    if (speedTowardGoal < -380 && b.x < PITCH.x0 + 48) {
      const keeper = teamPlayers(world, 'home').find((p) => p.role === 'keeper');
      b.saveChecked = true;
      if (keeper && Math.abs(keeper.y - b.y) < 24 && world.rng() < 0.55) {
        world.stats.saves += 1;
        b.vx = Math.abs(b.vx) * 0.65;
        b.vy += (world.rng() - 0.5) * 420;
        b.vz = 130;
        b.x = PITCH.x0 + 48;
        // The shooter cannot pounce on their own rebound straight away.
        b.noClaimBy = b.shotBy;
        b.noClaimUntil = world.time + 0.8;
        world.excitement = Math.max(world.excitement, 0.45);
      }
    } else if (speedTowardGoal > 380 && b.x > PITCH.x1 - 48) {
      const keeper = teamPlayers(world, 'away').find((p) => p.role === 'keeper');
      b.saveChecked = true;
      if (keeper && Math.abs(keeper.y - b.y) < 24 && world.rng() < 0.55) {
        world.stats.saves += 1;
        b.vx = -Math.abs(b.vx) * 0.65;
        b.vy += (world.rng() - 0.5) * 420;
        b.vz = 130;
        b.x = PITCH.x1 - 48;
        // The shooter cannot pounce on their own rebound straight away.
        b.noClaimBy = b.shotBy;
        b.noClaimUntil = world.time + 0.8;
        world.excitement = Math.max(world.excitement, 0.45);
      }
    }
  }
  // Goals and goal kicks only count while the match is live: after a goal the
  // ball sits past the line during the celebration and must not score again.
  if (world.phase !== PHASE_PLAY) return;
  const scorer = checkGoal(world);
  if (scorer) {
    world.stats.goals += 1;
    world.score[scorer] += 1;
    world.goalScorer = scorer;
    world.goalText = `GOAL! ${TEAMS[scorer].name}`;
    world.phase = PHASE_GOAL;
    world.phaseTimer = 2.5;
    world.excitement = 1;
    world.events |= EVENT_GOAL;
    b.vx = 0; b.vy = 0;
    return;
  }
  if (b.x < PITCH.x0 - 4) {
    if (b.z >= GOAL.barHeight) { b.x = PITCH.x0 + 4; b.vx = Math.abs(b.vx) * 0.5; }
    else { world.stats.wides += 1; goalKick(world, 'home'); }
  } else if (b.x > PITCH.x1 + 4) {
    if (b.z >= GOAL.barHeight) { b.x = PITCH.x1 - 4; b.vx = -Math.abs(b.vx) * 0.5; }
    else { world.stats.wides += 1; goalKick(world, 'away'); }
  }
  // A loose ball is claimed by the first player close enough to it — anyone
  // except the player who just kicked it, until the ball has travelled.
  if (b.z < 14 && Math.sqrt(b.vx * b.vx + b.vy * b.vy) < 620) {
    const taker = nearestPlayer(world, b.x, b.y, null);
    if (taker && dist(taker.x, taker.y, b.x, b.y) < 20) {
      if (taker.id === b.noClaimBy && world.time < b.noClaimUntil) {
        // Still the passer's ball: let it travel on.
      } else {
        b.owner = taker;
        b.vx = 0; b.vy = 0;
        b.saveChecked = false;
        b.lastTouch = taker.team;
      }
    }
  }
}

function updateClock(world, dt) {
  if (world.phase !== PHASE_PLAY) return;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = PHASE_FULLTIME;
    world.events |= EVENT_OVER;
  }
}

// One fixed step of the match. homeInput/awayInput steer each team's ball carrier;
// a null input means that team plays itself (autopilot).
export function stepWorld(world, homeInput, awayInput, dt = STEP) {
  world.time += dt;
  world.excitement = Math.max(0, world.excitement - dt * 0.25);
  for (const p of world.players) p.tackleTimer = Math.max(0, p.tackleTimer - dt);

  if (world.phase === PHASE_GOAL) {
    world.phaseTimer -= dt;
    updateBall(world, dt);
    if (world.phaseTimer <= 0) {
      resetKickoff(world, otherTeam(world.goalScorer));
      world.phase = PHASE_PLAY;
    }
    return world.events;
  }
  if (world.phase !== PHASE_PLAY) return world.events;

  updateClock(world, dt);
  if (world.phase !== PHASE_PLAY) return world.events;

  // Keepers hold their line and track the ball when it comes close.
  for (const p of world.players) if (p.role === 'keeper') keeperUpdate(world, p, dt);

  // The ball carrier is steered by its team's input (human or autopilot).
  const carrier = ballCarrier(world);
  const steered = new Set();
  let presser = null;
  if (carrier) {
    const input = carrier.team === 'home' ? (homeInput ?? autopilotInput(world, 'home')) : (awayInput ?? autopilotInput(world, 'away'));
    applyCarrierInput(world, carrier, input, dt);
    // The nearest defender presses the carrier and gambles a tackle.
    presser = pressOpponent(world, otherTeam(carrier.team));
    if (presser && world.ball.owner === carrier) {
      steered.add(presser);
      moveToward(world, presser, carrier.x, carrier.y, dt, true);
      if (dist(presser.x, presser.y, carrier.x, carrier.y) < 20) tackleBall(world, presser, carrier);
    }
  } else {
    // A loose ball is chased: the nearest outfielder of each team runs at it.
    // Without this nobody ever picks the ball up after a kick-off or a tackle.
    for (const team of ['home', 'away']) {
      const chaser = nearestPlayer(world, world.ball.x, world.ball.y, team);
      if (chaser && chaser.role !== 'keeper') {
        steered.add(chaser);
        moveToward(world, chaser, world.ball.x, world.ball.y, dt, true);
      }
    }
  }

  // Everyone else finds space: teammates build the attack, defenders hold shape.
  // Players already steered this step move once, never twice.
  buildUpPlay(world, 'home', steered);
  buildUpPlay(world, 'away', steered);

  for (const p of world.players) clampToPitch(p);
  separatePlayers(world);
  updateBall(world, dt);

  // The human controls the home player nearest the ball.
  if (world.ball.owner && world.ball.owner.team === 'home') world.controlledId = world.ball.owner.id;
  else {
    const near = nearestPlayer(world, world.ball.x, world.ball.y, 'home');
    if (near && near.role !== 'keeper') world.controlledId = near.id;
  }
  return world.events;
}

export function startMatch(world) {
  world.phase = PHASE_PLAY;
  world.time = 0;
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  world.events = 0;
  // Kick-off: the home forward starts with the ball at the centre spot.
  resetKickoff(world, 'home');
}
