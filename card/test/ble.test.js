import { describe, expect, it } from 'vitest';
import { bleKind, keepReadings, locate, median, normalizeBle, rssiMetres, scannerSpots } from '../src/ble.js';

describe('bluetooth location', () => {
  it('reads its settings', () => {
    expect(normalizeBle(undefined)).toEqual({ tx: -59, n: 2.7, anchors: {} });
    expect(
      normalizeBle({ tx: 5, n: 'x', anchors: { A: { at: [1, 2], level: 'l0', y: 3 }, B: { at: [1] }, C: null, D: { at: [1, 2] } } }),
    ).toEqual({ tx: -30, n: 2.7, anchors: { A: { at: [1, 2], level: 'l0', y: 3 }, D: { at: [1, 2], level: null, y: 0 } } });
  });

  it('turns a signal into metres', () => {
    expect(rssiMetres(-59)).toBeCloseTo(1);
    expect(rssiMetres(-86, -59, 2.7)).toBeCloseTo(10, 0);
    expect(rssiMetres(-20)).toBe(0.3);
    expect(rssiMetres(-130)).toBe(30);
  });

  it('keeps the readings of the last seconds', () => {
    let h = keepReadings({}, [{ source: 'A', rssi: -60, age: 1 }, { source: 'B', rssi: -70, age: 40 }, { rssi: -1 }, null], 100000);
    expect(h).toEqual({ A: [{ t: 99000, rssi: -60 }] });
    // the same reading twice is one
    h = keepReadings(h, [{ source: 'A', rssi: -60, age: 1 }], 100000);
    expect(h.A.length).toBe(1);
    h = keepReadings(h, [{ source: 'A', rssi: -62 }], 110000);
    expect(h.A.map((r) => r.rssi)).toEqual([-60, -62]);
    expect(keepReadings(h, [], 130000)).toEqual({});
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it('finds a point from three scanners', () => {
    const at = [3, 1, 4];
    const anchors = [
      [0, 1, 0],
      [10, 1, 0],
      [0, 1, 10],
      [10, 1, 10],
    ];
    const r = locate([
      ...anchors.map((a) => ({ pos: a, level: 'l0', d: Math.hypot(a[0] - at[0], a[2] - at[2]) })),
      { pos: [5, 4, 5], level: 'l1', d: 12 },
      { pos: null, d: 1 },
    ]);
    expect(r.pos[0]).toBeCloseTo(3, 2);
    expect(r.pos[2]).toBeCloseTo(4, 2);
    expect(r.count).toBe(4);
    expect(r.level).toBe('l0');
    expect(r.radius).toBeGreaterThanOrEqual(1);
  });

  it('is wider with fewer scanners', () => {
    expect(locate([])).toBe(null);
    expect(locate([{ pos: [1, 1, 1], d: 2.5 }])).toEqual({ pos: [1, 1, 1], level: null, radius: 2.5, count: 1 });
    expect(locate([{ pos: [1, 1, 1], d: 0.2 }]).radius).toBe(1);
    const two = locate([
      { pos: [0, 1, 0], d: 3 },
      { pos: [8, 1, 0], d: 5 },
    ]);
    expect(two.pos[0]).toBeGreaterThan(1.5);
    expect(two.pos[0]).toBeLessThan(4.5);
    expect(two.radius).toBeGreaterThan(1);
    expect(two.count).toBe(2);
    // far apart, nothing agrees: the widest patch
    expect(
      locate([
        { pos: [0, 1, 0], d: 30 },
        { pos: [1, 1, 0], d: 30 },
      ]).radius,
    ).toBe(8);
  });

  it('places the scanners', () => {
    const settings = normalizeBle({ anchors: { HAND: { at: [2, 3], level: 'l1', y: 2.5 } } });
    const spots = scannerSpots(
      [
        { source: 'HAND', device_id: 'd1' },
        { source: 'DEV', device_id: 'd2' },
        { source: 'NONE', device_id: 'd3' },
        { source: null },
        { source: 'X' },
      ],
      { d1: { pos: [0, 0, 0] }, d2: { pos: [5, 1, 6], level: 'l0', approx: true } },
      settings,
    );
    expect(spots).toEqual({
      HAND: { pos: [2, 3.5, 3], level: 'l1', approx: false },
      DEV: { pos: [5, 1, 6], level: 'l0', approx: true },
    });
  });

  it('draws the right thing', () => {
    expect(bleKind('mdi:key-variant')).toBe('keys');
    expect(bleKind('mdi:watch')).toBe('watch');
    expect(bleKind('mdi:wallet')).toBe('wallet');
    expect(bleKind('mdi:bag-personal')).toBe('bag');
    expect(bleKind('mdi:cellphone')).toBe('phone');
    expect(bleKind('')).toBe('phone');
    expect(bleKind('mdi:tag')).toBe('tag');
  });
});
