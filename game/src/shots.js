// shots.js — staged scenes for the screenshots, and a headless self-test.
// ?shot=kickoff|goal|buildup|fulltime&seed=N renders one deterministic
// moment of the game (the same code path as real play, with the state set
// up by the game's own functions). ?selftest=1 plays a scripted sequence
// in fast-forward — kickoff, pass, charged shot, goal, full-time — and
// writes PASS/FAIL lines into #selftest for the browser to report.

import { PHASES } from './match.js';
import { pitch } from './pitch.js';
import { resetForKickoff } from './players.js';

export function stageShot(state, name) {
  const m = state.match;
  const ball = state.ball;
  const eels = state.teams[0];
  const herons = state.teams[1];
  const find = (team, role) => team.find((p) => p.role === role);

  if (name === 'kickoff') {
    // Title screen over a lined-up kickoff: both teams in formation.
    m.phase = PHASES.TITLE;
    m.minute = 0;
    m.minuteFloat = 0;
    m.score = [0, 0];
    resetForKickoff(eels, 0, true);
    resetForKickoff(herons, 1, false);
    ball.reset(pitch.cx, pitch.cy);
    ball.owner = find(eels, 'FW');
    state.controlled = find(eels, 'MF');
    m.events = [
      { min: 0, text: 'Kick-off at Harbour Quay — the lanterns are lit.', kind: 'info' },
    ];
    return;
  }

  if (name === 'goal') {
    // The goal beat: Raka has just bent a lantern-charged shot in, the ball
    // is in the net, the crowd is roaring, the banner is up.
    m.startMatch(state);
    m.phase = PHASES.GOAL;
    m.phaseT = 0.8;
    m.minute = 67;
    m.minuteFloat = 67.4;
    m.half = 2;
    m.score = [2, 1];
    m.shots = [9, 6];
    m.passes = [74, 61];
    m.possessionTicks = [120, 84];
    m.scorers = [
      [{ name: 'Raka', min: 23 }, { name: 'Raka', min: 67 }],
      [{ name: 'Tono', min: 41 }],
    ];
    m.charges = 4;
    m.lastGoal = { team: 0, scorer: 'Raka', min: 67 };
    m.charge = 0;
    state.crowd.excitement = 100;
    state.crowd.noise = 96;
    state.crowd.wave = 1;
    state.crowd.waveT = 1.2;
    state.crowd.chant = 'GOOOAL! THE LANTERNS ERUPT!';
    // Players: Eels celebrating near the goal, Herons dejected, keeper down.
    const raka = find(eels, 'FW');
    raka.x = 96;
    raka.y = 34;
    const dewi = find(eels, 'MF');
    dewi.x = 88;
    dewi.y = 26;
    const sari = find(eels, 'DF');
    sari.x = 70;
    sari.y = 44;
    const agus = find(eels, 'DF');
    agus.x = 55;
    agus.y = 20;
    const budi = find(eels, 'GK');
    budi.x = 12;
    budi.y = 34;
    const kris = find(herons, 'GK');
    kris.x = 103;
    kris.y = 40;
    const tono = find(herons, 'FW');
    tono.x = 60;
    tono.y = 50;
    const maya = find(herons, 'DF');
    maya.x = 92;
    maya.y = 24;
    const joko = find(herons, 'DF');
    joko.x = 90;
    joko.y = 46;
    const lina = find(herons, 'MF');
    lina.x = 72;
    lina.y = 34;
    ball.reset(103.5, 35);
    ball.z = 0;
    ball.owner = null;
    state.controlled = raka;
    m.events = [
      { min: 67, text: 'GOAL! Ember Eels 2–1 — Raka 67\' (bent it through the lanterns!)', kind: 'goal' },
      { min: 64, text: 'Threaded through the Tea Ring! Lantern Charge 3/3.', kind: 'charge' },
      { min: 58, text: 'Raka bends a lantern-charged shot at goal!', kind: 'shot' },
      { min: 41, text: 'GOAL! Tide Herons 1–1 — Tono 41\'', kind: 'goal' },
      { min: 23, text: 'GOAL! Ember Eels 1–0 — Raka 23\'', kind: 'goal' },
    ];
    return;
  }

  if (name === 'buildup') {
    // Mid-match build-up: Dewi threading a pass through the Spice Ring,
    // charge at 2, stamina draining on a sprint, press on.
    m.startMatch(state);
    m.phase = PHASES.PLAY;
    m.minute = 34;
    m.minuteFloat = 34.5;
    m.half = 1;
    m.score = [1, 0];
    m.shots = [5, 3];
    m.passes = [41, 38];
    m.possessionTicks = [70, 60];
    m.charge = 2;
    m.charges = 3;
    m.scorers = [[{ name: 'Raka', min: 23 }], []];
    state.crowd.excitement = 62;
    state.crowd.noise = 58;
    state.crowd.chant = 'The lanterns hum — charge building!';
    const dewi = find(eels, 'MF');
    dewi.x = 46;
    dewi.y = 44;
    dewi.stamina = 68;
    const raka = find(eels, 'FW');
    raka.x = 66;
    raka.y = 30;
    raka.stamina = 74;
    const sari = find(eels, 'DF');
    sari.x = 30;
    sari.y = 52;
    const agus = find(eels, 'DF');
    agus.x = 24;
    agus.y = 16;
    const budi = find(eels, 'GK');
    budi.x = 4;
    budi.y = 34;
    const lina = find(herons, 'MF');
    lina.x = 50;
    lina.y = 46;
    lina.stamina = 41;
    lina.tired = true;
    const tono = find(herons, 'FW');
    tono.x = 40;
    tono.y = 20;
    const maya = find(herons, 'DF');
    maya.x = 62;
    maya.y = 40;
    const joko = find(herons, 'DF');
    joko.x = 78;
    joko.y = 22;
    const kris = find(herons, 'GK');
    kris.x = 101;
    kris.y = 34;
    ball.reset(46, 44);
    ball.owner = dewi;
    state.controlled = dewi;
    m.events = [
      { min: 34, text: 'Threaded through the Spice Ring! Lantern Charge 2/3.', kind: 'charge' },
      { min: 31, text: 'Lina is pressing hard — stamina 41%, TIRED.', kind: 'info' },
      { min: 23, text: 'GOAL! Ember Eels 1–0 — Raka 23\'', kind: 'goal' },
      { min: 12, text: 'Tono shoots — Budi saves it! The Pier End groans.', kind: 'save' },
      { min: 0, text: 'Kick-off at Harbour Quay — the lanterns are lit.', kind: 'info' },
    ];
    return;
  }

  if (name === 'fulltime') {
    // The full-time result screen: Eels win 2–1, scorers and stats listed.
    m.startMatch(state);
    m.phase = PHASES.FULLTIME;
    m.phaseT = 0;
    m.minute = 90;
    m.minuteFloat = 90;
    m.score = [2, 1];
    m.shots = [11, 7];
    m.passes = [96, 82];
    m.possessionTicks = [150, 120];
    m.scorers = [
      [{ name: 'Raka', min: 23 }, { name: 'Dewi', min: 71 }],
      [{ name: 'Tono', min: 41 }],
    ];
    m.charges = 6;
    m.winner = 0;
    m.motm = find(eels, 'FW');
    state.crowd.excitement = 70;
    state.crowd.noise = 72;
    state.crowd.chant = 'Full-time at Harbour Quay — the lanterns dim.';
    const raka = find(eels, 'FW');
    raka.x = 60;
    raka.y = 34;
    ball.reset(60, 34);
    ball.owner = null;
    state.controlled = raka;
    m.events = [
      { min: 90, text: 'Full-time: Ember Eels 2–1 Tide Herons.', kind: 'info' },
      { min: 71, text: 'GOAL! Ember Eels 2–1 — Dewi 71\'', kind: 'goal' },
      { min: 41, text: 'GOAL! Tide Herons 1–1 — Tono 41\'', kind: 'goal' },
      { min: 23, text: 'GOAL! Ember Eels 1–0 — Raka 23\'', kind: 'goal' },
    ];
    return;
  }
}

