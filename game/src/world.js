// BACKYARD DERBY — Sunday Cup: the world and its rules. Pure logic, no DOM.
// One clear job: own the state (players, ball, score, clock) and step it forward.
import {
  BALL, BALL_R, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_NONE, EVENT_PASS,
  EVENT_SAVE, EVENT_TACKLE, EVENT_WHISTLE, GOAL_CELEBRATION, GOAL_MOUTH,
  KICKOFF_PAUSE, MATCH_TIME, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF,
  PHASE_PLAY, PITCH, PLAYER, PLAYER_R, TEAMS,
} from './config.js';
import { clamp, dist, intRange, range, rngFromSeed } from './random.js';
import { aiInput, attackGoal, autopilotInput, bestPassTarget, distToGoal } from './ai.js';
import { launchBall, moveBall, movePlayer, separatePlayers } from './physics.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

// Sunday-league squads: a keeper, two defenders, two forwards each.
const SQUADS = {
  home: [
    { role: 'GK', num: 1, name: 'B. Osei' },
    { role: 'DEF', num: 4, name: 'T. Marsh' },
    { role: 'DEF', num: 5, name: 'D. Kaur' },
    { role: 'FWD', num: 9, name: 'J. Park' },
    { role: 'FWD', num: 11, name: 'S. Adeyemi' },
  ],
  away: [
    { role: 'GK', num: 1, name: 'L. Fontaine' },
    { role: 'DEF', num: 2, name: 'R. Novak' },
    { role: 'DEF', num: 6, name: 'C. Byrne' },
    { role: 'FWD', num: 7, name: 'M. Haddad' },
    { role: 'FWD', num: 10, name: 'A. Silva' },
  ],
};

/** Formation spots for a team (home attacks right, away is mirrored). */
function formationSpots(teamId) {
  const dir = TEAMS[teamId].attackDir;
  const at = (fx, fy) => ({
    x: dir > 0 ? PITCH.x + fx : PITCH.x + PITCH.w - fx,
    y: CY + fy,
  });
  return [
    at(46, 0),
    at(300, -140),
    at(300, 140),
    at(560, -120),
    at(560, 120),
  ];
}

/** One player, fresh, standing on its formation spot. */
function makePlayer(teamId, spec, spot) {
  return {
    team: teamId,
    role: spec.role,
    num: spec.num,
    name: spec.name,
    x: spot.x,
    y: spot.y,
    home: { x: spot.x, y: spot.y },
    vx: 0,
    vy: 0,
    facing: TEAMS[teamId].attackDir > 0 ? 0 : Math.PI,
    stamina: 100,
    kickCooldown: 0,
    shootCooldown: 0, // a shooter needs a beat before trying again
    passCooldown: 0, // a passer needs a beat before laying it off again
    reactUntil: 0, // a keeper's reaction delay after a shot is hit
    tackleCooldown: 0,
    pressTime: 0,
    shieldTime: 0,
  };
}

/** The crowd: seeded dots in the stands, each with its own bounce phase. */
function buildCrowd(rng) {
  const dots = [];
  const colors = ['#f2f2f2', '#ffd166', '#ff8fa3', '#8ecae6', '#b5e48c', '#f4a261', '#e0aaff', '#ffca3a'];
  const strip = (x0, x1, y0, y1, n) => {
    for (let i = 0; i < n; i += 1) {
      dots.push({
        x: range(rng, x0, x1),
        y: range(rng, y0, y1),
        color: colors[intRange(rng, 0, colors.length - 1)],
        phase: range(rng, 0, Math.PI * 2),
        size: range(rng, 3, 5.5),
      });
    }
  };
  strip(PITCH.x, PITCH.x + PITCH.w, 62, 94, 150); // top stand
  strip(PITCH.x, PITCH.x + PITCH.w, 648, 700, 150); // bottom stand
  strip(8, 52, PITCH.y, PITCH.y + PITCH.h, 46); // left stand
  strip(1228, 1272, PITCH.y, PITCH.y + PITCH.h, 46); // right stand
  return dots;
}

