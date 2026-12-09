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
  objectStates,
  partLook,
  placed,
  placedName,
  searchObjects,
  sizeOf,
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
      size: null,
      color: '',
      looks: {},
      entity: '',
      tap: 'more-info',
      glow: true,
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
      lamp: { on: true, glow: '#0000ff' },
      tv: { on: true, glow: null },
      off: { on: false, glow: null },
      gone: { on: false, glow: null },
    });
    expect(objectStates(null, states)).toEqual({});
    expect(objectStates(list, null).lamp).toEqual({ on: false, glow: null });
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
