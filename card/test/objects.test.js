// Objects of the catalog placed by hand: what is kept of one, the list to choose from, what an entity makes it show.
import { describe, expect, it } from 'vitest';

import { emptyEdits, normalizeEdits } from '../src/engine/edits.js';

import {
  SIZE,
  WARM,
  cleanLooks,
  cleanSize,
  entryMaterials,
  entryName,
  entrySize,
  glowOf,
  isActive,
  newPlaced,
  normalizePlaced,
  deviceMode,
  glowRoles,
  carryAlong,
  objectStates,
  cameraShown,
  partLook,
  screenKind,
  placed,
  placedName,
  searchObjects,
  sizeOf,
  standingOn,
  tintable,
} from '../src/objects.js';

const chair = {
  name: { en: 'Chair', fr: 'Chaise' },
  category: 'seating',
  keywords: ['chair', 'chaise'],
  parts: [
    { shape: 'box', width: 0.4, height: 0.45, depth: 0.4, color: '#8a6a45' },
    { shape: 'box', width: 0.4, height: 0.5, depth: 0.04, z: -0.18, elevation: 0.45, color: '#b8915f', tint: true },
  ],
};
const cooker = {
  name: { en: 'Cooker', fr: 'Cuisinière' },
  category: 'appliance',
  keywords: ['cooker'],
  parts: [{ shape: 'box', width: 0.6, height: 0.85, depth: 0.6, color: '#f1efea' }],
};
const odd = { name: { de: 'Ding' }, category: 'nonsense', parts: [{ shape: 'box', width: 1, height: 1, depth: 1, color: '#000000' }] };
const catalog = { chair, cooker, odd };

