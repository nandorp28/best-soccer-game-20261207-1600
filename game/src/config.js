// config.js — every constant that defines Lantern League: canvas, pitch,
// teams, tactics, difficulties, clock and scoring. One place, no magic numbers
// scattered through the game.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch is drawn in logical units (105 x 68, a real pitch's proportions)
// and mapped onto the screen rect below.
export const PITCH_UNITS_W = 105;
export const PITCH_UNITS_H = 68;
export const PITCH_SCREEN = { x: 16, y: 64, w: 864, h: 600 };

// Side panel (the dense HUD) and top bar share the rest of the canvas.
export const PANEL = { x: 896, y: 64, w: 368, h: 720 };
export const TOPBAR = { x: 0, y: 0, w: 1280, h: 56 };

export const GOAL_MOUTH_HALF = 6; // goal mouth is 12 units wide, centred
export const GOAL_DEPTH = 3;
export const CROSSBAR_Z = 2.6;
export const PENALTY_BOX = { depth: 16.5, halfWidth: 20 };
export const SIX_YARD_BOX = { depth: 5.5, halfWidth: 9 };
export const CENTRE_CIRCLE_R = 9.15;

// Three glowing lantern rings hang over the pitch. Threading a pass through
// one charges a Lantern Charge (max 3); a charged shot bends and rises.
export const LANTERN_RINGS = [
  { x: 32, y: 18, r: 4.5, name: 'Fishmonger Ring' },
  { x: 52.5, y: 50, r: 4.5, name: 'Spice Ring' },
  { x: 73, y: 18, r: 4.5, name: 'Tea Ring' },
];

export const TEAMS = [
  {
    id: 0, name: 'Ember Eels', short: 'EEL', home: 'Harbour Quay',
    shirt: '#f59e0b', shirtDark: '#b45309', shorts: '#1f2937',
    socks: '#fbbf24', skin: '#f2c89b', attackDir: +1,
    players: [
      { name: 'Budi', role: 'GK', num: 1 },
      { name: 'Sari', role: 'DF', num: 2 },
      { name: 'Agus', role: 'DF', num: 3 },
      { name: 'Dewi', role: 'MF', num: 4 },
      { name: 'Raka', role: 'FW', num: 9 },
    ],
  },
  {
    id: 1, name: 'Tide Herons', short: 'HER', home: 'North Pier',
    shirt: '#2dd4bf', shirtDark: '#0f766e', shorts: '#0f172a',
    socks: '#5eead4', skin: '#e8b98a', attackDir: -1,
    players: [
      { name: 'Kris', role: 'GK', num: 1 },
      { name: 'Maya', role: 'DF', num: 2 },
      { name: 'Joko', role: 'DF', num: 3 },
      { name: 'Lina', role: 'MF', num: 4 },
      { name: 'Tono', role: 'FW', num: 9 },
    ],
  },
];

// Match clock: one match minute every 2 real seconds, so 90 minutes = 3 minutes.
export const SECONDS_PER_MATCH_MINUTE = 2;
export const HALF_MINUTES = 45;
export const EXTRA_TIME_MINUTES = 10;

// Player pace in pitch units per second.
export const PACE = { walk: 6.5, run: 10.5, sprint: 14.5, tired: 7.5 };
export const PLAYER_R = 1.15;
export const BALL_R = 0.65;

// Stamina: 0..100. Sprint drains, jogging restores; under 30 a player is TIRED.
export const STAMINA = { drainSprint: 13, drainPress: 9, recover: 7, tiredBelow: 30 };
export const MAX_LANTERN_CHARGE = 3;
