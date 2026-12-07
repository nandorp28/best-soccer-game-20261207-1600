// crowd.js — the crowd around the harbour pitch: market-goers, stallholders
// and kids on the quay wall. Excitement rises with shots and goals, falls
// back in quiet spells, and drives the noise meter, the chants and the wave
// that rolls around the stands after a goal.

import { Rng } from './random.js';

const CHANTS = {
  goal: ['GOOOAL! THE LANTERNS ERUPT!', 'THE QUAY IS BOUNCING!', 'LIGHT THE LANTERNS!'],
  shot: ['OOOOH! Off the post?', 'Nearly! The crowd holds its breath…', 'What a strike!'],
  save: ['What a save! The keeper owns the Pier End!', 'Denied! The Herons groan.'],
  charge: ['The lanterns hum — charge building!', 'Thread it! Thread it!'],
  chance: ['The crowd rises…', 'A corner! The quay leans in.'],
  fulltime: ['Full-time at Harbour Quay — the lanterns dim.', 'The market applauds both teams.'],
  penalties: ['Penalties! Nobody sits down now.', 'Five kicks each. Breathe.'],
};

export class Crowd {
  constructor(seed = 7) {
    this.rng = new Rng(seed);
    this.excitement = 35; // 0..100
    this.noise = 30; // 0..100, what the meter shows
    this.wave = 0; // 0..1, the wave rolling after a goal
    this.waveT = 0;
    this.chant = 'The lanterns hum over Harbour Quay.';
    this.chantT = 0;
    this.people = [];
    // A few hundred spectators around the pitch, each with a seat and a colour.
    for (let i = 0; i < 260; i++) {
      this.people.push({
        side: this.rng.int(0, 3), // 0 top, 1 bottom, 2 left, 3 right
        t: this.rng.next(),
        hue: this.rng.pick(['#f59e0b', '#2dd4bf', '#f472b6', '#a78bfa', '#facc15', '#f8fafc', '#fb7185']),
        jump: 0,
        phase: this.rng.next() * Math.PI * 2,
      });
    }
  }

  react(kind, team) {
    const lines = CHANTS[kind];
    if (lines) {
      this.chant = this.rng.pick(lines);
      this.chantT = 4;
    }
    if (kind === 'goal') {
      this.excitement = 100;
      this.noise = 100;
      this.wave = 1;
      this.waveT = 0;
    } else if (kind === 'shot' || kind === 'chance') {
      this.excitement = Math.min(100, this.excitement + 25);
      this.noise = Math.min(100, this.noise + 30);
    } else if (kind === 'save') {
      this.excitement = Math.min(100, this.excitement + 15);
      this.noise = Math.min(100, this.noise + 20);
    } else if (kind === 'charge') {
      this.excitement = Math.min(100, this.excitement + 10);
    } else if (kind === 'fulltime' || kind === 'penalties') {
      this.excitement = 70;
      this.noise = 75;
    }
  }

  update(dt) {
    // Excitement decays toward a hum; noise follows it.
    this.excitement += (35 - this.excitement) * 0.08 * dt;
    this.noise += (this.excitement - this.noise) * 0.5 * dt;
    if (this.wave > 0) {
      this.waveT += dt;
      if (this.waveT > 6) this.wave = 0;
    }
    if (this.chantT > 0) this.chantT -= dt;
    // Individuals bounce with the noise.
    for (const p of this.people) {
      const target = this.noise > 60 ? Math.abs(Math.sin(this.waveT * 6 + p.phase)) * (this.noise / 100) * 5 : 0;
      p.jump += (target - p.jump) * 0.3;
    }
  }

  noiseWord() {
    if (this.noise >= 85) return 'ROARING';
    if (this.noise >= 65) return 'LOUD';
    if (this.noise >= 45) return 'BUZZING';
    if (this.noise >= 25) return 'MURMURING';
    return 'HUSHED';
  }
}
