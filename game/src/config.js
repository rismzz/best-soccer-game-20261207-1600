// BACKYARD DERBY — Sunday Cup: shared constants for the whole game.
// One clear job: every number and label the other modules agree on lives here.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const MATCH_TIME = 120; // seconds on the match clock (2-minute Sunday-league match)
export const GOAL_CELEBRATION = 2.6; // seconds the GOAL banner stays up
export const KICKOFF_PAUSE = 1.0; // seconds between kickoff whistle and play

// The pitch fills the screen so the whole match is readable at a glance:
// scoreboard bar on top, crowd stands around the touchlines.
export const PITCH = { x: 60, y: 100, w: 1160, h: 540 };
export const GOAL_MOUTH = 150; // goal-mouth height, centred on the pitch
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line
export const PLAYER_R = 13;
export const BALL_R = 7;

// Screens the game moves between.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_END = 'end';

// Phases inside a match.
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

// The two Sunday-league sides. Home (blue) attacks right, away (red) attacks left.
export const TEAMS = {
  home: {
    id: 'home',
    name: 'NORTHGATE',
    short: 'NOR',
    full: 'Northgate Rovers',
    color: '#2f7de1',
    dark: '#174a8f',
    kit: '#eaf3ff',
    attackDir: 1,
  },
  away: {
    id: 'away',
    name: 'SOUTHBANK',
    short: 'SOU',
    full: 'Southbank Athletic',
    color: '#e14b4b',
    dark: '#8f1f1f',
    kit: '#fff0f0',
    attackDir: -1,
  },
};

// Player tuning: quick feet, but a sprint costs stamina.
export const PLAYER = {
  accel: 1900,
  maxSpeed: 235,
  sprintMult: 1.32,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 13, // stamina per second otherwise
  controlRadius: 26, // how close the ball must be to trap it (plus the ball's own radius)
  dribbleOffset: 20, // ball sits this far ahead of its owner
  tackleRange: 30, // past the 24 px the separation push keeps players apart
  tackleCooldown: 0.9,
  shieldTime: 0.6, // a new owner cannot be tackled this long
  kickCooldown: 0.25,
};

// Ball tuning: rolls with friction, bounces off posts and touchlines.
export const BALL = {
  friction: 0.55, // velocity retained per second (exponential damping)
  maxSpeed: 780,
  passSpeed: 430,
  shootSpeed: 720, // fast enough to beat a keeper's trap from shooting range
  minTrapSpeed: 520, // a free ball faster than this cannot be trapped, only blocked
  stopSpeed: 12,
};

// Events the world reports to the shell (bit flags).
export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_PASS = 2;
export const EVENT_GOAL = 4;
export const EVENT_SAVE = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_FULLTIME = 32;
export const EVENT_TACKLE = 64;

export const COLORS = {
  bg: '#0a1f14',
  stand: '#12291c',
  pitchLight: '#3da35d',
  pitchDark: '#359451',
  line: 'rgba(255,255,255,0.85)',
  hud: '#f2f7f2',
  hudDim: '#a9c4ae',
  amber: '#ffc857',
  panel: 'rgba(4, 20, 10, 0.86)',
  panelEdge: '#2a5a3c',
  white: '#ffffff',
  black: '#0b0b0b',
};
