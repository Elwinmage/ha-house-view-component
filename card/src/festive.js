// The feasts the view dresses up for: Christmas, Halloween, Easter, and the fireworks of the national day and of the
// New Year. Which one is on at a moment, what the user chose for each, when a show starts. Pure: no three.js, no DOM,
// no Home Assistant (unit-tested); drawn by engine/festive-3d.js and engine/fireworks.js, set in ui-festive.js.
import { sunDirection } from './sun.js';

/** The feasts, in the order of the lists. */
export const FEASTS = ['christmas', 'halloween', 'easter', 'fireworks'];
/** The colours of the string lights. */
export const LIGHT_COLORS = {
  multi: ['#ff5a4d', '#ffd24d', '#58d66b', '#4da3ff', '#ff7ad9'],
  warm: ['#ffd9a0', '#ffc98a', '#ffe3b8'],
  cold: ['#e6f2ff', '#bcdcff', '#ffffff'],
  classic: ['#ff4b3e', '#3fd36a', '#ffe3b8'],
};
/** How the string lights live: a soft twinkle, a wave running along them, or still. */
export const LIGHT_MODES = ['twinkle', 'wave', 'steady'];

export const BUNNIES = [1, 8];
export const EGGS = [4, 40];
export const EASTER_BEFORE = [0, 21];
export const EASTER_AFTER = [0, 14];
export const SHOW_MINUTES = [1, 60];

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, [lo, hi], dflt) => {
  const n = v === null || v === '' || v === undefined ? NaN : Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

/** 'MM-DD' of a date of the calendar, or the default when it is not one. */
export function cleanDay(v, dflt = '') {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(v ?? '').trim());
  if (!m) return dflt;
  const [mo, d] = [Number(m[1]), Number(m[2])];
  // (2024: the 29th of February is a day)
  const at = new Date(Date.UTC(2024, mo - 1, d));
  return mo >= 1 && at.getUTCMonth() === mo - 1 && at.getUTCDate() === d ? `${pad(mo)}-${pad(d)}` : dflt;
}

/** Easter Sunday of a year (Gregorian calendar): [month, day]. */
export function easterOf(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
}

const FLAGS = {
  bwr: ['#3f6bff', '#ffffff', '#ff3b3b'],
  rw: ['#ff3b3b', '#ffffff'],
  ryb: ['#ffc83d', '#ff3b3b', '#ff9d2e'],
  green: ['#3fd36a', '#ffffff', '#ff4b3e'],
  irish: ['#3fd36a', '#ffffff', '#ff9d2e'],
  nordic: ['#4da3ff', '#ffd24d'],
  gold: ['#ffd24d', '#ffb347', '#fff0c2'],
};

/** The national day of a country (ISO code) and the colours its fireworks take. A country not listed has none. */
export const NATIONAL_DAYS = {
  AR: ['05-25', ['#7cc7ff', '#ffffff', '#ffd24d']],
  AT: ['10-26', FLAGS.rw],
  AU: ['01-26', FLAGS.bwr],
  BE: ['07-21', ['#ffd24d', '#ff3b3b', '#ffffff']],
  BG: ['03-03', FLAGS.green],
  BR: ['09-07', ['#3fd36a', '#ffd24d', '#4da3ff']],
  CA: ['07-01', FLAGS.rw],
  CH: ['08-01', FLAGS.rw],
  CL: ['09-18', FLAGS.bwr],
  CO: ['07-20', ['#ffd24d', '#3f6bff', '#ff3b3b']],
  CZ: ['10-28', FLAGS.bwr],
  DE: ['10-03', ['#ffd24d', '#ff3b3b', '#ffffff']],
  DK: ['06-05', FLAGS.rw],
  EE: ['02-24', ['#4da3ff', '#ffffff']],
  ES: ['10-12', FLAGS.ryb],
  FI: ['12-06', ['#4da3ff', '#ffffff']],
  FR: ['07-14', FLAGS.bwr],
  GB: ['11-05', FLAGS.gold], // (Guy Fawkes Night: the fireworks night of the country)
  GR: ['03-25', ['#4da3ff', '#ffffff']],
  HR: ['05-30', FLAGS.bwr],
  HU: ['08-20', FLAGS.green],
  IE: ['03-17', FLAGS.irish],
  IN: ['08-15', FLAGS.irish],
  IS: ['06-17', FLAGS.bwr],
  IT: ['06-02', FLAGS.green],
  LT: ['02-16', ['#ffd24d', '#3fd36a', '#ff3b3b']],
  LU: ['06-23', ['#7cc7ff', '#ffffff', '#ff3b3b']],
  LV: ['11-18', FLAGS.rw],
  MC: ['11-19', FLAGS.rw],
  MX: ['09-16', FLAGS.green],
  NL: ['04-27', ['#ff9d2e', '#ff3b3b', '#ffffff', '#3f6bff']],
  NO: ['05-17', FLAGS.bwr],
  NZ: ['02-06', FLAGS.bwr],
  PE: ['07-28', FLAGS.rw],
  PL: ['11-11', FLAGS.rw],
  PT: ['06-10', ['#3fd36a', '#ff3b3b', '#ffd24d']],
  RO: ['12-01', ['#3f6bff', '#ffd24d', '#ff3b3b']],
  SE: ['06-06', FLAGS.nordic],
  SG: ['08-09', FLAGS.rw],
  SI: ['06-25', FLAGS.bwr],
  SK: ['09-01', FLAGS.bwr],
  UA: ['08-24', FLAGS.nordic],
  US: ['07-04', FLAGS.bwr],
  ZA: ['04-27', ['#3fd36a', '#ffd24d', '#ff3b3b', '#3f6bff']],
};
const PARTY = ['#ffd24d', '#ff5a4d', '#4da3ff', '#58d66b', '#ff7ad9', '#ffffff'];

