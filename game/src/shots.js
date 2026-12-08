// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the same
// autopilot the live game uses for the away team, so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createWorld, startMatch, stepWorld } from './world.js';

const START_SECONDS = 1;
const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 110;
const END_LIMIT_SECONDS = 400;

// Run the match forward with both teams on autopilot until `stop` says enough.
function simulate(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, null, null, STEP);
    if (stop && stop(world, events)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it:
 * - start: kickoff formation under the title screen.
 * - play: mid-match action, ball in play, score and clock showing.
 * - goal: frozen just after a goal, crowd jumping, GOAL! banner up.
 * - end: the final whistle, full-time panel with the final score.
 * Any other name is start.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    // One second only: just enough for the kick-off shape to settle. Five
    // seconds is already long enough for a goal in this game, and the title
    // screen must show a 0–0 kick-off, never a scoreline.
    startMatch(world);
    simulate(world, START_SECONDS, null);
    world.phase = PHASE_TITLE;
    return PHASE_TITLE;
  }
  startMatch(world);
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, null);
    return PHASE_PLAY;
  }
  if (name === 'goal') {
    // A goal shot must show a real goal. Try seeds in order until one scores
    // inside the window, then keep that world's state: the frame is still one
    // deterministic simulation, just from the first seed that finds the net.
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const trial = createWorld(seed);
      startMatch(trial);
      const scored = simulate(trial, GOAL_LIMIT_SECONDS, (_w, events) => (events & EVENT_GOAL) !== 0);
      if (scored) {
        Object.assign(world, trial);
        return PHASE_GOAL;
      }
    }
    // No seed scored (should not happen): fall back to a mid-match frame
    // rather than a GOAL banner over a scoreless game.
    startMatch(world);
    simulate(world, PLAY_SECONDS, null);
    return PHASE_PLAY;
  }
  // The final whistle: play until the clock really runs out. Goal
  // celebrations pause the clock, so a fixed 130 s cap ends the sim with
  // time still on it and a FULL TIME panel over a live game.
  let simulated = 0;
  while (world.phase !== PHASE_FULLTIME && simulated < END_LIMIT_SECONDS) {
    simulate(world, 10, null);
    simulated += 10;
  }
  return PHASE_FULLTIME;
}

export function createShotWorld(seed) {
  return createWorld(seed);
}
