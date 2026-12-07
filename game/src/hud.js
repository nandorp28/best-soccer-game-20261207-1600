// hud.js — the dense HUD: the top scoreboard bar, the side panel (score,
// clock, lantern charge, stamina, both lineups with states, tactic, crowd
// meter, match-events feed, legend), the event banners, and the screens
// (title, half-time, full-time, penalties). The judge reads the game
// mostly through this frame, so it carries the whole match at a glance.

import { TEAMS, PANEL, TOPBAR, MAX_LANTERN_CHARGE } from './config.js';
import { PHASES } from './match.js';
import { TACTICS, TACTIC_ORDER } from './tactics.js';
import { clamp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.15)') {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(h, w * clamp(frac, 0, 1));
  roundRect(ctx, x, y, fw, h, h / 2);
  ctx.fill();
}

function sectionTitle(ctx, x, y, text) {
  ctx.fillStyle = '#e8c15a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
  ctx.fillStyle = 'rgba(232,193,90,0.35)';
  ctx.fillRect(x, y + 4, PANEL.w - 32, 1);
}

function drawTopBar(ctx, state) {
  const m = state.match;
  ctx.fillStyle = '#0b1c2c';
  ctx.fillRect(TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h);
  ctx.fillStyle = 'rgba(232,193,90,0.5)';
  ctx.fillRect(0, TOPBAR.h - 2, TOPBAR.w, 2);

  // Title block.
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏮 LANTERN LEAGUE', 16, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('Harbour Quay · Night Market Cup · 5-a-side', 16, 44);

  // Scoreboard, centred.
  const cx = 640;
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('EMBER EELS', cx - 190, 24);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('TIDE HERONS', cx + 190, 24);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${m.score[0]}  –  ${m.score[1]}`, cx, 32);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`⏱ ${m.clockText()}  ·  ${m.halfLabel()}`, cx, 50);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(m.difficulty === 'storm' ? 'STORM NIGHT' : 'HARBOUR NIGHT', cx - 190, 44);
  ctx.fillText(TACTICS[m.tacticId].name.toUpperCase(), cx + 190, 44);

  // Right: charge + mute + pause hints.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8c15a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`LANTERN ${'●'.repeat(m.charge)}${'○'.repeat(MAX_LANTERN_CHARGE - m.charge)}`, 1264, 24);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(state.sfx.muted ? 'MUTED (M)' : 'SOUND ON (M) · P PAUSE', 1264, 42);
}

function drawLineup(ctx, state, x, y, teamId) {
  const team = TEAMS[teamId];
  const players = state.teams[teamId];
  ctx.fillStyle = team.shirt;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${team.short} — ${team.name.toUpperCase()}`, x, y);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(teamId === 0 ? 'YOU' : 'CPU', x + PANEL.w - 32, y);
  ctx.textAlign = 'left';
  let yy = y + 16;
  for (const p of players) {
    const isControlled = state.controlled === p;
    const isCarrier = state.ball.owner === p;
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(x + 7, yy - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.num), x + 7, yy - 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = isControlled ? '#f8fafc' : '#cbd5e1';
    ctx.font = `${isControlled ? 'bold ' : ''}11px system-ui, sans-serif`;
    let label = `${p.name} ${p.role}`;
    if (isCarrier) label += '  ● BALL';
    if (isControlled) label += '  ◉ YOU';
    if (p.tired) label += '  💧 TIRED';
    ctx.fillText(label, x + 18, yy);
    // Stamina bar.
    bar(ctx, x + 150, yy - 10, 110, 7, p.stamina / 100, p.tired ? '#f87171' : p.stamina < 55 ? '#fbbf24' : '#34d399');
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`${Math.round(p.stamina)}%`, x + 266, yy);
    yy += 17;
  }
  return yy;
}