/** A fresh match: kickoff, 0-0, the full 2 minutes on the clock. */
export function createWorld(seed = 'derby-1') {
  const rng = rngFromSeed(seed);
  const players = [];
  for (const teamId of ['home', 'away']) {
    const spots = formationSpots(teamId);
    SQUADS[teamId].forEach((spec, i) => players.push(makePlayer(teamId, spec, spots[i])));
  }
  const world = {
    seed,
    rng,
    phase: PHASE_KICKOFF,
    phaseT: 0,
    time: 0,
    clock: MATCH_TIME,
    score: { home: 0, away: 0 },
    ball: { x: CX, y: CY, vx: 0, vy: 0, r: BALL_R, owner: null, spin: 0, lastTouch: 'home' },
    players,
    controlled: 3, // the home No. 9 takes the kickoff
    autopilot: false,
    aimPoint: null,
    aimT: 0,
    goalBanner: null,
    confetti: [],
    crowd: buildCrowd(rng),
    crowdExcite: 0.15,
    shake: 0,
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    },
  };
  resetPositions(world, 'home');
  return world;
}

/**
 * Reset every player to its formation spot and the ball to the centre spot.
 * `kickoffTeam` takes the kickoff: its No. 9 stands behind the ball with it.
 */
export function resetPositions(world, kickoffTeam) {
  for (const teamId of ['home', 'away']) {
    const spots = formationSpots(teamId);
    world.players
      .filter((p) => p.team === teamId)
      .forEach((p, i) => {
        p.x = spots[i].x;
        p.y = spots[i].y;
        p.vx = 0;
        p.vy = 0;
        p.facing = TEAMS[teamId].attackDir > 0 ? 0 : Math.PI;
        p.kickCooldown = 0;
        p.shootCooldown = 0;
        p.passCooldown = 0;
        p.reactUntil = 0;
        p.tackleCooldown = 0;
        p.pressTime = 0;
        p.shieldTime = 0;
      });
  }
  // The kickoff taker is the team's first forward (home's No. 9, away's No. 7).
  const taker = world.players.find((p) => p.team === kickoffTeam && p.role === 'FWD');
  const dir = TEAMS[kickoffTeam].attackDir;
  taker.x = CX - dir * 26;
  taker.y = CY;
  taker.facing = dir > 0 ? 0 : Math.PI;
  world.ball.x = CX;
  world.ball.y = CY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = taker;
  world.ball.lastTouch = kickoffTeam;
  // The human only ever controls a home player: at a home kickoff that is
  // the taker, at an away kickoff the home player nearest the ball.
  if (kickoffTeam === 'home') world.controlled = world.players.indexOf(taker);
  else updateControlled(world);
  world.aimPoint = null;
}

/** Restart the whole match from 0-0 with a fresh clock. */
export function resetWorld(world) {
  world.score = { home: 0, away: 0 };
  world.clock = MATCH_TIME;
  world.time = 0;
  world.phase = PHASE_KICKOFF;
  world.phaseT = 0;
  world.goalBanner = null;
  world.confetti = [];
  world.crowdExcite = 0.15;
  world.shake = 0;
  world.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    saves: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
  };
  resetPositions(world, 'home');
}

/** Burst of confetti from the goal that was just scored in. */
function spawnConfetti(world, scoringTeam) {
  const goal = attackGoal(scoringTeam);
  const colors = ['#ffc857', '#ffffff', TEAMS[scoringTeam].color, '#7dffa8', '#ff8fa3'];
  for (let i = 0; i < 170; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const sp = range(world.rng, 60, 420);
    world.confetti.push({
      x: goal.x + Math.cos(a) * range(world.rng, 0, 60),
      y: CY + Math.sin(a) * range(world.rng, 0, 70),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      color: colors[intRange(world.rng, 0, colors.length - 1)],
      life: range(world.rng, 0.9, 1.8),
      size: range(world.rng, 3, 7),
    });
  }
}

/** A goal: score it, raise the banner, shake the stands, restart at kickoff. */
function onGoal(world, side) {
  // The ball crossed the left line, so the away side scored, and vice versa.
  const scoringTeam = side === 'left-goal' ? 'away' : 'home';
  const scorer = world.ball.lastTouch === scoringTeam && world.ball.owner
    ? world.ball.owner
    : world.players.find((p) => p.team === scoringTeam && p.role === 'FWD');
  world.score[scoringTeam] += 1;
  world.goalBanner = {
    team: scoringTeam,
    scorer: scorer ? scorer.name : TEAMS[scoringTeam].name,
    text: 'GOAL!',
  };
  world.phase = PHASE_GOAL;
  world.phaseT = 0;
  world.crowdExcite = 1;
  world.shake = 1;
  world.ball.vx = 0;
  world.ball.vy = 0;
  spawnConfetti(world, scoringTeam);
  return EVENT_GOAL | EVENT_WHISTLE;
}

