import { describe, expect, it } from 'vitest';
import { bleSpotOf, blePlaced, onHeard } from '../src/ui-ble.js';

function fakeCard() {
  const entities = [
    { entity: 'switch.a', at: [0, 0] },
    { entity: 'switch.b', at: [10, 0] },
    { entity: 'switch.c', at: [0, 10] },
  ];
  return {
    _config: {},
    _data: {
      edits: {
        entities,
        finds: [
          { id: 'k', name: 'Clés', entity: 'sensor.tag', icon: 'mdi:key' },
          { id: 'p', entity: 'sensor.p' },
        ],
      },
    },
    _hass: { entities: { 'switch.a': { device_id: 'd1' }, 'switch.b': { device_id: 'd2' }, 'switch.c': { device_id: 'd3' } }, devices: {} },
    _bleScan: {
      bluetooth: true,
      scanners: [
        { source: 'A', device_id: 'd1', status: 'ok' },
        { source: 'B', device_id: 'd2', status: 'ok' },
        { source: 'C', device_id: 'd3', status: 'ok' },
      ],
    },
    _anchorOf: (raw) => ({ pos: [raw.at[0], 1, raw.at[1]] }),
    _engine: null,
    requestUpdate() {},
  };
}

describe('bluetooth in the card', () => {
  it('places what the scanners hear', () => {
    const card = fakeCard();
    // tx -59, n 2.7: a distance d is heard at -59 - 27 log10(d)
    const rssi = (d) => -59 - 27 * Math.log10(d);
    const at = [3, 4];
    const d = (x, z) => Math.hypot(x - at[0], z - at[1]);
    onHeard(
      card,
      {
        k: {
          address: 'AA',
          tx: null,
          seen: [
            { source: 'A', rssi: rssi(d(0, 0)), age: 0 },
            { source: 'B', rssi: rssi(d(10, 0)), age: 0 },
            { source: 'C', rssi: rssi(d(0, 10)), age: 0 },
            { source: 'Z', rssi: -50, age: 0 },
          ],
        },
        p: { address: null, tx: null, seen: [] },
      },
      1000,
    );
    const s = bleSpotOf(card, 'k', 2000);
    expect(s.pos[0]).toBeCloseTo(3, 1);
    expect(s.pos[2]).toBeCloseTo(4, 1);
    expect(s.count).toBe(3);
    expect(bleSpotOf(card, 'p', 2000)).toBe(null);
    expect(bleSpotOf(card, 'k', 100000)).toBe(null);
    const placed = blePlaced(card, 2000);
    expect(placed).toHaveLength(1);
    expect(placed[0]).toMatchObject({ id: 'ble:k', kind: 'keys', name: 'Clés' });
    card._config.show_ble = false;
    expect(blePlaced(card, 2000)).toEqual([]);
  });
});