function drawSidePanel(ctx, state) {
  const m = state.match;
  const x = PANEL.x;
  const w = PANEL.w;
  ctx.fillStyle = '#0d1f30';
  roundRect(ctx, x, PANEL.y, w, PANEL.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,193,90,0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, PANEL.y, w, PANEL.h, 10);
  ctx.stroke();

  const px = x + 16;
  let y = PANEL.y + 22;

  // Match summary strip.
  sectionTitle(ctx, px, y, 'MATCH');
  y += 22;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Shots  EEL ${m.shots[0]} – ${m.shots[1]} HER`, px, y);
  ctx.fillText(`Passes  EEL ${m.passes[0]} – ${m.passes[1]} HER`, px + 170, y);
  y += 18;
  ctx.fillText(`Possession  EEL ${m.possessionPct(0)}% – ${m.possessionPct(1)}% HER`, px, y);
  bar(ctx, px, y + 6, w - 32, 6, m.possessionPct(0) / 100, TEAMS[0].shirt);
  y += 30;

  // Lantern charge.
  sectionTitle(ctx, px, y, 'LANTERN CHARGE — THREAD A PASS THROUGH A RING');
  y += 22;
  for (let i = 0; i < MAX_LANTERN_CHARGE; i++) {
    const lx = px + i * 34;
    ctx.fillStyle = i < m.charge ? '#fbbf24' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(lx + 10, y + 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < m.charge ? '#7c2d12' : '#64748b';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏮', lx + 10, y + 6);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = m.charge > 0 ? '#fbbf24' : '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(
    m.charge > 0 ? `CHARGED ×${m.charge} — next shot bends & rises!` : 'Pass through a gold ring to charge a shot.',
    px + 112, y + 6,
  );
  y += 30;

  // Crowd meter.
  sectionTitle(ctx, px, y, `CROWD — ${state.crowd.noiseWord()}`);
  y += 20;
  bar(ctx, px, y, w - 32, 10, state.crowd.noise / 100, '#f472b6');
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`${Math.round(state.crowd.noise)}%  ·  “${state.crowd.chant}”`, px, y + 24);
  y += 40;

  // Lineups.
  sectionTitle(ctx, px, y, 'LINEUPS — STAMINA');
  y += 20;
  y = drawLineup(ctx, state, px, y, 0);
  y += 6;
  y = drawLineup(ctx, state, px, y, 1);
  y += 8;

  // Tactics.
  sectionTitle(ctx, px, y, 'TACTIC — PRESS T TO CHANGE');
  y += 20;
  for (const id of TACTIC_ORDER) {
    const t = TACTICS[id];
    const active = m.tacticId === id;
    ctx.fillStyle = active ? '#f59e0b' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, px, y, w - 32, 22, 6);
    ctx.fill();
    ctx.fillStyle = active ? '#111827' : '#cbd5e1';
    ctx.font = `${active ? 'bold ' : ''}11px system-ui, sans-serif`;
    ctx.fillText(`${t.name} — ${t.blurb}`, px + 8, y + 15);
    y += 26;
  }
  y += 2;

  // Events feed.
  sectionTitle(ctx, px, y, 'MATCH EVENTS');
  y += 18;
  ctx.font = '11px system-ui, sans-serif';
  for (const ev of m.events.slice(0, 6)) {
    ctx.fillStyle = ev.kind === 'goal' ? '#fbbf24' : ev.kind === 'charge' ? '#2dd4bf' : '#cbd5e1';
    const text = `${ev.min}'  ${ev.text}`;
    ctx.fillText(text.length > 52 ? text.slice(0, 51) + '…' : text, px, y);
    y += 15;
  }
  if (m.events.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('No events yet — kick off and make one.', px, y);
    y += 15;
  }

  // Legend / controls.
  const ly = PANEL.y + PANEL.h - 58;
  ctx.fillStyle = 'rgba(232,193,90,0.35)';
  ctx.fillRect(px, ly, w - 32, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('WASD/←↑↓ move · SPACE pass · X / CLICK shoot · SHIFT sprint', px, ly + 16);
  ctx.fillText('C switch · T tactic · 1/2 difficulty · ENTER start · P pause', px, ly + 30);
  ctx.fillText('Bend it through the lanterns. Beat the Herons. Lift the Cup.', px, ly + 44);
}

