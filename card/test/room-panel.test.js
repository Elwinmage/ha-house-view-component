import { describe, expect, it } from 'vitest';
import { groupOf, isOn, roomGroups, roomPower, tapCall, tapOf } from '../src/room-panel.js';

const s = (state, name) => ({ state, attributes: { friendly_name: name } });
const hass = {
  entities: { 'switch.cfg': { entity_category: 'config' }, 'light.hidden': { hidden: true } },
  states: {
    'light.b': s('off', 'Salon B'),
    'light.a': s('on', 'Salon A'),
    'light.hidden': s('on', 'X'),
    'switch.plug': s('off', 'Prise'),
    'switch.cfg': s('on', 'Réglage'),
    'sensor.t': s('21', 'Température'),
    'cover.v': s('open', 'Volet'),
    'weather.home': s('sunny', 'Météo'),
    'light.kitchen': s('on', 'Cuisine'),
    'sensor.gone': s('unavailable', 'Gone'),
  },
};
const AREA = { 'light.kitchen': 'cuisine' };
const areaOf = (id) => AREA[id] || 'salon';

describe('panel of a room', () => {
  it('sorts the entities of the area into lists, settings and hidden left out', () => {
    const g = roomGroups(hass, 'salon', areaOf);
    expect(g.map((x) => x.key)).toEqual(['light', 'switch', 'cover', 'sensor', 'other']);
    expect(g[0].ids).toEqual(['light.a', 'light.b']);
    expect(g[1].ids).toEqual(['switch.plug']);
    expect(roomGroups(hass, '', areaOf)).toEqual([]);
  });

  it('switches the whole room off when anything is on, else on', () => {
    const g = roomGroups(hass, 'salon', areaOf);
    expect(roomPower(hass, g)).toEqual({
      ids: ['light.a', 'light.b'],
      on: true,
      call: ['homeassistant', 'turn_off', { entity_id: ['light.a', 'light.b'] }],
    });
    const off = { ...hass, states: { ...hass.states, 'light.a': s('off', 'Salon A') } };
    expect(roomPower(off, g).call[1]).toBe('turn_on');
    expect(roomPower(hass, g, ['switch']).ids).toEqual(['switch.plug']);
    expect(roomPower(hass, [], ['light']).call).toBeNull();
  });

  it('knows what a tap does', () => {
    expect(tapOf('light.a')).toBe('toggle');
    expect(tapOf('scene.x')).toBe('run');
    expect(tapOf('sensor.t')).toBe('more-info');
    expect(tapCall('cover.v')).toEqual(['cover', 'toggle', { entity_id: 'cover.v' }]);
    expect(tapCall('button.b')).toEqual(['button', 'press', { entity_id: 'button.b' }]);
    expect(tapCall('script.s')).toEqual(['script', 'turn_on', { entity_id: 'script.s' }]);
    expect(tapCall('sensor.t')).toBeNull();
    expect(groupOf('media_player.tv')).toBe('media');
    expect(isOn(s('playing'))).toBe(true);
    expect(isOn(null)).toBe(false);
  });
});
