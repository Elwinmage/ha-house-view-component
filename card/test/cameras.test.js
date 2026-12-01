import { describe, expect, it } from 'vitest';

import {
  CAM_ICON,
  WINDOW_DEFAULT,
  advancedCameraCard,
  cameraCardConfig,
  detectCount,
  detectionState,
  guessDetectors,
  isCamera,
  isNight,
  lightOn,
  lightWanted,
  newCamera,
  nextExpiry,
  normalizeCamera,
} from '../src/cameras.js';

const NOW = Date.parse('2026-11-30T20:00:00Z');
const ago = (ms) => new Date(NOW - ms).toISOString();
const cam = (over = {}) =>
  normalizeCamera({ id: 'c1', entity: 'camera.drive', person: 'sensor.drive_person', car: 'binary_sensor.drive_car', ...over });

describe('a camera on the plan', () => {
  it('is a placed label of its own kind, hung on a wall', () => {
    const fresh = newCamera('c1');
    expect(isCamera(fresh)).toBe(true);
    expect(isCamera({ id: 'x' })).toBe(false);
    expect(fresh).toMatchObject({ mount: 'wall', icon: CAM_ICON, display: 'icon', window: WINDOW_DEFAULT });
  });

  it('keeps its window in range', () => {
    expect(normalizeCamera({ id: 'c', window: 999 }).window).toBe(120);
    expect(normalizeCamera({ id: 'c', window: 0 }).window).toBe(1);
    expect(normalizeCamera({ id: 'c', window: 'soon' }).window).toBe(WINDOW_DEFAULT);
    expect(normalizeCamera(null).window).toBe(WINDOW_DEFAULT);
  });
});

describe('what a camera has seen', () => {
  it('counts what a detector says, however it says it', () => {
    expect(detectCount({ state: '3' })).toBe(3);
    expect(detectCount({ state: 'on' })).toBe(1);
    expect(detectCount({ state: 'Detected' })).toBe(1);
    expect(detectCount({ state: 'off' })).toBe(0);
    expect(detectCount({ state: 'clear' })).toBe(0);
    expect(detectCount({ state: '-2' })).toBe(0);
    expect(detectCount({ state: 'unavailable' })).toBe(null);
    expect(detectCount({ state: 'whatever' })).toBe(null);
    expect(detectCount(null)).toBe(null);
  });

  it('shows what is there and what has just gone, and nothing older', () => {
    const states = {
      'sensor.drive_person': { state: '2', last_changed: ago(1000) },
      'binary_sensor.drive_car': { state: 'off', last_changed: ago(2 * 60000) },
    };
    const seen = detectionState(cam({ window: 5 }), states, NOW);
    expect(seen.person).toMatchObject({ count: 2, seen: true, ageMs: 0 });
    expect(seen.car).toMatchObject({ count: 0, seen: true }); // gone two minutes ago, still shown
    expect(seen.alert).toBe(true);

    const old = detectionState(cam({ window: 1 }), states, NOW);
    expect(old.car.seen).toBe(false); // out of its window
    expect(old.alert).toBe(true); // the person is still there
  });

  it('says nothing when no entity is linked or when they say nothing', () => {
    const empty = detectionState(cam({ person: '', car: '' }), {}, NOW);
    expect(empty.alert).toBe(false);
    expect(empty.person).toEqual({ count: 0, seen: false, ageMs: null });
    const unknown = detectionState(cam(), { 'sensor.drive_person': { state: 'unknown' } }, NOW);
    expect(unknown.alert).toBe(false);
    // a detector that says no, with no time to go by, is not a detection
    const bare = detectionState(cam(), { 'sensor.drive_person': { state: '0' } }, NOW);
    expect(bare.person).toEqual({ count: 0, seen: false, ageMs: null });
  });

  it('says when the view has to look again, and when it has nothing to wait for', () => {
    const gone = { 'binary_sensor.drive_car': { state: 'off', last_changed: ago(60000) } };
    expect(nextExpiry([cam({ person: '', window: 5 })], gone, NOW)).toBe(4 * 60000);
    // something is there: it stays until it goes, there is nothing to time out
    const there = { 'sensor.drive_person': { state: '1', last_changed: ago(1000) } };
    expect(nextExpiry([cam({ car: '' })], there, NOW)).toBe(null);
    expect(nextExpiry([], {}, NOW)).toBe(null);
  });
});

