import { describe, expect, it } from 'vitest';
import {
  bulbsAlong,
  chainEdges,
  frontDoor,
  gardenGrid,
  hidingPlaces,
  roofEdges,
  spotBeside,
  swags,
  totalLength,
} from '../src/festive-layout.js';
import { Warren } from '../src/festive-bunnies.js';
import { seeded } from '../src/festive.js';

const quad = (a, b, c, d) => [...a, ...b, ...c, ...a, ...c, ...d];
const lineLength = (edges) => totalLength([edges]);

describe('edges of the roofs', () => {
  // 10 x 6 m, its ridge along x
  const gable = quad([0, 3, 0], [0, 5, 3], [10, 5, 3], [10, 3, 0]).concat(quad([0, 3, 6], [10, 3, 6], [10, 5, 3], [0, 5, 3]));

  it('follow the eaves and the verges of a gable roof, not its ridge', () => {
    const e = roofEdges([gable]);
    expect(e).toHaveLength(6);
    expect(lineLength(e)).toBeCloseTo(20 + 4 * Math.hypot(3, 2), 5);
    for (const { a, b, out } of e) {
      const m = [(a[0] + b[0]) / 2 + out[0] * 0.2, (a[2] + b[2]) / 2 + out[1] * 0.2];
      expect(m[0] < 0 || m[0] > 10 || m[1] < 0 || m[1] > 6).toBe(true);
    }
    const lines = chainEdges(e);
    expect(lines).toHaveLength(1); // one string all around
    lines[0].slice(1).forEach((x, i) => expect(x.a).toEqual(lines[0][i].b));
  });

  it('leave out the underside of a slab, and the seams of a mesh cut finely', () => {
    const top = quad([0, 3, 0], [4, 3, 0], [4, 3, 4], [0, 3, 4]);
    const under = quad([0, 2.8, 0], [4, 2.8, 0], [4, 2.8, 4], [0, 2.8, 4]);
    expect(lineLength(roofEdges([top, under]))).toBeCloseTo(16, 5);
    // two slabs side by side whose corners do not meet: the seam between them is no edge
    const next = quad([4, 3, 0], [8, 3, 0], [8, 3, 2], [4, 3, 2]).concat(quad([4, 3, 2], [8, 3, 2], [8, 3, 4], [4, 3, 4]));
    expect(lineLength(roofEdges([top, next]))).toBeCloseTo(24, 5);
  });

  it('leave out an edge tucked under a higher roof', () => {
    const low = quad([0, 2, 0], [4, 2, 0], [4, 2, 4], [0, 2, 4]);
    const high = quad([3, 5, -1], [9, 5, -1], [9, 5, 5], [3, 5, 5]);
    expect(lineLength(roofEdges([low, high]))).toBeCloseTo(24 + 12, 5);
  });

  it('are given a number of bulbs that stays drawable', () => {
    const lines = chainEdges(roofEdges([gable]));
    expect(bulbsAlong(lines, 0.5).length).toBeCloseTo(totalLength(lines) / 0.5, -1);
    expect(bulbsAlong(lines, 0.01, 100).length).toBeLessThanOrEqual(100);
    expect(bulbsAlong([], 0.5, 100)).toEqual([]);
  });

  it('hang along a fence between its posts', () => {
    const e = swags([0, 0], [6, 0], () => 1.5, { span: 2, sag: 0.2, cuts: 4 });
    expect(e).toHaveLength(12);
    const ys = e.map((x) => x.a[1]);
    expect(Math.max(...ys)).toBeCloseTo(1.5, 5);
    expect(Math.min(...ys)).toBeCloseTo(1.3, 5);
    expect(e.at(-1).b).toEqual([6, 1.5, 0]);
    expect(swags([0, 0], [0.1, 0], () => 1)).toEqual([]);
  });
});

