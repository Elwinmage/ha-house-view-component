// The price of electricity now and the hours to come: a price sensor (Nordpool, Octopus, EPEX Spot, Tibber…),
// the colour of the day for the Tempo offer of EDF (RTE Tempo integration), off-peak hours (a binary sensor that is on
// during them, or hours written by hand). From them: is it cheap now, and when to start a big appliance.
// Pure: no lit, no DOM, unit-tested.
//
// Kept in the energy settings (energy.js): price, tempo_today, tempo_tomorrow, offpeak (entity), offpeak_hours
// ("22:00-06:00, 12:00-14:00").

/** The colours of Tempo, whatever the integration calls them. */
const TEMPO = {
  blue: 'blue',
  bleu: 'blue',
  tempo_bleu: 'blue',
  white: 'white',
  blanc: 'white',
  tempo_blanc: 'white',
  red: 'red',
  rouge: 'red',
  tempo_rouge: 'red',
};
export const TEMPO_COLORS = { blue: '#1e88e5', white: '#eceff1', red: '#e53935' };
/** Peak hours of Tempo (6 h – 22 h): a red day costs then. */
export const TEMPO_PEAK = [6, 22];

/** The colour of a Tempo sensor ('blue' | 'white' | 'red'), or null. */
export function tempoOf(st) {
  if (!st) return null;
  const key = String(st.state || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return TEMPO[key] || null;
}

/** "22:00-06:00, 12:30-14:00" → [[1320, 360], [750, 840]] in minutes of the day (bad pieces dropped). */
export function parseHours(text) {
  const out = [];
  for (const part of String(text || '').split(/[,;]/)) {
    const m = part.match(/^\s*(\d{1,2})(?::|h)?(\d{2})?\s*[-–à>]+\s*(\d{1,2})(?::|h)?(\d{2})?\s*$/);
    if (!m) continue;
    const a = +m[1] * 60 + +(m[2] || 0);
    const b = +m[3] * 60 + +(m[4] || 0);
    if (a < 1440 && b <= 1440 && a !== b) out.push([a, b]);
  }
  return out;
}

const inSpan = (min, [a, b]) => (a < b ? min >= a && min < b : min >= a || min < b);

/** Whether a moment (a Date) falls in off-peak hours. */
export const offpeakAt = (spans, d) => spans.some((s) => inSpan(d.getHours() * 60 + d.getMinutes(), s));

/**
 * The prices to come from the attributes of a price sensor: [{ start (ms), end (ms), price }], in time order.
 * Nordpool (raw_today / raw_tomorrow: start, end, value), Octopus / EPEX Spot (data: start_time, end_time,
 * price_ct_per_kwh or price), Tibber-like (today / tomorrow: startsAt, total), forecast lists (forecast, prices).
 */
export function forecastOf(st) {
  const a = (st && st.attributes) || {};
  const lists = ['raw_today', 'raw_tomorrow', 'data', 'prices', 'forecast', 'today', 'tomorrow', 'prices_today', 'prices_tomorrow'];
  const out = [];
  for (const key of lists) {
    if (!Array.isArray(a[key])) continue;
    for (const row of a[key]) {
      if (!row || typeof row !== 'object') continue;
      const start = Date.parse(row.start ?? row.start_time ?? row.startsAt ?? row.time ?? '');
      const raw = row.value ?? row.price ?? row.total ?? row.price_ct_per_kwh;
      const price = typeof raw === 'number' ? raw : parseFloat(raw);
      if (!Number.isFinite(start) || !Number.isFinite(price)) continue;
      const endRaw = Date.parse(row.end ?? row.end_time ?? row.endsAt ?? '');
      out.push({
        start,
        end: Number.isFinite(endRaw) ? endRaw : start + 3600000,
        price: row.price_ct_per_kwh !== undefined ? price / 100 : price,
      });
    }
  }
  const seen = new Set();
  return out.sort((x, y) => x.start - y.start).filter((r) => (seen.has(r.start) ? false : seen.add(r.start)));
}

/**
 * What the price is now: { price, unit, tempo, tomorrow, offpeak, level: 'cheap' | 'normal' | 'expensive' | null }.
 * `cfg`: the energy settings; `states`: those of Home Assistant; `now`: a Date.
 */
export function priceNow(cfg, states, now = new Date()) {
  const st = cfg.price && states[cfg.price];
  const p = st ? parseFloat(st.state) : NaN;
  const price = Number.isFinite(p) ? p : null;
  const unit = (st && st.attributes && st.attributes.unit_of_measurement) || '';
  const tempo = tempoOf(cfg.tempo_today && states[cfg.tempo_today]);
  const tomorrow = tempoOf(cfg.tempo_tomorrow && states[cfg.tempo_tomorrow]);
  const opSt = cfg.offpeak && states[cfg.offpeak];
  const spans = parseHours(cfg.offpeak_hours);
  const offpeak = opSt ? opSt.state === 'on' : spans.length ? offpeakAt(spans, now) : null;
  let level = null;
  const future = forecastOf(st).filter((r) => r.end > now.getTime() - 12 * 3600000);
  if (price !== null && future.length >= 4) {
    const sorted = future.map((r) => r.price).sort((x, y) => x - y);
    const low = sorted[Math.floor(sorted.length / 3)];
    const high = sorted[Math.floor((sorted.length * 2) / 3)];
    level = price <= low ? 'cheap' : price >= high ? 'expensive' : 'normal';
  }
  if (offpeak !== null) level = offpeak ? 'cheap' : level || 'normal';
  const h = now.getHours();
  if (tempo === 'red' && h >= TEMPO_PEAK[0] && h < TEMPO_PEAK[1] && !offpeak) level = 'expensive';
  return { price, unit, tempo, tomorrow, offpeak, level };
}

/**
 * When to start something that runs `hours` within the next `within` hours: { at (ms), price (average), saving
 * (share cheaper than now, 0..1) } from the forecast of the price, or { at, offpeak: true } at the next off-peak hour,
 * or null when nothing is better than now (or nothing is known).
 */
export function bestStart(cfg, states, now = new Date(), hours = 2, within = 24) {
  const t0 = now.getTime();
  const rows = forecastOf(cfg.price && states[cfg.price]).filter((r) => r.end > t0 && r.start < t0 + within * 3600000);
  if (rows.length) {
    const avg = (from) => {
      let sum = 0;
      let n = 0;
      for (const r of rows) {
        const a = Math.max(r.start, from);
        const b = Math.min(r.end, from + hours * 3600000);
        if (b > a) {
          sum += r.price * (b - a);
          n += b - a;
        }
      }
      return n >= hours * 3600000 * 0.99 ? sum / n : null;
    };
    const candidates = [t0, ...rows.map((r) => r.start).filter((s) => s > t0)];
    let best = null;
    for (const at of candidates) {
      const v = avg(at);
      if (v !== null && (!best || v < best.price - 1e-9)) best = { at, price: v };
    }
    const nowAvg = avg(t0);
    if (!best || best.at === t0 || nowAvg === null) return null;
    return { at: best.at, price: best.price, saving: nowAvg > 0 ? Math.max(0, 1 - best.price / nowAvg) : 0 };
  }
  // off-peak hours by hand: the next start of one, unless it is already off-peak
  const spans = parseHours(cfg.offpeak_hours);
  if (!spans.length || offpeakAt(spans, now)) return null;
  const minute = now.getHours() * 60 + now.getMinutes();
  let wait = Infinity;
  for (const [a] of spans) wait = Math.min(wait, (a - minute + 1440) % 1440);
  const at = new Date(t0 + wait * 60000);
  at.setSeconds(0, 0);
  return { at: at.getTime(), offpeak: true };
}

/** A price as read: 0.1834 → "0.183", with its unit. */
export const priceText = (p, unit) => `${p < 1 ? p.toFixed(3) : p.toFixed(2)}${unit ? ` ${unit}` : ''}`;
