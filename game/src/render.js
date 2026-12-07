// BACKYARD DERBY — Sunday Cup: everything the player sees.
// One clear job: paint the pitch, the players, the scoreboard and the screens.
import {
  COLORS, GOAL_CELEBRATION, GOAL_DEPTH, GOAL_MOUTH, PHASE_GOAL, PITCH, PLAYER_R,
  SCREEN_END, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, TEAMS, VIEW_H, VIEW_W,
} from './config.js';
import { homeResult } from './world.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;
const MOUTH_TOP = CY - GOAL_MOUTH / 2;
const MOUTH_BOT = CY + GOAL_MOUTH / 2;

/** mm:ss for the match clock. */
export function clockText(clock) {
  const total = Math.max(0, Math.ceil(clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** The stands and the crowd: dots that bounce harder when the crowd roars. */
function drawStands(ctx, world, time) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 56, VIEW_W, 44);
  ctx.fillRect(0, 644, VIEW_W, 76);
  ctx.fillRect(0, PITCH.y, 60, PITCH.h);
  ctx.fillRect(PITCH.x + PITCH.w, PITCH.y, 60, PITCH.h);
  // Stand boards: the league's sponsors, all invented.
  text(ctx, 'SUNDAY CUP', 640, 78, 'bold 15px system-ui, sans-serif', 'rgba(255,255,255,0.35)');
  const excite = world.crowdExcite;
  for (const dot of world.crowd) {
    const bounce = Math.abs(Math.sin(time * 5 + dot.phase)) * excite * 7;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Mown stripes, touchlines, boxes, spots and the centre circle. */
function drawPitch(ctx) {
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchLight : COLORS.pitchDark;
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CX, PITCH.y);
  ctx.lineTo(CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const dir of [1, -1]) {
    const x0 = dir > 0 ? PITCH.x : PITCH.x + PITCH.w;
    const sign = dir > 0 ? 1 : -1;
    ctx.strokeRect(x0, CY - 130, 170 * sign, 260);
    ctx.strokeRect(x0, CY - 70, 70 * sign, 140);
    ctx.beginPath();
    ctx.arc(x0 + 118 * sign, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + 118 * sign, CY, 62, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

/** Goals: white posts and a net drawn as a cross-hatch outside each goal line. */
function drawGoals(ctx) {
  for (const dir of [1, -1]) {
    const gx = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
    const nx = dir > 0 ? gx : gx - GOAL_DEPTH;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(nx, gx), MOUTH_TOP, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = MOUTH_TOP; y <= MOUTH_BOT; y += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(nx, gx), y);
      ctx.lineTo(Math.max(nx, gx), y);
      ctx.stroke();
    }
    for (let x = Math.min(nx, gx); x <= Math.max(nx, gx); x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, MOUTH_TOP);
      ctx.lineTo(x, MOUTH_BOT);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, MOUTH_TOP);
    ctx.lineTo(gx, MOUTH_BOT);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, MOUTH_TOP, 5, 0, Math.PI * 2);
    ctx.arc(gx, MOUTH_BOT, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, world, time) {
  const team = TEAMS[p.team];
  const controlled = world.players[world.controlled] === p;
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 4, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Direction tick.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.facing) * (PLAYER_R + 2), p.y + Math.sin(p.facing) * (PLAYER_R + 2));
    ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_R + 11), p.y + Math.sin(p.facing) * (PLAYER_R + 11));
    ctx.stroke();
    // Stamina bar.
    const bw = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - bw / 2, p.y - PLAYER_R - 13, bw, 5);
    ctx.fillStyle = p.stamina > 30 ? '#7dffa8' : '#ffc857';
    ctx.fillRect(p.x - bw / 2, p.y - PLAYER_R - 13, bw * (p.stamina / 100), 5);
  }
  // Shirt: keepers wear yellow so they read at a glance.
  const shirt = p.role === 'GK' ? '#ffd23f' : team.color;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(p.num), p.x, p.y + 0.5, 'bold 11px system-ui, sans-serif', p.role === 'GK' ? '#3a2f00' : '#ffffff');
}

