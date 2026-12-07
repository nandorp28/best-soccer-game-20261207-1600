// pitch.js — the pitch itself: its geometry in logical units, the screen
// mapping, the marked areas (boxes, spot, circle), the goals and the lantern
// rings. Everything that answers "where on the pitch is that?" lives here.

import {
  PITCH_UNITS_W, PITCH_UNITS_H, PITCH_SCREEN, GOAL_MOUTH_HALF,
  PENALTY_BOX, SIX_YARD_BOX, CENTRE_CIRCLE_R, LANTERN_RINGS,
} from './config.js';

export const pitch = {
  w: PITCH_UNITS_W,
  h: PITCH_UNITS_H,
  cx: PITCH_UNITS_W / 2,
  cy: PITCH_UNITS_H / 2,
};

// Logical pitch units -> screen pixels.
export function toScreen(x, y) {
  const sx = PITCH_SCREEN.x + (x / PITCH_UNITS_W) * PITCH_SCREEN.w;
  const sy = PITCH_SCREEN.y + (y / PITCH_UNITS_H) * PITCH_SCREEN.h;
  return { x: sx, y: sy };
}

// Screen pixels -> logical pitch units (for mouse aim).
export function toPitch(sx, sy) {
  const x = ((sx - PITCH_SCREEN.x) / PITCH_SCREEN.w) * PITCH_UNITS_W;
  const y = ((sy - PITCH_SCREEN.y) / PITCH_SCREEN.h) * PITCH_UNITS_H;
  return { x, y };
}

export function scaleX() {
  return PITCH_SCREEN.w / PITCH_UNITS_W;
}
export function scaleY() {
  return PITCH_SCREEN.h / PITCH_UNITS_H;
}

// Goal mouths: team 0 defends the left goal (x = 0), team 1 the right (x = 105).
export function goalLineX(teamId) {
  return teamId === 0 ? 0 : PITCH_UNITS_W;
}

export function attackGoalX(teamId) {
  return teamId === 0 ? PITCH_UNITS_W : 0;
}

export function inGoalMouth(y) {
  return Math.abs(y - pitch.cy) <= GOAL_MOUTH_HALF;
}

export function penaltyBoxOf(teamId) {
  // The box in front of teamId's own goal.
  if (teamId === 0) {
    return { x0: 0, x1: PENALTY_BOX.depth, y0: pitch.cy - PENALTY_BOX.halfWidth, y1: pitch.cy + PENALTY_BOX.halfWidth };
  }
  return { x0: PITCH_UNITS_W - PENALTY_BOX.depth, x1: PITCH_UNITS_W, y0: pitch.cy - PENALTY_BOX.halfWidth, y1: pitch.cy + PENALTY_BOX.halfWidth };
}

export function sixYardBoxOf(teamId) {
  if (teamId === 0) {
    return { x0: 0, x1: SIX_YARD_BOX.depth, y0: pitch.cy - SIX_YARD_BOX.halfWidth, y1: pitch.cy + SIX_YARD_BOX.halfWidth };
  }
  return { x0: PITCH_UNITS_W - SIX_YARD_BOX.depth, x1: PITCH_UNITS_W, y0: pitch.cy - SIX_YARD_BOX.halfWidth, y1: pitch.cy + SIX_YARD_BOX.halfWidth };
}

export function penaltySpotOf(teamId) {
  return { x: teamId === 0 ? 11 : PITCH_UNITS_W - 11, y: pitch.cy };
}

export function centreCircleR() {
  return CENTRE_CIRCLE_R;
}

// Did the segment from (x0,y0) to (x1,y1) pass through a lantern ring?
// Returns the ring, or null. Used to charge a pass.
export function passThroughRing(x0, y0, x1, y1) {
  for (const ring of LANTERN_RINGS) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    let t = ((ring.x - x0) * dx + (ring.y - y0) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = x0 + t * dx;
    const cy = y0 + t * dy;
    if (Math.hypot(ring.x - cx, ring.y - cy) <= ring.r) return ring;
  }
  return null;
}

export function lanternRings() {
  return LANTERN_RINGS;
}

export function outOfBounds(x, y) {
  if (y < 0) return 'top';
  if (y > PITCH_UNITS_H) return 'bottom';
  if (x < 0) return 'left';
  if (x > PITCH_UNITS_W) return 'right';
  return null;
}
