// input.js — keyboard and mouse, mapped to game actions. WASD or arrows to
// move, Space or Z to pass, X or K (or a mouse click on the pitch) to shoot,
// Shift to sprint, C to switch player, T to cycle tactics, 1/2 for difficulty,
// Enter to start, P to pause, M to mute. Clicks on the side panel are
// reported back so the HUD can treat them as buttons.

import { toPitch } from './pitch.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.mousePitch = null;
    this.clicked = null; // {x, y, pitch} consumed by the game loop
    this.pressed = new Set(); // keys pressed since last consume
    this.paused = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mousePitch = toPitch(this.mouseX, this.mouseY);
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.clicked = { x, y, pitch: toPitch(x, y) };
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  poll() {
    const k = this.keys;
    const left = k.has('a') || k.has('arrowleft');
    const right = k.has('d') || k.has('arrowright');
    const up = k.has('w') || k.has('arrowup');
    const down = k.has('s') || k.has('arrowdown');
    this.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    this.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    this.sprint = k.has('shift');
  }

  // True once for each physical press, until the loop consumes it.
  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  consume() {
    const pressed = new Set(this.pressed);
    this.pressed.clear();
    const clicked = this.clicked;
    this.clicked = null;
    return { pressed, clicked };
  }
}