/** What was chosen for the feasts, whatever was saved: every field there, every number in its range. */
export function normalizeFestive(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const of = (key) => (r[key] && typeof r[key] === 'object' ? r[key] : {});
  // where the user put something: a point of the frame it was given in (the grid of the terrain, or the plan)
  const spot = (s) =>
    s && Array.isArray(s.at) && s.at.length === 2 && s.at.every(Number.isFinite)
      ? { at: [s.at[0], s.at[1]], frame: s.frame === 'plan' ? 'plan' : 'grid' }
      : null;
  const c = of('christmas');
  const h = of('halloween');
  const e = of('easter');
  const f = of('fireworks');
  return {
    christmas: {
      on: c.on !== false,
      from: cleanDay(c.from, '12-01'),
      to: cleanDay(c.to, '01-06'),
      colors: Object.hasOwn(LIGHT_COLORS, c.colors) ? c.colors : 'multi',
      mode: LIGHT_MODES.includes(c.mode) ? c.mode : 'twinkle',
      entity: typeof c.entity === 'string' ? c.entity : '', // a light or a switch: the strings follow it
      roof: c.roof !== false,
      fence: c.fence !== false,
      trees: c.trees !== false,
      tree: c.tree !== false,
      wreath: c.wreath !== false,
      snowman: c.snowman !== false,
      tree_at: spot(c.tree_at),
      snowman_at: spot(c.snowman_at),
    },
    halloween: {
      on: h.on !== false,
      from: cleanDay(h.from, '10-15'),
      to: cleanDay(h.to, '11-01'),
      pumpkins: h.pumpkins !== false,
      webs: h.webs !== false,
      mist: h.mist !== false,
      bats: h.bats !== false,
      ghost: h.ghost !== false,
    },
    easter: {
      on: e.on !== false,
      before: clamp(e.before, EASTER_BEFORE, 7),
      after: clamp(e.after, EASTER_AFTER, 1),
      bunnies: clamp(e.bunnies, BUNNIES, 3),
      eggs: clamp(e.eggs, EGGS, 12),
      hunt: e.hunt !== false,
    },
    fireworks: {
      on: f.on !== false,
      national: f.national !== false,
      new_year: f.new_year !== false,
      days: [...new Set((Array.isArray(f.days) ? f.days : []).map((d) => cleanDay(d)).filter(Boolean))].sort(),
      minutes: clamp(f.minutes, SHOW_MINUTES, 10),
      sound: f.sound === true,
    },
  };
}

/** Is the day 'MM-DD' within `from`..`to`, both included (a stretch may run over the end of the year)? */
export const within = (day, from, to) => (from <= to ? day >= from && day <= to : day >= from || day <= to);

/** A date of the calendar as the feasts read it, from `year`, `month` (1..12) and `day`. */
export const dayOf = (month, day) => `${pad(month)}-${pad(day)}`;

/** Days from Easter Sunday to a date (negative before it). */
export function fromEaster({ year, month, day }) {
  const [m, d] = easterOf(year);
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(year, m - 1, d)) / DAY);
}

/**
 * The moment the view shows, from the clock of the home: { year, month, day, clock (its hour, 0..24) }. `zone`: the
 * time zone of Home Assistant (the one of the browser when it is not known).
 */
export function momentOf(date, zone) {
  const parts = clockOf(zone || '').formatToParts(date);
  const n = (type) => Number(parts.find((p) => p.type === type).value);
  return { year: n('year'), month: n('month'), day: n('day'), clock: n('hour') + n('minute') / 60 + n('second') / 3600 };
}

const clocks = new Map(); // (asked for at every push of Home Assistant: each one is made once)
function clockOf(zone) {
  if (!clocks.has(zone)) {
    const make = (timeZone) =>
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
      });
    let clock;
    try {
      clock = make(zone || undefined);
    } catch {
      clock = make(undefined); // (a zone this browser does not know)
    }
    clocks.set(zone, clock);
  }
  return clocks.get(zone);
}