describe('a placed object', () => {
  it('keeps every field, whatever was saved', () => {
    expect(normalizePlaced({ id: 'a', object: 'chair' })).toEqual({
      id: 'a',
      object: 'chair',
      name: '',
      at: null,
      base: 0,
      level: null,
      room: null,
      rot: 0,
      lift: 0,
      on: '',
      size: null,
      color: '',
      looks: {},
      entity: '',
      tap: 'more-info',
      glow: true,
      screen: 'auto',
      room_light: true,
      cold: { door: '', temp: '', max: null, delay: 60 },
      camera: '',
      cameraWhen: 'trigger',
      cameraTrigger: '',
      cameraFor: 60,
      hidden: false,
    });
    const o = normalizePlaced({
      id: 'b',
      object: 'cooker',
      name: 'Gazinière',
      at: [1, 2],
      base: '2.5',
      level: 'l1',
      room: 'r1',
      rot: -90,
      size: [0.6, 0.9, 0.6],
      color: '#AABBCC',
      entity: 'switch.oven',
      tap: 'toggle',
      glow: false,
      hidden: 1,
    });
    expect(o).toMatchObject({
      at: [1, 2],
      base: 2.5,
      rot: 270,
      size: [0.6, 0.9, 0.6],
      color: '#aabbcc',
      tap: 'toggle',
      glow: false,
      hidden: true,
    });
    expect(placed(o)).toBe(true);
    const bad = normalizePlaced({ at: [1, 'x'], base: null, rot: 'x', color: 'red', tap: 'link', object: 3, name: 4, entity: 5 });
    expect(bad).toMatchObject({ id: '', object: '', name: '', at: null, base: 0, rot: 0, color: '', tap: 'more-info', entity: '' });
    expect(placed(bad)).toBe(false);
    expect(placed(null)).toBe(false);
    expect(normalizePlaced()).toMatchObject({ id: '' });
    expect(newPlaced('n', 'chair')).toMatchObject({ id: 'n', object: 'chair', at: null });
    expect(normalizePlaced({ camera: 'camera.door', cameraWhen: 'always', cameraFor: 9999 })).toMatchObject({
      camera: 'camera.door',
      cameraWhen: 'always',
      cameraFor: 600,
    });
    expect(normalizePlaced({ cameraWhen: 'never', cameraFor: 'x' })).toMatchObject({ cameraWhen: 'trigger', cameraFor: 60 });
  });

  it('shows a camera on a screen, always or after its trigger', () => {
    const now = Date.parse('2026-12-11T10:00:00Z');
    const states = {
      'camera.door': { state: 'idle', attributes: { friendly_name: 'Door', entity_picture: '/api/camera_proxy/camera.door?token=t' } },
      'binary_sensor.bell': { state: 'off', last_changed: '2026-12-11T09:59:30Z' },
      'binary_sensor.old': { state: 'off', last_changed: '2026-12-11T09:00:00Z' },
      'sensor.count': { state: '2' },
    };
    const o = (p) => normalizePlaced({ id: 'tv', object: 'tv', entity: '', ...p });
    expect(cameraShown(o({ camera: 'camera.door', cameraWhen: 'always' }), states, now)).toBe(true);
    expect(cameraShown(o({ camera: 'camera.door', cameraTrigger: 'binary_sensor.bell' }), states, now)).toBe(true);
    expect(cameraShown(o({ camera: 'camera.door', cameraTrigger: 'binary_sensor.old' }), states, now)).toBe(false);
    expect(cameraShown(o({ camera: 'camera.door', cameraTrigger: 'sensor.count' }), states, now)).toBe(true);
    expect(cameraShown(o({ camera: 'camera.door', cameraTrigger: 'binary_sensor.none' }), states, now)).toBe(false);
    expect(cameraShown(o({ camera: 'camera.door' }), states, now)).toBe(false);
    expect(cameraShown(o({ camera: 'camera.none', cameraWhen: 'always' }), states, now)).toBe(false);
    expect(cameraShown(o({}), states, now)).toBe(false);
    const ringing = { ...states, 'binary_sensor.bell': { state: 'on' } };
    expect(cameraShown(o({ camera: 'camera.door', cameraTrigger: 'binary_sensor.bell' }), ringing, now)).toBe(true);
    const catalog = { tv: { parts: [{ glow: 'screen' }] } };
    const out = objectStates([o({ camera: 'camera.door', cameraWhen: 'always' })], states, catalog, (p) => `http://ha${p}`, now);
    expect(out.tv.screen.kind).toBe('camera');
    expect(out.tv.screen.picture).toMatch(/^http:\/\/ha\/api\/camera_proxy\/camera\.door\?token=t&_=\d+$/);
    expect(out.tv.on).toBe(true);
    // a camera without a picture
    const bare = { ...states, 'camera.door': { state: 'idle', attributes: {} } };
    expect(objectStates([o({ camera: 'camera.door', cameraWhen: 'always' })], bare, catalog, undefined, now).tv.screen.picture).toBe('');
  });

  it('keeps a size within bounds, or none', () => {
    expect(cleanSize([0.01, 10, 1.234])).toEqual([SIZE[0], SIZE[1], 1.23]);
    expect(cleanSize([1, 2])).toBeNull();
    expect(cleanSize([1, 0, 1])).toBeNull();
    expect(cleanSize('1,1,1')).toBeNull();
  });
});

describe('entries of the catalog', () => {
  it('are named in the language of the user', () => {
    expect(entryName(chair, 'chair', 'fr')).toBe('Chaise');
    expect(entryName(chair, 'chair', 'fr-CA')).toBe('Chaise');
    expect(entryName(chair, 'chair', 'it')).toBe('Chair');
    expect(entryName(chair, 'chair')).toBe('Chair');
    expect(entryName(odd, 'odd', 'fr')).toBe('Ding');
    expect(entryName(undefined, 'gone', 'fr')).toBe('gone');
    expect(entryName({ name: {} }, 'x', null)).toBe('x');
    expect(placedName(normalizePlaced({ object: 'chair' }), catalog, 'fr')).toBe('Chaise');
    expect(placedName(normalizePlaced({ object: 'chair', name: 'Mine' }), catalog, 'fr')).toBe('Mine');
    expect(placedName(normalizePlaced({ object: 'chair' }), null, 'fr')).toBe('chair');
  });

  it('have the size of their parts, and a placed object its own', () => {
    expect(entrySize(chair)).toEqual([0.4, 0.95, 0.4]);
    expect(entrySize(null)).toBeNull();
    expect(entrySize({ parts: [] })).toBeNull();
    expect(sizeOf(normalizePlaced({ object: 'chair' }), catalog)).toEqual([0.4, 0.95, 0.4]);
    expect(sizeOf(normalizePlaced({ object: 'chair', size: [1, 1, 1] }), catalog)).toEqual([1, 1, 1]);
    expect(sizeOf(normalizePlaced({ object: 'gone' }), catalog)).toEqual([0.5, 0.5, 0.5]);
    expect(sizeOf(normalizePlaced({ object: 'gone' }), null)).toEqual([0.5, 0.5, 0.5]);
    expect(tintable(chair)).toBe(true);
    expect(tintable(cooker)).toBe(false);
    expect(tintable(null)).toBe(false);
  });

  it('are found by any of their names, sorted by family then by name', () => {
    expect(searchObjects(catalog, '', 'fr').map(([id]) => id)).toEqual(['chair', 'cooker', 'odd']);
    expect(searchObjects(catalog, 'cuisiniere', 'fr').map(([id]) => id)).toEqual(['cooker']);
    expect(searchObjects(catalog, 'CHAISE', 'en').map(([id, , name]) => [id, name])).toEqual([['chair', 'Chair']]);
    expect(searchObjects(catalog, 'appliance').map(([id]) => id)).toEqual(['cooker']);
    expect(searchObjects(catalog, 'chair cooker')).toEqual([]);
    expect(searchObjects(null)).toEqual([]);
    expect(
      searchObjects({ b: { name: { en: 'B' }, category: 'table' }, a: { name: { en: 'A' }, category: 'table' } }).map(([id]) => id),
    ).toEqual(['a', 'b']);
  });
});