function drawBall(ctx, ball, time) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spinning patches so the ball reads at speed.
  ctx.fillStyle = '#1c1c1c';
  const a = ball.spin;
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(a) * 3.5, ball.y + Math.sin(a) * 3.5, 2.2, 0, Math.PI * 2);
  ctx.arc(ball.x + Math.cos(a + 2.1) * 3.5, ball.y + Math.sin(a + 2.1) * 3.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

/** The aim marker: where the next click-pass or click-shot will go. */
function drawAim(ctx, world) {
  if (!world.aimPoint || world.aimT <= 0) return;
  const carrier = world.ball.owner;
  if (!carrier) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(carrier.x, carrier.y);
  ctx.lineTo(world.aimPoint.x, world.aimPoint.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(world.aimPoint.x, world.aimPoint.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(world.aimPoint.x - 14, world.aimPoint.y);
  ctx.lineTo(world.aimPoint.x + 14, world.aimPoint.y);
  ctx.moveTo(world.aimPoint.x, world.aimPoint.y - 14);
  ctx.lineTo(world.aimPoint.x, world.aimPoint.y + 14);
  ctx.stroke();
}

/** Confetti pieces from a goal celebration. */
function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.6);
  }
}

/** The scoreboard bar: names, score, clock — big enough to read when shrunk. */
function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#04140a';
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillRect(0, 52, VIEW_W, 4);
  text(ctx, 'BACKYARD DERBY', 84, 29, 'bold 20px system-ui, sans-serif', COLORS.hudDim, 'left');
  // Home side.
  ctx.fillStyle = TEAMS.home.color;
  roundRect(ctx, 300, 10, 30, 36, 6);
  ctx.fill();
  text(ctx, 'NOR', 315, 29, 'bold 15px system-ui, sans-serif', '#ffffff');
  text(ctx, TEAMS.home.name, 340, 29, 'bold 26px system-ui, sans-serif', COLORS.hud, 'left');
  text(ctx, `${world.score.home}`, 560, 30, 'bold 36px system-ui, sans-serif', COLORS.hud);
  text(ctx, '—', 600, 30, 'bold 30px system-ui, sans-serif', COLORS.hudDim);
  text(ctx, `${world.score.away}`, 640, 30, 'bold 36px system-ui, sans-serif', COLORS.hud);
  text(ctx, TEAMS.away.name, 668, 29, 'bold 26px system-ui, sans-serif', COLORS.hud, 'left');
  ctx.fillStyle = TEAMS.away.color;
  roundRect(ctx, 862, 10, 30, 36, 6);
  ctx.fill();
  text(ctx, 'SOU', 877, 29, 'bold 15px system-ui, sans-serif', '#ffffff');
  // Clock in its own chip.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, 940, 8, 110, 40, 8);
  ctx.fill();
  text(ctx, clockText(world.clock), 995, 29, 'bold 26px system-ui, sans-serif', world.clock <= 10 ? '#ff6b6b' : COLORS.hud);
  text(ctx, world.autopilot ? 'AUTOPILOT' : 'SUNDAY CUP', 1120, 29, 'bold 15px system-ui, sans-serif', world.autopilot ? COLORS.amber : COLORS.hudDim, 'left');
}

/** The hint strip under the pitch. */
function drawHints(ctx) {
  text(
    ctx,
    'WASD / arrows move   ·   SPACE shoot   ·   X pass   ·   F sprint   ·   Click to aim   ·   O autopilot   ·   P pause   ·   R restart   ·   M mute',
    640, 712, '15px system-ui, sans-serif', COLORS.hudDim,
  );
}

/** The GOAL banner over a celebration. */
function drawGoalBanner(ctx, world) {
  const b = world.goalBanner;
  if (!b) return;
  const team = TEAMS[b.team];
  const pop = Math.min(1, (GOAL_CELEBRATION - world.phaseT) * 4);
  ctx.save();
  ctx.globalAlpha = Math.min(1, pop + 0.2);
  ctx.fillStyle = 'rgba(4,20,10,0.55)';
  ctx.fillRect(0, 220, VIEW_W, 190);
  ctx.fillStyle = team.color;
  ctx.fillRect(0, 220, VIEW_W, 6);
  ctx.fillRect(0, 404, VIEW_W, 6);
  const scale = 0.7 + 0.3 * pop;
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  text(ctx, 'GOAL!', 0, 0, 'bold 96px system-ui, sans-serif', '#ffffff');
  ctx.restore();
  text(ctx, `${b.scorer}  ·  ${team.full}`, 640, 362, 'bold 26px system-ui, sans-serif', COLORS.amber);
  text(ctx, `${TEAMS.home.short} ${world.score.home} — ${world.score.away} ${TEAMS.away.short}`, 640, 394, 'bold 22px system-ui, sans-serif', COLORS.hud);
}

