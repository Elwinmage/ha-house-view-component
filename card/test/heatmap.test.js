import { describe, expect, it } from 'vitest';
import { areaSensors, availableLayers, metricColor, metricText, nextLayer, roomMetric, roomMetrics } from '../src/heatmap.js';
import { roomMeasures } from '../src/ui-heatmap.js';

const sensor = (state, device_class) => ({ state: String(state), attributes: { device_class } });
const hass = {
  areas: { salon: { area_id: 'salon', temperature_entity_id: 'sensor.t_salon_main' }, cuisine: { area_id: 'cuisine' } },
  states: {
    'sensor.t_salon': sensor(19, 'temperature'),
    'sensor.t_salon_main': sensor(21.5, 'temperature'),
    'sensor.h_salon': sensor(52, 'humidity'),
    'sensor.co2_cuisine': sensor(1250, 'carbon_dioxide'),
    'sensor.t_cuisine': sensor('unavailable', 'temperature'),
  },
};
const AREA = {
  'sensor.t_salon': 'salon',
  'sensor.t_salon_main': 'salon',
  'sensor.h_salon': 'salon',
  'sensor.co2_cuisine': 'cuisine',
  'sensor.t_cuisine': 'cuisine',
};
const areaOf = (id) => AREA[id];

describe('heat maps', () => {
  it('takes the sensor the area names first, then the first of its kind', () => {
    expect(areaSensors(hass, 'temp', areaOf)).toEqual({ salon: 'sensor.t_salon_main', cuisine: 'sensor.t_cuisine' });
    expect(areaSensors(hass, 'co2', areaOf)).toEqual({ cuisine: 'sensor.co2_cuisine' });
    expect(areaSensors(hass, 'nope', areaOf)).toEqual({});
  });

  it('reads a value per room and leaves out what says nothing', () => {
    const rooms = { r1: 'salon', r2: 'cuisine', r3: 'garage' };
    expect(roomMetric(hass, 'temp', rooms, areaOf)).toEqual({ r1: 21.5 });
    expect(roomMetrics(hass, rooms, areaOf)).toEqual({ temp: { r1: 21.5 }, humidity: { r1: 52 }, co2: { r2: 1250 } });
  });

  it('colours a value between its stops', () => {
    expect(metricColor('temp', 10)).toBe('#4a90e2');
    expect(metricColor('temp', 40)).toBe('#e53935');
    expect(metricColor('temp', 20)).toBe('#7bd88f');
    expect(metricColor('co2', 600)).toMatch(/^#[0-9a-f]{6}$/);
    expect(metricColor('co2', null)).toBeNull();
    expect(metricColor('nope', 3)).toBeNull();
  });

  it('writes a value with its unit', () => {
    expect(metricText('temp', 21.46)).toBe('21.5 °C');
    expect(metricText('humidity', 48.4)).toBe('48 %');
    expect(metricText('co2', 'x')).toBe('');
  });

  it('goes through the maps that have something to show', () => {
    const m = { temp: { r1: 20 }, humidity: {}, co2: { r2: 900 } };
    expect(availableLayers(m)).toEqual(['none', 'temp', 'co2']);
    expect(nextLayer('none', m)).toBe('temp');
    expect(nextLayer('temp', m)).toBe('co2');
    expect(nextLayer('co2', m)).toBe('none');
    expect(nextLayer('humidity', m)).toBe('none');
  });

  it('sums up the measures of a room for its tooltip', () => {
    expect(roomMeasures({ temp: { r: 21 }, humidity: { r: 50 }, co2: {} }, 'r')).toBe('21.0 °C · 50 %');
    expect(roomMeasures({}, 'r')).toBeNull();
  });
});