describe('what an entity makes an object show', () => {
  it('lights it while the entity is on, in the colour of its light', () => {
    expect(isActive({ state: 'on' })).toBe(true);
    expect(isActive({ state: 'playing' })).toBe(true);
    expect(isActive({ state: 'off' })).toBe(false);
    expect(isActive(undefined)).toBe(false);
    expect(glowOf({ state: 'on', attributes: { rgb_color: [255, 128, 0.4] } })).toBe('#ff8000');
    expect(glowOf({ state: 'on', attributes: { rgb_color: [300, -2, 0] } })).toBe('#ff0000');
    expect(glowOf({ state: 'on', attributes: { rgb_color: [1, 2] } })).toBe(WARM);
    expect(glowOf({ state: 'on', attributes: {} })).toBe(WARM);
    expect(glowOf(null)).toBe(WARM);
    const list = [
      normalizePlaced({ id: 'lamp', object: 'x', entity: 'light.a' }),
      normalizePlaced({ id: 'tv', object: 'x', entity: 'media_player.tv', glow: false }),
      normalizePlaced({ id: 'off', object: 'x', entity: 'light.b' }),
      normalizePlaced({ id: 'gone', object: 'x', entity: 'light.gone' }),
      normalizePlaced({ id: 'plain', object: 'x' }),
    ];
    const states = {
      'light.a': { state: 'on', attributes: { rgb_color: [0, 0, 255] } },
      'media_player.tv': { state: 'playing', attributes: {} },
      'light.b': { state: 'off', attributes: {} },
    };
    expect(objectStates(list, states)).toEqual({
      lamp: { on: true, mode: 'on', glow: '#0000ff' },
      tv: { on: true, mode: 'playing', glow: null },
      off: { on: false, mode: 'off', glow: null },
      gone: { on: false, mode: 'off', glow: null },
    });
    expect(objectStates(null, states)).toEqual({});
    expect(objectStates(list, null).lamp).toEqual({ on: false, mode: 'off', glow: null });
  });
});

describe('the placed objects in the edits', () => {
  it('are kept apart from the plan, the broken ones left out', () => {
    expect(emptyEdits().objects).toEqual([]);
    const objects = [{ id: 'a', object: 'chair' }, null, { object: 'no-id' }, 'x'];
    expect(normalizeEdits({ objects }).objects).toEqual([{ id: 'a', object: 'chair' }]);
    expect(normalizeEdits({ objects: 'x' }).objects).toEqual([]);
  });
});

