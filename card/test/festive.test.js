import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FEASTS,
  NATIONAL_DAYS,
  cleanDay,
  easterOf,
  feastsAt,
  foundEggs,
  fromEaster,
  momentOf,
  momentOfDay,
  nightfall,
  normalizeFestive,
  partyColors,
  previewMoment,
  seeded,
  showAt,
  showDays,
  toMidnight,
  within,
} from '../src/festive.js';
import { eggFound, hideAgain, playEvent, pushFestive, unwatchFestive, watchFestive } from '../src/ui-festive.js';
import { normalizeEdits } from '../src/engine/edits.js';

const S = normalizeFestive({});
const on = (month, day, year = 2026) => feastsAt({ year, month, day, clock: 12 }, S);

describe('calendar of the feasts', () => {
  it('knows Easter Sunday', () => {
    const known = { 2024: [3, 31], 2025: [4, 20], 2026: [4, 5], 2027: [3, 28], 2028: [4, 16], 2038: [4, 25], 2285: [3, 22] };
    for (const [y, d] of Object.entries(known)) expect(easterOf(Number(y))).toEqual(d);
    expect(fromEaster({ year: 2027, month: 3, day: 21 })).toBe(-7);
  });

  it('puts each decoration up in its season, over the end of the year too', () => {
    expect(on(11, 30)).toEqual([]);
    expect(on(12, 1)).toEqual(['christmas']);
    expect(on(1, 6)).toEqual(['christmas']);
    expect(on(1, 7)).toEqual([]);
    expect(on(10, 31)).toEqual(['halloween']);
    expect(on(3, 28)).toEqual([]);
    expect(on(3, 29)).toEqual(['easter']); // a week before the 5th of April 2026
    expect(on(4, 6)).toEqual(['easter']);
    expect(on(4, 7)).toEqual([]);
    expect(within('02-01', '01-10', '03-01')).toBe(true);
    const off = normalizeFestive({ christmas: { on: false }, halloween: { on: false }, easter: { on: false } });
    for (const [m, d] of [
      [12, 24],
      [10, 31],
      [4, 5],
    ])
      expect(feastsAt({ year: 2026, month: m, day: d, clock: 12 }, off)).toEqual([]);
  });

  it('keeps only what makes sense of the settings', () => {
    const s = normalizeFestive({
      christmas: { from: '13-40', to: '1-2', colors: 'x', mode: 'wave', tree_at: { at: [1, 2], frame: 'plan' }, snowman_at: { at: [1] } },
      easter: { bunnies: 99, eggs: 'a', before: '3', after: null },
      fireworks: { days: ['02-30', '7-14', '07-14', '02-29', 4], minutes: 0, sound: 'yes' },
    });
    expect(s.christmas).toMatchObject({ from: '12-01', to: '01-02', colors: 'multi', mode: 'wave', snowman_at: null });
    expect(s.christmas.tree_at).toEqual({ at: [1, 2], frame: 'plan' });
    expect(s.easter).toMatchObject({ bunnies: 8, eggs: 12, before: 3, after: 1 });
    expect(s.fireworks).toMatchObject({ days: ['02-29', '07-14'], minutes: 1, sound: false });
    expect(normalizeFestive(s)).toEqual(s);
    expect(normalizeFestive([1])).toEqual(S);
    expect(cleanDay('nope', 'x')).toBe('x');
  });

  it('reads the clock of the home, whatever the browser', () => {
    const at = new Date('2026-12-31T23:30:00Z');
    expect(momentOf(at, 'Europe/Paris')).toEqual({ year: 2027, month: 1, day: 1, clock: 0.5 });
    expect(momentOf(at, 'America/New_York')).toMatchObject({ year: 2026, month: 12, day: 31, clock: 18.5 });
    expect(momentOf(at, 'Nowhere/Land').year).toBeGreaterThan(2025);
    expect(toMidnight({ clock: 23.5 })).toBe(1800000);
    expect(momentOfDay(359, 18, 2026)).toEqual({ year: 2026, month: 12, day: 25, clock: 18 });
  });
});