/** The same from a day of the year (1..365) and an hour: the simulation, a date or a season being previewed. */
export function momentOfDay(doy, hour, year = new Date().getFullYear()) {
  const d = new Date(Date.UTC(year, 0, Math.min(365, Math.max(1, Math.floor(doy)))));
  return { year, month: d.getUTCMonth() + 1, day: d.getUTCDate(), clock: hour };
}

/** The feasts whose decoration is up at a moment: a list of FEASTS (the fireworks are a show, see showAt). */
export function feastsAt(moment, settings) {
  const day = dayOf(moment.month, moment.day);
  const out = [];
  const { christmas, halloween, easter } = settings;
  if (christmas.on && within(day, christmas.from, christmas.to)) out.push('christmas');
  if (halloween.on && within(day, halloween.from, halloween.to)) out.push('halloween');
  const k = fromEaster(moment);
  if (easter.on && k >= -easter.before && k <= easter.after) out.push('easter');
  return out;
}

/** The days of the year with a show at nightfall: { 'MM-DD': colours }. */
export function showDays(settings, country) {
  const out = {};
  const nat = NATIONAL_DAYS[String(country || '').toUpperCase()];
  for (const d of settings.fireworks.days) out[d] = PARTY;
  if (nat && settings.fireworks.national) out[nat[0]] = nat[1];
  return out;
}

const NIGHTFALL = -7; // degrees of the sun under the horizon: dark enough for a show
const LATEST = 23; // where the night does not fall (a June evening in the north), the show waits no longer than this

/**
 * Hour (solar, as the engine counts it) the night falls on day `doy` at a latitude: the show starts then. Never after
 * LATEST, and never before 17 h (a winter day in the far north).
 */
export function nightfall(doy, latitude) {
  for (let h = 17; h < LATEST; h += 0.05) {
    if ((sunDirection(doy, h, latitude).elevation * 180) / Math.PI <= NIGHTFALL) return Math.round(h * 100) / 100;
  }
  return LATEST;
}

/**
 * The show running at a moment, or null: { key (one per show: it is not started twice), left (minutes still to
 * play), colors }. The New Year is greeted at midnight of the clock, the other days at nightfall. `solar`: the solar
 * hour of the moment (engine), `doy` the day of the year.
 */
export function showAt(moment, { settings, country, latitude, solar, doy }) {
  const f = settings.fireworks;
  if (!f.on) return null;
  const long = f.minutes / 60;
  const day = dayOf(moment.month, moment.day);
  if (f.new_year && day === '01-01' && moment.clock < long)
    return { key: `${moment.year}-new-year`, left: f.minutes - moment.clock * 60, colors: PARTY };
  const colors = showDays(settings, country)[day];
  if (!colors) return null;
  const since = solar - nightfall(doy, latitude);
  return since >= 0 && since < long ? { key: `${moment.year}-${day}`, left: f.minutes - since * 60, colors } : null;
}

/** Colours of a show started by hand: those of the national day when there is one. */
export const partyColors = (country) => (NATIONAL_DAYS[String(country || '').toUpperCase()] || [null, PARTY])[1];

/**
 * The day and the hour a feast is previewed at: { month, day, hour (solar) }. The fireworks: the nightfall of the
 * national day, else of the first day chosen by the user, else the first minute of the New Year.
 */
export function previewMoment(feast, settings, { country, latitude = 45, year = new Date().getFullYear() } = {}) {
  if (feast === 'christmas') return { month: 12, day: 24, hour: 18.5 };
  if (feast === 'halloween') return { month: 10, day: 31, hour: 20.5 };
  if (feast === 'easter') {
    const [month, day] = easterOf(year);
    return { month, day, hour: 10.5 };
  }
  const nat = NATIONAL_DAYS[String(country || '').toUpperCase()];
  const day = nat && settings.fireworks.national ? nat[0] : settings.fireworks.days[0];
  if (!day) return { month: 1, day: 1, hour: 0.02 };
  const [month, d] = day.split('-').map(Number);
  const doy = Math.round((Date.UTC(year, month - 1, d) - Date.UTC(year, 0, 0)) / DAY);
  return { month, day: d, hour: nightfall(doy, latitude) + 0.02 };
}

/** Milliseconds to the next midnight of the home, for the show of the New Year to start on time. */
export const toMidnight = (moment) => (24 - moment.clock) * 3600000;

/** A generator of numbers in 0..1 always giving the same ones for a seed: every screen of the home hides the eggs alike. */
export function seeded(seed) {
  let a = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The eggs found in the hunt, as kept by the browser: a set of numbers. What was kept for another year, or another
 * home, does not count.
 */
export function foundEggs(kept, sign, count) {
  if (!kept || typeof kept !== 'object' || kept.sign !== sign || !Array.isArray(kept.found)) return new Set();
  return new Set(kept.found.filter((i) => Number.isInteger(i) && i >= 0 && i < count));
}
