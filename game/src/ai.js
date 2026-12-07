// BACKYARD DERBY — Sunday Cup: the brains of every player.
// One clear job: decide what a player does — chase, hold shape, dribble, pass, shoot.
import { BALL, GOAL_MOUTH, PITCH, TEAMS } from './config.js';
import { clamp, dist } from './random.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

/** The point a team shoots at: the middle of the goal it attacks. */
export function attackGoal(teamId) {
  const team = TEAMS[teamId];
  return team.attackDir > 0
    ? { x: PITCH.x + PITCH.w, y: CY }
    : { x: PITCH.x, y: CY };
}

/** The point a team defends. */
export function defendGoal(teamId) {
  const team = TEAMS[teamId];
  return team.attackDir > 0
    ? { x: PITCH.x, y: CY }
    : { x: PITCH.x + PITCH.w, y: CY };
}

/** Distance from a player to the goal it attacks. */
export function distToGoal(p, teamId) {
  const g = attackGoal(teamId);
  return dist(p.x, p.y, g.x, g.y);
}

/** The nearest opponent to a player, and how far away it is. */
export function nearestOpponent(p, players) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { player: best, dist: bestD };
}

/** The most open teammate to pass to: farthest from its nearest opponent. */
export function bestPassTarget(p, players) {
  let best = null;
  let bestScore = -Infinity;
  for (const q of players) {
    if (q.team !== p.team || q === p || q.role === 'GK') continue;
    const opp = nearestOpponent(q, players);
    const forward = (q.x - p.x) * TEAMS[p.team].attackDir; // upfield is good
    const score = opp.dist + forward * 0.6 - dist(p.x, p.y, q.x, q.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

/**
 * Decide what a ball carrier does this step. Returns an input in the same
 * shape the human's keys produce: {x, y, sprint, shoot, shootAt, pass, passAt}.
 * Shoot when close with a lane, pass when pressed, otherwise dribble upfield.
 */
export function carrierDecision(p, world, rng) {
  const players = world.players;
  const goal = attackGoal(p.team);
  const goalDist = dist(p.x, p.y, goal.x, goal.y);
  const opp = nearestOpponent(p, players);
  const pressed = opp.dist < 70;
  // Aim at the far post from the carrier: keepers hate a shot across them.
  const aimY = CY + (p.y < CY ? 1 : -1) * (GOAL_MOUTH / 2 - 18);
  const aim = { x: goal.x, y: aimY };
  const out = { x: 0, y: 0, sprint: false, shoot: false, shootAt: null, pass: false, passAt: null };

  // A shot needs a lane: a defender standing on the line blocks it, so the
  // carrier dribbles or passes instead — except from very close, where any
  // shot is worth taking. A shooter also waits a beat between attempts.
  const laneBlocked = players.some((q) => {
    if (q.team === p.team) return false;
    const dx = aim.x - p.x;
    const dy = aim.y - p.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : clamp(((q.x - p.x) * dx + (q.y - p.y) * dy) / len2, 0, 1);
    return dist(q.x, q.y, p.x + dx * t, p.y + dy * t) < 45;
  });
  const canShoot = p.shootCooldown <= 0 && ((goalDist < 240 && !laneBlocked) || goalDist < 140);
  if (canShoot) {
    out.shoot = true;
    out.shootAt = aim;
    return out;
  }
  if (pressed && p.passCooldown <= 0 && rng() < 0.75) {
    const target = bestPassTarget(p, players);
    if (target) {
      out.pass = true;
      out.passAt = { x: target.x, y: target.y };
      return out;
    }
  }
  // Dribble: upfield, steering around the nearest opponent, with a little weave.
  const weave = Math.sin(world.time * 2.1 + p.num * 1.7) * 0.45;
  const dir = TEAMS[p.team].attackDir;
  const tx = goal.x;
  const ty = clamp(p.y + weave * 60 + (opp.player ? (p.y < opp.player.y ? -26 : 26) : 0), PITCH.y + 30, PITCH.y + PITCH.h - 30);
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  out.x = dx / len;
  out.y = dy / len;
  out.sprint = goalDist > 380 && p.stamina > 30;
  return out;
}

/**
 * Where a player without the ball should stand: its formation spot, shifted
 * toward the ball, or chasing the ball when it is the closest of its team.
 * Returns a target point {x, y}.
 */
export function offBallTarget(p, world) {
  const ball = world.ball;
  const team = TEAMS[p.team];
  const home = p.home;
  if (p.role === 'GK') {
    // The keeper reads the game, not the future: he tracks the ball's height
    // while it is carried, freezes for a beat when a shot is hit (he cannot
    // know where it is going until it is), then dives at the ball's height.
    // A well-placed far-post shot beats the dive; a central one does not.
    const own = defendGoal(p.team);
    const out = team.attackDir > 0 ? 34 : -34;
    const ball = world.ball;
    const shotSpeed = Math.hypot(ball.vx, ball.vy);
    const incoming = !ball.owner && shotSpeed > 520 && Math.sign(ball.vx) === -team.attackDir;
    if (incoming) {
      if (p.reactUntil === 0) p.reactUntil = world.time + 0.18;
      if (world.time < p.reactUntil) return { x: p.x, y: p.y };
      return { x: own.x + out, y: clamp(ball.y, CY - 62, CY + 62) };
    }
    p.reactUntil = 0;
    const t = clamp((ball.y - CY) / (PITCH.h / 2), -1, 1);
    return { x: own.x + out, y: CY + t * 58 };
  }
  // Who on this team is closest to the ball?
  let closest = null;
  let second = null;
  let closestD = Infinity;
  let secondD = Infinity;
  for (const q of world.players) {
    if (q.team !== p.team || q.role === 'GK') continue;
    const d = dist(q.x, q.y, ball.x, ball.y);
    if (d < closestD) {
      secondD = closestD;
      second = closest;
      closestD = d;
      closest = q;
    } else if (d < secondD) {
      secondD = d;
      second = q;
    }
  }
  const ballOwnedByUs = ball.owner && ball.owner.team === p.team;
  if ((closest === p || second === p) && !ballOwnedByUs) {
    // Press the ball: the closest runs at the carrier, the second cuts off
    // the lane to goal so the carrier cannot just shoot through the gap.
    const carrier = ball.owner;
    if (carrier) {
      if (closest === p) return { x: carrier.x, y: carrier.y };
      const g = attackGoal(carrier.team);
      return {
        x: carrier.x + (g.x - carrier.x) * 0.14,
        y: carrier.y + (g.y - carrier.y) * 0.14,
      };
    }
    return { x: ball.x, y: ball.y };
  }
  if (ballOwnedByUs && ball.owner !== p) {
    // Support the carrier: push upfield into space, wide of the ball.
    const dir = team.attackDir;
    const lane = p.home.y < CY ? -1 : 1;
    return {
      x: clamp(ball.x + dir * 190, PITCH.x + 40, PITCH.x + PITCH.w - 40),
      y: clamp(ball.y + lane * 130, PITCH.y + 30, PITCH.y + PITCH.h - 30),
    };
  }
  // Hold shape: formation spot pulled a third of the way toward the ball.
  return {
    x: home.x + (ball.x - home.x) * 0.32,
    y: home.y + (ball.y - home.y) * 0.32,
  };
}

/**
 * One AI step for a player that is not human-controlled. Returns an input in
 * the human shape {x, y, sprint, shoot, shootAt, pass, passAt}.
 */
export function aiInput(p, world, rng) {
  if (world.ball.owner === p) return carrierDecision(p, world, rng);
  const target = offBallTarget(p, world);
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { x: 0, y: 0, sprint: false, shoot: false, shootAt: null, pass: false, passAt: null };
  const chase = world.ball.owner && world.ball.owner.team !== p.team && p.role !== 'GK';
  const diving = p.role === 'GK' && p.reactUntil > 0 && world.time >= p.reactUntil;
  return {
    x: dx / d,
    y: dy / d,
    sprint: (chase && d > 130 && p.stamina > 25) || diving,
    shoot: false,
    shootAt: null,
    pass: false,
    passAt: null,
  };
}

/**
 * The autopilot: what the human's player does when the demo plays itself.
 * Same brains as the AI carrier, chasing the ball when it does not have it.
 */
export function autopilotInput(world) {
  const p = world.players[world.controlled];
  if (!p) return { x: 0, y: 0, sprint: false, shoot: false, shootAt: null, pass: false, passAt: null };
  if (world.ball.owner === p) return carrierDecision(p, world, world.rng);
  const target = offBallTarget(p, world);
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { x: 0, y: 0, sprint: false, shoot: false, shootAt: null, pass: false, passAt: null };
  return {
    x: dx / d,
    y: dy / d,
    sprint: d > 130 && p.stamina > 25,
    shoot: false,
    shootAt: null,
    pass: false,
    passAt: null,
  };
}