// A scripted end-to-end play-through, run fast-forward in the browser:
// kickoff -> pass -> charged shot -> goal -> clock to 90:00 -> full-time.
// Writes one line per check into #selftest and sets document.title.
export function runSelfTest(state) {
  const lines = [];
  const check = (name, ok, detail = '') => {
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  };
  const m = state.match;
  const ball = state.ball;

  try {
    // 1. Kickoff starts the match.
    m.startMatch(state);
    check('startMatch sets kickoff phase', m.phase === 'kickoff', m.phase);
    m.beginPlay(state);
    check('beginPlay enters play phase', m.phase === 'play', m.phase);
    // The kickoff pass travels to the midfielder, who traps it.
    for (let i = 0; i < 240 && !ball.owner; i++) {
      ball.update(1 / 60);
      m.updatePossession(state, 1 / 60);
    }
    check('ball has an owner after kickoff', !!ball.owner, ball.owner ? ball.owner.name : 'none');

    // 2. A pass travels and is trapped by a teammate.
    const passer = ball.owner;
    state.controlled = passer;
    const okPass = m.humanPass(state);
    check('humanPass fires', okPass === true);
    let trapped = false;
    for (let i = 0; i < 240; i++) {
      ball.update(1 / 60);
      m.updatePossession(state, 1 / 60);
      if (ball.owner) {
        trapped = true;
        break;
      }
    }
    check('pass is trapped by a teammate', trapped, ball.owner ? ball.owner.name : 'loose');

    // 3. Threading a pass through a lantern ring charges the shot.
    const dewi = state.teams[0].find((p) => p.role === 'MF');
    const raka = state.teams[0].find((p) => p.role === 'FW');
    dewi.x = 40;
    dewi.y = 52;
    raka.x = 66;
    raka.y = 48;
    ball.reset(dewi.x, dewi.y);
    ball.owner = dewi;
    state.controlled = dewi;
    const before = m.charge;
    m.humanPass(state);
    // The pass from (40,52) to (66,48) threads the Spice Ring at (52.5,50).
    check('lantern ring charges the shot', m.charge === before + 1, `charge ${before} -> ${m.charge}`);

    // 4. A charged shot bends, rises, and can score.
    const shooter = ball.owner || raka;
    shooter.x = 88;
    shooter.y = 34;
    ball.reset(shooter.x, shooter.y);
    ball.owner = shooter;
    state.controlled = shooter;
    m.charge = 3;
    const okShoot = m.humanShoot(state, 34);
    check('humanShoot fires', okShoot === true);
    check('charged shot rises', ball.vz > 2, `vz=${ball.vz.toFixed(1)}`);
    check('charged shot bends', ball.bend !== 0, `bend=${ball.bend.toFixed(1)}`);
    // Force the keeper out of the way so the shot reaches the line.
    const kris = state.teams[1].find((p) => p.role === 'GK');
    kris.y = 10;
    let goal = false;
    for (let i = 0; i < 600; i++) {
      ball.update(1 / 60);
      m.updatePossession(state, 1 / 60);
      m.handleOutOfBounds(state);
      if (m.phase === 'goal') {
        goal = true;
        break;
      }
      if (ball.x > 105 || ball.x < 0) break;
    }
    check('shot reaches the goal and scores', goal, `score ${m.score[0]}–${m.score[1]}`);
    check('scoreboard counts the goal', m.score[0] === 1, `${m.score[0]}–${m.score[1]}`);

    // 5. The clock runs to full-time and the match ends with a result.
    m.phase = 'play';
    m.phaseT = 0;
    m.half = 2;
    m.minute = 89;
    m.minuteFloat = 89.9;
    m.score = [2, 1];
    for (let i = 0; i < 600 && m.phase !== 'fulltime'; i++) {
      m.updateClock(1 / 60);
      if (m._pendingEndHalf) {
        m._pendingEndHalf = false;
        m.endHalf(state);
      }
    }
    check('clock reaches full-time', m.phase === 'fulltime', m.phase);
    check('full-time names a winner', m.winner === 0, `winner=${m.winner}`);
    check('full-time picks a man of the match', !!m.motm, m.motm ? m.motm.name : 'none');

    // 6. Penalties resolve: five kicks each decide a drawn match.
    m.score = [1, 1];
    m.startPenalties(state);
    check('penalties start', m.phase === 'penalties', m.phase);
    for (let i = 0; i < 20 && m.phase === 'penalties'; i++) {
      m.resolvePenalty(state, state.rng.int(0, 4));
    }
    check('penalties end in a result', m.phase === 'result', m.phase);
    check('penalties name a winner', m.winner !== null, `winner=${m.winner}`);

    // 7. The game renders without throwing.
    state.renderFrame(0);
    check('render frame draws', true);
  } catch (err) {
    lines.push(`FAIL self-test threw — ${err.message}`);
  }

  const passed = lines.filter((l) => l.startsWith('PASS')).length;
  const total = lines.length;
  lines.push(`SELFTEST ${passed}/${total} passed`);
  const el = document.getElementById('selftest');
  if (el) el.textContent = lines.join('\n');
  document.title = `SELFTEST ${passed}/${total}`;
  return lines;
}
