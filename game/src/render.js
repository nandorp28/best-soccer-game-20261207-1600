// render.js — everything drawn on the pitch: the lantern-lit quay, the
// marked pitch, the goals, the crowd in the stands, the players in their
// readable kits, and the ball (with its trail and its shadow when it rises).
// The HUD (top bar, side panel, banners, screens) lives in hud.js.

import { TEAMS, PITCH_SCREEN } from './config.js';
import {
  pitch, toScreen, scaleX, scaleY, goalLineX, penaltyBoxOf,
  sixYardBoxOf, centreCircleR, lanternRings,
} from './pitch.js';

const LINE = '#e8c15a'; // warm lantern gold for the markings
const STRIPE_A = '#0f5132';
const STRIPE_B = '#0d4429';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitchSurface(ctx, state) {
  const { x, y, w, h } = PITCH_SCREEN;
  // Mowing stripes, vertical bands.
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? STRIPE_A : STRIPE_B;
    ctx.fillRect(x + (w / bands) * i, y, w / bands + 1, h);
  }
  // Subtle vignette toward the touchlines.
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(0,0,0,0.18)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function drawPitchLines(ctx) {
  const { x, y, w, h } = PITCH_SCREEN;
  const P = (px, py) => toScreen(px, py);
  ctx.strokeStyle = LINE;
  ctx.fillStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  const mid = P(52.5, 0);
  ctx.beginPath();
  ctx.moveTo(mid.x, y);
  ctx.lineTo(mid.x, y + h);
  ctx.stroke();
  const c = P(52.5, 34);
  ctx.beginPath();
  ctx.arc(c.x, c.y, centreCircleR() * scaleX(), 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
  ctx.fill();
  // Boxes at both ends.
  for (const team of [0, 1]) {
    const box = penaltyBoxOf(team);
    const a = P(box.x0, box.y0);
    const b = P(box.x1, box.y1);
    ctx.strokeRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y);
    const six = sixYardBoxOf(team);
    const c1 = P(six.x0, six.y0);
    const c2 = P(six.x1, six.y1);
    ctx.strokeRect(Math.min(c1.x, c2.x), c1.y, Math.abs(c2.x - c1.x), c2.y - c1.y);
    // Penalty spot + arc.
    const spot = toScreen(team === 0 ? 11 : 94, 34);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 9.15 * scaleX(), team === 0 ? -0.9 : Math.PI - 0.9, team === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [0, 68]) {
      const corner = P(team === 0 ? 0 : 105, cy);
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  // A goal is a white frame + net at each end, drawn in perspective-lite.
  for (const team of [0, 1]) {
    const gx = goalLineX(team);
    const top = toScreen(gx, 34 - 6);
    const bot = toScreen(gx, 34 + 6);
    const depth = 14 * (team === 0 ? -1 : 1);
    const sx = scaleX();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + depth, top.y - 4);
    ctx.lineTo(bot.x + depth, bot.y + 4);
    ctx.lineTo(bot.x, bot.y);
    ctx.closePath();
    ctx.fill();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const yy = top.y + ((bot.y - top.y) / 6) * i;
      ctx.beginPath();
      ctx.moveTo(top.x, yy);
      ctx.lineTo(top.x + depth, yy - 4 + (8 / 6) * i);
      ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(top.x, top.y, 3.5, 0, Math.PI * 2);
    ctx.arc(bot.x, bot.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Label the end, just above the goal mouth, aligned so it never
    // runs off the pitch or under the side panel.
    ctx.fillStyle = 'rgba(248,250,252,0.75)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    if (team === 0) {
      ctx.textAlign = 'left';
      ctx.fillText('QUAY END', top.x + 8, top.y - 14);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText('PIER END', top.x - 8, top.y - 14);
    }
    ctx.textAlign = 'center';
    void sx;
  }
}

