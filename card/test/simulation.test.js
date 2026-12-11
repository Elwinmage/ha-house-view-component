import { describe, expect, it } from 'vitest';
import { normalizeSimulation, simulationCandidates, simulationSwitch } from '../src/simulation.js';

describe('presence simulation', () => {
  it('reads its settings whatever was saved, like the integration', () => {
    expect(normalizeSimulation(undefined)).toEqual({ entities: [], days: 7, jitter: 10, when: 'away' });
    expect(
      normalizeSimulation({ entities: ['light.a', 'sensor.b', 'cover.c', 'light.a', 3], days: 99, jitter: -3, when: 'always' }),
    ).toEqual({ entities: ['light.a', 'cover.c'], days: 28, jitter: 0, when: 'always' });
    expect(normalizeSimulation({ days: 'x', jitter: 'y', when: 'never' })).toEqual({ entities: [], days: 7, jitter: 10, when: 'away' });
  });

  it('finds the switch of the simulation', () => {
    const states = {
      'switch.other': { entity_id: 'switch.other', state: 'on', attributes: {} },
      'switch.a': { entity_id: 'switch.a', state: 'off', attributes: { house_view: 'presence_simulation', entry_id: 'e1' } },
      'switch.b': { entity_id: 'switch.b', state: 'on', attributes: { house_view: 'presence_simulation', entry_id: 'e2' } },
    };
    expect(simulationSwitch(states).entity_id).toBe('switch.a');
    expect(simulationSwitch(states, 'e2').entity_id).toBe('switch.b');
    expect(simulationSwitch({})).toBe(null);
  });

  it('offers the lights and shutters of the plan not yet chosen', () => {
    expect(simulationCandidates(['light.a', 'light.a', 'cover.b', 'switch.c', 'sensor.d', 'light.e'], ['light.e'])).toEqual([
      'light.a',
      'cover.b',
    ]);
  });
});