describe('beside the front door', () => {
  const door = (over) => ({ type: 'door', width: 0.9, base: 0, out: [0, 1], center: [5, 1, 6], room: 'r1', ...over });

  it('takes the one seen first, then the entrance', () => {
    const names = { r1: 'Séjour', r2: 'Entrée' };
    const nameOf = (r) => names[r];
    const flat = () => 0;
    const [a, b] = [door(), door({ room: 'r2', out: [0, -1], center: [5, 1, 0] })];
    expect(frontDoor([a, b], flat, nameOf)).toBe(b);
    expect(frontDoor([a, b], flat, nameOf, [0, 10])).toBe(a);
    expect(frontDoor([door({ annex: true }), b], flat, nameOf, [0, 10])).toBe(b);
    expect(frontDoor([door({ base: 2.7 })], flat, nameOf)).toBeNull(); // upstairs
  });

  it('finds free ground, or none', () => {
    const spot = spotBeside(door(), 0.8, (x, z) => z > 6);
    expect(spot[1]).toBeGreaterThan(6.8);
    expect(Math.hypot(spot[0] - 5, spot[1] - 6)).toBeLessThan(4);
    expect(spotBeside(door(), 0.8, () => false)).toBeNull();
  });
});

describe('the garden of the rabbits', () => {
  // 20 x 20 m, a house in the middle, a fence cutting off its east side
  const house = (x, z) => x > 6 && x < 12 && z > 6 && z < 12;
  const garden = gardenGrid({
    box: { x0: 0, z0: 0, x1: 20, z1: 20 },
    open: (x, z) => !house(x, z),
    heightAt: (x, z) => (z > 17 ? 3 : 0),
    walls: [[16, -1, 16, 21]],
  });

  it('leads around the house, never through it', () => {
    const way = garden.path([4, 9], [14, 9]);
    expect(way[0]).toEqual([4, 9]);
    expect(way.at(-1)).toEqual([14, 9]);
    way.slice(1).forEach((b, i) => {
      const a = way[i];
      for (let k = 0; k <= 20; k++) expect(house(a[0] + ((b[0] - a[0]) * k) / 20, a[1] + ((b[1] - a[1]) * k) / 20)).toBe(false);
    });
  });

  it('stops at a fence and at a retaining wall', () => {
    expect(garden.path([4, 9], [18, 9])).toBeNull();
    expect(garden.joined([4, 9], [18, 9])).toBe(false);
    expect(garden.joined([4, 9], [4, 19])).toBe(false);
    expect(garden.joined([4, 9], [14, 9])).toBe(true);
    expect(garden.near(9, 9, 1)).toBeNull();
    expect(garden.path([9, 9], [4, 9])).toBeNull();
    for (const [x, z] of garden.points) expect(x < 16 && z <= 17 && !house(x, z)).toBe(true);
  });

  it('hides every egg where a rabbit can go, apart from one another', () => {
    const spots = hidingPlaces(garden, [2, 2], [[18, 9], [6, 5.5], [6.2, 5.5]], 12, seeded(3)); // prettier-ignore
    expect(spots).toHaveLength(12);
    spots.forEach((p, i) => {
      expect(garden.joined(p, [2, 2])).toBe(true);
      for (const q of spots.slice(i + 1)) expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThanOrEqual(1.6);
    });
  });

  it('is enough for the rabbits to hide all the eggs, then to play', () => {
    const spots = hidingPlaces(garden, [2, 2], [], 8, seeded(5));
    const laid = new Set();
    const gone = new Set([3]);
    const w = new Warren({ count: 3, burrows: [[2, 2]], spots, garden, rand: seeded(1), laid, gone });
    const states = new Set();
    for (let i = 0; i < 30 * 240; i++) {
      w.tick(1 / 30);
      for (const b of w.items) {
        states.add(b.state);
        // (they cut a corner by half a cell at most: the walls are given more room than that in the view)
        expect(b.x > 6.3 && b.x < 11.7 && b.z > 6.3 && b.z < 11.7).toBe(false);
        expect(b.size >= 0 && b.size <= 1).toBe(true);
      }
    }
    expect([...laid].sort()).toEqual([0, 1, 2, 4, 5, 6, 7]); // (the one found already is not hidden again)
    for (const s of ['in', 'out', 'run', 'lay', 'home', 'dive', 'stroll', 'sit']) expect(states.has(s), s).toBe(true);
    // at night they all go home
    w.asleep = true;
    for (let i = 0; i < 30 * 60; i++) w.tick(1 / 30);
    expect(w.items.every((b) => b.state === 'in' && b.size === 0)).toBe(true);
  });

  it('does without a burrow', () => {
    const w = new Warren({ count: 3, burrows: [], spots: [], garden, rand: seeded(1) });
    w.tick(1);
    expect(w.items).toEqual([]);
  });
});
