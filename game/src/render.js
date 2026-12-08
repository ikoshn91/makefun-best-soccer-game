// Merapi Kickoff — everything the eye sees: pitch, crowd, players, ball and HUD.
// Drawn from the world state alone, so a screenshot frame is whatever the
// simulation says it is: no wall-clock reads, no hidden state.
import { BALL, CANVAS, GOAL, PITCH, PLAYER, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';

const LINE = '#f8fafc';
const GRASS_A = '#2f9e44';
const GRASS_B = '#2a8f3d';
const HUD_BG = '#0f172a';

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawCrowd(ctx, world) {
  for (const dot of world.crowd) {
    const bounce = world.excitement * Math.abs(Math.sin(world.time * 9 + dot.p)) * 10;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripes = 10;
  const w = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
    ctx.fillRect(PITCH.x0 + i * w, PITCH.y0, w + 1, PITCH.height);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.y0);
  ctx.lineTo(PITCH.cx, PITCH.y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  for (const side of [1, -1]) {
    const x = side === 1 ? PITCH.x0 : PITCH.x1;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(x, x + dir * 150), PITCH.cy - 110, 150, 220);
    ctx.strokeRect(Math.min(x, x + dir * 62), PITCH.cy - 62, 62, 124);
    ctx.beginPath();
    ctx.arc(x + dir * 105, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.y0, PITCH.y1]) {
      ctx.beginPath();
      ctx.arc(x, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const x = side === 1 ? PITCH.x0 : PITCH.x1;
  const dir = side === 1 ? -1 : 1;
  // Net: a pale mesh behind the mouth.
  ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.fillRect(Math.min(x, x + dir * GOAL.depth), PITCH.cy - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + (dir * GOAL.depth * i) / 4, PITCH.cy - GOAL.mouthHalf);
    ctx.lineTo(x + (dir * GOAL.depth * i) / 4, PITCH.cy + GOAL.mouthHalf);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x, PITCH.cy - GOAL.mouthHalf + (GOAL.mouthHalf * 2 * i) / 3);
    ctx.lineTo(x + dir * GOAL.depth, PITCH.cy - GOAL.mouthHalf + (GOAL.mouthHalf * 2 * i) / 3);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, PITCH.cy - GOAL.mouthHalf);
  ctx.lineTo(x + dir * GOAL.depth, PITCH.cy - GOAL.mouthHalf);
  ctx.lineTo(x + dir * GOAL.depth, PITCH.cy + GOAL.mouthHalf);
  ctx.lineTo(x, PITCH.cy + GOAL.mouthHalf);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, PITCH.cy - GOAL.mouthHalf, 4, 0, Math.PI * 2);
  ctx.arc(x, PITCH.cy + GOAL.mouthHalf, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, world, player) {
  const controlled = player.id === world.controlledId && world.phase === PHASE_PLAY;
  if (controlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina bar above the controlled player.
    const w = 34;
    const ratio = player.stamina / 100;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(player.x - w / 2, player.y - PLAYER.radius - 14, w, 6);
    ctx.fillStyle = ratio > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(player.x - w / 2, player.y - PLAYER.radius - 14, w * ratio, 6);
  }
  ctx.fillStyle = player.kitDark;
  ctx.beginPath();
  ctx.arc(player.x + 1.5, player.y + 2, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  // Facing tick: the nose shows which way the player runs.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(player.face) * (PLAYER.radius - 3), player.y + Math.sin(player.face) * (PLAYER.radius - 3));
  ctx.lineTo(player.x + Math.cos(player.face) * (PLAYER.radius + 4), player.y + Math.sin(player.face) * (PLAYER.radius + 4));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
}

function drawBall(ctx, world) {
  const b = world.ball;
  // The shadow stays on the grass; the ball rises above it when shot.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL.radius * (1 - Math.min(0.4, b.z / 300)), BALL.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z;
  // A faint halo so the ball still reads when players crowd around it.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL.radius + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon dots, so the ball still reads at speed.
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(b.x - 3, by - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x + 3, by + 1, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x, by + 3.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // A short trail while it flies fast.
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, by - (b.vy / speed) * 26);
    ctx.lineTo(b.x - (b.vx / speed) * 6, by - (b.vy / speed) * 6);
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  ctx.fillStyle = HUD_BG;
  ctx.fillRect(0, 0, CANVAS.width, 64);
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(TEAMS.home.name, 560, 33);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText(TEAMS.away.name, 720, 33);
  // Score in the middle, clock beneath it.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} – ${world.score.away}`, 640, 28);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(formatClock(world.clock), 640, 52);
  // Phase label at the right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  const label = world.phase === PHASE_TITLE ? 'KICK-OFF' : world.phase === PHASE_GOAL ? 'GOAL!' : world.phase === PHASE_FULLTIME ? 'FULL TIME' : '2:00 MATCH';
  ctx.fillText(label, 1252, 33);
  // Controls hint, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · SPACE pass · X shoot · SHIFT sprint · click: pass to a teammate', 18, 700);
  ctx.textAlign = 'right';
  ctx.fillText('MERAPI KICKOFF — 5-a-side', 1262, 700);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('MERAPI KICKOFF', 640, 260);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer — first to the final whistle', 640, 312);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('MERAPI FC  vs  SAMUDRA FC', 640, 372);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', 640, 448);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · SPACE pass · X shoot · SHIFT sprint · click to pass', 640, 528);
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.fillRect(0, 240, CANVAS.width, 130);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('GOAL!', 640, 305);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${world.goalText}  —  ${world.score.home} : ${world.score.away}`, 640, 348);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.66)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 280);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(`${TEAMS.home.short} ${world.score.home} – ${world.score.away} ${TEAMS.away.short}`, 640, 348);
  const winner = world.score.home === world.score.away
    ? 'A draw — honours even at Merapi Park'
    : `${world.score.home > world.score.away ? TEAMS.home.name : TEAMS.away.name} take the derby!`;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(winner, 640, 402);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', 640, 466);
}

// Draw one frame of the game. `screen` is the overlay to draw: title, play, goal or fulltime.
export function drawGame(ctx, world, screen) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoal(ctx, 1);
  drawGoal(ctx, -1);
  // Keepers behind the outfield so the ball stays visible over them.
  for (const p of world.players) if (p.role === 'keeper') drawPlayer(ctx, world, p);
  for (const p of world.players) if (p.role !== 'keeper') drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawHud(ctx, world);
  if (screen === PHASE_TITLE) drawTitle(ctx, world);
  else if (screen === PHASE_GOAL) drawGoalBanner(ctx, world);
  else if (screen === PHASE_FULLTIME) drawFullTime(ctx, world);
}
