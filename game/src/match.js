// match.js — the match itself: the clock, the halves, goals, set pieces,
// extra time and penalties, the events feed, and the AI's decisions with the
// ball (dribble, pass, shoot). The state machine is: title -> kickoff ->
// play -> (goal | halftime | fulltime) -> extratime -> penalties -> result.

import {
  TEAMS, SECONDS_PER_MATCH_MINUTE, HALF_MINUTES, EXTRA_TIME_MINUTES,
  MAX_LANTERN_CHARGE, PACE, CROSSBAR_Z,
} from './config.js';
import { pitch, inGoalMouth, outOfBounds, attackGoalX, penaltySpotOf } from './pitch.js';
import { clamp, dist, angleTo } from './random.js';
import { resetForKickoff } from './players.js';
import { tacticById } from './tactics.js';

export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
  EXTRATIME: 'extratime',
  PENALTIES: 'penalties',
  RESULT: 'result',
};

export class Match {
  constructor(rng) {
    this.rng = rng;
    this.phase = PHASES.TITLE;
    this.phaseT = 0;
    this.minute = 0; // match minutes, 0..90 (+ extra time)
    this.minuteFloat = 0;
    this.half = 1;
    this.score = [0, 0];
    this.shots = [0, 0];
    this.passes = [0, 0];
    this.charges = 0; // lantern charges earned by threading ring passes
    this.possessionTicks = [0, 0];
    this.events = []; // {min, text, kind}
    this.scorers = [[], []];
    this.charge = 0; // Lantern Charge, 0..3
    this.lastGoal = null; // {team, scorer, min}
    this.kickoffTeam = 0;
    this.setPiece = null; // {kind, team, x, y}
    this.extraTime = false;
    this.goldenGoal = false;
    this.penalties = null; // {kicks: [{team, scored}], turn, round}
    this.winner = null;
    this.motm = null;
    this.difficulty = 'harbour'; // or 'storm'
    this.tacticId = 'balanced';
  }

