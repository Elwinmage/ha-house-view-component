import { describe, expect, it } from 'vitest';
import { bestStart, forecastOf, offpeakAt, parseHours, priceNow, priceText, tempoOf } from '../src/pricing.js';

const at = (h, m = 0) => new Date(2026, 11, 11, h, m);
const iso = (h) => at(h).toISOString();

describe('price of electricity', () => {
  it('reads the colours of Tempo', () => {
    expect(tempoOf({ state: 'Bleu' })).toBe('blue');
    expect(tempoOf({ state: 'TEMPO_ROUGE' })).toBe('red');
    expect(tempoOf({ state: 'white' })).toBe('white');
    expect(tempoOf({ state: 'unknown' })).toBe(null);
    expect(tempoOf(undefined)).toBe(null);
  });

  it('reads off-peak hours written by hand', () => {
    const spans = parseHours('22:00-06:00, 12h30-14h, nonsense, 25:00-26:00');
    expect(spans).toEqual([
      [1320, 360],
      [750, 840],
    ]);
    expect(offpeakAt(spans, at(23))).toBe(true);
    expect(offpeakAt(spans, at(5, 59))).toBe(true);
    expect(offpeakAt(spans, at(13))).toBe(true);
    expect(offpeakAt(spans, at(9))).toBe(false);
    expect(parseHours(undefined)).toEqual([]);
  });

  it('reads the forecasts of several integrations', () => {
    const nord = { attributes: { raw_today: [{ start: iso(1), end: iso(2), value: 0.1 }, { start: iso(1), value: 9 }, null] } };
    expect(forecastOf(nord)).toEqual([{ start: at(1).getTime(), end: at(2).getTime(), price: 0.1 }]);
    const epex = { attributes: { data: [{ start_time: iso(3), end_time: iso(4), price_ct_per_kwh: 12 }] } };
    expect(forecastOf(epex)[0].price).toBeCloseTo(0.12);
    const tib = {
      attributes: {
        today: [
          { startsAt: iso(5), total: '0.2' },
          { startsAt: 'x', total: 1 },
        ],
      },
    };
    expect(forecastOf(tib)).toEqual([{ start: at(5).getTime(), end: at(6).getTime(), price: 0.2 }]);
    expect(forecastOf(undefined)).toEqual([]);
  });

  const prices = [0.3, 0.3, 0.1, 0.1, 0.1, 0.2, 0.25, 0.3];
  const states = {
    'sensor.price': {
      state: '0.3',
      attributes: { unit_of_measurement: '€/kWh', raw_today: prices.map((v, i) => ({ start: iso(18 + i), end: iso(19 + i), value: v })) },
    },
    'sensor.tempo': { state: 'Rouge', attributes: {} },
    'sensor.tempo2': { state: 'Bleu', attributes: {} },
    'binary_sensor.hc': { state: 'on', attributes: {} },
  };

  it('tells whether it is cheap now', () => {
    expect(priceNow({ price: 'sensor.price' }, states, at(18, 30))).toEqual({
      price: 0.3,
      unit: '€/kWh',
      tempo: null,
      tomorrow: null,
      offpeak: null,
      level: 'expensive',
    });
    const low = { ...states, 'sensor.price': { ...states['sensor.price'], state: '0.1' } };
    expect(priceNow({ price: 'sensor.price' }, low, at(20, 30)).level).toBe('cheap');
    const mid = { ...states, 'sensor.price': { ...states['sensor.price'], state: '0.2' } };
    expect(priceNow({ price: 'sensor.price' }, mid, at(23, 30)).level).toBe('normal');
    const red = priceNow({ tempo_today: 'sensor.tempo', tempo_tomorrow: 'sensor.tempo2', offpeak_hours: '22:00-06:00' }, states, at(10));
    expect(red).toMatchObject({ tempo: 'red', tomorrow: 'blue', offpeak: false, level: 'expensive' });
    expect(priceNow({ offpeak: 'binary_sensor.hc' }, states, at(10)).level).toBe('cheap');
    expect(priceNow({}, {}, at(10))).toMatchObject({ price: null, level: null });
  });

  it('finds the best time to start', () => {
    const best = bestStart({ price: 'sensor.price' }, states, at(18, 0), 2);
    expect(best.at).toBe(at(20).getTime());
    expect(best.price).toBeCloseTo(0.1);
    expect(best.saving).toBeCloseTo(2 / 3);
    // already the best time
    expect(bestStart({ price: 'sensor.price' }, states, at(20, 0), 2)).toBe(null);
    // the hours left are too few for the whole run
    expect(bestStart({ price: 'sensor.price' }, states, at(25, 30), 2)).toBe(null);
    // off-peak hours by hand
    expect(bestStart({ offpeak_hours: '22:00-06:00' }, {}, at(18, 20))).toEqual({ at: at(22).getTime(), offpeak: true });
    expect(bestStart({ offpeak_hours: '22:00-06:00' }, {}, at(23))).toBe(null);
    expect(bestStart({}, {}, at(23))).toBe(null);
  });

  it('writes a price', () => {
    expect(priceText(0.18342, '€/kWh')).toBe('0.183 €/kWh');
    expect(priceText(12.5, '')).toBe('12.50');
  });
});
