import { describe, expect, it } from 'vitest';
import { ageText, lastSeen, normalizePet, petDetector, petsAt, seenSpot } from '../src/pets.js';

const now = Date.parse('2026-12-11T10:00:00Z');
const cams = [
  { id: 'c1', kind: 'camera', cat: 'binary_sensor.garden_cat', animal: 'binary_sensor.garden_animal' },
  { id: 'c2', kind: 'camera', animal: 'binary_sensor.terrace_animal' },
  { id: 'c3', kind: 'camera', dog: 'binary_sensor.drive_dog' },
];
const states = {
  'binary_sensor.garden_cat': { state: 'off', last_changed: '2026-12-11T09:30:00Z' },
  'binary_sensor.garden_animal': { state: 'off', last_changed: '2026-12-11T09:00:00Z' },
  'binary_sensor.terrace_animal': { state: 'off', last_changed: '2026-12-11T09:50:00Z' },
  'binary_sensor.drive_dog': { state: 'on', last_changed: '2026-12-11T08:00:00Z' },
};
const rigs = [
  { id: 'c1', pos: [0, 2.4, 0], yaw: 0, tilt: Math.PI / 4, range: 10, level: 'l0' },
  { id: 'c2', pos: [5, 2.4, 5], yaw: Math.PI / 2, tilt: 0, range: 10, level: null },
  { id: 'c3', pos: [9, 3, 9], yaw: Math.PI, tilt: 0.5, range: 20 },
];

describe('pets seen by the cameras', () => {
  it('normalizes a pet', () => {
    expect(normalizePet({ id: 'p', kind: 'fish' })).toMatchObject({ id: 'p', kind: 'cat', cameras: [] });
    expect(normalizePet(null, 1).color).toMatch(/^#/);
  });

  it('takes the most precise detector of a camera', () => {
    expect(petDetector(normalizePet({ kind: 'cat' }), cams[0])).toBe('binary_sensor.garden_cat');
    expect(petDetector(normalizePet({ kind: 'cat' }), cams[1])).toBe('binary_sensor.terrace_animal');
    expect(petDetector(normalizePet({ kind: 'cat' }), cams[2])).toBe('');
  });

  it('finds where a pet was last seen', () => {
    const cat = normalizePet({ id: 'minou', kind: 'cat' });
    expect(lastSeen(cat, cams, states, now)).toMatchObject({ cam: 'c2', now: false });
    expect(lastSeen(normalizePet({ kind: 'cat', cameras: ['c1'] }), cams, states, now).cam).toBe('c1');
    expect(lastSeen(normalizePet({ kind: 'dog' }), cams, states, now)).toMatchObject({ cam: 'c3', now: true, t: now });
    expect(lastSeen(cat, cams, {}, now)).toBe(null);
  });

  it('marks it on the ground the camera looks at', () => {
    expect(seenSpot(rigs[0], 2.4)).toEqual([0, 0, 2.4]);
    expect(seenSpot(rigs[1])).toEqual([11, 0, 5]);
    const list = petsAt(
      [
        { id: 'minou', name: 'Minou', kind: 'cat' },
        { id: 'x', kind: 'dog' },
      ],
      cams,
      rigs,
      states,
      now,
      { c1: 2.4 },
    );
    expect(list.map((p) => [p.id, p.cam, p.icon])).toEqual([
      ['pet:minou', 'c2', 'mdi:cat'],
      ['pet:x', 'c3', 'mdi:dog'],
    ]);
    expect(petsAt([{ id: 'm', kind: 'cat' }], cams, [], states, now)).toEqual([]);
  });

  it('says how long ago', () => {
    expect(ageText(null)).toBe('now');
    expect(ageText(30000)).toBe('now');
    expect(ageText(12 * 60000)).toBe('12 min');
    expect(ageText(3 * 3600000)).toBe('3 h');
    expect(ageText(72 * 3600000)).toBe('3 d');
  });
});