/** A player kicks the ball: shoot at a target, or pass to a teammate. */
function doKick(world, p, kind, target) {
  const ball = world.ball;
  if (p.kickCooldown > 0) return EVENT_NONE;
  p.kickCooldown = PLAYER.kickCooldown;
  ball.lastTouch = p.team;
  if (kind === 'shoot') {
    if (p.shootCooldown > 0) return EVENT_NONE;
    p.shootCooldown = 1.6; // one good look per move, not a machine gun
    const goal = attackGoal(p.team);
    const aim = target || { x: goal.x, y: CY + (p.y < CY ? 1 : -1) * (GOAL_MOUTH / 2 - 18) };
    launchBall(ball, p.x + Math.cos(p.facing) * 16, p.y + Math.sin(p.facing) * 16, aim.x, aim.y, BALL.shootSpeed);
    world.stats.shots[p.team] += 1;
    return EVENT_KICK;
  }
  // Pass: to the named spot's nearest teammate, or the most open teammate.
  let receiver = null;
  if (target) {
    let bestD = Infinity;
    for (const q of world.players) {
      if (q.team !== p.team || q === p) continue;
      const d = dist(q.x, q.y, target.x, target.y);
      if (d < bestD) {
        bestD = d;
        receiver = q;
      }
    }
  }
  if (!receiver) receiver = bestPassTarget(p, world.players);
  if (!receiver) return EVENT_NONE;
  const lead = 0.35; // lead the receiver so the ball arrives at their feet
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  launchBall(ball, p.x, p.y, tx, ty, BALL.passSpeed);
  ball.passTarget = receiver;
  p.passCooldown = 0.8; // one lay-off per move, not a pinball
  world.stats.passes[p.team] += 1;
  return EVENT_PASS;
}

/** Try to trap a free ball, or block it. Returns an event flag. */
function tryTrap(world, p) {
  const ball = world.ball;
  if (ball.owner) return EVENT_NONE;
  const d = dist(p.x, p.y, ball.x, ball.y);
  if (d > PLAYER.controlRadius + BALL_R) return EVENT_NONE;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.minTrapSpeed) {
    ball.owner = p;
    ball.vx = 0;
    ball.vy = 0;
    ball.passTarget = null;
    p.shieldTime = PLAYER.shieldTime;
    return EVENT_NONE;
  }
  // Too hot to trap. A keeper parries it upfield to the far wing, clearing
  // the danger instead of dropping it at a striker's feet. The clearance is
  // soft enough to die around midfield, where its own forwards contest it.
  if (p.role === 'GK') {
    const dir = TEAMS[p.team].attackDir;
    const wingY = ball.y < CY ? PITCH.y + 70 : PITCH.y + PITCH.h - 70;
    launchBall(ball, ball.x, ball.y, ball.x + dir * 430, wingY, 260);
    world.stats.saves[p.team] += 1;
    return EVENT_SAVE;
  }
  return EVENT_NONE;
}

/** A defender pressing the carrier for a while wins the ball. */
function tryTackle(world, p, dt) {
  const ball = world.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === p.team) {
    p.pressTime = 0;
    return EVENT_NONE;
  }
  if (carrier.shieldTime > 0 || p.tackleCooldown > 0) {
    p.pressTime = 0;
    return EVENT_NONE;
  }
  const d = dist(p.x, p.y, carrier.x, carrier.y);
  if (d < PLAYER.tackleRange) {
    p.pressTime += dt;
    if (p.pressTime > 0.28) {
      ball.owner = p;
      ball.vx = 0;
      ball.vy = 0;
      p.shieldTime = PLAYER.shieldTime;
      p.pressTime = 0;
      p.tackleCooldown = PLAYER.tackleCooldown;
      return EVENT_TACKLE;
    }
  } else {
    p.pressTime = 0;
  }
  return EVENT_NONE;
}

/** Pick who the human controls: the carrier, else the nearest outfield player. */
function updateControlled(world) {
  const ball = world.ball;
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') {
    world.controlled = world.players.indexOf(ball.owner);
    return;
  }
  const current = world.players[world.controlled];
  const curD = current ? dist(current.x, current.y, ball.x, ball.y) : Infinity;
  let best = current;
  let bestD = curD;
  for (const p of world.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD - 40) {
      bestD = d;
      best = p;
    }
  }
  if (best) world.controlled = world.players.indexOf(best);
}

/**
 * Step the match forward by `dt` seconds. `human` is the controlled player's
 * input {x, y, sprint, shoot, shootAt, pass, passAt} — or null while the
 * autopilot drives. Returns a bitmask of events for the shell to sound.
 */
