// Frost on the water of the basins: how frozen they are, from the temperatures of the last days. A pond does not
// freeze in one cold night: the air has to stay under FREEZE_BELOW for FREEZE_DAYS before the ice closes over the
// water, and the ice then holds until enough mild hours have gone by. Pure helpers, no three / HA knowledge: the
// history is asked for in house-view-card.js, the ice is drawn in engine/pools-3d.js.
import { toCelsius } from './ha-bridge.js';

/** Air temperature under which the water of a basin freezes (°C). */
export const FREEZE_BELOW = -2;
/** Days it has to stay that cold for the ice to close over the water. */
export const FREEZE_DAYS = 2;
/** Degree-days above 0 °C that melt a closed ice: three days at +2 °C; one mild afternoon leaves most of it. */
export const THAW_DEGREE_DAYS = 6;
/** How far back the temperatures are read (days): enough for a frost to build up, and for a thaw to undo it. */
export const FROST_WINDOW_DAYS = 7;
/** A reading older than this says nothing of what followed (hours): a sensor gone silent freezes nothing. */
export const STALE_HOURS = 6;
/** Readings kept apart by at least this long (minutes), unless the temperature moved by half a degree. */
export const SAMPLE_MINUTES = 10;

const HOUR = 3600000;
const DAY = 24 * HOUR;
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);

/**
 * How frozen the basins are, from 0 (open water) to 1 (frozen over): `samples` = [{ t (ms), temp (°C) }], in any
 * order, `now` in ms. Each reading holds until the next one. Under FREEZE_BELOW the ice builds up, closing in
 * FREEZE_DAYS; above 0 °C it melts, the faster the milder; in between it stays as it is.
 */
export function iceLevel(samples, now = Date.now()) {
  const from = now - FROST_WINDOW_DAYS * DAY;
  const list = (samples || [])
    .filter((s) => s && Number.isFinite(s.t) && Number.isFinite(s.temp) && s.t <= now && s.t >= from)
    .sort((a, b) => a.t - b.t);
  let level = 0;
  list.forEach((s, i) => {
    const until = i + 1 < list.length ? list[i + 1].t : now;
    const days = Math.min(until - s.t, STALE_HOURS * HOUR) / DAY;
    if (s.temp < FREEZE_BELOW) level += days / FREEZE_DAYS;
    else if (s.temp > 0) level -= (days * s.temp) / THAW_DEGREE_DAYS;
    level = clamp01(level);
  });
  return level;
}

/** A time of the recorder in ms: seconds or milliseconds since 1970, or a date written out. */
const toMs = (v) => {
  if (typeof v === 'string') return Date.parse(v);
  const n = Number(v);
  return Number.isFinite(n) ? (n < 1e11 ? n * 1000 : n) : NaN;
};

/**
 * Hourly statistics of a temperature sensor (`recorder/statistics_during_period`, asked in °C: [{ start, mean }])
 * as samples.
 */
export function statSamples(rows) {
  const out = [];
  for (const r of rows || []) {
    const t = r ? toMs(r.start) : NaN;
    if (Number.isFinite(t) && r.mean !== null && Number.isFinite(Number(r.mean))) out.push({ t, temp: Number(r.mean) });
  }
  return out;
}

/**
 * States kept by the recorder (`history/history_during_period`: [{ s, a?, lu }]) as samples: the `temperature`
 * attribute of a weather entity, in the unit it declares, or the state of a sensor, in `unit`.
 */
export function historySamples(rows, unit = null) {
  const out = [];
  for (const r of rows || []) {
    if (!r) continue;
    const a = r.a || {};
    const temp = a.temperature !== undefined ? toCelsius(a.temperature, a.temperature_unit) : toCelsius(r.s, unit);
    const t = toMs(r.lu ?? r.lc);
    if (temp !== null && Number.isFinite(t)) out.push({ t, temp });
  }
  return out;
}

/**
 * The samples with one more reading, taken now: left out when it says nothing new (the same temperature within
 * half a degree, less than SAMPLE_MINUTES after the last one), and the readings older than the window dropped.
 * Returns a new list, sorted.
 */
export function addSample(samples, temp, now = Date.now()) {
  const from = now - FROST_WINDOW_DAYS * DAY;
  const list = (samples || []).filter((s) => s.t >= from).sort((a, b) => a.t - b.t);
  if (!Number.isFinite(temp)) return list;
  const last = list[list.length - 1];
  if (last && now - last.t < SAMPLE_MINUTES * 60000 && Math.abs(last.temp - temp) < 0.5) return list;
  list.push({ t: now, temp });
  return list;
}
