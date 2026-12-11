import { describe, expect, it } from 'vitest';
import { atHome, guessKind, guessPeople, guessTrackers, normalizePerson, peopleAt, roomOfWord, roomWord } from '../src/presence.js';
import { buildPeople } from '../src/engine/people-3d.js';

const rooms = [
  { id: 'r1', name: 'Salon', level: 'l0', y: 0, centre: [2, 3] },
  { id: 'r2', name: 'Bureau', level: 'l1', y: 2.7, centre: [5, 1] },
];
const areas = { living: { area_id: 'living', name: 'Séjour' } };
const roomToArea = { r1: 'living' };
const states = {
  'person.alice': { state: 'home', attributes: { friendly_name: 'Alice', device_trackers: ['device_tracker.alice_phone'] } },
  'person.bob': { state: 'home', attributes: { friendly_name: 'Bob' } },
  'person.carl': { state: 'not_home', attributes: {} },
  'sensor.alice_phone_area': { state: 'Séjour', attributes: {} },
  'sensor.bob_room': { state: 'bureau', attributes: {} },
  'device_tracker.tag': { state: 'home', attributes: { area: 'living' } },
};

describe('people at home', () => {
  it('reads where a person is', () => {
    expect(roomWord(normalizePerson({ entity: 'person.alice', room: 'sensor.alice_phone_area' }), states)).toBe('Séjour');
    expect(roomWord(normalizePerson({ entity: 'device_tracker.tag' }), states)).toBe('living');
    expect(roomOfWord('sejour', rooms, roomToArea, areas)).toBe('r1');
    expect(roomOfWord('living', rooms, roomToArea, areas)).toBe('r1');
    expect(roomOfWord('Bureau', rooms, roomToArea, areas)).toBe('r2');
    expect(roomOfWord('garage', rooms, roomToArea, areas)).toBeNull();
  });

  it('knows who is at home', () => {
    expect(atHome(normalizePerson({ entity: 'person.alice' }), states)).toBe(true);
    expect(atHome(normalizePerson({ entity: 'person.carl' }), states)).toBe(false);
    expect(atHome(normalizePerson({ entity: 'device_tracker.tag' }), states)).toBe(true);
  });

  it('puts them in their rooms, side by side when they share one', () => {
    const people = [
      { id: 'a', entity: 'person.alice', room: 'sensor.alice_phone_area' },
      { id: 't', entity: 'device_tracker.tag', color: '#112233' },
      { id: 'b', entity: 'person.bob', room: 'sensor.bob_room' },
      { id: 'c', entity: 'person.carl', room: 'sensor.bob_room' },
    ];
    const at = peopleAt(people, states, rooms, roomToArea, areas);
    expect(at.map((p) => [p.id, p.room])).toEqual([
      ['a', 'r1'],
      ['t', 'r1'],
      ['b', 'r2'],
    ]);
    expect(at[0].pos).not.toEqual(at[1].pos);
    expect(at[2].pos).toEqual([5, 2.7, 1]);
    expect(at[1].color).toBe('#112233');
    const built = buildPeople(at);
    expect(built.count).toBe(3);
    built.tick(1);
    expect(built.labelAt('b')[1]).toBeGreaterThan(2.7);
    built.dispose();
  });

  it('finds the people of Home Assistant and the sensor of their room', () => {
    expect(guessPeople(states)).toEqual([
      { entity: 'person.alice', room: 'sensor.alice_phone_area', kind: 'phone' },
      { entity: 'person.bob', room: 'sensor.bob_room', kind: 'phone' },
      { entity: 'person.carl', room: '', kind: 'phone' },
    ]);
  });

  it('finds the objects Bermuda follows, and guesses what they are', () => {
    const st = {
      'sensor.alice_phone_area': { state: 'Séjour', attributes: { friendly_name: 'Alice phone Area' } },
      'sensor.cles_voiture_area': { state: 'Entrée', attributes: { friendly_name: 'Clés voiture Area' } },
      'sensor.galaxy_watch_area': { state: 'Bureau', attributes: { friendly_name: 'Galaxy Watch Area' } },
      'sensor.other_area': { state: 'x', attributes: {} },
    };
    const reg = {
      'sensor.alice_phone_area': { platform: 'bermuda' },
      'sensor.cles_voiture_area': { platform: 'bermuda' },
      'sensor.galaxy_watch_area': { platform: 'bermuda' },
      'sensor.other_area': { platform: 'template' },
    };
    expect(guessTrackers(st, reg, new Set(['sensor.alice_phone_area']))).toEqual([
      { entity: '', room: 'sensor.cles_voiture_area', name: 'Clés voiture', kind: 'keys' },
      { entity: '', room: 'sensor.galaxy_watch_area', name: 'Galaxy Watch', kind: 'watch' },
    ]);
    expect(guessKind('iPhone de Léa')).toBe('phone');
    expect(guessKind('Tile Mate')).toBe('tag');
    expect(guessKind('Portefeuille')).toBe('wallet');
    expect(guessKind('Sacha')).toBe('phone');
    expect(normalizePerson({ kind: 'nope' }).kind).toBe('phone');
  });

  it('marks each object by its kind', () => {
    const built = buildPeople([
      { id: 'a', kind: 'keys', color: '#ff0000', pos: [0, 0, 0] },
      { id: 'b', kind: 'cat', color: '#00ff00', pos: [1, 0, 1] },
      { id: 'c', kind: 'bag', pos: [2, 0, 1] },
      { id: 'd', kind: 'watch', pos: [2, 0, 1] },
      { id: 'e', kind: 'tag', pos: [2, 0, 1] },
      { id: 'f', kind: 'wallet', pos: [2, 0, 1] },
    ]);
    expect(built.count).toBe(6);
    built.tick(1.3);
    expect(built.labelAt('a')[1]).toBeGreaterThan(1);
    built.dispose();
  });
});
