import { describe, expect, it } from 'vitest';
import { isNightTime, kioskOn, kioskOptions, kioskState, minutesOf } from '../src/kiosk.js';

describe('kiosk mode', () => {
  it('reads the times of the night', () => {
    expect(minutesOf('22:30')).toBe(1350);
    expect(minutesOf('07:00:00')).toBe(420);
    expect(minutesOf('7')).toBe(420);
    expect(minutesOf('25:00')).toBeNull();
    expect(minutesOf('')).toBeNull();
  });

  it('knows the night, over midnight, else from the sun', () => {
    const at = (h, m = 0) => new Date(2026, 11, 11, h, m);
    expect(isNightTime(at(23), '22:00', '07:00', 'above_horizon')).toBe(true);
    expect(isNightTime(at(6, 59), '22:00', '07:00', 'above_horizon')).toBe(true);
    expect(isNightTime(at(12), '22:00', '07:00', 'below_horizon')).toBe(false);
    expect(isNightTime(at(13), '12:00', '14:00', '')).toBe(true);
    expect(isNightTime(at(12), '', '', 'below_horizon')).toBe(true);
  });

  it('reads its options', () => {
    expect(kioskOptions({})).toEqual({ idle: 0, orbit: false, dim: 0, from: '', to: '' });
    expect(kioskOptions({ kiosk_idle: 99999, night_dim: 150, kiosk_orbit: true })).toMatchObject({ idle: 3600, dim: 0.9, orbit: true });
    expect(kioskOn(kioskOptions({}))).toBe(false);
    expect(kioskOn(kioskOptions({ night_dim: 40 }))).toBe(true);
  });

  it('goes idle, turns and dims', () => {
    const k = kioskOptions({ kiosk_idle: 60, kiosk_orbit: true, night_dim: 50 });
    expect(kioskState(k, 30000, 0, true)).toEqual({ idle: false, orbit: false, dim: 0 });
    expect(kioskState(k, 61000, 0, true)).toEqual({ idle: true, orbit: true, dim: 0.5 });
    expect(kioskState(k, 61000, 0, false).dim).toBe(0);
    expect(kioskState(kioskOptions({ night_dim: 30 }), 1, 0, true)).toEqual({ idle: false, orbit: false, dim: 0.3 });
  });
});