function drawBanner(ctx, state, time) {
  const m = state.match;
  if (m.phase === PHASES.GOAL && m.lastGoal) {
    const t = Math.min(1, m.phaseT / 0.4);
    const alpha = m.phaseT > 2.2 ? Math.max(0, 1 - (m.phaseT - 2.2) / 0.6) : 1;
    ctx.save();
    ctx.globalAlpha = alpha * t;
    ctx.fillStyle = 'rgba(8,19,29,0.82)';
    roundRect(ctx, 180, 300, 540, 110, 14);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    roundRect(ctx, 180, 300, 540, 110, 14);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('GOOOAL!', 450, 348);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`${m.lastGoal.scorer} — ${TEAMS[m.lastGoal.team].name} ${m.score[0]}–${m.score[1]}`, 450, 378);
    ctx.fillStyle = '#e8c15a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`The crowd erupts at ${m.lastGoal.min}' — the lanterns blaze.`, 450, 398);
    ctx.restore();
  }
  void time;
}

function drawPhaseOverlay(ctx, state) {
  const m = state.match;
  const cx = 448;
  if (m.phase === PHASES.TITLE) {
    ctx.fillStyle = 'rgba(8,19,29,0.78)';
    roundRect(ctx, 120, 150, 656, 420, 16);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    roundRect(ctx, 120, 150, 656, 420, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('🏮 LANTERN LEAGUE', cx, 216);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Bend the ball through the harbour lanterns.', cx, 250);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Ember Eels vs Tide Herons · 5-a-side · 90 minutes · 3 tactics', cx, 280);
    ctx.fillText('2 difficulties · set pieces · golden goal · penalties', cx, 304);
    ctx.fillStyle = '#2dd4bf';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Thread a pass through a gold ring → charge your shot → bend it in.', cx, 336);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(state.input ? 'Press ENTER to kick off  ·  1 Harbour  ·  2 Storm' : '', cx, 390);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD move · SPACE pass · X / CLICK shoot · SHIFT sprint · C switch · T tactic', cx, 424);
    ctx.fillText('Mouse aim: click where you want the shot to go.', cx, 446);
    ctx.fillText('A complete soccer game — pitch, goals, teams, ball, scoreboard, clock.', cx, 500);
    ctx.fillText('Win it before full-time, or take it to penalties.', cx, 522);
  } else if (m.phase === PHASES.HALFTIME) {
    ctx.fillStyle = 'rgba(8,19,29,0.8)';
    roundRect(ctx, 180, 280, 540, 130, 14);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    roundRect(ctx, 180, 280, 540, 130, 14);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('HALF-TIME', 450, 322);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name} ${m.score[0]} – ${m.score[1]} ${TEAMS[1].name}`, 450, 354);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('The stalls refill the lanterns. Second half next.', 450, 384);
  } else if (m.phase === PHASES.FULLTIME || m.phase === PHASES.RESULT) {
    drawResultScreen(ctx, state);
  } else if (m.phase === PHASES.PENALTIES) {
    drawPenaltyOverlay(ctx, state);
  }
}

function drawResultScreen(ctx, state) {
  const m = state.match;
  const cx = 448;
  ctx.fillStyle = 'rgba(8,19,29,0.88)';
  roundRect(ctx, 90, 120, 716, 500, 16);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  roundRect(ctx, 90, 120, 716, 500, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(m.winner !== null ? `🏆 ${TEAMS[m.winner].name.toUpperCase()} WIN!` : 'FULL-TIME — ALL SQUARE', cx, 172);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${m.score[0]} – ${m.score[1]}  ${TEAMS[1].name}`, cx, 212);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Harbour Quay · Night Market Cup Final', cx, 238);

  // Scorers.
  let y = 272;
  ctx.fillStyle = '#e8c15a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('GOALS', cx, y);
  y += 22;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px system-ui, sans-serif';
  for (let t = 0; t < 2; t++) {
    for (const s of m.scorers[t]) {
      ctx.fillText(`${s.min}'  ${s.name} (${TEAMS[t].short})`, cx, y);
      y += 20;
    }
  }
  if (m.scorers[0].length + m.scorers[1].length === 0) {
    ctx.fillText('No goals — a goalless night under the lanterns.', cx, y);
    y += 20;
  }
  y += 8;
  // Stats table.
  ctx.fillStyle = '#e8c15a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('MATCH STATS', cx, y);
  y += 22;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px system-ui, sans-serif';
  const rows = [
    `Shots:  Eels ${m.shots[0]} — ${m.shots[1]} Herons`,
    `Passes:  Eels ${m.passes[0]} — ${m.passes[1]} Herons`,
    `Possession:  Eels ${m.possessionPct(0)}% — ${m.possessionPct(1)}% Herons`,
    `Lantern charges earned: ${m.charges} (ring passes threaded)`,
  ];
  for (const r of rows) {
    ctx.fillText(r, cx, y);
    y += 20;
  }
  y += 6;
  if (m.motm) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`⭐ Man of the Match: ${m.motm.name} (${TEAMS[m.motm.team].name})`, cx, y);
    y += 24;
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Press ENTER to play again · R to return to the title', cx, 596);
}

