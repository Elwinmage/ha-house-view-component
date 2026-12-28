import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fireworks, SHELLS, pickShell, rgbOf, sparksOf } from '../src/engine/fireworks.js';
import { seeded } from '../src/festive.js';

const camera = (y = 40) => {
  const c = new THREE.OrthographicCamera(-22, 22, 15, -15, 0.1, 600);
  c.position.set(40, y, 40);
  c.lookAt(0, 0, 0);
  c.updateMatrixWorld();
  return c;
};

describe('fireworks', () => {
  it('fires every kind of shell, its sparks all around', () => {
    const rand = seeded(4);
    const seen = new Set(Array.from({ length: 300 }, () => pickShell(rand)));
    expect(seen.size).toBe(SHELLS.length);
    for (const [name] of SHELLS) {
      const s = sparksOf(name, 60, rand);
      expect(s).toHaveLength(60);
      for (const { v, life } of s) {
        expect(v.every(Number.isFinite)).toBe(true);
        expect(life).toBeGreaterThan(1);
      }
    }
    expect(rgbOf('#ff8000').map((v) => Math.round(v * 255))).toEqual([255, 128, 0]);
  });

  it('plays for the time given, in the picture and over the ground, then rests', () => {
    for (const high of [40, 3]) {
      const f = new Fireworks({ rand: seeded(9), lite: true });
      const cam = camera(high);
      const opened = [];
      let bangs = 0;
      f.onBang = () => bangs++;
      const open = f._open.bind(f);
      f._open = (q) => {
        opened.push(q.to);
        open(q);
      };
      f.play(20, ['#ff0000', '#ffffff']);
      let flash = 0;
      for (let i = 0; i < 30 * 20; i++) flash = Math.max(flash, f.tick(1 / 30, cam, { groundY: 0, viewH: 30 }).k);
      expect(f.playing).toBe(false);
      expect(opened.length).toBeGreaterThan(15);
      expect(bangs).toBe(opened.length);
      expect(flash).toBeGreaterThan(0.5);
      for (const to of opened) {
        expect(to[1]).toBeGreaterThanOrEqual(7);
        const p = new THREE.Vector3(...to).project(cam);
        expect(Math.abs(p.x)).toBeLessThan(1);
      }
      for (let i = 0; i < 30 * 8; i++) f.tick(1 / 30, cam, {});
      expect(f.alive).toBe(false);
      expect(f.group.visible).toBe(false);
      f.dispose();
    }
  });

  it('starts afresh after a rest: no spark of the last show comes back', () => {
    const f = new Fireworks({ rand: seeded(2), lite: true });
    const cam = camera();
    f.play(3, ['#ff0000']);
    for (let i = 0; i < 30 * 12; i++) f.tick(1 / 30, cam, {});
    f.pop([0, 1, 0], ['#00ff00'], 1);
    const lives = f.life.array.filter((_, i) => i % 4 === 1 && f.life.array[i] > 0);
    expect(new Set(lives).size).toBe(1);
    expect(lives.length).toBe(20 * f.trail);
  });

  it('can be stopped, and mirrors its bursts in the water', () => {
    const f = new Fireworks({ rand: seeded(7), lite: true });
    const cam = camera();
    f.setWater([{ shape: new THREE.PlaneGeometry(4, 4), at: [0, 0, 5] }]);
    f.play(60, ['#0000ff']);
    let lit = 0;
    for (let i = 0; i < 30 * 6; i++) {
      f.tick(1 / 30, cam, {});
      lit = Math.max(lit, ...f.water.uniforms.uLight.value.map((v) => v.w));
    }
    expect(lit).toBeGreaterThan(0.5);
    f.stop();
    expect(f.playing).toBe(false);
    expect(f.queue).toEqual([]);
    f.setWater([]);
    expect(f.group.children).toHaveLength(1);
  });
});

describe('the finale', () => {
  it('never cuts a shell short to fire the next one', () => {
    const f = new Fireworks({ rand: seeded(12), lite: true });
    const cam = camera();
    const fill = f._fill.bind(f);
    f._fill = (slot, ...rest) => {
      const climbing = f.life.array[slot * f.per * 4 + 1] > 0 && f.ends[slot] > f.time;
      const opening = f._openingSlot === slot;
      expect(!climbing || opening).toBe(true);
      fill(slot, ...rest);
    };
    const open = f._open.bind(f);
    f._open = (q) => {
      f._openingSlot = q.slot;
      open(q);
      f._openingSlot = -1;
    };
    f.play(20, ['#ff0000']);
    for (let i = 0; i < 30 * 20; i++) f.tick(1 / 30, cam, {});
  });
});
