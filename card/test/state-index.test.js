import { describe, expect, it } from 'vitest';

import { StateIndex, idsOf, idsWhere, markedOf } from '../src/state-index.js';

const st = (id, state = 'on', attributes = {}) => ({ entity_id: id, state, attributes });
const home = () => ({
  'light.salon': st('light.salon'),
  'sensor.salon_temp': st('sensor.salon_temp', '21', { device_class: 'temperature' }),
  'sensor.salon_co2': st('sensor.salon_co2', '600', { device_class: 'carbon_dioxide' }),
  'lighting.other': st('lighting.other'),
  'sensor.bare': { entity_id: 'sensor.bare', state: '3' },
  'sensor.cuisine_temp': st('sensor.cuisine_temp', '19', { device_class: 'temperature' }),
  'sensor.wa_salon': st('sensor.wa_salon', 'ok', { wa_room: true }),
  'light.cuisine': st('light.cuisine', 'off'),
});
/** A push of Home Assistant: a new object of states where only the entities given are new objects. */
const push = (states, changes) => ({ ...states, ...changes });

describe('entities by kind, without an index', () => {
  it('lists a domain and a device class of a domain, in the order of the states', () => {
    const states = home();
    expect(idsOf(states, 'light')).toEqual(['light.salon', 'light.cuisine']);
    expect(idsOf(states, 'sensor', 'temperature')).toEqual(['sensor.salon_temp', 'sensor.cuisine_temp']);
    expect(idsOf(states, 'sensor')).toHaveLength(5);
    expect(idsOf(states, 'vacuum')).toEqual([]);
    expect(idsOf(states, 'sensor', 'power')).toEqual([]);
  });

  it('lists the entities that carry a mark', () => {
    expect(markedOf(home(), 'wa_room')).toEqual(['sensor.wa_salon']);
    expect(markedOf(home(), 'other')).toEqual([]);
  });

  it('lists several kinds at once, in the order of the states', () => {
    const air = (domain, deviceClass) => domain === 'light' || (domain === 'sensor' && deviceClass === 'carbon_dioxide');
    expect(idsWhere(home(), 'air', air)).toEqual(['light.salon', 'sensor.salon_co2', 'light.cuisine']);
    expect(idsWhere(home(), 'bare', (domain, deviceClass) => domain === 'sensor' && deviceClass === undefined)).toEqual([
      'sensor.bare',
      'sensor.wa_salon',
    ]);
  });

  it('has nothing to list without states', () => {
    expect(idsOf(null, 'light')).toEqual([]);
    expect(idsOf(undefined, 'sensor', 'temperature')).toEqual([]);
    expect(idsWhere(null, 'any', () => true)).toEqual([]);
    expect(markedOf(null, 'wa_room')).toEqual([]);
  });

  it('reads the states again at every question: an object changed in place is seen', () => {
    const states = home();
    expect(idsOf(states, 'light')).toHaveLength(2);
    states['light.chambre'] = st('light.chambre');
    expect(idsOf(states, 'light')).toHaveLength(3);
  });
});