describe('the materials of a placed object', () => {
  it('keeps the looks given by the colour they replace, none empty', () => {
    expect(
      cleanLooks({ '#AABBCC': { color: '#FF0000', material: 'oak', x: 1 }, '#000000': {}, bad: { color: '#ffffff' }, '#111111': 'x' }),
    ).toEqual({
      '#aabbcc': { color: '#ff0000', material: 'oak' },
    });
    expect(cleanLooks({ '#111111': { color: 'red', material: '' } })).toEqual({});
    expect(cleanLooks(null)).toEqual({});
    expect(cleanLooks([1])).toEqual({});
    expect(normalizePlaced({ looks: { '#8A6A45': { material: 'walnut' } } }).looks).toEqual({ '#8a6a45': { material: 'walnut' } });
  });

  it('groups the parts of an entry by their colour, the largest first', () => {
    expect(entryMaterials(chair)).toEqual([
      { key: '#8a6a45', parts: 1, tint: false, share: expect.closeTo(0.9, 2) },
      { key: '#b8915f', parts: 1, tint: true, share: expect.closeTo(0.1, 2) },
    ]);
    expect(entryMaterials({ parts: [{ color: 'nope' }, { color: '#000000' }] })).toEqual([
      { key: '#000000', parts: 1, tint: false, share: 0 },
    ]);
    expect(entryMaterials(null)).toEqual([]);
  });

  it('draws a part with the look of its material, else the colour of the first versions, else its own', () => {
    const [leg, back] = chair.parts;
    expect(partLook(normalizePlaced({}), leg)).toEqual({ color: '#8a6a45', material: '', recolored: false });
    const old = normalizePlaced({ color: '#123456' });
    expect(partLook(old, back)).toEqual({ color: '#123456', material: '', recolored: false });
    expect(partLook(old, leg).color).toBe('#8a6a45');
    const dressed = normalizePlaced({ color: '#123456', looks: { '#b8915f': { material: 'velvet' }, '#8a6a45': { color: '#000000' } } });
    expect(partLook(dressed, back)).toEqual({ color: '#123456', material: 'velvet', recolored: false });
    expect(partLook(dressed, leg)).toEqual({ color: '#000000', material: '', recolored: true });
    expect(partLook(normalizePlaced({}), { color: 'x' }).color).toBe('#999999');
  });
});

describe('the parts that light up', () => {
  const tv = {
    name: { en: 'TV' },
    category: 'appliance',
    parts: [
      { shape: 'box', width: 1, height: 0.6, depth: 0.05, color: '#111111' },
      { shape: 'box', width: 0.9, height: 0.5, depth: 0.01, z: 0.03, color: '#1b2430', glow: 'screen' },
      { shape: 'box', width: 0.01, height: 0.01, depth: 0.01, color: '#5aa9ff', glow: 'led' },
    ],
  };
  const lampEntry = {
    name: { en: 'Lamp' },
    parts: [{ shape: 'cylinder', width: 0.3, height: 0.2, depth: 0.3, color: '#d9cbb2', glow: 'lamp' }],
  };

  it('are found in the entry', () => {
    expect([...glowRoles(tv)].sort()).toEqual(['led', 'screen']);
    expect([...glowRoles({ parts: [{ glow: 'sparkle' }, null] })]).toEqual([]);
    expect(glowRoles(null).size).toBe(0);
  });

  it('follow where the device stands', () => {
    const mp = (state) => deviceMode('media_player.tv', { state });
    expect(['off', 'standby', 'playing', 'paused', 'idle', 'on', 'buffering'].map(mp)).toEqual([
      'off',
      'standby',
      'playing',
      'paused',
      'on',
      'on',
      'on',
    ]);
    expect(deviceMode('switch.pc', { state: 'on' })).toBe('on');
    expect(deviceMode('switch.pc', { state: 'off' })).toBe('off');
    expect(deviceMode('select.pc', { state: 'standby' })).toBe('standby');
    expect(deviceMode('media_player.tv', { state: 'unavailable' })).toBe('off');
    expect(deviceMode('switch.pc', undefined)).toBe('off');
  });

  it('show a television for a media player and the pictures of a computer in turn, unless one is chosen', () => {
    expect(screenKind(normalizePlaced({ entity: 'media_player.tv' }))).toBe('tv');
    expect(screenKind(normalizePlaced({ entity: 'switch.pc' }))).toBe('cycle');
    expect(screenKind(normalizePlaced({ entity: 'switch.pc', screen: 'terminal' }))).toBe('terminal');
    expect(normalizePlaced({ screen: 'cinema', room_light: false })).toMatchObject({ screen: 'auto', room_light: false });
  });

  it('say what the screen shows, the shade glows, and the light thrown in the room', () => {
    const list = [
      normalizePlaced({ id: 'tv', object: 'tv', entity: 'media_player.tv' }),
      normalizePlaced({ id: 'pc', object: 'tv', entity: 'switch.pc', screen: 'game', room_light: false }),
      normalizePlaced({ id: 'lamp', object: 'lamp', entity: 'light.a' }),
    ];
    const states = {
      'media_player.tv': {
        state: 'playing',
        attributes: { app_name: 'Netflix', source: 'HDMI 1', media_title: 'A film', entity_picture: '/api/pic?x' },
      },
      'switch.pc': { state: 'on', attributes: {} },
      'light.a': { state: 'on', attributes: { rgb_color: [255, 0, 0] } },
    };
    const out = objectStates(list, states, { tv, lamp: lampEntry }, (p) => `http://ha${p}`);
    expect(out.tv).toEqual({
      on: true,
      mode: 'playing',
      glow: null,
      screen: { kind: 'tv', label: 'Netflix', title: 'A film', picture: 'http://ha/api/pic?x' },
      light: true,
    });
    expect(out.pc).toEqual({ on: true, mode: 'on', glow: null, screen: { kind: 'game', label: '', title: '', picture: '' }, light: false });
    expect(out.lamp).toEqual({ on: true, mode: 'on', glow: null, lamp: '#ff0000', light: true });
    // the input when no app is told; the default address of a picture
    states['media_player.tv'].attributes = { source: 'HDMI 1', entity_picture: '/p' };
    expect(objectStates(list, states, { tv }).tv.screen).toMatchObject({ label: 'HDMI 1', picture: '/p' });
    states['light.a'].state = 'off';
    expect(objectStates(list, states, { lamp: lampEntry }).lamp.lamp).toBeNull();
  });
});

