import { describe, expect, it } from 'vitest';
import { cleanCold, coldAlarms, coldMax, coldState, isCold, nextColdCheck, FRIDGE_MAX } from '../src/cold.js';
import { normalizePlaced, objectStates } from '../src/objects.js';

const NOW = Date.parse('2026-12-11T10:00:00Z');
const ago = (s) => new Date(NOW - s * 1000).toISOString();
const freezer = { category: 'appliance', cold: { max: -15 }, parts: [{ shape: 'box', width: 1, height: 0.85, depth: 0.6 }] };
const catalog = { 'chest-freezer': freezer, chair: { parts: [] } };

describe('fridges and freezers', () => {
  it('cleans what was saved', () => {
    expect(cleanCold(null)).toEqual({ door: '', temp: '', max: null, delay: 60 });
    expect(cleanCold({ door: 'binary_sensor.d', max: -99, delay: 9999 })).toEqual({
      door: 'binary_sensor.d',
      temp: '',
      max: -40,
      delay: 3600,
    });
    expect(isCold(freezer)).toBe(true);
    expect(isCold(catalog.chair)).toBe(false);
  });

  it('takes the threshold set, else the catalog, else a fridge', () => {
    expect(coldMax(cleanCold({ max: -18 }), freezer)).toBe(-18);
    expect(coldMax(cleanCold({}), freezer)).toBe(-15);
    expect(coldMax(cleanCold({}), null)).toBe(FRIDGE_MAX);
  });

  it('raises a door open for longer than its delay, and waits before', () => {
    const cold = { door: 'binary_sensor.d', delay: 60 };
    const open = (s) => ({ 'binary_sensor.d': { state: 'on', last_changed: ago(s) } });
    expect(coldState(cold, freezer, open(30), NOW)).toEqual({ open: true, temp: null, alarm: null, entity: '', wait: 30000 });
    expect(coldState(cold, freezer, open(90), NOW)).toMatchObject({ open: true, alarm: 'door', entity: 'binary_sensor.d' });
    expect(coldState(cold, freezer, { 'binary_sensor.d': { state: 'off' } }, NOW).open).toBe(false);
  });

  it('raises a temperature over the threshold', () => {
    const cold = { temp: 'sensor.t' };
    expect(coldState(cold, freezer, { 'sensor.t': { state: '-12' } }, NOW)).toMatchObject({ alarm: 'temp', temp: -12, entity: 'sensor.t' });
    expect(coldState(cold, freezer, { 'sensor.t': { state: '-19' } }, NOW).alarm).toBeNull();
    expect(coldState(cold, freezer, { 'sensor.t': { state: 'unavailable' } }, NOW).temp).toBeNull();
  });

  it('lists the placed freezers in alarm and the next check', () => {
    const list = [
      normalizePlaced({ id: 'f', object: 'chest-freezer', at: [0, 0], cold: { door: 'binary_sensor.d', temp: 'sensor.t' } }),
      normalizePlaced({ id: 'c', object: 'chair', at: [0, 0], cold: { temp: 'sensor.t' } }),
    ];
    const states = { 'binary_sensor.d': { state: 'on', last_changed: ago(10) }, 'sensor.t': { state: '-5' } };
    expect(coldAlarms(list, catalog, states, NOW)).toEqual([{ id: 'f', alarm: 'temp', entity: 'sensor.t' }]);
    expect(nextColdCheck(list, catalog, states, NOW)).toBe(50000);
    const out = objectStates(list, states, catalog, (p) => p, NOW);
    expect(out.f).toEqual({ on: false, mode: 'off', glow: null, open: true, alarm: 'temp' });
    expect(out.c).toBeUndefined();
  });
});

describe('doors of the catalog', async () => {
  const { objectMeshes } = await import('../src/engine/objects-3d.js');
  it('turns the parts of a side together about their common edge', () => {
    const entry = {
      parts: [
        { shape: 'box', width: 0.6, height: 1.8, depth: 0.6, color: '#ffffff' },
        { shape: 'box', width: 0.6, height: 1.8, depth: 0.04, z: 0.32, color: '#ffffff', door: 'left' },
        { shape: 'box', width: 0.02, height: 0.4, depth: 0.03, x: 0.25, z: 0.355, elevation: 1, color: '#cccccc', door: 'left' },
        { shape: 'box', width: 0.6, height: 0.05, depth: 0.6, elevation: 1.8, color: '#ffffff', door: 'lid' },
      ],
    };
    const meshes = objectMeshes(entry, normalizePlaced({ id: 'x', object: 'f' }), [0.6, 1.85, 0.68]);
    const doors = meshes.filter((m) => m.userData.role === 'door');
    expect(doors.map((m) => m.userData.hinge)).toEqual(['left', 'left', 'lid']);
    // the door and its handle share the hinge: the left edge of the door, at its front
    expect(doors[0].position.x).toBeCloseTo(doors[1].position.x);
    expect(doors[0].position.z).toBeCloseTo(doors[1].position.z);
    expect(doors[0].position.x).toBeLessThan(0);
  });
});
