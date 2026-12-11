import { describe, expect, it } from 'vitest';
import { advance, buildTimeline, eventsOf, hassAt, lastAbsence, replayEntities, rowAt, statesAt } from '../src/replay.js';

const T0 = Date.parse('2026-12-10T10:00:00Z');
const s = (h) => (T0 + h * 3600000) / 1000;

const answer = {
  'light.salon': [
    { s: 'off', a: { friendly_name: 'Salon' }, lu: s(0) },
    { s: 'on', a: { brightness: 200 }, lu: s(2) },
    { s: 'off', lu: s(5) },
  ],
  'binary_sensor.door': [
    { state: 'off', attributes: { device_class: 'door' }, last_changed: new Date(T0).toISOString() },
    { state: 'on', attributes: { device_class: 'door' }, last_changed: new Date(T0 + 3 * 3600000).toISOString() },
  ],
  'person.alice': [
    { s: 'home', lu: s(0) },
    { s: 'not_home', lu: s(1) },
    { s: 'home', lu: s(4) },
  ],
  'binary_sensor.motion': [
    { s: 'off', lu: s(0) },
    { s: 'on', lu: s(1) },
  ],
};
const now = {
  'light.salon': { entity_id: 'light.salon', state: 'on', attributes: { friendly_name: 'Salon', color_mode: 'hs' } },
  'binary_sensor.door': { entity_id: 'binary_sensor.door', state: 'off', attributes: { device_class: 'door' } },
  'binary_sensor.motion': { entity_id: 'binary_sensor.motion', state: 'off', attributes: { device_class: 'motion' } },
  'person.alice': { entity_id: 'person.alice', state: 'home', attributes: {} },
  'sensor.t': { entity_id: 'sensor.t', state: '20', attributes: {} },
};

describe('going back in time', () => {
  it('asks for the domains followed and the entities watched', () => {
    expect(replayEntities(now, ['sensor.t', 'sensor.gone'])).toEqual([
      'binary_sensor.door',
      'binary_sensor.motion',
      'light.salon',
      'person.alice',
      'sensor.t',
    ]);
  });

  it('reads both forms of the history', () => {
    const tl = buildTimeline(answer);
    expect(tl['light.salon'].map((r) => r.state)).toEqual(['off', 'on', 'off']);
    expect(tl['light.salon'][2].attributes).toEqual({ brightness: 200 });
    expect(tl['binary_sensor.door'][1].t).toBe(T0 + 3 * 3600000);
    expect(rowAt(tl['light.salon'], T0 - 1)).toBeNull();
    expect(rowAt(tl['light.salon'], T0 + 3 * 3600000).state).toBe('on');
  });

  it('gives the states of a moment, and switches nothing', () => {
    const tl = buildTimeline(answer);
    const at = statesAt(now, tl, T0 + 2.5 * 3600000);
    expect(at['light.salon'].state).toBe('on');
    expect(at['light.salon'].attributes.color_mode).toBe('hs');
    expect(at['sensor.t'].state).toBe('20');
    const h = hassAt({ states: now, language: 'fr', callService: () => 'real' }, tl, T0);
    expect(h.language).toBe('fr');
    expect(h.states['light.salon'].state).toBe('off');
    expect(h.callService()).toBeInstanceOf(Promise);
  });

  it('lists the events worth it, newest first', () => {
    const ev = eventsOf(buildTimeline(answer), now);
    expect(ev.map((e) => [e.entity, e.state])).toEqual([
      ['person.alice', 'home'],
      ['binary_sensor.door', 'on'],
      ['person.alice', 'not_home'],
    ]);
  });

  it('finds the last time nobody was home', () => {
    const tl = buildTimeline(answer);
    expect(lastAbsence(tl, T0, T0 + 6 * 3600000)).toEqual({ from: T0 + 3600000, to: T0 + 4 * 3600000 });
    expect(lastAbsence({}, T0, T0 + 1)).toBeNull();
  });

  it('moves on and stops at the ends', () => {
    expect(advance(0, 1, 60, 0, 1e9)).toBe(60000);
    expect(advance(0, 1, 60, 0, 1000)).toBe(1000);
  });
});
