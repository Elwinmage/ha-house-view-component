// The Easter rabbits: they come out of their burrow with a chocolate egg, run and hide it somewhere in the garden, go
// back for another one, and once every egg is hidden they take the air. How they live only, without three.js: drawn
// by engine/festive-3d.js, along the ways festive-layout.js finds.

const SPEED = 2.6; // m/s at a run
const STROLL = 1.1; // and when nothing presses
const HOP = 0.75; // metres of a hop
const HEIGHT = 0.2; // how high it goes
const TURN = 9; // radians per second
const POP = 0.5; // seconds to come out of the burrow, and to go back in
const LAY = 1.7; // seconds to hide an egg
const REST = [0.6, 2.5]; // seconds in the burrow between two eggs
const SIT = [2.5, 7]; // seconds sitting in the grass

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Warren {
  /**
   * @param {{ count: number, burrows: [number, number][], spots: [number, number][], garden: object, rand: () => number,
   *           laid?: Set<number>, gone?: Set<number> }} o
   *   spots: where each egg goes; laid: eggs hidden already (a view built again); gone: eggs found, never hidden again
   */
  constructor({ count, burrows, spots, garden, rand, laid = new Set(), gone = new Set() }) {
    this.garden = garden;
    this.burrows = burrows;
    this.spots = spots;
    this.rand = rand;
    this.laid = laid;
    this.gone = gone;
    this.asleep = false; // at night they stay in the burrow
    this.items = burrows.length
      ? Array.from({ length: count }, (_, i) => {
          const home = burrows[i % burrows.length];
          return {
            home,
            x: home[0],
            z: home[1],
            heading: rand() * Math.PI * 2,
            up: 0, // height over the ground (a hop)
            pitch: 0, // nose up or down (a hop, the head in the grass)
            size: 0, // 0 in the burrow .. 1 outside
            state: 'in',
            t: i * 1.3 + rand(),
            egg: -1, // the egg it carries
            way: null,
            phase: 0,
          };
        })
      : [];
  }

  /** An egg still to hide that no rabbit carries, or -1. */
  _next() {
    return this.spots.findIndex((_, i) => !this.laid.has(i) && !this.gone.has(i) && !this.items.some((b) => b.egg === i));
  }

  _between([lo, hi]) {
    return lo + (hi - lo) * this.rand();
  }

  _go(b, to, state) {
    const way = this.garden.path([b.x, b.z], to);
    if (!way) return false;
    b.way = way;
    b.state = state;
    b.phase = 0;
    return true;
  }

  /** What a rabbit does once it has finished what it was at. */
  _then(b) {
    if (b.state === 'in') {
      const egg = this._next();
      if (this.asleep || (egg < 0 && this.rand() < 0.4)) {
        b.t = this._between(SIT);
        return;
      }
      b.egg = egg;
      b.state = 'out';
      b.t = POP;
    } else if (b.state === 'out') {
      if (b.egg >= 0) {
        if (this._go(b, this.spots[b.egg], 'run')) return;
        // (no way there after all: the egg is put down where it was meant to go)
        this.laid.add(b.egg);
        b.egg = -1;
      }
      this._stroll(b);
    } else if (b.state === 'run') {
      b.state = 'lay';
      b.t = LAY;
    } else if (b.state === 'lay' || b.state === 'sit') {
      if (b.state === 'sit' && !this.asleep && this._next() < 0 && this.rand() < 0.75) return this._stroll(b);
      if (!this._go(b, b.home, 'home')) this._home(b);
    } else if (b.state === 'stroll') {
      b.state = 'sit';
      b.t = this._between(SIT);
    } else if (b.state === 'home') this._home(b);
    else {
      b.state = 'in';
      b.t = this._between(REST);
    }
  }

  _home(b) {
    b.state = 'dive';
    b.t = POP;
  }

  _stroll(b) {
    const a = this.rand() * Math.PI * 2;
    const d = 2 + this.rand() * 6;
    const to = this.garden.near(b.x + Math.cos(a) * d, b.z + Math.sin(a) * d, 2);
    if (to && this._go(b, to, 'stroll')) return;
    b.state = 'sit';
    b.t = this._between(SIT);
  }

  /** The rabbits `dt` seconds later. */
  tick(dt) {
    for (const b of this.items) {
      if (['run', 'home', 'stroll'].includes(b.state)) {
        this._run(b, dt);
        continue;
      }
      b.up = 0;
      b.t -= dt;
      if (b.state === 'out') b.size = Math.min(1, 1 - b.t / POP);
      else if (b.state === 'dive') b.size = Math.max(0, b.t / POP);
      else if (b.state === 'in') b.size = 0;
      // the head in the grass to hide the egg, and now and then to nibble
      const down = b.state === 'lay' ? Math.sin(Math.PI * Math.min(1, Math.max(0, 1 - b.t / LAY))) : 0;
      b.pitch = b.state === 'sit' ? 0.12 * Math.max(0, Math.sin(b.t * 2.1)) : 0.45 * down;
      if (b.state === 'lay' && b.egg >= 0 && b.t < LAY / 2) {
        this.laid.add(b.egg);
        b.egg = -1;
      }
      if (b.t <= 0) this._then(b);
    }
  }

  _run(b, dt) {
    let left = (b.state === 'stroll' ? STROLL : SPEED) * dt;
    while (left > 0 && b.way.length) {
      const [tx, tz] = b.way[0];
      const d = Math.hypot(tx - b.x, tz - b.z);
      if (d > 1e-6) {
        const to = Math.atan2(tx - b.x, tz - b.z);
        const turn = wrap(to - b.heading);
        b.heading += Math.sign(turn) * Math.min(Math.abs(turn), TURN * dt);
      }
      if (d <= left) {
        [b.x, b.z] = [tx, tz];
        b.way.shift();
      } else {
        b.x += ((tx - b.x) / d) * left;
        b.z += ((tz - b.z) / d) * left;
      }
      const went = Math.min(d, left);
      b.phase = (b.phase + went / HOP) % 1;
      left -= went;
    }
    b.up = HEIGHT * Math.sin(Math.PI * b.phase);
    b.pitch = -0.35 * Math.cos(Math.PI * b.phase);
    if (!b.way.length) {
      b.up = 0;
      this._then(b);
    }
  }
}