function drawLanternRings(ctx, state, time) {
  for (const ring of lanternRings()) {
    const c = toScreen(ring.x, ring.y);
    const r = ring.r * scaleX();
    const pulse = 1 + Math.sin(time * 2 + ring.x) * 0.08;
    const lit = state.match.charge > 0;
    // Glow.
    const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 2.2);
    glow.addColorStop(0, lit ? 'rgba(251,191,36,0.5)' : 'rgba(251,191,36,0.28)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    // The ring itself.
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251,191,36,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * pulse * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    // A little paper lantern hanging in the middle.
    ctx.fillStyle = '#ef4444';
    roundRect(ctx, c.x - 5, c.y - 7, 10, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(c.x - 5, c.y - 2, 10, 2);
    ctx.fillRect(c.x - 5, c.y + 3, 10, 2);
    // Name tag.
    ctx.fillStyle = 'rgba(232,193,90,0.9)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ring.name.toUpperCase(), c.x, c.y + r + 12);
  }
}

function drawStallsAndLights(ctx, state, time) {
  // Market stalls and string lights fill the band below the pitch: the
  // harbour world, where the crowd stands. (The band above the pitch is
  // the scoreboard bar, so the market lives down here.)
  const stalls = [
    { x: 60, label: 'FISH', color: '#f59e0b' },
    { x: 260, label: 'SPICE', color: '#ef4444' },
    { x: 460, label: 'TEA', color: '#2dd4bf' },
    { x: 660, label: 'NOODLE', color: '#f472b6' },
  ];
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const s of stalls) {
    // Awning.
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(s.x - 34, 688);
    ctx.lineTo(s.x + 34, 688);
    ctx.lineTo(s.x + 28, 698);
    ctx.lineTo(s.x - 28, 698);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(s.label, s.x, 696);
  }
  // String lights across the bottom band, swaying gently.
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(232,193,90,0.35)';
  const yy = 748;
  ctx.beginPath();
  ctx.moveTo(16, yy);
  ctx.quadraticCurveTo(448, yy + 10, 880, yy);
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const lx = 16 + t * 864;
    const ly = yy + Math.sin(t * Math.PI) * 10 + Math.sin(time * 1.5 + i) * 1.2;
    ctx.fillStyle = i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? '#f87171' : '#2dd4bf';
    ctx.beginPath();
    ctx.arc(lx, ly + 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  void state;
}

function drawCrowdStands(ctx, state) {
  const crowd = state.crowd;
  // Stands: a band of spectators above and below the pitch, plus the ends.
  for (const person of crowd.people) {
    let x, y;
    if (person.side === 0) {
      x = 30 + person.t * 820;
      y = 672 - person.jump;
    } else if (person.side === 1) {
      x = 30 + person.t * 820;
      y = 724 - person.jump;
    } else if (person.side === 2) {
      x = 4 - person.jump * 0.3;
      y = 90 + person.t * 560;
    } else {
      x = 1276 - 4 + person.jump * 0.3;
      y = 90 + person.t * 560;
    }
    // Keep the side-panel crowd out of the panel itself.
    if (x > 884 && person.side === 3) continue;
    ctx.fillStyle = person.hue;
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The wave: a bright band sweeping the stands after a goal.
  if (crowd.wave > 0) {
    const t = (crowd.waveT / 6) % 1;
    const wx = 30 + t * 820;
    ctx.fillStyle = 'rgba(251,191,36,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('〜〜〜', wx, 672);
    ctx.fillText('〜〜〜', wx, 724);
  }
}

function drawPlayer(ctx, state, p, time) {
  const s = toScreen(p.x, p.y);
  const team = TEAMS[p.team];
  const r = 11;
  const isControlled = state.controlled === p;
  const isCarrier = state.ball.owner === p;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + r * 0.8, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 4 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Direction tick.
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - r - 8);
    ctx.lineTo(s.x, s.y - r - 3);
    ctx.stroke();
  }

  // Body: shirt circle with number, shorts hint, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Head.
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(s.x, s.y - r * 0.45, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), s.x, s.y + r * 0.35);
  ctx.textBaseline = 'alphabetic';

  // Ball carrier gets a small marker; tired players get a sweat drop.
  if (isCarrier) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('●', s.x, s.y - r - 12);
  }
  if (p.tired) {
    ctx.fillStyle = '#93c5fd';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('💧', s.x + r + 4, s.y - r);
  }
  // Name tag for the controlled player and the carrier.
  if (isControlled || isCarrier) {
    ctx.fillStyle = 'rgba(8,19,29,0.85)';
    const label = `${p.name} · ${p.role}`;
    ctx.font = 'bold 10px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 10;
    roundRect(ctx, s.x - w / 2, s.y - r - 26, w, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, s.x, s.y - r - 16);
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const s = toScreen(ball.x, ball.y);
  const zPx = ball.z * 14; // height lifts the ball off the ground
  const r = (6 + ball.z * 1.2) * (ball.shot ? 1.15 : 1);

  // Trail when it travels fast (a pass that travels, a shot that rises).
  if (ball.trail.length > 1 && ball.speed() > 8) {
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < ball.trail.length; i++) {
      const t = toScreen(ball.trail[i].x, ball.trail[i].y);
      if (i === 0) ctx.moveTo(t.x, t.y);
      else ctx.lineTo(t.x, t.y);
    }
    ctx.stroke();
  }

  // Shadow stays on the ground; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 5, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  const by = s.y - zPx;
  // The ball: white with dark patches, and a gold rim when lantern-charged.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(s.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.match.charge > 0 ? '#fbbf24' : '#1f2937';
  ctx.lineWidth = state.match.charge > 0 ? 2.5 : 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(s.x, by, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.x - r * 0.55, by - r * 0.4, r * 0.18, 0, Math.PI * 2);
  ctx.arc(s.x + r * 0.55, by + r * 0.35, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  if (ball.z > 0.5) {
    ctx.fillStyle = 'rgba(248,250,252,0.8)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲', s.x, by - r - 6);
  }
}

