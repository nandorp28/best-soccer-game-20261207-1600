// ball.js — the ball: rolling, friction, passes that travel, shots that
// rise and bend. A shot carries a bend (curve) while it is in the air, so a
// Lantern-charged shot curls away from the keeper; height (z) rises on a
// shot and falls back under gravity.

import { BALL_R, CROSSBAR_Z, MAX_LANTERN_CHARGE } from './config.js';
import { pitch, passThroughRing, attackGoalX } from './pitch.js';
import { clamp, dist } from './random.js';

export class Ball {
  constructor() {
    this.reset(pitch.cx, pitch.cy);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.bend = 0; // perpendicular acceleration while airborne
    this.owner = null; // the player dribbling it, or null when loose
    this.lastTouch = null; // team id that last touched it
    this.passTarget = null; // player the pass is meant for
    this.shot = false;
    this.saveRolled = false; // the keeper gets one save roll per shot
    this.trail = [];
  }

  // A pass: the ball travels to a teammate (with a lead on their run).
  // Returns the lantern ring it threaded, if any.
  pass(from, to, speed = 26) {
    // The ball leaves from the passer's feet.
    this.x = from.x;
    this.y = from.y;
    const ring = passThroughRing(from.x, from.y, to.x, to.y);
    const lead = 0.25;
    const tx = to.x + (to.vx || 0) * lead;
    const ty = to.y + (to.vy || 0) * lead;
    const d = Math.max(1, dist(from.x, from.y, tx, ty));
    this.vx = ((tx - from.x) / d) * speed;
    this.vy = ((ty - from.y) / d) * speed;
    this.vz = 0;
    this.bend = 0;
    this.owner = null;
    this.passTarget = to;
    this.shot = false;
    this.lastTouch = from.team;
    return ring;
  }

  // A shot at the opponent's goal. charge 0..3 bends it (curve) and lifts it.
  shoot(from, aimY, charge, power = 30) {
    // The ball leaves from the shooter's feet.
    this.x = from.x;
    this.y = from.y;
    const goalX = attackGoalX(from.team);
    const dx = goalX - from.x;
    const dy = aimY - from.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const speed = power + charge * 4;
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    this.vz = 2.2 + charge * 1.6; // a charged shot rises
    // Bend: perpendicular to the shot, away from the keeper's side.
    const perp = from.team === 0 ? -1 : 1;
    this.bend = charge * 2.4 * perp * (aimY > pitch.cy ? -1 : 1);
    this.owner = null;
    this.passTarget = null;
    this.shot = true;
    this.saveRolled = false;
    this.lastTouch = from.team;
    return speed;
  }

  // A soft tap forward for a kickoff / restart.
  tap(from, dirX, dirY, speed = 6) {
    this.x = from.x;
    this.y = from.y;
    this.vx = dirX * speed;
    this.vy = dirY * speed;
    this.vz = 0;
    this.bend = 0;
    this.owner = null;
    this.passTarget = null;
    this.shot = false;
    this.lastTouch = from.team;
  }

  update(dt) {
    if (this.owner) {
      // Dribble: glued just ahead of the owner's feet.
      const o = this.owner;
      this.x = o.x + o.face * 1.4;
      this.y = o.y + (o.vy || 0) * 0.05;
      this.z = 0;
      this.vx = o.vx || 0;
      this.vy = o.vy || 0;
      this.trail.length = 0;
      return;
    }
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();

    // Bend curves the ball sideways while it flies.
    if (this.bend !== 0 && this.z > 0.05) {
      const px = -this.vy;
      const py = this.vx;
      const pl = Math.max(1, Math.hypot(px, py));
      this.vx += (px / pl) * this.bend * dt;
      this.vy += (py / pl) * this.bend * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0) this.vz -= 14 * dt; // gravity on the rising ball
    if (this.z <= 0) {
      this.z = 0;
      this.vz = 0;
      this.bend = 0;
    }
    // Rolling friction on the ground; air drag is lighter. A soft pass
    // must still travel its distance, so ground drag stays gentle.
    const fr = this.z > 0 ? 0.12 : 0.9;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > 0) {
      const ns = Math.max(0, sp - fr * dt * (this.z > 0 ? 4 : 10));
      this.vx = (this.vx / sp) * ns;
      this.vy = (this.vy / sp) * ns;
    }
    if (Math.hypot(this.vx, this.vy) < 0.4 && this.z === 0) {
      this.vx = 0;
      this.vy = 0;
      this.shot = false;
    }
  }

  // Is the ball crossing a goal line right now? Returns the team that
  // conceded (0 = left goal, 1 = right goal), or null.
  crossedGoalLine() {
    if (this.x < 0 && this.z < CROSSBAR_Z) return 0;
    if (this.x > 105 && this.z < CROSSBAR_Z) return 1;
    return null;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  radius() {
    return BALL_R + this.z * 0.35; // a rising ball reads bigger
  }
}

export function maxLanternCharge() {
  return MAX_LANTERN_CHARGE;
}