export function stepWorld(world, dt, human) {
  let events = EVENT_NONE;
  world.shake = Math.max(0, world.shake - dt * 1.4);
  world.crowdExcite = Math.max(0.12, world.crowdExcite - dt * 0.22);
  if (world.aimT > 0) world.aimT -= dt;

  if (world.phase === PHASE_FULLTIME) {
    updateConfetti(world, dt);
    return events;
  }

  if (world.phase === PHASE_GOAL) {
    world.phaseT += dt;
    updateConfetti(world, dt);
    if (world.phaseT >= GOAL_CELEBRATION) {
      const conceded = world.goalBanner.team === 'home' ? 'away' : 'home';
      world.goalBanner = null;
      resetPositions(world, conceded);
      world.phase = PHASE_KICKOFF;
      world.phaseT = 0;
    }
    return events;
  }

  if (world.phase === PHASE_KICKOFF) {
    world.phaseT += dt;
    if (world.phaseT >= KICKOFF_PAUSE) {
      world.phase = PHASE_PLAY;
      world.phaseT = 0;
      events |= EVENT_WHISTLE;
    }
    return events;
  }

  // PHASE_PLAY: the clock runs, the ball moves, players play.
  world.time += dt;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = PHASE_FULLTIME;
    world.phaseT = 0;
    return events | EVENT_FULLTIME | EVENT_WHISTLE;
  }

  const ball = world.ball;
  if (ball.owner) world.stats.possession[ball.owner.team] += dt;

  // Decide every player's input: the human (or autopilot) drives the
  // controlled player, the AI drives the other nine.
  const inputs = world.players.map((p, i) => {
    if (i === world.controlled) {
      if (world.autopilot) return autopilotInput(world);
      return human || { x: 0, y: 0, sprint: false, shoot: false, shootAt: null, pass: false, passAt: null };
    }
    return aiInput(p, world, world.rng);
  });

  // Move everyone, spending and recovering stamina as they run.
  for (let i = 0; i < world.players.length; i += 1) {
    const p = world.players[i];
    const inp = inputs[i];
    const wantSprint = inp.sprint && p.stamina > 1;
    const maxSpeed = PLAYER.maxSpeed * (wantSprint ? PLAYER.sprintMult : 1);
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    movePlayer(p, { x: inp.x, y: inp.y }, dt, maxSpeed);
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    p.shootCooldown = Math.max(0, p.shootCooldown - dt);
    p.passCooldown = Math.max(0, p.passCooldown - dt);
    p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    p.shieldTime = Math.max(0, p.shieldTime - dt);
  }
  // Keep the pack from stacking.
  for (let i = 0; i < world.players.length; i += 1) {
    for (let j = i + 1; j < world.players.length; j += 1) {
      separatePlayers(world.players[i], world.players[j]);
    }
  }

  // The carrier's kicks, and tackles from the other side.
  const carrier = ball.owner;
  if (carrier) {
    const ci = world.players.indexOf(carrier);
    const inp = inputs[ci];
    if (inp.shoot) events |= doKick(world, carrier, 'shoot', inp.shootAt);
    else if (inp.pass) events |= doKick(world, carrier, 'pass', inp.passAt);
    // Dribble: the ball rides just ahead of its owner.
    if (ball.owner === carrier) {
      ball.x = carrier.x + Math.cos(carrier.facing) * PLAYER.dribbleOffset;
      ball.y = carrier.y + Math.sin(carrier.facing) * PLAYER.dribbleOffset;
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
      ball.spin += Math.hypot(carrier.vx, carrier.vy) * dt * 0.02;
    }
  }
  if (ball.owner) {
    for (const p of world.players) events |= tryTackle(world, p, dt);
  }

  // A free ball rolls, bounces, and can be trapped — or scored.
  if (!ball.owner) {
    const goal = moveBall(ball, dt);
    if (goal) return events | onGoal(world, goal);
    for (const p of world.players) {
      events |= tryTrap(world, p);
      if (ball.owner) break;
    }
  }

  updateControlled(world);
  updateConfetti(world, dt);
  return events;
}

/** Confetti falls and fades; dead pieces are dropped. */
function updateConfetti(world, dt) {
  for (const c of world.confetti) {
    c.vy += 300 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.life -= dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0 && c.y < 740);
}

/** How many goals a team has scored — a helper for the tests and the shell. */
export function scoreOf(world, teamId) {
  return world.score[teamId];
}

/** True once the final whistle has gone. */
export function isFullTime(world) {
  return world.phase === PHASE_FULLTIME;
}

/** The match result from the home side's view: 'win' | 'draw' | 'lose'. */
export function homeResult(world) {
  if (world.score.home > world.score.away) return 'win';
  if (world.score.home < world.score.away) return 'lose';
  return 'draw';
}
