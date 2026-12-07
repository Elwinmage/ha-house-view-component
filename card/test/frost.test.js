// The ice on the basins: the model (frost.js) and its reading of the recorder for the card (frost-watch.js).
import { describe, it, expect } from 'vitest';
import {
  FREEZE_BELOW,
  FREEZE_DAYS,
  FROST_WINDOW_DAYS,
  SAMPLE_MINUTES,
  THAW_DEGREE_DAYS,
  addSample,
  historySamples,
  iceLevel,
  statSamples,
} from '../src/frost.js';
import { fetchFrost, frostSource, frostTemp, pushFrost } from '../src/frost-watch.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 0, 20, 12);
/** One reading an hour over `days`, ending at `now`: `temp(hoursAgo)` gives each temperature. */
const hourly = (days, temp, now = NOW) => Array.from({ length: days * 24 }, (_, k) => ({ t: now - (k + 1) * HOUR, temp: temp(k + 1) }));

describe('how frozen the basins are', () => {
  it('is open water without a reading, and after mild days', () => {
    expect(iceLevel([], NOW)).toBe(0);
    expect(iceLevel(null, NOW)).toBe(0);
    expect(
      iceLevel(
        hourly(5, () => 6),
        NOW,
      ),
    ).toBe(0);
    // cold, but not cold enough to take the water
    expect(
      iceLevel(
        hourly(5, () => FREEZE_BELOW + 0.5),
        NOW,
      ),
    ).toBe(0);
  });

  it('closes over the water after several days under the threshold, not after one night', () => {
    const cold = () => FREEZE_BELOW - 3;
    expect(iceLevel(hourly(FREEZE_DAYS, cold), NOW)).toBeCloseTo(1);
    expect(iceLevel(hourly(FREEZE_DAYS + 3, cold), NOW)).toBe(1); // never more than frozen over
    expect(iceLevel(hourly(FREEZE_DAYS / 2, cold), NOW)).toBeCloseTo(0.5);
    // one frosty night in mild weather: twelve hours of frost, most of them undone by the afternoon
    const night = iceLevel(
      hourly(3, (ago) => (ago > 6 && ago <= 18 ? -5 : 8)),
      NOW,
    );
    expect(night).toBeLessThan(0.1);
  });

  it('holds between the threshold and zero, and melts the faster the milder it gets', () => {
    const frost = hourly(3, (ago) => (ago > 24 ? -6 : -1)); // two days of frost, then a day just under zero
    expect(iceLevel(frost, NOW)).toBeCloseTo(1);
    const thaw = (temp, days) =>
      iceLevel(
        hourly(days + FREEZE_DAYS, (ago) => (ago > days * 24 ? -6 : temp)),
        NOW,
      );
    expect(thaw(2, 1)).toBeCloseTo(1 - 2 / THAW_DEGREE_DAYS);
    expect(thaw(2, 3)).toBeCloseTo(0);
    expect(thaw(12, 1)).toBe(0);
    expect(thaw(3, 1)).toBeLessThan(thaw(1, 1));
  });

  it('reads the samples in any order and leaves out what is not a reading', () => {
    const list = hourly(FREEZE_DAYS, () => -8);
    const mixed = [...list].reverse().concat([null, { t: NaN, temp: -8 }, { t: NOW - HOUR, temp: NaN }, { t: NOW + DAY, temp: -30 }]);
    expect(iceLevel(mixed, NOW)).toBeCloseTo(iceLevel(list, NOW));
    // older than the window: as if it had not been read
    expect(iceLevel([{ t: NOW - (FROST_WINDOW_DAYS + 1) * DAY, temp: -20 }], NOW)).toBe(0);
  });

  it('does not let a sensor gone silent freeze the pond', () => {
    // one reading at -10 °C three days ago and nothing since: it stands for a few hours, not for three days
    expect(iceLevel([{ t: NOW - 3 * DAY, temp: -10 }], NOW)).toBeLessThan(0.2);
  });
});