describe('the entities of a camera', () => {
  it('finds them under the name of the camera, Frigate style', () => {
    const ids = ['binary_sensor.drive_person_occupancy', 'sensor.drive_car', 'sensor.other_person'];
    expect(guessDetectors('camera.drive', ids)).toEqual({
      person: 'binary_sensor.drive_person_occupancy',
      car: 'sensor.drive_car',
    });
    // the sub-stream of a camera carries the name of the main one
    expect(guessDetectors('camera.drive_sub', ids).person).toBe('binary_sensor.drive_person_occupancy');
    expect(guessDetectors('camera.garden', ids)).toEqual({});
    expect(guessDetectors('', ids)).toEqual({});
    expect(guessDetectors('camera.drive', null)).toEqual({});
  });
});

describe('the window of a camera', () => {
  it('uses the camera card that is installed, else the picture of Home Assistant', () => {
    expect(cameraCardConfig('camera.x', 'advanced-camera-card')).toEqual({
      type: 'custom:advanced-camera-card',
      cameras: [{ camera_entity: 'camera.x' }],
    });
    expect(cameraCardConfig('camera.x', 'frigate-card').type).toBe('custom:frigate-card');
    expect(cameraCardConfig('camera.x')).toMatchObject({ type: 'picture-entity', entity: 'camera.x', camera_view: 'live' });
  });

  it('looks for the card in the browser, and does without one', () => {
    expect(advancedCameraCard({ get: (tag) => tag === 'frigate-card' })).toBe('frigate-card');
    expect(advancedCameraCard({ get: () => true })).toBe('advanced-camera-card');
    expect(advancedCameraCard({ get: () => undefined })).toBe('');
    expect(advancedCameraCard(null)).toBe('');
    expect(advancedCameraCard({})).toBe('');
  });
});

describe('the light of a camera', () => {
  it('reads it on, however Home Assistant words it', () => {
    expect(lightOn({ state: 'on' })).toBe(true);
    expect(lightOn({ state: 'Open' })).toBe(true);
    expect(lightOn({ state: 'off' })).toBe(false);
    expect(lightOn({ state: 'unavailable' })).toBe(false);
    expect(lightOn(null)).toBe(false);
    expect(lightOn(undefined)).toBe(false);
  });

  it('calls it night from the sun of the scene, else from sun.sun', () => {
    expect(isNight(-0.3)).toBe(true);
    expect(isNight(0)).toBe(true);
    expect(isNight(0.4)).toBe(false);
    // no scene to read: Home Assistant has the last word
    expect(isNight(NaN, 'below_horizon')).toBe(true);
    expect(isNight(undefined, 'above_horizon')).toBe(false);
    expect(isNight(null)).toBe(false);
  });

  it('switches it on by itself only when it was asked for, it is dark and it is out', () => {
    const off = { state: 'off' };
    const lit = { state: 'on' };
    const c = cam({ light: 'light.drive', lightAuto: true });
    expect(lightWanted(c, off, true)).toBe(true);
    expect(lightWanted(c, lit, true)).toBe(false); // already on: nothing to do, and nothing to put back out
    expect(lightWanted(c, off, false)).toBe(false); // broad daylight
    expect(lightWanted(cam({ light: 'light.drive' }), off, true)).toBe(false); // by hand only
    expect(lightWanted(cam({ lightAuto: true }), off, true)).toBe(false); // no light linked
    expect(lightWanted(null, off, true)).toBe(false);
  });

  it('starts with no light, and keeps the choice a plain yes or no', () => {
    expect(newCamera('c').light).toBe('');
    expect(newCamera('c').lightAuto).toBe(false);
    expect(normalizeCamera({ id: 'c', lightAuto: 'yes' }).lightAuto).toBe(true);
    expect(normalizeCamera({ id: 'c' }).lightAuto).toBe(false);
  });
});
