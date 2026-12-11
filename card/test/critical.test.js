import { describe, expect, it } from 'vitest';
import { co2Alarms, co2Threshold, homeEmpty, intruderAlarms, isCritical, rainWindowAlarms, viewAlarms } from '../src/critical.js';
import { criticalOf } from '../src/ui-general.js';

const states = {
  'sensor.salon_co2': { entity_id: 'sensor.salon_co2', state: '1800', attributes: { device_class: 'carbon_dioxide' } },
  'sensor.bureau_co2': { entity_id: 'sensor.bureau_co2', state: '700', attributes: { device_class: 'carbon_dioxide' } },
  'binary_sensor.window_kitchen': { entity_id: 'binary_sensor.window_kitchen', state: 'on', attributes: { device_class: 'window' } },
  'binary_sensor.door_front': { entity_id: 'binary_sensor.door_front', state: 'on', attributes: { device_class: 'door' } },
  'binary_sensor.drive_person': { entity_id: 'binary_sensor.drive_person', state: 'on', attributes: {} },
  'person.lea': { entity_id: 'person.lea', state: 'not_home', attributes: {} },
  'person.hugo': { entity_id: 'person.hugo', state: 'Work', attributes: {} },
};

describe('critical alarms', () => {
  it('reads the CO2 threshold', () => {
    expect(co2Threshold({})).toBe(1500);
    expect(co2Threshold({ co2_alarm: 0 })).toBe(0);
    expect(co2Threshold({ co2_alarm: 99999 })).toBe(5000);
    expect(co2Alarms(states, 1500)).toEqual(['sensor.salon_co2']);
    expect(co2Alarms(states, 0)).toEqual([]);
  });

  it('raises the windows open in the rain only', () => {
    expect(rainWindowAlarms(states, true)).toEqual(['binary_sensor.window_kitchen']);
    expect(rainWindowAlarms(states, false)).toEqual([]);
  });

  it('knows when the home is empty', () => {
    expect(homeEmpty(states)).toBe(true);
    expect(homeEmpty({ ...states, 'person.lea': { state: 'home' } })).toBe(false);
    expect(homeEmpty({})).toBe(null);
    expect(homeEmpty({ 'alarm_control_panel.house': { state: 'armed_away' } })).toBe(true);
  });

  it('raises a camera that sees someone while nobody is home', () => {
    const cams = [
      { id: 'c1', person: 'binary_sensor.drive_person' },
      { id: 'c2', person: 'binary_sensor.drive_person', intruder: false },
    ];
    expect(intruderAlarms(cams, states, true)).toEqual(['binary_sensor.drive_person']);
    expect(intruderAlarms(cams, states, false)).toEqual([]);
    expect(intruderAlarms([{ id: 'c', person: 'sensor.n' }], { 'sensor.n': { state: '2' } }, true)).toEqual(['sensor.n']);
    const own = viewAlarms(states, { cams, raining: true, co2: 1500 });
    expect(own.why).toEqual({
      'sensor.salon_co2': 'co2',
      'binary_sensor.window_kitchen': 'rain',
      'binary_sensor.drive_person': 'intruder',
    });
  });

  it('keeps the banner for the critical ones, with the choices made by hand', () => {
    const smoke = { entity_id: 'binary_sensor.smoke', state: 'on', attributes: { device_class: 'smoke' } };
    const tamper = { entity_id: 'binary_sensor.tamper', state: 'on', attributes: { device_class: 'tamper' } };
    const panel = { entity_id: 'alarm_control_panel.house', state: 'triggered', attributes: {} };
    const fridge = { entity_id: 'binary_sensor.fridge_door', state: 'on', attributes: { device_class: 'door' } };
    const crit = new Set(['binary_sensor.fridge_door']);
    expect(isCritical(smoke, crit, {})).toBe(true);
    expect(isCritical(tamper, crit, {})).toBe(false);
    expect(isCritical(panel, crit, {})).toBe(true);
    expect(isCritical(fridge, crit, {})).toBe(true);
    expect(isCritical(tamper, crit, { 'binary_sensor.tamper': true })).toBe(true);
    expect(isCritical(smoke, crit, { 'binary_sensor.smoke': false })).toBe(false);
    expect(isCritical(null, crit)).toBe(false);
    const card = { _criticalIds: crit, _data: { edits: { alarms: { banner: { 'binary_sensor.tamper': true } } } } };
    expect(criticalOf(card, [smoke, tamper, fridge]).length).toBe(3);
  });
});
