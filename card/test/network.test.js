import { describe, expect, it } from 'vitest';
import { LQI_COLORS, devicePositions, flakiest, lqiColor, offlineDevices, reportedQuality, zhaLinks } from '../src/network.js';
import { buildNetwork } from '../src/engine/network-3d.js';

const registry = {
  'sensor.t1': { device_id: 'd1' },
  'sensor.t1_battery': { device_id: 'd1' },
  'light.l2': { device_id: 'd2' },
  'sensor.l2_linkquality': { device_id: 'd2' },
  'sensor.t1_lqi': { device_id: 'd1' },
  'sensor.far_linkquality': { device_id: 'd9' },
};
const devices = {
  d1: { name: 'Thermo', area_id: 'kitchen' },
  d2: { name: 'Lamp', name_by_user: 'Big lamp' },
  d3: { name: 'Plug', area_id: 'office' },
};

describe('the network of the home', () => {
  it('colours a link by its quality', () => {
    expect([200, 100, 20].map(lqiColor)).toEqual([LQI_COLORS.good, LQI_COLORS.weak, LQI_COLORS.poor]);
  });

  it('finds the devices offline on the plan', () => {
    const states = {
      'sensor.t1': { state: 'unavailable' },
      'sensor.t1_battery': { state: 'unavailable' },
      'light.l2': { state: 'unavailable', attributes: { friendly_name: 'L2' } },
      'switch.x': { state: 'on' },
      'switch.y': { state: 'unavailable', attributes: {} },
    };
    const placed = {
      'sensor.t1': [0, 1, 0],
      'sensor.t1_battery': [0, 1, 0],
      'light.l2': [1, 1, 1],
      'switch.x': [2, 1, 2],
      'switch.y': [3, 1, 3],
    };
    expect(offlineDevices(states, placed, registry, devices).map((d) => [d.device, d.name])).toEqual([
      ['d2', 'Big lamp'],
      ['entity:switch.y', 'switch.y'],
      ['d1', 'Thermo'],
    ]);
    // one entity of a device still there: the device is not offline
    expect(
      offlineDevices({ ...states, 'sensor.t1_battery': { state: '80' } }, placed, registry, devices).map((d) => d.device),
    ).not.toContain('d1');
    expect(offlineDevices({}, null)).toEqual([]);
  });

  it('ranks the devices that drop off the most', () => {
    const row = (m, state) => ({ t: m * 60000, state });
    const timeline = {
      'sensor.t1': [row(0, 'on'), row(1, 'unavailable'), row(2, 'on'), row(3, 'unavailable'), row(4, 'unavailable')],
      'sensor.t1_battery': [row(0, '9'), row(1, 'unavailable')], // the same moment: counted once for the device
      'light.l2': [row(0, 'on'), row(5, 'unavailable')],
      'switch.z': [row(0, 'on')],
    };
    expect(flakiest(timeline, registry, devices)).toEqual([
      { device: 'd1', name: 'Thermo', drops: 2 },
      { device: 'd2', name: 'Big lamp', drops: 1 },
    ]);
    expect(flakiest({ 'switch.q': [row(0, 'on'), row(1, 'unavailable')] }).map((d) => d.name)).toEqual(['switch.q']);
    expect(flakiest(null)).toEqual([]);
  });

  it('places the devices, then draws the mesh between them', () => {
    const pos = devicePositions({ 'sensor.t1': [0, 1, 0], 'light.l2': [4, 1, 0], 'switch.free': [9, 9, 9] }, registry, devices, {
      office: [8, 1, 8],
    });
    expect(pos).toEqual({ d1: [0, 1, 0], d2: [4, 1, 0], d3: [8, 1, 8] });
    const zha = [
      {
        ieee: 'a',
        device_reg_id: 'd1',
        neighbors: [
          { ieee: 'b', lqi: 90 },
          { ieee: 'zz', lqi: 255 },
          { ieee: 'a', lqi: 255 },
        ],
      },
      {
        ieee: 'b',
        device_reg_id: 'd2',
        neighbors: [
          { ieee: 'a', lqi: 200 },
          { ieee: 'c', lqi: 'x' },
        ],
      },
      { ieee: 'c', device_reg_id: 'd3' },
      { ieee: 'n', device_reg_id: 'nowhere', neighbors: [{ ieee: 'a', lqi: 1 }] },
    ];
    expect(zhaLinks(zha, pos)).toEqual([
      { a: [4, 1, 0], b: [0, 1, 0], lqi: 200, color: LQI_COLORS.good },
      { a: [4, 1, 0], b: [8, 1, 8], lqi: 0, color: LQI_COLORS.poor },
    ]);
    expect(zhaLinks(null, pos)).toEqual([]);
    // the quality told by the devices themselves
    const states = {
      'sensor.l2_linkquality': { state: '60' },
      'sensor.t1_lqi': { state: 'x' },
      'sensor.far_linkquality': { state: '200' },
    };
    expect(reportedQuality(states, registry, pos)).toEqual([{ device: 'd2', pos: [4, 1, 0], lqi: 60, color: LQI_COLORS.poor }]);
    expect(reportedQuality(null)).toEqual([]);
  });

  it('draws the links and the marks', () => {
    const built = buildNetwork({
      links: [{ a: [0, 0, 0], b: [1, 0, 1], color: '#fff' }],
      marks: [
        { pos: [0, 0, 0], color: '#f00', pulse: true },
        { pos: [1, 0, 1], color: '#0f0' },
      ],
    });
    expect(built.count).toBe(3);
    expect(built.animated).toBe(true);
    built.tick(0.3);
    built.dispose();
    expect(buildNetwork(null).animated).toBe(false);
  });
});