/** Title screen: the fixture, the teams, the controls. */
function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 14, 8, 0.72)';
  ctx.fillRect(0, 56, VIEW_W, 664);
  text(ctx, 'BACKYARD DERBY', 640, 190, 'bold 88px system-ui, sans-serif', '#ffffff');
  text(ctx, '★  SUNDAY CUP  ·  5-A-SIDE  ·  2 MINUTES  ★', 640, 252, 'bold 22px system-ui, sans-serif', COLORS.amber);
  // The fixture.
  ctx.fillStyle = TEAMS.home.color;
  roundRect(ctx, 300, 300, 220, 64, 10);
  ctx.fill();
  text(ctx, 'NORTHGATE', 410, 332, 'bold 26px system-ui, sans-serif', '#ffffff');
  text(ctx, 'vs', 640, 332, 'bold 30px system-ui, sans-serif', COLORS.hud);
  ctx.fillStyle = TEAMS.away.color;
  roundRect(ctx, 760, 300, 220, 64, 10);
  ctx.fill();
  text(ctx, 'SOUTHBANK', 870, 332, 'bold 26px system-ui, sans-serif', '#ffffff');
  const pulse = 0.65 + 0.35 * Math.sin(2.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER to kick off', 640, 430, 'bold 30px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD move  ·  SPACE shoot  ·  X pass  ·  F sprint  ·  Click to aim a pass or shot', 640, 480, '18px system-ui, sans-serif', COLORS.hud);
  text(ctx, 'O autopilot plays for you  ·  P pause  ·  R restart  ·  M mute', 640, 510, '18px system-ui, sans-serif', COLORS.hud);
  text(ctx, 'You control the ringed player — it switches to whoever is nearest the ball.', 640, 556, '16px system-ui, sans-serif', COLORS.hudDim);
}

/** Full-time screen: the result, the score, the match stats. */
function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(3, 14, 8, 0.78)';
  ctx.fillRect(0, 56, VIEW_W, 664);
  const result = homeResult(world);
  const title = result === 'win' ? 'NORTHGATE WIN!' : result === 'lose' ? 'SOUTHBANK WIN!' : 'IT ENDS LEVEL!';
  const titleColor = result === 'draw' ? COLORS.amber : '#ffffff';
  text(ctx, 'FULL TIME', 640, 170, 'bold 40px system-ui, sans-serif', COLORS.amber);
  text(ctx, title, 640, 240, 'bold 64px system-ui, sans-serif', titleColor);
  text(ctx, `${TEAMS.home.name}  ${world.score.home}  —  ${world.score.away}  ${TEAMS.away.name}`, 640, 320, 'bold 44px system-ui, sans-serif', COLORS.hud);
  const s = world.stats;
  const possTotal = Math.max(1, s.possession.home + s.possession.away);
  const possHome = Math.round((s.possession.home / possTotal) * 100);
  text(ctx, `Shots   NOR ${s.shots.home}  ·  SOU ${s.shots.away}`, 640, 400, '20px system-ui, sans-serif', COLORS.hud);
  text(ctx, `Saves   NOR ${s.saves.home}  ·  SOU ${s.saves.away}      Possession   NOR ${possHome}%  ·  SOU ${100 - possHome}%`, 640, 434, '20px system-ui, sans-serif', COLORS.hud);
  const pulse = 0.65 + 0.35 * Math.sin(2.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R to play again', 640, 500, 'bold 26px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
}

/** One frame: the whole match, then the screen on top of it. */
export function draw(ctx, world, screen, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  if (world.shake > 0.02) {
    const mag = world.shake * 7;
    ctx.translate(Math.sin(time * 61) * mag, Math.cos(time * 53) * mag);
  }
  drawStands(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players sorted by y so lower ones overlap upper ones, like depth.
  const sorted = world.players.slice().sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, world, time);
  drawBall(ctx, world.ball, time);
  drawAim(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();
  drawScoreboard(ctx, world);
  if (world.phase === PHASE_GOAL) drawGoalBanner(ctx, world);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (screen === SCREEN_END) drawEnd(ctx, world);
  else if (screen === SCREEN_PAUSE) {
    ctx.fillStyle = 'rgba(3, 14, 8, 0.6)';
    ctx.fillRect(0, 56, VIEW_W, 664);
    text(ctx, 'PAUSED', 640, 340, 'bold 64px system-ui, sans-serif', '#ffffff');
    text(ctx, 'Press P to resume  ·  R to restart', 640, 400, '22px system-ui, sans-serif', COLORS.hud);
  }
  if (screen === SCREEN_PLAY) drawHints(ctx);
}