describe('entities by kind, in the states a card follows', () => {
  it('gives the same lists as without an index', () => {
    const states = home();
    const plain = [idsOf(states, 'light'), idsOf(states, 'sensor'), idsOf(states, 'sensor', 'temperature'), markedOf(states, 'wa_room')];
    new StateIndex().follow(states);
    expect([idsOf(states, 'light'), idsOf(states, 'sensor'), idsOf(states, 'sensor', 'temperature'), markedOf(states, 'wa_room')]).toEqual(
      plain,
    );
  });

  it('keeps its lists while the entities only change state', () => {
    const index = new StateIndex();
    const a = home();
    const shape = index.follow(a);
    const lights = idsOf(a, 'light');
    const temps = idsOf(a, 'sensor', 'temperature');
    const rooms = markedOf(a, 'wa_room');
    const lit = (domain) => domain === 'light';
    const named = idsWhere(a, 'lit', lit);
    expect(named).toEqual(lights);
    const b = push(a, {
      'light.cuisine': st('light.cuisine', 'on', { brightness: 120 }),
      'sensor.salon_temp': st('sensor.salon_temp', '22', { device_class: 'temperature' }),
      'sensor.wa_salon': st('sensor.wa_salon', 'airing', { wa_room: true, airing: true }),
    });
    expect(index.follow(b)).toBe(shape);
    expect(idsOf(b, 'light')).toBe(lights);
    expect(idsOf(b, 'sensor', 'temperature')).toBe(temps);
    expect(markedOf(b, 'wa_room')).toBe(rooms);
    expect(idsWhere(b, 'lit', lit)).toBe(named);
    expect(index.follow(b)).toBe(shape); // (the same push given twice)
  });

  it('makes them again when an entity comes', () => {
    const index = new StateIndex();
    const a = home();
    const shape = index.follow(a);
    expect(idsOf(a, 'light')).toHaveLength(2);
    const b = push(a, { 'light.chambre': st('light.chambre') });
    expect(index.follow(b)).not.toBe(shape);
    expect(idsOf(b, 'light')).toEqual(['light.salon', 'light.cuisine', 'light.chambre']);
    expect(idsOf(a, 'light')).toHaveLength(2); // (the states of before keep their own lists)
  });

  it('makes them again when an entity leaves', () => {
    const index = new StateIndex();
    const a = home();
    const shape = index.follow(a);
    expect(idsOf(a, 'light')).toHaveLength(2);
    const { 'light.cuisine': gone, ...b } = a;
    expect(gone.entity_id).toBe('light.cuisine');
    expect(index.follow(b)).not.toBe(shape);
    expect(idsOf(b, 'light')).toEqual(['light.salon']);
  });

  it('makes them again when an entity leaves while another comes', () => {
    const index = new StateIndex();
    const a = home();
    const shape = index.follow(a);
    expect(idsOf(a, 'light')).toHaveLength(2);
    const { 'light.cuisine': gone, ...rest } = a;
    expect(gone.state).toBe('off');
    const b = { ...rest, 'light.chambre': st('light.chambre') };
    expect(Object.keys(b)).toHaveLength(Object.keys(a).length);
    expect(index.follow(b)).not.toBe(shape);
    expect(idsOf(b, 'light')).toEqual(['light.salon', 'light.chambre']);
  });

  it('makes them again when an entity changes kind', () => {
    const index = new StateIndex();
    const a = home();
    const shape = index.follow(a);
    expect(idsOf(a, 'sensor', 'temperature')).toHaveLength(2);
    expect(markedOf(a, 'wa_room')).toHaveLength(1);
    const b = push(a, { 'sensor.bare': st('sensor.bare', '3', { device_class: 'temperature' }) });
    expect(index.follow(b)).not.toBe(shape);
    expect(idsOf(b, 'sensor', 'temperature')).toEqual(['sensor.salon_temp', 'sensor.bare', 'sensor.cuisine_temp']);
    const c = push(b, { 'sensor.wa_salon': st('sensor.wa_salon', 'ok', {}) });
    expect(index.follow(c)).not.toBe(index.follow(b));
    expect(markedOf(c, 'wa_room')).toEqual([]);
    const d = push(c, { 'sensor.salon_co2': { entity_id: 'sensor.salon_co2', state: '600' } }); // (its attributes gone)
    index.follow(d);
    expect(idsOf(d, 'sensor', 'carbon_dioxide')).toEqual([]);
  });

  it('keeps them when every state is a new object of the same kind (a demo, a replay)', () => {
    const index = new StateIndex();
    const a = home();
    const shape = index.follow(a);
    const lights = idsOf(a, 'light');
    const b = Object.fromEntries(Object.entries(a).map(([id, s]) => [id, { ...s, attributes: s.attributes && { ...s.attributes } }]));
    expect(index.follow(b)).toBe(shape);
    expect(idsOf(b, 'light')).toBe(lights);
  });

  it('lets several cards share the lists of the states they are all given', () => {
    const one = new StateIndex();
    const two = new StateIndex();
    const a = home();
    expect(two.follow(a)).toBe(one.follow(a));
    const lights = idsOf(a, 'light');
    const b = push(a, { 'light.salon': st('light.salon', 'off') });
    const shape = one.follow(b);
    expect(two.follow(b)).toBe(shape);
    expect(idsOf(b, 'light')).toBe(lights);
    // the second card is told first this time, and an entity leaves: both see it
    const { 'light.cuisine': gone, ...c } = b;
    expect(gone.state).toBe('off');
    expect(two.follow(c)).not.toBe(shape);
    expect(one.follow(c)).toBe(two.follow(c));
    expect(idsOf(c, 'light')).toEqual(['light.salon']);
    // a card that missed a push (hidden, in a picker) catches up with the others
    const d = push(c, { 'light.chambre': st('light.chambre') });
    const e = push(d, { 'light.salon': st('light.salon', 'on') });
    one.follow(d);
    one.follow(e);
    expect(two.follow(e)).toBe(one.follow(e));
    expect(idsOf(e, 'light')).toEqual(['light.salon', 'light.chambre']);
  });

  it('follows a card that goes from one home to another and back', () => {
    const index = new StateIndex();
    const real = home();
    const demo = { 'light.demo': st('light.demo') };
    index.follow(real);
    expect(idsOf(real, 'light')).toHaveLength(2);
    index.follow(demo);
    expect(idsOf(demo, 'light')).toEqual(['light.demo']);
    index.follow(real);
    expect(idsOf(real, 'light')).toEqual(['light.salon', 'light.cuisine']);
  });

  it('never keeps a mark it does not watch, and takes no states for an empty home', () => {
    const index = new StateIndex();
    const a = home();
    index.follow(a);
    expect(markedOf(a, 'airing')).toEqual([]);
    expect(markedOf(a, 'airing')).not.toBe(markedOf(a, 'airing'));
    expect(index.follow(null)).toBeNull();
    expect(index.follow(a)).not.toBeNull();
  });
});
