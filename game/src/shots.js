// BACKYARD DERBY — Sunday Cup: staged screenshot scenes behind ?shot=.
// One clear job: play the real rules forward with the autopilot, so every
// screenshot is a frame a real match actually reaches, deterministically.
import { EVENT_GOAL, GOAL_MOUTH, PHASE_FULLTIME, PITCH, STEP } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';

const START_SECONDS = 0.5; // short: the title sits over the kickoff formation, 0-0
const PLAY_SECONDS = 38;
const GOAL_LIMIT_SECONDS = 180;
const END_LIMIT_SECONDS = 300; // goals pause the clock, so a high-scoring match runs long
const SAMPLE = STEP;

/** Run the autopilot forward, stopping early when `stopWhen` says so. */
function runFor(world, seconds, stopWhen) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, SAMPLE, null);
    if (stopWhen && stopWhen(world, events)) break;
  }
}

/**
 * Force a goal the honest way: put the home No. 9 clean through, 130 px out,
 * and let him shoot at the far post. The keeper may still save it, so the
 * caller retries with a different angle until one goes in.
 */
function scriptedGoalAttempt(world, attempt) {
  resetWorld(world);
  world.autopilot = false;
  const cy = PITCH.y + PITCH.h / 2;
  const shooter = world.players.find((p) => p.team === 'home' && p.num === 9);
  const goalX = PITCH.x + PITCH.w;
  const aimY = cy + (attempt % 2 === 0 ? 1 : -1) * (GOAL_MOUTH / 2 - 20);
  shooter.x = goalX - 150;
  shooter.y = cy + (attempt % 3 - 1) * 46;
  shooter.facing = 0;
  world.ball.owner = shooter;
  world.ball.x = shooter.x + 20;
  world.ball.y = shooter.y;
  world.phase = 'play';
  world.clock = 100;
  for (let i = 0; i < Math.round(3 / SAMPLE); i += 1) {
    const events = stepWorld(world, SAMPLE, {
      x: 0, y: 0, sprint: false, shoot: i === 0, shootAt: { x: goalX, y: aimY }, pass: false, passAt: null,
    });
    if (events & EVENT_GOAL) return true;
    if (world.phase !== 'play') return false;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: a fresh match about to kick off, title up.
 * play: mid-match, the autopilot has played 38 seconds.
 * goal: the moment a goal goes in, banner and confetti on screen.
 * end: the match played to full time.
 */
export function stageShot(name, world) {
  resetWorld(world);
  world.autopilot = true;
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    return { screen: 'play' };
  }
  if (name === 'goal') {
    runFor(world, GOAL_LIMIT_SECONDS, (w, events) => (events & EVENT_GOAL) !== 0);
    if (!world.goalBanner) {
      // No goal in open play yet: try scripted finishes until one beats the keeper.
      for (let attempt = 0; attempt < 6 && !world.goalBanner; attempt += 1) {
        scriptedGoalAttempt(world, attempt);
      }
      world.autopilot = true;
    }
    if (world.goalBanner) runFor(world, 0.7); // let the banner sit on screen
    return { screen: 'play' };
  }
  if (name === 'end') {
    runFor(world, END_LIMIT_SECONDS, (w) => w.phase === PHASE_FULLTIME);
    return { screen: 'end' };
  }
  runFor(world, START_SECONDS);
  return { screen: 'title' };
}

/** A fresh world for screenshots, seeded so the same shot always matches. */
export function shotWorld(seed = 'derby-1') {
  return createWorld(seed);
}