describe('fireworks', () => {
  const at = (month, day, clock, solar, country = 'FR', settings = S) => {
    const doy = Math.round((Date.UTC(2026, month - 1, day) - Date.UTC(2026, 0, 0)) / 86400000);
    return showAt({ year: 2026, month, day, clock }, { settings, country, latitude: 43.5, solar, doy });
  };

  it('start when the night falls on the national day', () => {
    const dark = nightfall(195, 43.5);
    expect(dark).toBeGreaterThan(19.8);
    expect(dark).toBeLessThan(20.8);
    expect(at(7, 14, 22, dark - 0.05)).toBeNull();
    const show = at(7, 14, 22, dark + 5 / 60);
    expect(show.key).toBe('2026-07-14');
    expect(show.left).toBeCloseTo(5, 1);
    expect(show.colors).toEqual(NATIONAL_DAYS.FR[1]);
    expect(at(7, 14, 22, dark + 0.2)).toBeNull();
    expect(at(7, 14, 22, dark + 0.1, 'US')).toBeNull();
    expect(at(7, 14, 22, dark + 0.1, 'FR', normalizeFestive({ fireworks: { on: false } }))).toBeNull();
    expect(at(7, 14, 22, dark + 0.1, 'FR', normalizeFestive({ fireworks: { national: false } }))).toBeNull();
  });

  it('do not wait for a night that never falls', () => {
    expect(nightfall(172, 65)).toBe(23);
    expect(nightfall(1, 69)).toBe(17);
  });

  it('greet the New Year at midnight of the clock', () => {
    expect(at(1, 1, 0.05, 23.1)).toMatchObject({ key: '2026-new-year' });
    expect(at(1, 1, 0.05, 23.1).left).toBeCloseTo(7, 5);
    expect(at(1, 1, 0.2, 23.3)).toBeNull();
    expect(at(1, 1, 0.05, 23.1, 'FR', normalizeFestive({ fireworks: { new_year: false } }))).toBeNull();
  });

  it('are given on the days of the user too, in every country', () => {
    const s = normalizeFestive({ fireworks: { days: ['06-21'] } });
    expect(Object.keys(showDays(s, 'fr'))).toEqual(['06-21', '07-14']);
    expect(Object.keys(showDays(s, 'xx'))).toEqual(['06-21']);
    expect(partyColors('xx')).toEqual(partyColors(null));
    for (const [day, colors] of Object.values(NATIONAL_DAYS)) {
      expect(cleanDay(day)).toBe(day);
      for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('are previewed at a moment that shows them', () => {
    for (const country of ['FR', 'NO', 'xx']) {
      const m = previewMoment('fireworks', S, { country, latitude: 60, year: 2026 });
      const doy = Math.round((Date.UTC(2026, m.month - 1, m.day) - Date.UTC(2026, 0, 0)) / 86400000);
      const moment = { year: 2026, month: m.month, day: m.day, clock: m.hour };
      expect(showAt(moment, { settings: S, country, latitude: 60, solar: m.hour, doy }), country).not.toBeNull();
    }
    for (const f of FEASTS.slice(0, 3)) {
      const m = previewMoment(f, S, { year: 2027 });
      expect(feastsAt({ year: 2027, ...m }, S)).toEqual([f]);
    }
  });
});

describe('the hunt', () => {
  it('hides the eggs alike on every screen', () => {
    const [a, b, c] = [seeded(2027), seeded(2027), seeded(2028)];
    const take = (r) => Array.from({ length: 5 }, r);
    const first = take(a);
    expect(take(b)).toEqual(first);
    expect(take(c)).not.toEqual(first);
    for (const v of first) expect(v >= 0 && v < 1).toBe(true);
  });

  it('forgets the eggs of another year', () => {
    const kept = { sign: '2026:12', found: [1, 3, 40, 'x'] };
    expect([...foundEggs(kept, '2026:12', 12)]).toEqual([1, 3]);
    expect(foundEggs(kept, '2027:12', 12).size).toBe(0);
    expect(foundEggs(null, 'x', 12).size).toBe(0);
  });
});

describe('the card', () => {
  /** A card and its view reduced to what the feasts use. */
  function fakeCard(patch = {}) {
    const calls = [];
    const eng = {
      world: {},
      env: { state: { doy: 100, hour: 12 } },
      eggCount: 3,
      setFestive: (s) => (eng.spec = s),
      playFireworks: (...a) => calls.push(['play', ...a]),
      stopFireworks: () => calls.push(['stop']),
      takeEgg: (i) => calls.push(['egg', i]),
    };
    return {
      calls,
      _engine: eng,
      _config: {},
      _data: { edits: normalizeEdits({}) },
      _hass: { config: { country: 'FR', time_zone: 'Europe/Paris', longitude: 1.35 }, states: {} },
      _climate: { lat: 43.5 },
      requestUpdate() {},
      ...patch,
    };
  }
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('dresses the view up and starts the show of the New Year on time, once', () => {
    vi.setSystemTime(new Date('2026-12-31T22:59:45Z'));
    const card = fakeCard();
    pushFestive(card);
    expect(card._engine.spec.feasts).toEqual(['christmas']);
    expect(card.calls).toEqual([]);
    vi.advanceTimersByTime(16000); // (midnight is not left to the 30 s of the clock)
    expect(card.calls).toHaveLength(1);
    expect(card.calls[0][0]).toBe('play');
    expect(card.calls[0][1]).toBeGreaterThan(590);
    pushFestive(card);
    expect(card.calls).toHaveLength(1);
  });

  it('keeps still while an alarm is up, and goes on with what is left', () => {
    vi.setSystemTime(new Date('2026-12-31T23:02:00Z'));
    const card = fakeCard({ _critical: true });
    pushFestive(card);
    expect(card._engine.spec.paused).toBe(true);
    expect(card.calls).toEqual([]);
    card._critical = false;
    pushFestive(card);
    expect(card.calls[0][1]).toBeCloseTo(480, 0);
    card._critical = true;
    pushFestive(card);
    expect(card.calls[1]).toEqual(['stop']);
    playEvent(card, { event: 'fireworks' });
    expect(card.calls).toHaveLength(2);
  });

  it('follows the real string lights, and dusk without them', () => {
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    const card = fakeCard();
    pushFestive(card);
    expect(card._engine.spec.lights).toBeNull();
    card._data.edits.festive = { christmas: { entity: 'switch.sapin' } };
    for (const [state, want] of [
      ['on', true],
      ['off', false],
      ['unavailable', null],
    ]) {
      card._hass.states = { 'switch.sapin': { state } };
      pushFestive(card);
      expect(card._engine.spec.lights).toBe(want);
    }
  });

  it('shows nothing where the option is off', () => {
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    const card = fakeCard({ _config: { show_festive: false } });
    pushFestive(card);
    expect(card._engine.spec).toBeNull();
    playEvent(card, { event: 'fireworks' });
    expect(card.calls).toEqual([['stop']]);
  });

  it('shows the feast being previewed, alone, and stops its show with it', () => {
    const card = fakeCard({ _preview: { feast: 'fireworks' } });
    card._engine.env.state = { doy: 195, hour: 20.4 };
    pushFestive(card);
    pushFestive(card);
    expect(card._engine.spec.feasts).toEqual([]);
    expect(card.calls.map((c) => c[0])).toEqual(['play']);
    card._preview = { feast: 'easter' };
    pushFestive(card);
    expect(card._engine.spec.feasts).toEqual(['easter']);
    expect(card.calls.map((c) => c[0])).toEqual(['play', 'stop']);
  });

  it('plays what Home Assistant asks for, for as long as it says', async () => {
    vi.setSystemTime(new Date('2026-08-10T12:00:00Z'));
    let heard;
    let gone = 0;
    const card = fakeCard({ _api: { home: 'h1' } });
    card._hass.connection = {
      subscribeMessage: async (cb, msg) => {
        expect(msg).toEqual({ type: 'house_view/festive/subscribe', home: 'h1' });
        heard = cb;
        return () => gone++;
      },
    };
    watchFestive(card);
    heard({ event: 'halloween', duration: 20 });
    expect(card._engine.spec.feasts).toEqual(['halloween']);
    vi.advanceTimersByTime(20100);
    expect(card._engine.spec.feasts).toEqual([]);
    heard({ event: 'fireworks' });
    expect(card.calls[0].slice(0, 2)).toEqual(['play', 60]);
    heard({ event: 'nope' });
    expect(card.calls).toHaveLength(1);
    unwatchFestive(card);
    await vi.runAllTimersAsync();
    expect(gone).toBe(1);
  });

  it('counts the eggs found, celebrates the last one and hides them again', () => {
    vi.setSystemTime(new Date('2027-03-28T10:00:00Z'));
    const card = fakeCard();
    pushFestive(card);
    [0, 0, 2, 1].forEach((i) => eggFound(card, i));
    expect(card.calls.map((c) => c[0])).toEqual(['egg', 'egg', 'egg', 'play']);
    pushFestive(card);
    expect(card._engine.spec.gone.size).toBe(3);
    hideAgain(card);
    expect(card._engine.spec.gone.size).toBe(0);
  });

  it('keeps the settings of the feasts and of the presence simulation in the edits', () => {
    const raw = { festive: { easter: { eggs: 5 } }, simulation: { entities: ['light.a'], days: 7 } };
    expect(normalizeEdits(raw)).toMatchObject(raw);
    expect(normalizeEdits({ festive: [], simulation: 3 })).toMatchObject({ festive: {}, simulation: {} });
  });
});
