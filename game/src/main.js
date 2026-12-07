// BACKYARD DERBY — Sunday Cup: the shell. Loop, screens, keys, mouse, shots.
// One clear job: own the frame — read input, step the world, draw it, make sound.
import {
  EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_SAVE, EVENT_TACKLE,
  EVENT_WHISTLE, SCREEN_END, SCREEN_PAUSE, SCREEN_PLAY,
  SCREEN_TITLE, STEP, VIEW_H, VIEW_W,
} from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, homeResult, resetWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = params.get('seed') || 'derby-1';
const shotName = params.get('shot');
const status = document.getElementById('status');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
let screen = SCREEN_TITLE;
let time = 0;
let accumulator = 0;
let last = performance.now();
let announced = '';

function announce(text) {
  if (text === announced) return;
  announced = text;
  if (status) status.textContent = text;
}

/** Build one frame's input for the controlled player from the keys and mouse. */
function readKeys() {
  const k = input;
  const x = (k.isDown('d') || k.isDown('arrowright') ? 1 : 0) - (k.isDown('a') || k.isDown('arrowleft') ? 1 : 0);
  const y = (k.isDown('s') || k.isDown('arrowdown') ? 1 : 0) - (k.isDown('w') || k.isDown('arrowup') ? 1 : 0);
  const len = Math.hypot(x, y) || 1;
  const shoot = k.wasPressed(' ');
  const pass = k.wasPressed('x') || k.wasPressed('shift');
  // A click aims the next kick: Space shoots at the clicked spot, X passes to
  // the teammate nearest it. The aim marker stays up for two seconds.
  if (input.mouse.clicked) {
    world.aimPoint = { x: input.mouse.clickX, y: input.mouse.clickY };
    world.aimT = 2;
  }
  const aim = world.aimPoint && world.aimT > 0 ? world.aimPoint : null;
  return {
    x: x / len,
    y: y / len,
    sprint: k.isDown('f'),
    shoot,
    shootAt: shoot && aim ? aim : null,
    pass,
    passAt: pass && aim ? aim : null,
  };
}

function handleEvents(events) {
  if (events & EVENT_KICK) audio.kick();
  if (events & EVENT_PASS) audio.pass();
  if (events & EVENT_TACKLE) audio.tackle();
  if (events & EVENT_SAVE) audio.save();
  if (events & EVENT_WHISTLE) audio.whistle();
  if (events & EVENT_GOAL) {
    audio.cheer();
    const b = world.goalBanner;
    if (b) announce(`Goal! ${b.scorer} scores for ${b.team}. ${world.score.home} - ${world.score.away}.`);
  }
  if (events & EVENT_FULLTIME) {
    audio.fullTime();
    screen = SCREEN_END;
    const r = homeResult(world);
    announce(`Full time. Northgate ${world.score.home}, Southbank ${world.score.away}. ${r === 'win' ? 'Northgate win.' : r === 'lose' ? 'Southbank win.' : 'A draw.'} Press R to play again.`);
  }
}

function startMatch() {
  resetWorld(world);
  screen = SCREEN_PLAY;
  announce('Kick off! Northgate versus Southbank. Move with WASD, shoot with Space, pass with X.');
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;

  if (screen === SCREEN_TITLE) {
    audio.unlock();
    if (input.wasPressed('enter') || input.wasPressed(' ')) {
      audio.unlock();
      startMatch();
    }
    if (input.wasPressed('o')) {
      world.autopilot = !world.autopilot;
      announce(world.autopilot ? 'Autopilot on. Sit back and watch.' : 'Autopilot off.');
    }
    draw(ctx, world, SCREEN_TITLE, time);
  } else if (screen === SCREEN_PLAY) {
    audio.unlock();
    if (input.wasPressed('p')) {
      screen = SCREEN_PAUSE;
      announce('Paused. Press P to resume.');
    } else if (input.wasPressed('o')) {
      world.autopilot = !world.autopilot;
      announce(world.autopilot ? 'Autopilot on.' : 'Autopilot off. You have the ball.');
    } else if (input.wasPressed('m')) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    } else if (input.wasPressed('r')) {
      startMatch();
      announce('New match. Kick off!');
    } else {
      const keys = readKeys();
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = stepWorld(world, STEP, keys);
        keys.shoot = false;
        keys.pass = false;
        handleEvents(events);
        if (screen !== SCREEN_PLAY) break;
      }
      draw(ctx, world, SCREEN_PLAY, time);
    }
  } else if (screen === SCREEN_PAUSE) {
    if (input.wasPressed('p') || input.wasPressed('enter')) {
      screen = SCREEN_PLAY;
      announce('Resumed.');
    } else if (input.wasPressed('r')) {
      startMatch();
    } else if (input.wasPressed('m')) {
      audio.toggleMute();
    }
    draw(ctx, world, SCREEN_PAUSE, time);
  } else {
    if (input.wasPressed('r') || input.wasPressed('enter')) {
      startMatch();
    } else if (input.wasPressed('m')) {
      audio.toggleMute();
    }
    draw(ctx, world, SCREEN_END, time);
  }

  input.endFrame();
  requestAnimationFrame(frame);
}

// Deterministic screenshots: stage the scene once, draw one frame, stop.
// The draw time is picked so the title's ENTER prompt is at full brightness.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  draw(ctx, world, screen, 0.5236);
  document.title = `BACKYARD DERBY — shot ${shotName}`;
  window.__shotDone = true;
} else {
  requestAnimationFrame(frame);
}

// Hooks for automated playtests (read-only state, no cheats).
window.__derby = {
  world,
  get screen() { return screen; },
  get autopilot() { return world.autopilot; },
  snapshot() {
    return {
      screen,
      phase: world.phase,
      clock: Math.round(world.clock * 10) / 10,
      score: { ...world.score },
      ball: { x: Math.round(world.ball.x), y: Math.round(world.ball.y), owner: world.ball.owner ? `${world.ball.owner.team} #${world.ball.owner.num}` : null },
      controlled: world.players[world.controlled] ? `${world.players[world.controlled].team} #${world.players[world.controlled].num}` : null,
      stats: JSON.parse(JSON.stringify(world.stats)),
    };
  },
  version: 'derby-1.0',
};