describe('readings of the recorder', () => {
  it('takes the hourly means of a sensor, whenever they are stamped', () => {
    const rows = [
      { start: NOW - 2 * HOUR, mean: -3.5 },
      { start: new Date(NOW - HOUR).toISOString(), mean: '-4' },
      { start: (NOW - 3 * HOUR) / 1000, mean: -2 }, // seconds
      { start: NOW, mean: null },
      { start: 'never', mean: 1 },
      null,
    ];
    expect(statSamples(rows)).toEqual([
      { t: NOW - 2 * HOUR, temp: -3.5 },
      { t: NOW - HOUR, temp: -4 },
      { t: NOW - 3 * HOUR, temp: -2 },
    ]);
    expect(statSamples(undefined)).toEqual([]);
  });

  it('takes the states of a sensor in its unit, and the temperature of a weather entity in its own', () => {
    const lu = (NOW - HOUR) / 1000;
    expect(historySamples([{ s: '-3.2', lu }, { s: 'unavailable', lu }, { s: '', lu }, null])).toEqual([{ t: NOW - HOUR, temp: -3.2 }]);
    expect(historySamples([{ s: '23', lu }], '°F')[0].temp).toBeCloseTo(-5);
    const weather = [
      { s: 'snowy', a: { temperature: -4, temperature_unit: '°C' }, lu },
      { s: 'sunny', a: { temperature: 14, temperature_unit: '°F' }, lc: lu },
      { s: 'unavailable', a: {}, lu },
    ];
    const out = historySamples(weather);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ t: NOW - HOUR, temp: -4 });
    expect(out[1].temp).toBeCloseTo(-10);
    expect(historySamples(null)).toEqual([]);
  });

  it('adds what is read now, unless it says nothing new', () => {
    let list = addSample([], -3, NOW);
    expect(list).toEqual([{ t: NOW, temp: -3 }]);
    list = addSample(list, -3.2, NOW + 60000); // a minute later, the same within half a degree
    expect(list).toHaveLength(1);
    list = addSample(list, -4, NOW + 120000); // it moved
    expect(list).toHaveLength(2);
    list = addSample(list, -4, NOW + 120000 + SAMPLE_MINUTES * 60000); // long enough after
    expect(list).toHaveLength(3);
    expect(addSample(list, undefined, NOW + DAY)).toHaveLength(3); // nothing to read
    // what is older than the window goes
    expect(addSample(list, 5, NOW + (FROST_WINDOW_DAYS + 1) * DAY)).toEqual([{ t: NOW + (FROST_WINDOW_DAYS + 1) * DAY, temp: 5 }]);
    expect(addSample(null, 2, NOW)).toEqual([{ t: NOW, temp: 2 }]);
  });
});