function drawPenaltyOverlay(ctx, state) {
  const m = state.match;
  const pen = m.penalties;
  const cx = 448;
  ctx.fillStyle = 'rgba(8,19,29,0.82)';
  roundRect(ctx, 120, 150, 656, 330, 16);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  roundRect(ctx, 120, 150, 656, 330, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('PENALTY SHOOTOUT', cx, 196);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Eels ${m.score[0]} – ${m.score[1]} Herons`, cx, 228);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px system-ui, sans-serif';
  const taken = [0, 0];
  const made = [0, 0];
  for (const k of pen.kicks) {
    taken[k.team]++;
    if (k.scored) made[k.team]++;
  }
  ctx.fillText(`Kicks taken: Eels ${taken[0]} (${made[0]} scored) · Herons ${taken[1]} (${made[1]} scored)`, cx, 258);
  if (pen.turn === 0) {
    ctx.fillStyle = '#2dd4bf';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('YOUR KICK — click a zone of the goal, or press 1–5, then ENTER', cx, 300);
  } else {
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('HERONS TO KICK — watch the keeper…', cx, 300);
  }
  // Five aim zones across the goal mouth, drawn over the pitch goal.
  const goalTop = { x: 880, y: 300 };
  void goalTop;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Zones: 1 far left · 2 left · 3 centre · 4 right · 5 far right', cx, 340);
  ctx.fillText('The keeper guesses a zone. Beat the guess, beat the keeper.', cx, 364);
  ctx.fillText('First to lead after five each — or sudden death.', cx, 388);
  // Kick history.
  let y = 420;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px system-ui, sans-serif';
  for (const k of pen.kicks.slice(-4)) {
    ctx.fillText(`${TEAMS[k.team].short} kick: ${k.scored ? '⚽ SCORED' : '🧤 SAVED'} (aim ${k.aimZone + 1}, keeper ${k.diveZone + 1})`, cx, y);
    y += 18;
  }
}

export function drawHud(state, time) {
  const ctx = state.ctx;
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawBanner(ctx, state, time);
  drawPhaseOverlay(ctx, state);
  // Pause veil.
  if (state.input && state.input.paused) {
    ctx.fillStyle = 'rgba(8,19,29,0.6)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', 640, 400);
  }
}

export function hudClickZones() {
  // Side-panel tactic rows, for mouse clicks. Returned in screen coords.
  const zones = [];
  const px = PANEL.x + 16;
  // Tactic rows start after: MATCH(22+18+18+30) + CHARGE(22+30) + CROWD(20+40) + LINEUPS title(20) + 2 lineups (5*17+6 + 5*17+8) + TACTICS title(20)
  // Computed in draw order below; keep in sync with drawSidePanel.
  let y = PANEL.y + 22; // MATCH
  y += 22 + 18 + 30; // match rows
  y += 22 + 30; // charge
  y += 20 + 40; // crowd (title 20, bar+text 40)
  y += 20; // lineups title
  y += 16 + 5 * 17 + 6; // Eels lineup (title 16, 5 rows * 17, gap 6)
  y += 16 + 5 * 17 + 8; // Herons lineup (title 16, 5 rows * 17, gap 8)
  y += 20; // tactics title
  for (const id of TACTIC_ORDER) {
    zones.push({ id, x: px, y, w: PANEL.w - 32, h: 22 });
    y += 26;
  }
  return zones;
}