function drawSetPieceMarker(ctx, state) {
  const sp = state.match.setPiece;
  if (!sp || state.match.phase === 'play') return;
  const s = toScreen(sp.x, sp.y);
  ctx.fillStyle = 'rgba(232,193,90,0.95)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${sp.kind.toUpperCase()} — ${TEAMS[sp.team].name}`, s.x, s.y - 18);
  ctx.strokeStyle = '#e8c15a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 12, 0, Math.PI * 2);
  ctx.stroke();
}

export function render(state, time) {
  const ctx = state.ctx;
  // Backdrop: the harbour night.
  ctx.fillStyle = '#08131d';
  ctx.fillRect(0, 0, 1280, 800);
  // Water shimmer strip along the very top.
  ctx.fillStyle = '#0b2536';
  ctx.fillRect(0, 56, 880, 6);
  ctx.fillStyle = 'rgba(45,212,191,0.25)';
  for (let i = 0; i < 40; i++) {
    const wx = 20 + i * 22 + Math.sin(time + i) * 3;
    ctx.fillRect(wx, 58, 10, 2);
  }

  drawPitchSurface(ctx, state);
  drawPitchLines(ctx);
  drawGoals(ctx);
  drawLanternRings(ctx, state, time);
  drawStallsAndLights(ctx, state, time);
  drawCrowdStands(ctx, state);

  // Players, sorted so lower ones draw last (a hint of depth).
  const all = [...state.teams[0], ...state.teams[1]].sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, state, p, time);
  drawBall(ctx, state);
  drawSetPieceMarker(ctx, state);

  // A thin gold frame around the pitch.
  ctx.strokeStyle = 'rgba(232,193,90,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH_SCREEN.x, PITCH_SCREEN.y, PITCH_SCREEN.w, PITCH_SCREEN.h);
}