  clockText() {
    const m = Math.floor(this.minute);
    const s = Math.floor((this.minuteFloat - m) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  halfLabel() {
    if (this.phase === PHASES.FULLTIME || this.phase === PHASES.RESULT) return 'FT';
    if (this.extraTime) return 'ET';
    if (this.phase === PHASES.PENALTIES) return 'PEN';
    return this.half === 1 ? '1H' : '2H';
  }

  addEvent(text, kind = 'info') {
    this.events.unshift({ min: Math.floor(this.minute), text, kind });
    if (this.events.length > 9) this.events.pop();
  }

  startMatch(state) {
    this.phase = PHASES.KICKOFF;
    this.phaseT = 0;
    this.minute = 0;
    this.minuteFloat = 0;
    this.half = 1;
    this.score = [0, 0];
    this.shots = [0, 0];
    this.passes = [0, 0];
    this.charges = 0;
    this.possessionTicks = [0, 0];
    this.events = [];
    this.scorers = [[], []];
    this.charge = 0;
    this.extraTime = false;
    this.goldenGoal = false;
    this.penalties = null;
    this.winner = null;
    this.kickoffTeam = 0;
    this.setupKickoff(state, 0);
    this.addEvent('Kick-off at Harbour Quay — the lanterns are lit.', 'info');
  }

  setupKickoff(state, teamId) {
    const { teams, ball } = state;
    for (let t = 0; t < 2; t++) {
      resetForKickoff(teams[t], t, t === teamId);
    }
    const striker = teams[teamId].find((p) => p.role === 'FW');
    ball.reset(pitch.cx, pitch.cy);
    ball.owner = striker;
    ball.lastTouch = teamId;
    this.kickoffTeam = teamId;
    this.setPiece = null;
  }

  beginPlay(state) {
    this.phase = PHASES.PLAY;
    this.phaseT = 0;
    // The kickoff taker taps it to the midfielder.
    const taker = state.ball.owner;
    if (taker) {
      const mid = state.teams[taker.team].find((p) => p.role === 'MF');
      if (mid) state.ball.pass(taker, mid, 12);
    }
  }

  goalScored(state, concedingTeam) {
    const scoringTeam = 1 - concedingTeam;
    const scorer = state.ball.lastTouch === scoringTeam
      ? nearestToBall(state, scoringTeam)
      : state.teams[scoringTeam].find((p) => p.role === 'FW');
    this.score[scoringTeam]++;
    // A pass or deflection that crosses the line counts as a shot too:
    // the stats should show every attempt that reached the goal.
    if (!state.ball.shot) this.shots[scoringTeam]++;
    const min = Math.floor(this.minute);
    this.scorers[scoringTeam].push({ name: scorer ? scorer.name : '—', min });
    this.lastGoal = { team: scoringTeam, scorer: scorer ? scorer.name : '—', min };
    this.phase = PHASES.GOAL;
    this.phaseT = 0;
    const charged = this.charge > 0;
    this.charge = 0;
    this.addEvent(
      `GOAL! ${TEAMS[scoringTeam].name} ${this.score[0]}–${this.score[1]} — ${this.lastGoal.scorer} ${min}'${charged ? ' (bent it through the lanterns!)' : ''}`,
      'goal',
    );
    state.crowd.react('goal', scoringTeam);
    state.sfx.goal();
    if (this.extraTime) {
      // Golden goal ends it.
      this.goldenGoal = true;
      this.winner = scoringTeam;
    }
  }

  endHalf(state) {
    if (this.half === 1) {
      this.half = 2;
      this.minute = HALF_MINUTES;
      this.minuteFloat = HALF_MINUTES;
      this.phase = PHASES.HALFTIME;
      this.phaseT = 0;
      this.addEvent(`Half-time: ${TEAMS[0].name} ${this.score[0]}–${this.score[1]} ${TEAMS[1].name}.`, 'info');
      state.sfx.whistle(2);
      this.setupKickoff(state, 1);
    } else {
      this.fullTime(state);
    }
  }

  fullTime(state) {
    if (this.score[0] === this.score[1] && !this.extraTime) {
      // Level at 90: golden-goal extra time, then penalties.
      this.extraTime = true;
      this.minute = 90;
      this.minuteFloat = 90;
      this.phase = PHASES.EXTRATIME;
      this.phaseT = 0;
      this.addEvent('Level at 90:00 — golden-goal extra time!', 'info');
      this.setupKickoff(state, 0);
      return;
    }
    this.phase = PHASES.FULLTIME;
    this.phaseT = 0;
    this.winner = this.goldenGoal
      ? this.winner
      : this.score[0] === this.score[1] ? null : this.score[0] > this.score[1] ? 0 : 1;
    this.pickMotm(state);
    state.sfx.whistle(3);
    this.addEvent(
      `Full-time: ${TEAMS[0].name} ${this.score[0]}–${this.score[1]} ${TEAMS[1].name}.`,
      'info',
    );
    state.crowd.react('fulltime', this.winner);
  }

  pickMotm(state) {
    let best = null;
    let bestScore = -1;
    for (const team of state.teams) {
      for (const p of team) {
        const goals = this.scorers[p.team].filter((s) => s.name === p.name).length;
        const s = goals * 10 + p.stamina * 0.05;
        if (s > bestScore) {
          bestScore = s;
          best = p;
        }
      }
    }
    this.motm = best;
  }

  startPenalties(state) {
    this.phase = PHASES.PENALTIES;
    this.phaseT = 0;
    this.penalties = { kicks: [], turn: 0, round: 1, aim: null, resolved: false };
    this.addEvent('Still level — penalties at the Tea Ring end!', 'info');
    state.crowd.react('penalties', null);
  }

  // One penalty kick resolves: aim is a zone 0..4 across the goal mouth,
  // keeper dives to a zone; different zones score (with a small mishit chance).
  resolvePenalty(state, aimZone) {
    const pen = this.penalties;
    const team = pen.turn;
    const keeperSkill = this.difficulty === 'storm' ? 0.45 : 0.3;
    let diveZone;
    if (team === 0) {
      // Human kicks: keeper guesses.
      diveZone = Math.floor(this.rng.next() * 5);
    } else {
      // AI kicks: human keeper (the Eels GK) guesses near the aim.
      diveZone = clamp(aimZone + this.rng.int(-1, 1), 0, 4);
    }
    const mishit = this.rng.chance(0.08);
    const scored = !mishit && diveZone !== aimZone && this.rng.chance(1 - keeperSkill * 0.4);
    pen.kicks.push({ team, scored, aimZone, diveZone });
    if (scored) this.score[team]++;
    this.addEvent(
      `Penalty ${team === 0 ? 'Eels' : 'Herons'}: ${scored ? 'SCORED' : 'SAVED / MISSED'} (aim ${aimZone}, keeper went ${diveZone})`,
      scored ? 'goal' : 'info',
    );
    state.crowd.react(scored ? 'goal' : 'save', team);
    if (scored) state.sfx.goal();
    else state.sfx.save();
    pen.turn = 1 - pen.turn;
    if (pen.turn === 0) pen.round++;
    pen.resolved = true;
    // After 5 rounds each (or an unassailable lead), decide.
    const taken = [0, 0];
    const made = [0, 0];
    for (const k of pen.kicks) {
      taken[k.team]++;
      if (k.scored) made[k.team]++;
    }
    const done = taken[0] >= 5 && taken[1] >= 5;
    const unassailable =
      taken[0] >= 3 && taken[1] >= 3 &&
      (made[0] > made[1] + (5 - taken[1]) || made[1] > made[0] + (5 - taken[0]));
    if (done || unassailable) {
      if (made[0] !== made[1]) {
        this.winner = made[0] > made[1] ? 0 : 1;
        this.phase = PHASES.RESULT;
        this.phaseT = 0;
        this.pickMotm(state);
        this.addEvent(`Penalties: Eels ${made[0]}–${made[1]} Herons. ${TEAMS[this.winner].name} win the Lantern Cup!`, 'goal');
        state.sfx.whistle(3);
      } else if (done) {
        // Sudden death continues: keep going one kick each.
        pen.round = 6;
      }
    }
  }

  // Ball out of play: throw-in, corner or goal kick.
  handleOutOfBounds(state) {
    const { ball } = state;
    const side = outOfBounds(ball.x, ball.y);
    if (!side) return;
    const last = ball.lastTouch ?? 0;
    const other = 1 - last;
    if (side === 'left' || side === 'right') {
      // Crossed a goal line: goal, or corner / goal kick.
      const conceding = side === 'left' ? 0 : 1;
      if (inGoalMouth(ball.y) && ball.z < 2.6) {
        this.goalScored(state, conceding);
        return;
      }
      if (last === conceding) {
        // Attacker touched it last: goal kick for the defenders.
        this.setPiece = { kind: 'Goal kick', team: conceding, x: conceding === 0 ? 8 : 97, y: pitch.cy };
        this.addEvent(`Goal kick — ${TEAMS[conceding].name} restart from the box.`, 'info');
      } else {
        // Defender touched it last: corner.
        this.setPiece = { kind: 'Corner', team: other, x: side === 'left' ? 1 : 104, y: ball.y < pitch.cy ? 1 : 67 };
        this.addEvent(`Corner for ${TEAMS[other].name} at the ${side === 'left' ? 'Quay' : 'Pier'} end!`, 'info');
        state.crowd.react('chance', other);
      }
      this.placeSetPiece(state);
      return;
    }
    // Crossed a touchline: throw-in to the other team.
    this.setPiece = { kind: 'Throw-in', team: other, x: clamp(ball.x, 2, 103), y: side === 'top' ? 2 : 66 };
    this.placeSetPiece(state);
  }

  placeSetPiece(state) {
    const { ball } = state;
    const sp = this.setPiece;
    ball.reset(sp.x, sp.y);
    const taker = nearestToBall(state, sp.team);
    if (taker) {
      taker.x = sp.x;
      taker.y = sp.y;
      ball.owner = taker;
    }
    ball.lastTouch = sp.team;
    this.phase = PHASES.KICKOFF;
    this.phaseT = 0;
  }

  // The clock only runs while the ball is in play.
  updateClock(dt) {
    if (this.phase !== PHASES.PLAY) return;
    this.minuteFloat += dt / SECONDS_PER_MATCH_MINUTE;
    this.minute = Math.floor(this.minuteFloat);
    const limit = this.extraTime
      ? 90 + EXTRA_TIME_MINUTES
      : this.half === 1 ? HALF_MINUTES : HALF_MINUTES * 2;
    if (this.minuteFloat >= limit) {
      if (this.extraTime) {
        // Extra time over, still level: penalties.
        if (this.score[0] === this.score[1]) this.startPenaltiesFrom(this);
        else this.fullTimeFromExtra();
      } else {
        this.endHalfFromClock();
      }
    }
  }

  // Called with the state so end-of-half can reset positions.
  endHalfFromClock() {
    // Bound in main.js via match.endHalf(state); this shim keeps the clock pure.
    this._pendingEndHalf = true;
  }

  fullTimeFromExtra() {
    this._pendingFullTime = true;
  }

  startPenaltiesFrom() {
    this._pendingPenalties = true;
  }

  // --- Player actions -------------------------------------------------------

  humanPass(state) {
    const me = state.controlled;
    if (!me || state.ball.owner !== me) return false;
    const mates = state.teams[me.team].filter((p) => p !== me && p.role !== 'GK');
    if (mates.length === 0) return false;
    // Best mate: forward, open, in the direction I'm facing.
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const d = dist(me.x, me.y, m.x, m.y);
      const forward = (m.x - me.x) * TEAMS[me.team].attackDir;
      const score = forward * 1.4 - d * 0.55 + (m.role === 'FW' ? 4 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return false;
    const ring = state.ball.pass(me, best, 26);
    this.passes[me.team]++;
    if (ring) {
      this.charge = Math.min(MAX_LANTERN_CHARGE, this.charge + 1);
      this.charges++;
      this.addEvent(`Threaded through the ${ring.name}! Lantern Charge ${this.charge}/${MAX_LANTERN_CHARGE}.`, 'charge');
      state.crowd.react('charge', me.team);
      state.sfx.chime();
    }
    state.controlled = best;
    return true;
  }

  humanShoot(state, aimPitchY) {
    const me = state.controlled;
    if (!me || state.ball.owner !== me) return false;
    const goalX = attackGoalX(me.team);
    const d = Math.abs(goalX - me.x);
    if (d > 55) {
      this.addEvent(`${me.name} is too far out — work it closer!`, 'info');
      return false;
    }
    const aimY = clamp(aimPitchY ?? pitch.cy + (me.y - pitch.cy) * 0.3, pitch.cy - 5.5, pitch.cy + 5.5);
    state.ball.shoot(me, aimY, this.charge);
    this.shots[me.team]++;
    const charged = this.charge > 0;
    this.charge = 0;
    if (charged) {
      this.addEvent(`${me.name} bends a lantern-charged shot at goal!`, 'shot');
      state.crowd.react('shot', me.team);
    } else {
      state.crowd.react('shot', me.team);
    }
    state.sfx.kick();
    return true;
  }

  // --- AI with the ball -----------------------------------------------------

  aiDecide(state, carrier, dt) {
    const { ball } = state;
    const team = carrier.team;
    const goalX = attackGoalX(team);
    const distGoal = Math.abs(goalX - carrier.x);
    const difficulty = this.difficulty;
    const shootRange = difficulty === 'storm' ? 28 : 32;
    const pressure = nearestOpponent(state, carrier, 1 - team);

    // Shoot when in range and the lane is open. A first-time shot is
    // allowed: the carrier settles for a beat after trapping a pass.
    if (distGoal < shootRange && (!pressure || dist(carrier.x, carrier.y, pressure.x, pressure.y) > 4)) {
      const aimY = pitch.cy + state.rng.range(-5, 5);
      ball.shoot(carrier, aimY, state.rng.chance(0.35) ? 1 : 0);
      this.shots[team]++;
      state.crowd.react('shot', team);
      state.sfx.kick();
      return;
    }
    // Pass when pressed, or on a timer when a mate is open. A fresh
    // carrier settles for a beat before passing, so they can shoot first.
    if (carrier.aiTimer === undefined) carrier.aiTimer = 0.9;
    carrier.aiTimer = carrier.aiTimer - dt;
    if ((pressure && dist(carrier.x, carrier.y, pressure.x, pressure.y) < 5) || carrier.aiTimer <= 0) {
      const mates = state.teams[team].filter((p) => p !== carrier && p.role !== 'GK');
      let best = null;
      let bestScore = -Infinity;
      for (const m of mates) {
        const d = dist(carrier.x, carrier.y, m.x, m.y);
        const forward = (m.x - carrier.x) * TEAMS[team].attackDir;
        const score = forward * 1.2 - d * 0.5 + (m.role === 'FW' ? 3 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      if (best && bestScore > -4) {
        const ring = ball.pass(carrier, best, 24);
        this.passes[team]++;
        if (ring) {
          this.charge = Math.min(MAX_LANTERN_CHARGE, this.charge + 1);
          this.charges++;
          this.addEvent(`Herons thread the ${ring.name} — charge builds.`, 'charge');
        }
        carrier.aiTimer = state.rng.range(1.2, 2.4);
        return;
      }
      carrier.aiTimer = 0.8;
    }
    // Otherwise dribble upfield, away from the nearest opponent.
    const away = pressure
      ? Math.atan2(carrier.y - pressure.y, carrier.x - pressure.x)
      : 0;
    const dirX = TEAMS[team].attackDir * 0.8 + Math.cos(away) * 0.4;
    const dirY = Math.sin(away) * 0.5 + (pitch.cy - carrier.y) * 0.01;
    const sp = carrier.tired ? PACE.tired : PACE.run;
    carrier.x = clamp(carrier.x + dirX * sp * dt * 0.6, 1, 104);
    carrier.y = clamp(carrier.y + dirY * sp * dt * 0.6, 1, 67);
    carrier.face = dirX >= 0 ? 1 : -1;
  }

  // --- Possession and loose balls -------------------------------------------

  updatePossession(state, dt) {
    const { ball } = state;
    // Possession share ticks.
    if (ball.owner) this.possessionTicks[ball.owner.team] += dt;
    else if (ball.lastTouch !== null) this.possessionTicks[ball.lastTouch] += dt * 0.5;

    // Tackling: a defender who gets tight to the carrier can win the ball
    // (or poke it loose). Without this, a carrier could walk the ball
    // over the line — goals must come from shots, not strolls.
    if (ball.owner) {
      const carrier = ball.owner;
      let tackler = null;
      let tacklerD = 1.9;
      for (const p of state.teams[1 - carrier.team]) {
        if (p.tackleCooldown > 0) continue;
        const d = dist(p.x, p.y, carrier.x, carrier.y);
        if (d < tacklerD) {
          tacklerD = d;
          tackler = p;
        }
      }
      if (tackler) {
        tackler.tackleCooldown = 1.2;
        if (state.rng.chance(0.75)) {
          ball.owner = tackler;
          ball.lastTouch = tackler.team;
          ball.shot = false;
          ball.passTarget = null;
          if (tackler.team === 0) state.controlled = tackler;
          this.addEvent(`${tackler.name} wins it back!`, 'info');
          state.crowd.react('chance', tackler.team);
        } else {
          ball.owner = null;
          ball.vx = (carrier.x - tackler.x) * 2;
          ball.vy = (carrier.y - tackler.y) * 2 + state.rng.range(-2, 2);
          ball.lastTouch = tackler.team;
          ball.shot = false;
        }
      }
    }

    // A loose ball: the nearest player of either team traps it.
    if (!ball.owner && ball.speed() < 3 && ball.z === 0) {
      const p = nearestToBall(state, null, 2.2);
      if (p) {
        ball.owner = p;
        ball.lastTouch = p.team;
        ball.passTarget = null;
        ball.shot = false;
        p.aiTimer = 0.6 + state.rng.range(0, 0.8); // settle before deciding
        if (p.team === 0) state.controlled = p;
      }
    }
    // A pass arriving at its target: trap it.
    if (!ball.owner && ball.passTarget) {
      const t = ball.passTarget;
      if (dist(ball.x, ball.y, t.x, t.y) < 2.4) {
        ball.owner = t;
        ball.lastTouch = t.team;
        ball.passTarget = null;
        ball.shot = false;
        ball.vx = 0;
        ball.vy = 0;
        t.aiTimer = 0.6 + state.rng.range(0, 0.8); // settle before deciding
        if (t.team === 0) state.controlled = t;
      }
    }
    // A shot: the keeper may save it inside his box — one roll per shot,
    // when the ball first comes into range, not a lottery every frame.
    if (!ball.owner && ball.shot) {
      const defending = ball.vx > 0 ? 1 : 0;
      const gk = state.teams[defending].find((p) => p.role === 'GK');
      const goalX = defending === 0 ? 0 : 105;
      if (gk && Math.abs(ball.x - goalX) < 7 && ball.z < CROSSBAR_Z && !ball.saveRolled) {
        ball.saveRolled = true;
        const reach = 5.5 + (this.difficulty === 'storm' ? 1.5 : 0);
        const dy = Math.abs(ball.y - gk.y);
        const saveChance = dy < reach * 0.55 ? 0.85 : dy < reach ? 0.45 : 0.05;
        if (state.rng.chance(saveChance)) {
          // Saved! Keeper smothers it, crowd groans.
          ball.reset(gk.x + (defending === 0 ? 1.5 : -1.5), gk.y);
          ball.owner = gk;
          ball.lastTouch = defending;
          ball.shot = false;
          this.addEvent(`${gk.name} saves it! The Pier End groans.`, 'save');
          state.crowd.react('save', defending);
          state.sfx.save();
        }
      }
    }
  }

  possessionPct(team) {
    const total = this.possessionTicks[0] + this.possessionTicks[1];
    if (total < 1) return 50;
    return Math.round((this.possessionTicks[team] / total) * 100);
  }

  tactic() {
    return tacticById(this.tacticId);
  }
}

export function nearestToBall(state, teamId, maxDist = Infinity) {
  let best = null;
  let bestD = maxDist;
  for (const team of state.teams) {
    for (const p of team) {
      if (teamId !== null && p.team !== teamId) continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  return best;
}

export function nearestOpponent(state, player, teamId) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.teams[teamId]) {
    const d = dist(p.x, p.y, player.x, player.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function angleToGoal(player) {
  const gx = attackGoalX(player.team);
  return angleTo(player.x, player.y, gx, pitch.cy);
}
