// main.js — the wiring: builds the game state, runs the loop, and turns
// input into actions. The loop is: poll input -> move the human player ->
// run the AI -> move the ball -> resolve goals, saves and set pieces ->
// run the clock -> draw the pitch and the HUD. Staged shots (?shot=) and
// the headless self-test (?selftest=1) run through the same code.

import { CANVAS_W, CANVAS_H, TEAMS } from './config.js';
import { Rng, clamp } from './random.js';
import { Ball } from './ball.js';
import { Crowd } from './crowd.js';
import { SoundFX } from './audio.js';
import { Input } from './input.js';
import { Match, PHASES, nearestToBall, nearestOpponent } from './match.js';
import { makePlayers, updateAiPlayer, updateGoalkeeper, updateControlledPlayer, resetForKickoff } from './players.js';
import { tacticById, nextTactic } from './tactics.js';
import { render } from './render.js';
import { drawHud, hudClickZones } from './hud.js';
import { stageShot, runSelfTest } from './shots.js';
import { pitch } from './pitch.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');
const selfTest = params.get('selftest') === '1';
// ?demo=1: both teams play themselves at 12x speed, so a headless run can
// play a whole match end to end and report the score and the clock.
const demo = params.get('demo') === '1';
// ?sim=1: the same, but synchronous — the whole match runs in one tight
// loop through the real update() so a headless dump can read the result.
const sim = params.get('sim') === '1';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const state = {
  ctx,
  rng: new Rng(seed),
  ball: new Ball(),
  crowd: new Crowd(seed),
  sfx: new SoundFX(),
  input: new Input(canvas),
  match: null, // created below, needs the rng
  teams: [makePlayers(0), makePlayers(1)],
  controlled: null,
  time: 0,
  statusEl: document.getElementById('status'),
};

state.match = new Match(state.rng);
state.controlled = state.teams[0].find((p) => p.role === 'MF');

// The state object the match module reads for tactics.
Object.defineProperty(state, 'tactic', {
  get() {
    return tacticById(state.match.tacticId);
  },
});

function setStatus(text) {
  if (state.statusEl) state.statusEl.textContent = text;
}

function switchControlled() {
  // Switch to the teammate nearest the ball (not the keeper).
  const ball = state.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of state.teams[0]) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) state.controlled = best;
}

function aiKickoffTakerActs(dt) {
  // The AI team just won a kickoff / set piece: tap it forward and play.
  const m = state.match;
  if (m.phase !== PHASES.KICKOFF) return;
  if (m.kickoffTeam !== 1) return;
  if (m.phaseT < 0.4) return;
  m.beginPlay(state);
}

function updateAi(dt) {
  const m = state.match;
  const ball = state.ball;
  // Goalkeepers always track the ball.
  for (const team of state.teams) {
    const gk = team.find((p) => p.role === 'GK');
    updateGoalkeeper(gk, ball, dt);
  }
  // Outfield AI: the human's teammates support; the Herons play.
  for (const team of state.teams) {
    for (const p of team) {
      if (p.role === 'GK') continue;
      if (p.team === 0 && p === state.controlled) continue;
      updateAiPlayer(p, state, dt);
    }
  }
  // The AI carrier decides: dribble, pass or shoot.
  if (ball.owner && ball.owner.team === 1 && m.phase === PHASES.PLAY) {
    m.aiDecide(state, ball.owner, dt);
  }
  // The human's teammates never hold the ball still: if a teammate traps a
  // pass, control passes to them (handled in match.updatePossession).
}

function handlePhaseTiming(dt) {
  const m = state.match;
  m.phaseT += dt;
  if (m.phase === PHASES.KICKOFF && m.phaseT > 1.2) {
    // Human kickoff: wait for the tap (Enter/Space) or auto after 2.5s.
    if (m.kickoffTeam === 0 && m.phaseT > 2.5) m.beginPlay(state);
  }
  if (demo && m.phase === PHASES.KICKOFF && m.phaseT > 0.2) {
    // Demo/sim: no one is at the keyboard, so kick off at once.
    m.beginPlay(state);
  }
  if (m.phase === PHASES.GOAL && m.phaseT > 3.2) {
    // After the celebration, the conceding team kicks off — unless the
    // golden goal just ended the match.
    if (m.goldenGoal) {
      m.fullTime(state);
      return;
    }
    const conceding = 1 - (m.lastGoal ? m.lastGoal.team : 0);
    m.setupKickoff(state, conceding);
    m.phase = PHASES.KICKOFF;
    m.phaseT = 0;
    state.controlled = state.teams[0].find((p) => p.role === 'MF');
  }
  if (m.phase === PHASES.HALFTIME && m.phaseT > 4) {
    m.phase = PHASES.KICKOFF;
    m.phaseT = 0;
  }
  if (m.phase === PHASES.EXTRATIME && m.phaseT > 1.5) {
    m.phase = PHASES.KICKOFF;
    m.phaseT = 0;
  }
  if (m.phase === PHASES.FULLTIME && m.phaseT > 1) {
    // Full-time holds on the result screen; nothing to advance.
  }
}

