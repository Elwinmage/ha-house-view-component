import { describe, expect, it } from 'vitest';
import { guessTargets, isRadar, metres, newRadar, normalizeRadar, radarPoints } from '../src/radar.js';

describe('mmWave radars', () => {
  it('keeps its fields', () => {
    expect(isRadar(newRadar('r'))).toBe(true);
    expect(isRadar(null)).toBe(false);
    const r = normalizeRadar({ id: 'r', targets: [{ x: 'sensor.a', y: 3 }, null, {}, {}, {}], aim: 999, flip: 1 });
    expect(r.targets).toEqual([
      { x: 'sensor.a', y: '' },
      { x: '', y: '' },
      { x: '', y: '' },
    ]);
    expect(r.aim).toBe(180);
    expect(r.flip).toBe(true);
    expect(normalizeRadar(null).aim).toBe(0);
    expect(normalizeRadar({ aim: 'x', targets: 'no' })).toMatchObject({ aim: 0, targets: [] });
  });

  it('finds the targets of a radar from one of them', () => {
    const ids = [
      'sensor.salon_target_1_x',
      'sensor.salon_target_1_y',
      'sensor.salon_target_2_x',
      'sensor.salon_target_2_y',
      'sensor.salon_target_3_x',
    ];
    expect(guessTargets('sensor.salon_target_2_y', ids)).toEqual([
      { x: 'sensor.salon_target_1_x', y: 'sensor.salon_target_1_y' },
      { x: 'sensor.salon_target_2_x', y: 'sensor.salon_target_2_y' },
    ]);
    // its presence sensor leads to its targets too
    expect(guessTargets('sensor.salon_presence', ids)).toHaveLength(2);
    expect(guessTargets('sensor.other', ids)).toEqual([]);
    expect(guessTargets(null, null)).toEqual([]);
  });

  it('reads a length in metres', () => {
    expect(metres({ state: '1500' })).toBe(1.5);
    expect(metres({ state: '150', attributes: { unit_of_measurement: 'cm' } })).toBe(1.5);
    expect(metres({ state: '1.5', attributes: { unit_of_measurement: 'm' } })).toBe(1.5);
    expect(metres({ state: '59.055', attributes: { unit_of_measurement: 'in' } })).toBeCloseTo(1.5, 3);
    expect(metres({ state: 'unavailable' })).toBe(null);
    expect(metres(null)).toBe(null);
  });

  it('places the targets in front of the radar', () => {
    const states = {
      'sensor.t1x': { state: '500' },
      'sensor.t1y': { state: '2000' },
      'sensor.t2x': { state: '0' },
      'sensor.t2y': { state: '0' },
      'sensor.t3x': { state: '0' },
      'sensor.t3y': { state: '-100' },
    };
    const radar = {
      targets: [
        { x: 'sensor.t1x', y: 'sensor.t1y' },
        { x: 'sensor.t2x', y: 'sensor.t2y' },
        { x: 'sensor.t3x', y: 'sensor.t3y' },
        { x: 'sensor.none', y: 'sensor.t1y' },
      ],
    };
    // on a wall facing south (+z): 2 m ahead, 0.5 m to its right (west, -x)
    expect(radarPoints(radar, states, { pos: [5, 1.8, 0], normal: [0, 1] }, 0)).toEqual([[4.5, 0, 2]]);
    expect(radarPoints({ ...radar, flip: true }, states, { pos: [5, 1.8, 0], normal: [0, 1] }, 0.1)).toEqual([[5.5, 0.1, 2]]);
    // off a wall, turned by its aim
    expect(radarPoints({ ...radar, aim: 90 }, states, { pos: [0, 1, 0], normal: null })).toEqual([[2, 0, 0.5]]);
    expect(radarPoints(radar, states, null)).toEqual([]);
  });
});
