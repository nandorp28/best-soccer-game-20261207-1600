// players.js — the footballers: who they are, where they line up, how they
// move, and stamina. A player is one body on the pitch with a role, a home
// spot, a stamina tank and a current job (chase, mark, support, hold).

import { TEAMS, PACE, STAMINA, PLAYER_R } from './config.js';
import { pitch } from './pitch.js';
import { clamp, dist } from './random.js';
import { defensiveSpot, attackingSpot } from './tactics.js';

// Formation home spots, in pitch units, for a team attacking right (+1).
// Mirrored for the team attacking left.
const FORMATION = {
  GK: { x: 4, y: 34 },
  DF: [{ x: 20, y: 18 }, { x: 20, y: 50 }],
  MF: [{ x: 42, y: 34 }],
  FW: [{ x: 62, y: 34 }],
};

export function makePlayers(teamId) {
  const def = TEAMS[teamId];
  const dir = def.attackDir;
  const players = [];
  const counters = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const p of def.players) {
    let spot;
    if (p.role === 'GK') spot = FORMATION.GK;
    else {
      const list = FORMATION[p.role];
      spot = list[counters[p.role] % list.length];
    }
    counters[p.role]++;
    // Mirror x for the team attacking left; mirror y stays the same.
    const homeX = dir === 1 ? spot.x : 105 - spot.x;
    const homeY = spot.y;
    players.push({
      id: `${teamId}-${p.num}`,
      team: teamId,
      num: p.num,
      name: p.name,
      role: p.role,
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      vx: 0,
      vy: 0,
      stamina: 100,
      sprinting: false,
      pressing: false,
      tired: false,
      speed: PACE.run,
      face: dir,
      kickCooldown: 0,
      tackleCooldown: 0,
    });
  }
  return players;
}

export function resetToFormation(players, teamId) {
  const def = TEAMS[teamId];
  const dir = def.attackDir;
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.face = dir;
    p.kickCooldown = 0;
  }
}

// Kickoff spots: the striker on the centre spot, the rest behind the halfway line.
export function resetForKickoff(players, teamId, kickingOff) {
  const dir = TEAMS[teamId].attackDir;
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.face = dir;
    if (kickingOff && p.role === 'FW') {
      p.x = pitch.cx - 2 * dir;
      p.y = pitch.cy;
    }
    if (kickingOff && p.role === 'MF') {
      p.x = pitch.cx - 8 * dir;
      p.y = pitch.cy;
    }
  }
}

function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 0.15) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const s = Math.min(speed, d / dt);
  p.vx = ((tx - p.x) / d) * s;
  p.vy = ((ty - p.y) / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.face = p.vx >= 0 ? 1 : -1;
  p.x = clamp(p.x, 1, 104);
  p.y = clamp(p.y, 1, 67);
}

function spendStamina(p, dt, rate) {
  p.stamina = clamp(p.stamina - rate * dt, 0, 100);
  p.tired = p.stamina < STAMINA.tiredBelow;
}

function recoverStamina(p, dt) {
  p.stamina = clamp(p.stamina + STAMINA.recover * dt, 0, 100);
  p.tired = p.stamina < STAMINA.tiredBelow;
}

export function playerSpeed(p, sprinting) {
  if (p.tired) return PACE.tired;
  return sprinting ? PACE.sprint : PACE.run;
}

// The goalkeeper shuffles along his line tracking the ball, and dives at
// shots. Returns 'save' when he gets a glove on a fast ball.
export function updateGoalkeeper(gk, ball, dt) {
  const goalX = gk.team === 0 ? 2.5 : 102.5;
  const targetY = clamp(ball.y, pitch.cy - 7, pitch.cy + 7);
  const targetX = goalX + (gk.team === 0 ? 1 : -1) * clamp(Math.abs(ball.x - goalX) * 0.02, 0, 2);
  const speed = ball.z > 0.4 && Math.abs(ball.vx) > 18 ? PACE.sprint : PACE.walk;
  moveToward(gk, targetX, targetY, speed, dt);
  recoverStamina(gk, dt);
  if (gk.tackleCooldown > 0) gk.tackleCooldown -= dt;
}

// One AI outfield player: chase the ball, mark a man, or hold the shape.
export function updateAiPlayer(p, state, dt) {
  const { ball, tactic } = state;
  const myTeam = state.teams[p.team];
  const hasBall = ball.owner && ball.owner.team === p.team;
  const oppHasBall = ball.owner && ball.owner.team !== p.team;
  const ballLoose = !ball.owner;

  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.tackleCooldown > 0) p.tackleCooldown -= dt;

  // Who on my team is closest to the ball? Only the closest presses.
  let closest = null;
  let closestD = Infinity;
  for (const m of myTeam) {
    if (m.role === 'GK') continue;
    const d = dist(m.x, m.y, ball.x, ball.y);
    if (d < closestD) {
      closestD = d;
      closest = m;
    }
  }
  const iAmClosest = closest === p;

  if (oppHasBall || ballLoose) {
    if (iAmClosest && closestD < 26) {
      // Press the carrier (or the loose ball) at a run; it costs stamina.
      // A presser runs, never sprints, so a carrier can still beat them.
      p.pressing = true;
      moveToward(p, ball.x, ball.y, playerSpeed(p, false), dt);
      spendStamina(p, dt, STAMINA.drainPress * tactic.staminaCost);
      return;
    }
    // Second man joins the press when the tactic says so.
    if (p.role === 'MF' && closestD < 12 && ball.owner) {
      p.pressing = true;
      moveToward(p, ball.x, ball.y, playerSpeed(p, false), dt);
      spendStamina(p, dt, STAMINA.drainPress * 0.6);
      return;
    }
    p.pressing = false;
    const spot = defensiveSpot(p, tactic, ball.x, ball.y, TEAMS[p.team].attackDir);
    moveToward(p, spot.x, spot.y, playerSpeed(p, false), dt);
    recoverStamina(p, dt);
    return;
  }

  if (hasBall) {
    if (ball.owner === p) {
      // I have it: the AI dribbles upfield, looks for a pass or a shot.
      // (Decisions live in match.js; here we just hold position briefly.)
      p.pressing = false;
      recoverStamina(p, dt);
      return;
    }
    p.pressing = false;
    const spot = attackingSpot(p, tactic, ball.x, ball.y, TEAMS[p.team].attackDir);
    moveToward(p, spot.x, spot.y, playerSpeed(p, false), dt);
    recoverStamina(p, dt);
    return;
  }

  p.pressing = false;
  recoverStamina(p, dt);
}

// The human-controlled player: direct movement from the input axes.
export function updateControlledPlayer(p, input, dt) {
  const sprint = input.sprint && p.stamina > 1;
  const speed = playerSpeed(p, sprint);
  p.sprinting = sprint;
  let mx = input.moveX;
  let my = input.moveY;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  p.vx = mx * speed;
  p.vy = my * speed;
  p.x = clamp(p.x + p.vx * dt, 1, 104);
  p.y = clamp(p.y + p.vy * dt, 1, 67);
  if (mx !== 0) p.face = mx >= 0 ? 1 : -1;
  if (sprint && len > 0.1) spendStamina(p, dt, STAMINA.drainSprint);
  else recoverStamina(p, dt);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
}

export function playerRadius() {
  return PLAYER_R;
}
