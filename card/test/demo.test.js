import { describe, it, expect, vi } from 'vitest';
import { CAR_AWAY, DemoSim, scenarioAt, overdueAt, DEMO_EVENTS } from '../src/demo.js';
import { DEMO_ENTITIES, DEMO_AREAS, DEMO_AIRING } from '../src/demo-data.js';
import { airingAlerts } from '../src/airing.js';

const run = (sim, h, seconds = 6) => {
  for (let i = 0; i < seconds * 5; i++) sim.tick(h, 0.2);
};

describe('demo scenario', () => {
  it('drives only demo entities', () => {
    const ids = new Set(DEMO_ENTITIES.map((e) => e[0]));
    for (const h of [0, 6, 10.5, 14.5, 18.75, 21.2, 23.9]) for (const id of Object.keys(scenarioAt(h))) expect(ids.has(id)).toBe(true);
    const areas = new Set(DEMO_AREAS.map((a) => a[0]));
    for (const [, area] of DEMO_ENTITIES) expect(areas.has(area)).toBe(true);
  });

  it('follows the day', () => {
    expect(scenarioAt(10.5)['vacuum.robot'].state).toBe('cleaning');
    expect(scenarioAt(11.6)['vacuum.robot'].state).toBe('returning');
    expect(scenarioAt(3)['cover.cuisine_volet'].position).toBe(0);
    expect(scenarioAt(12)['cover.cuisine_volet'].position).toBe(100);
    expect(scenarioAt(13.5)['cover.sejour_volet_baie'].position).toBe(40);
    expect(scenarioAt(11)['binary_sensor.sejour_fenetre'].state).toBe('on');
    expect(scenarioAt(21)['cover.chambre_1_volet'].position).toBe(0);
    expect(scenarioAt(5.8)['switch.arrosage_pelouse'].state).toBe('on');
    expect(scenarioAt(19)['binary_sensor.buanderie_fuite'].state).toBe('on');
    expect(scenarioAt(0)['alarm_control_panel.maison'].state).toBe('armed_night');
    expect(scenarioAt(12)['alarm_control_panel.maison'].state).toBe('armed_away');
    expect(scenarioAt(19)['sensor.sejour_co2'].state).toMatch(/^\d+$/);
  });

  it('sends the car of the garage away for the day', () => {
    const [leaves, back] = CAR_AWAY;
    const car = (h) => scenarioAt(h)['device_tracker.voiture'].state;
    const tank = (h) => +scenarioAt(h)['sensor.voiture_carburant'].state;
    expect(car(leaves - 0.2)).toBe('home');
    expect(car(12)).toBe('not_home');
    expect(car(back + 0.2)).toBe('home');
    // it goes out and comes in while the door of the garage is open, its lights on, its doors unlocked
    for (const h of [leaves, back - 0.05]) expect(scenarioAt(h)['binary_sensor.garage_porte'].state).toBe('on');
    expect(scenarioAt(leaves - 0.02)['binary_sensor.voiture_feux'].state).toBe('on');
    expect(scenarioAt(back + 0.02)['binary_sensor.voiture_feux'].state).toBe('on');
    expect(scenarioAt(12)['binary_sensor.voiture_feux'].state).toBe('off');
    expect(scenarioAt(back + 0.05)['sensor.voiture_portes'].state).toBe('UNLOCKED');
    expect(scenarioAt(3)['sensor.voiture_portes'].state).toBe('SECURED');
    // the tank goes down on the road, and is low by the time the car is back
    expect(tank(7)).toBe(18);
    expect(tank(13)).toBeLessThan(tank(9));
    expect(tank(20)).toBe(12);
    expect(scenarioAt(20)['sensor.voiture_messages'].state).toBe('1');
    expect(scenarioAt(12)['sensor.voiture_messages'].state).toBe('0');
  });
});

