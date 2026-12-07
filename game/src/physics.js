// BACKYARD DERBY — Sunday Cup: movement and collisions.
// One clear job: move bodies, bounce the ball, keep everyone on the pitch.
import { BALL, BALL_R, GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_R } from './config.js';
import { clamp, dist } from './random.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;
const MOUTH_TOP = CY - GOAL_MOUTH / 2;
const MOUTH_BOT = CY + GOAL_MOUTH / 2;

/** True when (x, y) is inside the goal mouth vertically. */
export function inMouth(y) {
  return y > MOUTH_TOP && y < MOUTH_BOT;
}

/** The four goal posts, as circles the ball bounces off. */
export function goalPosts() {
  return [
    { x: PITCH.x, y: MOUTH_TOP },
    { x: PITCH.x, y: MOUTH_BOT },
    { x: PITCH.x + PITCH.w, y: MOUTH_TOP },
    { x: PITCH.x + PITCH.w, y: MOUTH_BOT },
  ];
}

/**
 * Accelerate a player toward an input direction, with friction when idle.
 * `dir` is {x, y} (may be zero length); `maxSpeed` already includes sprint.
 */
export function movePlayer(p, dir, dt, maxSpeed) {
  const len = Math.hypot(dir.x, dir.y);
  if (len > 0.01) {
    p.vx += (dir.x / len) * 1900 * dt;
    p.vy += (dir.y / len) * 1900 * dt;
    p.facing = Math.atan2(dir.y, dir.x);
  } else {
    // No input: the player brakes hard, so stopping feels crisp.
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > maxSpeed) {
    p.vx = (p.vx / speed) * maxSpeed;
    p.vy = (p.vy / speed) * maxSpeed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Players stay inside the pitch (goalkeepers may step into their own net mouth).
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

/** Push two overlapping players apart so the pack never stacks into one dot. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER_R * 2 - 2;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
  }
}

/**
 * Step the free ball: roll with friction, bounce off touchlines and posts.
 * Returns 'left-goal' | 'right-goal' when the ball fully crosses a goal line
 * inside the mouth, otherwise null. The ball never leaves the pitch except
 * through a goal mouth, so play keeps flowing like a Sunday-league kickabout.
 */
export function moveBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Goal detection first: fully over the line, inside the mouth.
  if (ball.x < PITCH.x - BALL_R && inMouth(ball.y)) return 'left-goal';
  if (ball.x > PITCH.x + PITCH.w + BALL_R && inMouth(ball.y)) return 'right-goal';

  // Touchlines (top/bottom): always bounce.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.82;
  } else if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.82;
  }
  // Goal lines: bounce unless the ball is inside the mouth, where it is free
  // to cross the line and score (the check above catches it once fully over).
  if (ball.x < PITCH.x + BALL_R && !inMouth(ball.y)) {
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.82;
  } else if (ball.x > PITCH.x + PITCH.w - BALL_R && !inMouth(ball.y)) {
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.82;
  }

  // The posts are hard: a ball hitting one pings off with most of its speed.
  for (const post of goalPosts()) {
    const d = dist(ball.x, ball.y, post.x, post.y);
    const min = BALL_R + 5;
    if (d < min && d > 0.01) {
      const nx = (ball.x - post.x) / d;
      const ny = (ball.y - post.y) / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.9;
        ball.vy *= 0.9;
      }
    }
  }
  return null;
}

/** Launch the ball from (x, y) toward (tx, ty) at the given speed. */
export function launchBall(ball, x, y, tx, ty, speed) {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    ball.vx = speed;
    ball.vy = 0;
  } else {
    ball.vx = (dx / d) * speed;
    ball.vy = (dy / d) * speed;
  }
  ball.x = x;
  ball.y = y;
  ball.owner = null;
  ball.spin = 0;
}