function handlePendingTransitions() {
  const m = state.match;
  if (m._pendingEndHalf) {
    m._pendingEndHalf = false;
    m.endHalf(state);
  }
  if (m._pendingFullTime) {
    m._pendingFullTime = false;
    m.fullTime(state);
  }
  if (m._pendingPenalties) {
    m._pendingPenalties = false;
    m.startPenalties(state);
  }
}

function handleInput(dt) {
  const input = state.input;
  const m = state.match;
  input.poll();
  const { pressed, clicked } = input.consume();

  if (pressed.has('m')) state.sfx.toggleMute();
  if (pressed.has('p') && m.phase === PHASES.PLAY) input.paused = !input.paused;
  if (pressed.has('enter') || pressed.has(' ')) state.sfx.unlock();

  if (input.paused) return;

  // Title screen: Enter starts, 1/2 pick the difficulty.
  if (m.phase === PHASES.TITLE) {
    if (pressed.has('1')) m.difficulty = 'harbour';
    if (pressed.has('2')) m.difficulty = 'storm';
    if (pressed.has('enter') || clicked) {
      state.sfx.unlock();
      m.startMatch(state);
      setStatus('Kick-off! Ember Eels vs Tide Herons.');
    }
    return;
  }

  // Result screen: Enter plays again, R returns to the title.
  if (m.phase === PHASES.FULLTIME || m.phase === PHASES.RESULT) {
    if (pressed.has('enter')) {
      m.startMatch(state);
      setStatus('Kick-off! A new match under the lanterns.');
    }
    if (pressed.has('r')) {
      m.phase = PHASES.TITLE;
      m.phaseT = 0;
      resetForKickoff(state.teams[0], 0, true);
      resetForKickoff(state.teams[1], 1, false);
      state.ball.reset(pitch.cx, pitch.cy);
    }
    return;
  }

  // Penalties: click a zone of the goal, or press 1-5, to take the kick.
  if (m.phase === PHASES.PENALTIES) {
    const pen = m.penalties;
    if (pen && pen.turn === 0) {
      let zone = null;
      if (clicked && clicked.pitch) {
        // Clicking on the pitch near the goal picks a zone by height.
        const py = clamp(clicked.pitch.y, 28, 40);
        zone = clamp(Math.floor(((py - 28) / 12) * 5), 0, 4);
      }
      for (let i = 1; i <= 5; i++) {
        if (pressed.has(String(i))) zone = i - 1;
      }
      if (zone !== null) {
        m.resolvePenalty(state, zone);
        // The Herons answer at once.
        if (m.phase === PHASES.PENALTIES && m.penalties.turn === 1) {
          setTimeout(() => {
            if (state.match.phase === PHASES.PENALTIES && state.match.penalties.turn === 1) {
              state.match.resolvePenalty(state, state.rng.int(0, 4));
            }
          }, 900);
        }
      }
    }
    return;
  }

  // Tactic + difficulty keys work in play.
  if (pressed.has('t')) {
    m.tacticId = nextTactic(m.tacticId);
    m.addEvent(`Tactic: ${tacticById(m.tacticId).name} — ${tacticById(m.tacticId).blurb}`, 'info');
  }
  if (pressed.has('1')) m.difficulty = 'harbour';
  if (pressed.has('2')) m.difficulty = 'storm';

  // Side-panel tactic buttons (mouse).
  if (clicked) {
    for (const z of hudClickZones()) {
      if (clicked.x >= z.x && clicked.x <= z.x + z.w && clicked.y >= z.y && clicked.y <= z.y + z.h) {
        m.tacticId = z.id;
        m.addEvent(`Tactic: ${tacticById(m.tacticId).name}`, 'info');
        return;
      }
    }
  }

  // Kickoff: Space/Enter taps it off; a click on the pitch shoots.
  if (m.phase === PHASES.KICKOFF) {
    if (pressed.has(' ') || pressed.has('enter')) {
      if (m.kickoffTeam === 0) m.beginPlay(state);
    }
    return;
  }
  if (m.phase !== PHASES.PLAY) return;

  // In play: move the controlled player, pass, shoot, switch.
  const me = state.controlled;
  if (me) updateControlledPlayer(me, input, dt);
  if (pressed.has('c')) switchControlled();
  if (pressed.has(' ') || pressed.has('z')) {
    if (m.humanPass(state)) {
      setStatus(`${me ? me.name : 'Eels'} passes.`);
    }
  }
  if (pressed.has('x') || pressed.has('k')) {
    const aimY = state.input.mousePitch ? state.input.mousePitch.y : undefined;
    m.humanShoot(state, aimY);
  }
  if (clicked && clicked.pitch) {
    // A mouse click on the pitch shoots toward that spot's height.
    m.humanShoot(state, clicked.pitch.y);
  }
}

