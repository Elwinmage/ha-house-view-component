import { describe, expect, it } from 'vitest';
import { cleanEnergy, energyFlows, energyNow, energySensors, flowPace, powerText, powerW, prefsSensors } from '../src/energy.js';

const prefs = {
  energy_sources: [
    { type: 'solar', stat_energy_from: 'sensor.pv_kwh', stat_rate: 'sensor.pv_w' },
    { type: 'grid', flow_from: [], power: [{ stat_rate: 'sensor.grid_w' }] },
    { type: 'battery', stat_energy_from: 'x' },
  ],
};
const st = (v, unit = 'W') => ({ state: String(v), attributes: { unit_of_measurement: unit } });

describe('flow of energy', () => {
  it('reads the sensors of the energy dashboard, those chosen by hand first', () => {
    expect(prefsSensors(prefs)).toEqual({ solar: 'sensor.pv_w', grid: 'sensor.grid_w', battery: '' });
    expect(prefsSensors(null)).toEqual({ solar: '', grid: '', battery: '' });
    expect(energySensors({ grid: 'sensor.meter' }, prefs)).toMatchObject({ solar: 'sensor.pv_w', grid: 'sensor.meter', battery: '' });
    expect(cleanEnergy(null).show).toBe(false);
  });

  it('reads powers in any unit', () => {
    expect(powerW(st(1.5, 'kW'))).toBe(1500);
    expect(powerW(st('x'))).toBeNull();
    expect(powerText(850)).toBe('850 W');
    expect(powerText(3240)).toBe('3.2 kW');
    expect(powerText(null)).toBe('—');
  });

  it('works out the house when no sensor says it', () => {
    const states = { 'sensor.pv_w': st(3000), 'sensor.grid_w': st(-1000) };
    expect(energyNow({}, prefs, states)).toEqual({ solar: 3000, grid: -1000, battery: null, home: 2000, soc: null });
    expect(energyNow({ grid_invert: true }, prefs, states).grid).toBe(1000);
  });

  it('shares the sun between the house, the battery and the grid', () => {
    expect(energyFlows({ solar: 3000, grid: -500, battery: -1000, home: 1500 })).toEqual({
      solar_home: 1500,
      solar_grid: 500,
      solar_battery: 1000,
      grid_home: 0,
      grid_battery: 0,
      battery_home: 0,
      battery_grid: 0,
    });
    expect(energyFlows({ solar: 0, grid: 800, battery: 400, home: 1200 })).toMatchObject({
      grid_home: 800,
      battery_home: 400,
      solar_home: 0,
    });
  });

  it('runs faster with more power', () => {
    expect(flowPace(2)).toBeNull();
    expect(flowPace(5000)).toBeLessThan(flowPace(100));
  });
});
