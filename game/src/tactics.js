// tactics.js — the three tactics and what they do to a team's shape.
// Press High squeezes up the pitch and hunts the ball; Balanced holds the
// middle; Park the Bus drops deep and narrow. The player switches with T
// (or by clicking the tactic in the side panel) and the shape shift is
// visible in the lineup and on the pitch.

export const TACTICS = {
  press: {
    id: 'press',
    name: 'Press High',
    blurb: 'Hunt in packs, win it high, sprint to burn',
    lineShift: 14, // how far up the pitch the defensive line sits
    width: 1.0, // how wide the shape spreads
    pressRadius: 16, // second man joins the press inside this range
    attackBias: 0.75, // midfielders push on
    staminaCost: 1.6,
  },
  balanced: {
    id: 'balanced',
    name: 'Balanced',
    blurb: 'Hold the middle, pick the moment',
    lineShift: 6,
    width: 0.85,
    pressRadius: 9,
    attackBias: 0.45,
    staminaCost: 1.0,
  },
  park: {
    id: 'park',
    name: 'Park the Bus',
    blurb: 'Two banks of four, hit them on the break',
    lineShift: -6,
    width: 0.6,
    pressRadius: 5,
    attackBias: 0.15,
    staminaCost: 0.7,
  },
};

export const TACTIC_ORDER = ['press', 'balanced', 'park'];

export function tacticById(id) {
  return TACTICS[id] || TACTICS.balanced;
}

export function nextTactic(id) {
  const i = TACTIC_ORDER.indexOf(id);
  return TACTIC_ORDER[(i + 1) % TACTIC_ORDER.length];
}

// Where a player should stand when their team does NOT have the ball:
// their home spot, shifted up or down the pitch by the tactic and pulled
// toward the ball's lane. attackDir is +1 for the team attacking right.
export function defensiveSpot(player, tactic, ballX, ballY, attackDir) {
  const shift = tactic.lineShift * attackDir;
  const x = player.homeX + shift + (ballX - player.homeX) * 0.12;
  const y = player.homeY + (ballY - player.homeY) * 0.22 * tactic.width;
  return { x, y };
}

// Where a player should stand when their team HAS the ball: push on,
// spread wide, offer a lane. Forwards make runs in behind.
export function attackingSpot(player, tactic, ballX, ballY, attackDir) {
  const push = tactic.attackBias * 16 * attackDir;
  let x = player.homeX + push + (ballX - player.homeX) * 0.3;
  let y = player.homeY + (ballY - player.homeY) * 0.35;
  if (player.role === 'FW') {
    // The striker bends a run toward the far post when the ball is wide.
    x += 10 * attackDir;
    y += (ballY < 34 ? -6 : 6);
  }
  if (player.role === 'MF') y += (player.homeY < 34 ? -8 : 8) * tactic.width;
  return { x, y };
}

// Should a second defender join the press on the ball carrier?
export function shouldPressSecondMan(tactic, distToBall) {
  return distToBall < tactic.pressRadius;
}
