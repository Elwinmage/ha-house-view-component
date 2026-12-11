import { describe, expect, it } from 'vitest';
import { bestMatch, isActive, kindOf, momentsOf, parseWhen, summarize, summaryText } from '../src/summary.js';

const H = 3600000;
const T0 = Date.parse('2026-12-11T00:00:00Z');
const row = (h, state) => ({ t: T0 + h * H, state });
const timeline = {
  'binary_sensor.front_door': [row(0, 'off'), row(8.4, 'on'), row(8.5, 'off'), row(18, 'on'), row(18.1, 'off')],
  'binary_sensor.leak': [row(0, 'off'), row(18.5, 'on'), row(19.25, 'off')],
  'binary_sensor.kitchen_window': [row(0, 'off'), row(8, 'on'), row(9, 'off')],
  'binary_sensor.motion': [row(0, 'off'), row(3, 'on')],
  'binary_sensor.cam_cat': [row(0, 'off'), row(14.1, 'on'), row(14.2, 'off')],
  'person.lea': [row(0, 'home'), row(8.5, 'not_home'), row(18, 'home')],
  'person.hugo': [row(0, 'home')],
  'alarm_control_panel.house': [row(0, 'disarmed'), row(22, 'triggered')],
  'light.kitchen': [row(0, 'off'), row(7, 'on')],
};
const states = {
  'binary_sensor.front_door': { attributes: { device_class: 'door', friendly_name: 'Front door' } },
  'binary_sensor.leak': { attributes: { device_class: 'moisture', friendly_name: 'Laundry leak' } },
  'binary_sensor.kitchen_window': { attributes: { device_class: 'window', friendly_name: 'Kitchen window' } },
  'binary_sensor.motion': { attributes: { device_class: 'motion' } },
  'binary_sensor.cam_cat': { attributes: { friendly_name: 'Entrance cat' } },
  'person.lea': { attributes: { friendly_name: 'Léa' } },
};

describe('what happened at home', () => {
  it('knows what is going on', () => {
    expect(['on', 'open', 'home', 'detected', '2'].every(isActive)).toBe(true);
    expect(['off', 'closed', 'not_home', '0', '', 'abc'].some(isActive)).toBe(false);
  });

  it('finds when something started, and how long it lasted', () => {
    expect(momentsOf(timeline['binary_sensor.front_door'])).toEqual({
      times: [T0 + 8.4 * H, T0 + 18 * H],
      spans: [
        { from: T0 + 8.4 * H, to: T0 + 8.5 * H },
        { from: T0 + 18 * H, to: T0 + 18.1 * H },
      ],
    });
    // still on; from a later moment only; unavailable in between does not cut a span
    expect(momentsOf([row(1, 'on')], T0).spans).toEqual([{ from: T0 + H, to: null }]);
    expect(momentsOf(timeline['binary_sensor.front_door'], T0 + 10 * H).times).toEqual([T0 + 18 * H]);
    expect(momentsOf([row(1, 'on'), row(2, 'unavailable'), row(3, 'on'), row(4, 'off')]).times).toEqual([T0 + H]);
    expect(momentsOf(null)).toEqual({ times: [], spans: [] });
  });

  it('tells the kinds of things apart', () => {
    expect(kindOf('person.x', null)).toBe('person');
    expect(kindOf('lock.x', null)).toBe('door');
    expect(kindOf('alarm_control_panel.x', null)).toBe('alarm');
    expect(kindOf('binary_sensor.leak', states['binary_sensor.leak'])).toBe('alarm');
    expect(kindOf('binary_sensor.motion', states['binary_sensor.motion'])).toBe(null);
    expect(kindOf('light.kitchen', null)).toBe(null);
    expect(kindOf('binary_sensor.cam_cat', null, { 'binary_sensor.cam_cat': 'cat' })).toBe('seen');
  });

  it('sums the day up, what matters first', () => {
    const sum = summarize(timeline, states, T0, T0 + 24 * H, { 'binary_sensor.cam_cat': 'cat' });
    expect(sum.lines.map((l) => [l.kind, l.name])).toEqual([
      ['alarm', 'house'],
      ['alarm', 'Laundry leak'],
      ['seen', 'Entrance cat'],
      ['person', 'Léa'],
      ['door', 'Front door'],
      ['window', 'Kitchen window'],
    ]);
    expect(sum.absence).toBe(null); // Hugo stayed home
    const fmt = (t) => `${(t - T0) / H}h`;
    const w = {
      absence: 'away {from}-{to}',
      now: 'now',
      left: 'left {times}',
      back: 'back {times}',
      alarm: 'went off {times}',
      seen: 'seen {n} ({times})',
      opened: 'opened {n} ({times})',
    };
    expect(summaryText(sum, fmt, w)).toEqual([
      'house : went off 22h–now',
      'Laundry leak : went off 18.5h–19.25h',
      'Entrance cat : seen 1 (14.1h)',
      'Léa : left 8.5h, back 18h',
      'Front door : opened 2 (8.4h, 18h)',
      'Kitchen window : opened 1 (8h)',
    ]);
    // nobody home for a while
    const away = summarize({ 'person.lea': timeline['person.lea'] }, states, T0, T0 + 24 * H);
    expect(summaryText(away, fmt, w)[0]).toBe('away 8.5h-18h');
    expect(summaryText({ absence: { from: T0, to: null }, lines: [] }, fmt, w)).toEqual(['away 0h-now']);
    // a person who did not move, and nothing else
    expect(summarize({ 'person.hugo': timeline['person.hugo'] }, {}, T0 + H, T0 + 2 * H).lines).toEqual([]);
    expect(summarize(null, null, 0, 1)).toEqual({ lines: [], absence: null });
  });

  it('understands "when did…?" in every language', () => {
    expect(parseWhen('Quand est-ce que la porte d’entrée a été ouverte ?')).toBe('porte entree');
    expect(parseWhen('When did the cat go out?')).toBe('cat go');
    expect(parseWhen('Wann wurde die Garage geöffnet')).toBe('wurde garage');
    expect(parseWhen('quand le chat est-il sorti')).toBe('chat');
    expect(parseWhen('montre la cuisine')).toBe(null);
    expect(parseWhen('quand')).toBe(null);
  });

  it('finds what a question is about', () => {
    const c = [
      { ids: ['binary_sensor.front_door'], names: ['Porte d’entrée', 'Porte d’entrée Entrée'] },
      { ids: ['binary_sensor.garage'], names: ['Porte du garage'] },
      { ids: ['binary_sensor.cam_cat'], names: ['Minou', 'Chat'], pet: true },
    ];
    expect(bestMatch('porte entree', c).ids).toEqual(['binary_sensor.front_door']);
    expect(bestMatch('garages', c).ids).toEqual(['binary_sensor.garage']);
    expect(bestMatch('chat', c).pet).toBe(true);
    expect(bestMatch('piscine', c)).toBe(null);
    expect(bestMatch('x', null)).toBe(null);
  });
});
