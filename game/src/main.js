// Merapi Kickoff — the browser entry point: the loop, the input, and the shots.
// Open game/index.html to play. Open it with ?shot=start|play|goal|end&seed=N
// to render one deterministic frame for a screenshot instead of playing.
import { CANVAS, STEP } from './config.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createWorld, startMatch, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const ctx = canvas.getContext('2d');
const input = createInput();
input.attachCanvas(canvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const world = createWorld(seed);
let screen = PHASE_TITLE;
let last = 0;

function frame(time) {
  const dt = Math.min(0.05, (time - last) / 1000 || STEP);
  last = time;
  if (screen === PHASE_TITLE && input.isDown('Enter')) {
    startMatch(world);
    screen = PHASE_PLAY;
  } else if (screen === PHASE_FULLTIME && input.isDown('KeyR')) {
    const fresh = createWorld((Date.now() % 2147483647) | 0);
    Object.assign(world, fresh);
    startMatch(world);
    screen = PHASE_PLAY;
  }
  if (screen === PHASE_PLAY) {
    const raw = input.poll();
    // A click passes toward the teammate nearest the click; a click near the
    // opponent's goal shoots at it. Keyboard Space/X do the same without a point.
    let homeInput = null;
    if (raw.click) {
      const gx = 1170;
      const nearGoal = raw.click.x > gx - 260 && Math.abs(raw.click.y - 360) < 130;
      homeInput = nearGoal
        ? { move: raw.move, pass: false, shoot: true, sprint: raw.sprint }
        : { move: raw.move, pass: true, shoot: false, sprint: raw.sprint, passX: raw.click.x, passY: raw.click.y };
    } else {
      homeInput = { move: raw.move, pass: raw.pass, shoot: raw.shoot, sprint: raw.sprint };
    }
    stepWorld(world, homeInput, null, dt);
    if (world.phase === PHASE_GOAL) screen = PHASE_GOAL;
    else if (world.phase === PHASE_FULLTIME) screen = PHASE_FULLTIME;
  } else if (screen === PHASE_GOAL) {
    // Let the celebration run out, then play resumes from the kick-off.
    stepWorld(world, null, null, dt);
    if (world.phase === PHASE_PLAY) screen = PHASE_PLAY;
  }
  drawGame(ctx, world, screen);
  requestAnimationFrame(frame);
}

if (shotName) {
  // One frozen frame, drawn once: the screenshot script waits for this flag.
  screen = stageShot(shotName, world);
  drawGame(ctx, world, screen);
  window.__shotReady = true;
} else {
  window.__shotReady = false;
  requestAnimationFrame(frame);
}