describe('objects standing on others', () => {
  it('keeps how high an object is raised, and what it stands on', () => {
    expect(normalizePlaced({ lift: 9, on: 'desk' })).toMatchObject({ lift: 3, on: 'desk' });
    expect(normalizePlaced({ lift: -2, on: 4 })).toMatchObject({ lift: -0.5, on: '' });
    expect(normalizePlaced({})).toMatchObject({ lift: 0, on: '' });
  });

  it('finds what stands on an object, and on those, never going round in circles', () => {
    const list = [
      { id: 'desk' },
      { id: 'pc', on: 'desk' },
      { id: 'cup', on: 'pc' },
      { id: 'chair' },
      { id: 'a', on: 'b' },
      { id: 'b', on: 'a' },
      null,
    ];
    expect([...standingOn(list, 'desk')].sort()).toEqual(['cup', 'pc']);
    expect([...standingOn(list, 'chair')]).toEqual([]);
    expect([...standingOn(list, 'a')]).toEqual(['b']);
    expect([...standingOn(null, 'a')]).toEqual([]);
  });

  it('carries what stands on an object when it moves, turns or rises', () => {
    const list = [
      { id: 'desk', at: [0, 0], base: 0, rot: 0, lift: 0, level: 'l0', room: 'r0' },
      { id: 'pc', at: [1, 0], base: 0.75, rot: 10, on: 'desk', level: 'l0', room: 'r0' },
      { id: 'mouse', at: [1, 0.5], base: 0.75, rot: 0, on: 'desk', level: 'l0', room: 'r0' },
      { id: 'cup', at: null, on: 'desk' },
      { id: 'chair', at: [5, 5], base: 0, rot: 0 },
    ];
    const desk = list[0];
    const from = { ...desk, at: [...desk.at] };
    Object.assign(desk, { at: [2, 3], base: 1, rot: 90, lift: 0.1, level: 'l1', room: 'r1' });
    expect(carryAlong(list, 'desk', from, desk).sort()).toEqual(['cup', 'mouse', 'pc']);
    // a quarter turn: what was 1 m to the right (+x) is now 1 m toward -z
    expect(list[1]).toMatchObject({ at: [2, 2], base: 1.85, rot: 100, level: 'l1', room: 'r1' });
    expect(list[2]).toMatchObject({ at: [2.5, 2], base: 1.85, rot: 90 });
    expect(list[3].at).toBeNull();
    expect(list[4]).toMatchObject({ at: [5, 5], base: 0 });
    expect(carryAlong(list, 'chair', { at: [5, 5] }, list[4])).toEqual([]);
    expect(carryAlong(list, 'desk', { at: null }, desk)).toEqual([]);
  });
});