function update(dt) {
  const m = state.match;
  state.time += dt;
  handleInput(dt);
  if (state.input.paused) return;

  // Demo/sim mode: start the match on its own and drive the Eels with the AI.
  if ((demo || sim) && m.phase === PHASES.TITLE) {
    m.startMatch(state);
    setStatus('Demo: Eels vs Herons, both teams AI.');
  }
  if ((demo || sim) && m.phase === PHASES.PLAY) {
    const me = state.controlled;
    if (me && me.team === 0) {
      updateAiPlayer(me, state, dt);
      if (state.ball.owner === me) m.aiDecide(state, me, dt);
    }
  }

  handlePhaseTiming(dt);
  aiKickoffTakerActs(dt);

  if (m.phase === PHASES.PLAY) {
    updateAi(dt);
    state.ball.update(dt);
    m.updatePossession(state, dt);
    m.handleOutOfBounds(state);
    m.updateClock(dt);
    handlePendingTransitions();
  } else if (m.phase === PHASES.GOAL) {
    // Celebration: the ball settles in the net, the players hold.
    state.ball.update(dt);
  }
  state.crowd.update(dt);

  // Demo report: the headless run reads this from the DOM.
  if (demo) {
    state.demoFrames = (state.demoFrames || 0) + 1;
    if (state.demoFrames % 120 === 0) {
      const el = document.getElementById('selftest');
      const line = `DEMO ${m.clockText()} ${m.halfLabel()} EEL ${m.score[0]}-${m.score[1]} HER phase=${m.phase} shots=${m.shots} passes=${m.passes} charges=${m.charges} events=${m.events.length}`;
      if (el) el.textContent = line;
      document.title = line;
    }
  }
}

function renderFrame(time) {
  render(state, time);
  drawHud(state, time);
}

state.renderFrame = renderFrame;

// A synchronous full-match simulation through the real update(): both
// teams AI-driven, penalty kicks taken by the driver (the setTimeout the
// human game uses never fires in a synchronous run). Returns report lines.
function runSimulation(state) {
  const lines = [];
  const m = state.match;
  const dt = 1 / 60;
  let steps = 0;
  const maxSteps = 60000;
  while (steps < maxSteps) {
    if (m.phase === PHASES.PENALTIES && m.penalties) {
      m.resolvePenalty(state, state.rng.int(0, 4));
    }
    update(dt);
    steps++;
    if (m.phase === PHASES.FULLTIME || m.phase === PHASES.RESULT) break;
  }
  const check = (name, ok, detail = '') => {
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  };
  check('simulation reached full-time or a result', m.phase === PHASES.FULLTIME || m.phase === PHASES.RESULT, m.phase);
  check('clock ran to 90:00', m.minuteFloat >= 89.9, m.clockText());
  check('both teams shot', m.shots[0] > 0 && m.shots[1] > 0, `shots ${m.shots[0]}–${m.shots[1]}`);
  check('both teams passed', m.passes[0] > 0 && m.passes[1] > 0, `passes ${m.passes[0]}–${m.passes[1]}`);
  check('match events were recorded', m.events.length > 0, `${m.events.length} events`);
  check('a winner was decided', m.winner !== null, `score ${m.score[0]}–${m.score[1]}`);
  const passed = lines.filter((l) => l.startsWith('PASS')).length;
  lines.push(`SIM steps=${steps} final=${m.phase} score=EEL ${m.score[0]}–${m.score[1]} HER clock=${m.clockText()} shots=${m.shots} passes=${m.passes} charges=${m.charges} winner=${m.winner === null ? 'draw' : TEAMS[m.winner].name}`);
  lines.push(`SIMULATION ${passed}/${lines.length - 1} passed`);
  const el = document.getElementById('selftest');
  if (el) el.textContent = lines.join('\n');
  document.title = lines[lines.length - 1];
  return lines;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Demo mode runs the simulation 12x per frame so a headless run can
  // play a whole 90-minute match inside its virtual-time budget.
  const steps = demo ? 12 : 1;
  for (let i = 0; i < steps; i++) update(dt);
  renderFrame(state.time);
  requestAnimationFrame(loop);
}

// Boot: a staged shot, the self-test, the synchronous simulation, or the
// title screen.
if (shotName) {
  stageShot(state, shotName);
  state.sfx.muted = true;
  renderFrame(1.2);
} else if (selfTest) {
  const lines = runSelfTest(state);
  renderFrame(1.2);
  // Keep the result visible for a headless dump.
  console.log(lines.join('\n'));
} else if (sim) {
  const lines = runSimulation(state);
  renderFrame(state.time);
  console.log(lines.join('\n'));
} else {
  // Title screen: teams lined up for kickoff behind it.
  resetForKickoff(state.teams[0], 0, true);
  resetForKickoff(state.teams[1], 1, false);
  state.ball.reset(pitch.cx, pitch.cy);
  state.ball.owner = state.teams[0].find((p) => p.role === 'FW');
  state.match.phase = PHASES.TITLE;
  setStatus('Lantern League. Press Enter to kick off.');
  requestAnimationFrame(loop);
}

// Expose the state for debugging and for the play-test harness.
window.__lanternLeague = state;
void TEAMS;
void nearestOpponent;
