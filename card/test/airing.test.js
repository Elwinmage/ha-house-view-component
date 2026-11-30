import { describe, it, expect } from 'vitest';
import { airingAlerts, airingEntities, airingRooms, AIRING_ICON, AIRING_KINDS } from '../src/airing.js';

const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes });
const room = (id, area, attrs = {}) =>
  st(`sensor.${id}_delta`, '2.1', { wa_room: true, area_id: area, airing: false, raining: false, windows_open: 0, ...attrs });
const byId = (...list) => Object.fromEntries(list.map((s) => [s.entity_id, s]));
const AREA = { 'binary_sensor.kitchen_a': 'k', 'binary_sensor.kitchen_b': 'k', 'binary_sensor.bed': 'b', 'binary_sensor.bath': 'k' };
const areaOf = (id) => AREA[id] || null;
const CONTACTS = ['binary_sensor.kitchen_a', 'binary_sensor.kitchen_b', 'binary_sensor.bed'];

describe('room sensors of Window Airing', () => {
  it('are found by their marker, not by their name, and an unavailable one is left out', () => {
    const states = byId(
      room('kitchen', 'k'),
      st('sensor.other', '1', { area_id: 'k' }),
      st('sensor.gone_delta', 'unavailable', { wa_room: true, area_id: 'b' }),
      st('sensor.almost', '1', { wa_room: 'yes' }),
    );
    expect(airingRooms(states).map((s) => s.entity_id)).toEqual(['sensor.kitchen_delta']);
    expect(airingRooms(null)).toEqual([]);
  });
});

describe('windows in alert', () => {
  it('shows nothing while no room is in alert', () => {
    const states = byId(room('kitchen', 'k', { airing_windows: [], rain_windows: [] }), st('binary_sensor.kitchen_a', 'on'));
    expect(airingAlerts(states, CONTACTS, areaOf)).toEqual({});
    expect(airingAlerts({}, CONTACTS, areaOf)).toEqual({});
  });

  it('takes the lists of the integration at their word: only the windows it names', () => {
    const states = byId(
      // winter: two windows open, one past its time
      room('kitchen', 'k', { airing: true, windows_open: 2, airing_windows: ['binary_sensor.kitchen_b'], rain_windows: [] }),
      st('binary_sensor.kitchen_a', 'on'),
      st('binary_sensor.kitchen_b', 'on'),
    );
    expect(airingAlerts(states, CONTACTS, areaOf)).toEqual({
      'binary_sensor.kitchen_b': { kind: 'airing', source: 'sensor.kitchen_delta' },
    });
  });

  it('an empty list means no window, even when the room says it is in alert', () => {
    const states = byId(room('kitchen', 'k', { airing: true, airing_windows: [] }), st('binary_sensor.kitchen_a', 'on'));
    expect(airingAlerts(states, CONTACTS, areaOf)).toEqual({});
  });

  it('without the lists (older integration), every open contact of the room in alert is shown', () => {
    const states = byId(
      room('kitchen', 'k', { airing: true, windows_open: 1 }),
      room('bed', 'b', { airing: false, windows_open: 1 }),
      st('binary_sensor.kitchen_a', 'on'),
      st('binary_sensor.kitchen_b', 'off'),
      st('binary_sensor.bed', 'on'),
      st('binary_sensor.bath', 'on'), // in the area, but linked to no opening of the plan
    );
    expect(airingAlerts(states, CONTACTS, areaOf)).toEqual({
      'binary_sensor.kitchen_a': { kind: 'airing', source: 'sensor.kitchen_delta' },
    });
  });

  it('without the lists, rain needs an open window, and a room without an area shows nothing', () => {
    const open = [st('binary_sensor.kitchen_a', 'on'), st('binary_sensor.bed', 'on')];
    const rain = byId(room('kitchen', 'k', { raining: true, windows_open: 1 }), ...open);
    expect(airingAlerts(rain, CONTACTS, areaOf)).toEqual({
      'binary_sensor.kitchen_a': { kind: 'rain', source: 'sensor.kitchen_delta' },
    });
    const dry = byId(room('kitchen', 'k', { raining: true, windows_open: 0 }), ...open);
    expect(airingAlerts(dry, CONTACTS, areaOf)).toEqual({});
    const nowhere = byId(room('kitchen', undefined, { airing: true, windows_open: 1 }), ...open);
    expect(airingAlerts(nowhere, CONTACTS, areaOf)).toEqual({});
  });

  it('rain wins over airing for the same window, whichever room says it', () => {
    const both = byId(room('kitchen', 'k', { airing_windows: ['binary_sensor.kitchen_a'], rain_windows: ['binary_sensor.kitchen_a'] }));
    expect(airingAlerts(both, CONTACTS, areaOf)['binary_sensor.kitchen_a'].kind).toBe('rain');
    const two = byId(
      room('a', 'k', { airing_windows: [], rain_windows: ['binary_sensor.kitchen_a'] }),
      room('b', 'k', { airing_windows: ['binary_sensor.kitchen_a'], rain_windows: [] }),
    );
    expect(airingAlerts(two, CONTACTS, areaOf)['binary_sensor.kitchen_a']).toEqual({ kind: 'rain', source: 'sensor.a_delta' });
    expect(AIRING_KINDS[0]).toBe('rain');
  });

  it('has a pictogram for every kind', () => {
    for (const kind of AIRING_KINDS) expect(AIRING_ICON[kind]).toMatch(/^mdi:/);
  });
});

describe('entities of Window Airing', () => {
  it('are the ones of its platform in the registry', () => {
    const registry = {
      'binary_sensor.kitchen_open_in_rain': { platform: 'window_airing' },
      'binary_sensor.kitchen_leak': { platform: 'zha' },
      'sensor.kitchen_delta': { platform: 'window_airing' },
      'sensor.broken': null,
    };
    expect([...airingEntities(registry)].sort()).toEqual(['binary_sensor.kitchen_open_in_rain', 'sensor.kitchen_delta']);
    expect(airingEntities(undefined).size).toBe(0);
  });
});