describe('the frost followed by the card', () => {
  it('reads the thermometer of the options, else the weather entity', () => {
    expect(frostSource({ temperature_entity: 'sensor.out', weather_entity: 'weather.home' })).toBe('sensor.out');
    expect(frostSource({ weather_entity: 'weather.home' })).toBe('weather.home');
    expect(frostSource({})).toBeNull();
    expect(frostSource(null)).toBeNull();
    expect(frostTemp('sensor.out', { state: '14', attributes: { unit_of_measurement: '°F' } })).toBeCloseTo(-10);
    expect(frostTemp('weather.home', { state: 'sunny', attributes: { temperature: -2.5 } })).toBe(-2.5);
    expect(frostTemp('sensor.out', { state: 'unavailable' })).toBeUndefined();
    expect(frostTemp('weather.home', undefined)).toBeUndefined();
  });

  it('asks the statistics of a sensor, then its states, and the states of a weather entity', async () => {
    const calls = [];
    const hass = (answers) => ({
      states: { 'sensor.out': { state: '1', attributes: { unit_of_measurement: '°F' } } },
      callWS: async (msg) => {
        calls.push(msg);
        const a = answers[msg.type];
        if (a instanceof Error) throw a;
        return a;
      },
    });
    const stats = { 'sensor.out': [{ start: NOW - HOUR, mean: -3 }] };
    expect(await fetchFrost(hass({ 'recorder/statistics_during_period': stats }), 'sensor.out', NOW)).toEqual([
      { t: NOW - HOUR, temp: -3 },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ statistic_ids: ['sensor.out'], period: 'hour', types: ['mean'], units: { temperature: '°C' } });
    expect(Date.parse(calls[0].end_time) - Date.parse(calls[0].start_time)).toBe(FROST_WINDOW_DAYS * DAY);
    // no statistics for it (or none at all): its states, read in its unit
    for (const none of [{}, new Error('unknown command')]) {
      calls.length = 0;
      const history = { 'sensor.out': [{ s: '23', lu: (NOW - HOUR) / 1000 }] };
      const out = await fetchFrost(
        hass({ 'recorder/statistics_during_period': none, 'history/history_during_period': history }),
        'sensor.out',
        NOW,
      );
      expect(out[0].temp).toBeCloseTo(-5);
      expect(calls[1]).toMatchObject({ entity_ids: ['sensor.out'], minimal_response: true, no_attributes: true });
    }
    // a weather entity: its states with their attributes, at once
    calls.length = 0;
    const weather = { 'weather.home': [{ s: 'snowy', a: { temperature: -4 }, lu: (NOW - HOUR) / 1000 }] };
    expect(await fetchFrost(hass({ 'history/history_during_period': weather }), 'weather.home', NOW)).toEqual([
      { t: NOW - HOUR, temp: -4 },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ type: 'history/history_during_period', no_attributes: false });
    // no recorder, no entity, no connection: nothing, without an error
    expect(await fetchFrost(hass({ 'history/history_during_period': new Error('no recorder') }), 'weather.home', NOW)).toEqual([]);
    expect(await fetchFrost(hass({}), null, NOW)).toEqual([]);
    expect(await fetchFrost({}, 'weather.home', NOW)).toEqual([]);
    expect(await fetchFrost(null, 'weather.home', NOW)).toEqual([]);
  });

  /** A card of make-believe: the engine remembers what it was told. */
  const fakeCard = (config, history, state = { state: 'cloudy', attributes: { temperature: -6 } }) => {
    const told = [];
    const card = {
      _config: config,
      _engine: { world: {}, setLive: (s) => told.push(s) },
      _hass: {
        states: { 'weather.home': state },
        callWS: async () => ({ 'weather.home': history }),
      },
    };
    return { card, told };
  };
  // (the card works with the clock of the browser: three days of frost, up to this very hour)
  const frosty = hourly(3, () => -6, Date.now()).map((s) => ({ s: 'cloudy', a: { temperature: s.temp }, lu: s.t / 1000 }));

  it('tells the engine the ice of the last days, once the recorder answered, and again when it changes', async () => {
    const { card, told } = fakeCard({ weather_entity: 'weather.home' }, frosty);
    pushFrost(card);
    expect(told).toEqual([{ ice: 0 }]); // one reading so far: open water
    await new Promise((r) => setTimeout(r, 0));
    expect(told).toHaveLength(2);
    expect(told[1].ice).toBe(1); // three days at -6 °C: frozen over
    const frost = card._frost;
    pushFrost(card, Date.now() + 1000);
    expect(told).toHaveLength(2); // nothing new: not told again, not worked out again
    expect(card._frost).toBe(frost);
    // a mild spell, read at the next ticks: it melts
    card._hass.states['weather.home'] = { state: 'sunny', attributes: { temperature: 14 } };
    pushFrost(card, Date.now() + 2 * HOUR);
    pushFrost(card, Date.now() + 12 * HOUR);
    expect(told[told.length - 1].ice).toBeLessThan(1);
  });

  it('leaves the ice to the simulator, to a preview and to the demo, and takes it back after them', async () => {
    const { card, told } = fakeCard({ weather_entity: 'weather.home' }, frosty);
    card._simMode = true;
    pushFrost(card);
    await new Promise((r) => setTimeout(r, 0));
    expect(told).toEqual([]);
    card._simMode = false;
    pushFrost(card, Date.now());
    expect(told).toEqual([{ ice: 1 }]); // back to the live view: told at once
    card._preview = { season: 'summer' };
    pushFrost(card, Date.now() + 5 * HOUR);
    expect(told).toHaveLength(1);
    // the demo home has no history: nothing is asked, the water stays open until the simulator says otherwise
    const demo = fakeCard({ weather_entity: 'weather.home' }, frosty);
    demo.card._demo = {};
    demo.card._hass.callWS = () => {
      throw new Error('never asked');
    };
    pushFrost(demo.card, NOW);
    expect(demo.told).toEqual([{ ice: 0 }]);
  });

  it('starts again from the recorder when another entity tells the temperature, and waits for a world', async () => {
    const { card, told } = fakeCard({ weather_entity: 'weather.home' }, frosty);
    pushFrost(card, NOW);
    const first = card._frost;
    card._config = {}; // no entity any more: the answer of the recorder comes too late for it
    pushFrost(card, NOW);
    expect(card._frost).not.toBe(first);
    await new Promise((r) => setTimeout(r, 0));
    expect(told.every((s) => s.ice === 0)).toBe(true);
    // nothing is drawn yet: nothing to tell
    const idle = fakeCard({ weather_entity: 'weather.home' }, frosty);
    idle.card._engine.world = null;
    pushFrost(idle.card, NOW);
    expect(idle.card._frost).toBeUndefined();
    pushFrost({ _engine: null, _hass: {} }, NOW);
  });
});