describe('demo simulator', () => {
  it('moves the shutters smoothly and reports changes', () => {
    const sim = new DemoSim();
    expect(sim.tick(3, 0.2)).toBe(true); // the night closes the shutters
    expect(sim.states['cover.cuisine_volet'].state).toBe('closing');
    run(sim, 3);
    expect(sim.states['cover.cuisine_volet']).toMatchObject({ state: 'closed', attributes: { current_position: 0 } });
    expect(sim.tick(3, 0.2)).toBe(false); // nothing moves
    sim.tick(12, 0.2);
    expect(sim.states['cover.cuisine_volet'].state).toBe('opening');
    run(sim, 12);
    expect(sim.states['cover.cuisine_volet'].attributes.current_position).toBe(100);
  });

  it('keeps a change made by hand until the scenario moves that entity', () => {
    const sim = new DemoSim();
    run(sim, 12, 1);
    expect(sim.call('light', 'turn_on', { entity_id: 'light.cuisine' })).toBe(true);
    run(sim, 12.5, 1);
    expect(sim.states['light.cuisine'].state).toBe('on');
    run(sim, 20, 1); // the scenario switches the kitchen on in the evening: the hand change is forgotten
    run(sim, 23.5, 1);
    expect(sim.states['light.cuisine'].state).toBe('off');
    // services of every kind
    sim.call('cover', 'set_cover_position', { position: 30 }, { entity_id: 'cover.bureau_volet' });
    run(sim, 23.5, 6);
    expect(sim.states['cover.bureau_volet'].attributes.current_position).toBe(30);
    sim.call('cover', 'close_cover', { entity_id: 'cover.bureau_volet' });
    sim.call('cover', 'stop_cover', { entity_id: 'cover.bureau_volet' });
    sim.call('cover', 'open_cover', { entity_id: 'cover.bureau_volet' });
    sim.call('homeassistant', 'toggle', { entity_id: 'cover.chambre_1_volet' });
    sim.call('vacuum', 'start', { entity_id: 'vacuum.robot' });
    expect(sim.states['vacuum.robot'].state).toBe('cleaning');
    sim.call('vacuum', 'locate', { entity_id: 'vacuum.robot' });
    sim.call('alarm_control_panel', 'alarm_arm_home', { entity_id: 'alarm_control_panel.maison' });
    expect(sim.states['alarm_control_panel.maison'].state).toBe('armed_home');
    sim.call('alarm_control_panel', 'alarm_disarm', { entity_id: 'alarm_control_panel.maison' });
    expect(sim.states['alarm_control_panel.maison'].state).toBe('disarmed');
    sim.call('homeassistant', 'toggle', { entity_id: 'media_player.salon' });
    expect(sim.states['media_player.salon'].state).toBe('playing');
    sim.call('homeassistant', 'toggle', { entity_id: 'media_player.salon' });
    expect(sim.states['media_player.salon'].state).toBe('off');
    sim.call('switch', 'turn_off', { entity_id: ['switch.pompe_piscine'] });
    sim.call('sensor', 'whatever', { entity_id: 'sensor.sejour_temperature' });
    expect(sim.call('light', 'toggle', { entity_id: 'light.real_one' })).toBe(false);
    expect(sim.call('light', 'toggle')).toBe(false);
  });

  it('plays the events of the panel, both ways', () => {
    const sim = new DemoSim();
    run(sim, 12, 6);
    for (const ev of DEMO_EVENTS) {
      sim.play(ev);
      run(sim, 12, 6);
    }
    expect(sim.states['binary_sensor.buanderie_fuite'].state).toBe('on');
    expect(sim.states['binary_sensor.cuisine_fumee'].state).toBe('on');
    expect(sim.states['cover.cuisine_volet'].attributes.current_position).toBe(0);
    expect(sim.states['vacuum.robot'].state).toBe('cleaning');
    expect(sim.states['switch.arrosage_pelouse'].state).toBe('on');
    expect(sim.states['binary_sensor.robot_piscine'].state).toBe('on');
    expect(sim.states['light.sejour'].state).toBe('on');
    expect(sim.states['binary_sensor.cuisine_fenetre'].state).toBe('on');
    expect(sim.states['sensor.cuisine_aeration'].attributes.airing_windows).toEqual(['binary_sensor.cuisine_fenetre']);
    for (const ev of DEMO_EVENTS) sim.play(ev);
    run(sim, 12, 6);
    expect(sim.states['binary_sensor.cuisine_fenetre'].state).toBe('off');
    expect(sim.states['sensor.cuisine_aeration'].attributes.airing).toBe(false);
    expect(sim.states['binary_sensor.buanderie_fuite'].state).toBe('off');
    expect(sim.states['cover.cuisine_volet'].attributes.current_position).toBe(100);
    expect(sim.states['vacuum.robot'].state).toBe('returning');
    expect(sim.states['light.sejour'].state).toBe('off');
    sim.play('nothing');
  });

  it('simulates Window Airing: a window open for too long is to be closed, until it is', () => {
    const ids = new Set(DEMO_ENTITIES.map((e) => e[0]));
    for (const [sensor, , contacts] of DEMO_AIRING) for (const id of [sensor, ...contacts]) expect(ids.has(id)).toBe(true);
    for (const h of [0, 11.5, 12]) for (const id of overdueAt(h)) expect(ids.has(id)).toBe(true);
    const areaOf = (id) => sim.registry[id].area_id;
    const alerts = () => airingAlerts(sim.states, ['binary_sensor.sejour_fenetre', 'binary_sensor.cuisine_fenetre'], areaOf);

    const sim = new DemoSim();
    run(sim, 10.5, 1); // the window of the living room has just been opened: nothing to say yet
    expect(sim.states['sensor.sejour_aeration'].attributes).toMatchObject({ windows_open: 1, airing: false, airing_windows: [] });
    expect(alerts()).toEqual({});
    run(sim, 11.5, 1); // an hour and a half later it is still open
    expect(sim.states['sensor.sejour_aeration'].attributes).toMatchObject({
      airing: true,
      airing_windows: ['binary_sensor.sejour_fenetre'],
    });
    expect(alerts()).toEqual({ 'binary_sensor.sejour_fenetre': { kind: 'airing', source: 'sensor.sejour_aeration' } });
    expect(sim.tick(11.5, 0.2)).toBe(false); // the same lists again are not a change: the card is not drawn for nothing
    // closing it by hand ends the alert at once
    sim.call('homeassistant', 'toggle', { entity_id: 'binary_sensor.sejour_fenetre' });
    sim.tick(11.5, 0.2);
    expect(sim.states['sensor.sejour_aeration'].attributes).toMatchObject({ windows_open: 0, airing: false, airing_windows: [] });
    expect(alerts()).toEqual({});
    // a forgotten window stays in alert whatever the hour, and without the scenario too
    sim.auto = false;
    sim.play('airing');
    run(sim, 3, 1);
    expect(alerts()).toEqual({ 'binary_sensor.cuisine_fenetre': { kind: 'airing', source: 'sensor.cuisine_aeration' } });
    sim.call('homeassistant', 'toggle', { entity_id: 'binary_sensor.cuisine_fenetre' });
    sim.tick(3, 0.2);
    expect(sim.forgotten.size).toBe(0);
    expect(alerts()).toEqual({});
  });

  it('stops following the scenario when asked', () => {
    const sim = new DemoSim();
    sim.auto = false;
    run(sim, 10.5, 1);
    expect(sim.states['vacuum.robot'].state).toBe('docked');
  });

  it('shows only the demo home to the card', async () => {
    const sim = new DemoSim();
    const real = {
      language: 'fr',
      user: { is_admin: true },
      states: { 'light.real': { state: 'on' } },
      areas: { a: {} },
      callService: vi.fn(),
    };
    const changed = vi.fn();
    const h = sim.hassFor(real, changed);
    expect(h.language).toBe('fr');
    expect(h.user.is_admin).toBe(true);
    expect(h.states['light.real']).toBeUndefined();
    expect(h.states['light.sejour'].attributes.friendly_name).toBe('Sejour');
    expect(h.areas.sejour.name).toBe('Séjour');
    expect(h.entities['light.sejour'].area_id).toBe('sejour');
    expect(h.devices).toEqual({});
    await h.callService('light', 'turn_on', { entity_id: 'light.sejour' });
    expect(changed).toHaveBeenCalledTimes(1);
    await h.callService('light', 'turn_on', { entity_id: 'light.real' });
    expect(changed).toHaveBeenCalledTimes(1);
    expect(real.callService).not.toHaveBeenCalled();
  });

  it('answers for its own past, played again from the day', async () => {
    const sim = new DemoSim();
    sim.tick(20, 10);
    const real = { states: {}, callWS: vi.fn(async () => 'real') };
    const h = sim.hassFor(real, vi.fn());
    const end = Date.parse('2026-12-11T20:00:00Z');
    const start = end - 24 * 3600000;
    const past = await h.callWS({
      type: 'history/history_during_period',
      start_time: new Date(start).toISOString(),
      end_time: new Date(end).toISOString(),
    });
    // the leak of the laundry before dinner, and Léa coming and going
    const leak = past['binary_sensor.buanderie_fuite'].map((r) => r.s);
    expect(leak).toContain('on');
    expect(past['person.lea'].length).toBeGreaterThan(1);
    expect(past['cover.sejour_volet_baie'].some((r) => r.a.current_position < 100)).toBe(true);
    expect(past['light.sejour'][0].lc).toBe(start / 1000);
    expect(await h.callWS({ type: 'other' })).toBe('real');
    expect(await sim.hassFor({ states: {} }, vi.fn()).callWS({ type: 'other' })).toBe(null);
  });
});
