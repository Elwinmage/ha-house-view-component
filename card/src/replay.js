// Going back in time: the last 24 hours or 7 days of the home played again in the view, from what the recorder of
// Home Assistant kept — the lights, the shutters, the doors, the people, the alarms as they were at each moment —
// with the list of what happened, and of what happened while nobody was home. Pure: the history is given, nothing
// here talks to Home Assistant or touches the DOM.

/** How far back the view can go, in hours. */
export const SPANS = { day: 24, week: 168 };
/** How fast the time goes while it plays: seconds of the past per second of the screen. */
export const SPEEDS = [60, 600, 3600];
/** Domains followed in the past; sensors only when the view follows them (a room sensor, a fridge…). */
export const REPLAY_DOMAINS = [
  'light',
  'cover',
  'binary_sensor',
  'person',
  'device_tracker',
  'lock',
  'alarm_control_panel',
  'media_player',
  'switch',
  'vacuum',
  'climate',
  'fan',
  'valve',
];
/** The kinds of binary sensors whose changes are worth listing as events (not the movements: too many). */
const EVENT_CLASSES = new Set([
  'door',
  'window',
  'garage_door',
  'opening',
  'lock',
  'smoke',
  'gas',
  'carbon_monoxide',
  'moisture',
  'safety',
  'problem',
  'tamper',
  'vibration',
]);
/** The most events listed. */
export const MAX_EVENTS = 300;

/** The entities to ask the recorder for: those of the domains followed, and those the view follows by name. */
export function replayEntities(states, watched = []) {
  const out = new Set((watched || []).filter((id) => states && states[id]));
  for (const id of Object.keys(states || {})) if (REPLAY_DOMAINS.includes(id.split('.')[0])) out.add(id);
  return [...out].sort();
}

const toMs = (v) => {
  if (typeof v === 'number') return v * 1000; // the compressed answer: seconds
  const ms = Date.parse(v || '');
  return Number.isFinite(ms) ? ms : null;
};

/**
 * The timeline of each entity from the answer of `history/history_during_period`: { entityId: [{ t, state,
 * attributes }] } sorted by time. Both forms of the answer are read: compressed ({ s, a, lc, lu }) and full ({ state,
 * attributes, last_changed }). Attributes given once stay with the next changes that do not repeat them.
 */
export function buildTimeline(answer) {
  const out = {};
  for (const [id, list] of Object.entries(answer || {})) {
    if (!Array.isArray(list)) continue;
    let attrs = {};
    const rows = [];
    for (const r of list) {
      if (!r) continue;
      const state = r.s !== undefined ? r.s : r.state;
      const a = r.a !== undefined ? r.a : r.attributes;
      if (a && typeof a === 'object' && Object.keys(a).length) attrs = a;
      const t = toMs(r.lc ?? r.lu ?? r.last_changed ?? r.last_updated);
      if (t === null || state === undefined) continue;
      rows.push({ t, state: String(state), attributes: attrs });
    }
    rows.sort((a, b) => a.t - b.t);
    if (rows.length) out[id] = rows;
  }
  return out;
}

/** The row of a timeline at moment `t` (the last change at or before it), or null when it starts later. */
export function rowAt(rows, t) {
  if (!rows || !rows.length || rows[0].t > t) return null;
  let lo = 0;
  let hi = rows.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (rows[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return rows[lo];
}

/**
 * The states of Home Assistant as they were at `t`: every entity of the timeline takes the state it had then (with
 * the attributes it had, else those of now), the others keep the one they have now.
 */
export function statesAt(now, timeline, t) {
  const out = { ...(now || {}) };
  for (const [id, rows] of Object.entries(timeline || {})) {
    const r = rowAt(rows, t);
    const cur = (now && now[id]) || { entity_id: id, attributes: {} };
    if (!r) continue;
    const when = new Date(r.t).toISOString();
    out[id] = {
      ...cur,
      entity_id: id,
      state: r.state,
      attributes: { ...(cur.attributes || {}), ...(r.attributes || {}) },
      last_changed: when,
      last_updated: when,
    };
  }
  return out;
}

/** A copy of `hass` living at `t`: its states are those of then, and it changes nothing (a service does nothing). */
export function hassAt(hass, timeline, t) {
  return {
    ...hass,
    states: statesAt(hass.states, timeline, t),
    callService: () => Promise.resolve(),
    replaying: t,
  };
}

/**
 * The events worth listing: a door or a window opened or closed, a lock, an alarm, someone coming or going.
 * [{ t, entity, state, from }], the newest first, at most MAX_EVENTS. `states`: those of now (their kinds and names).
 */
export function eventsOf(timeline, states, from = -Infinity) {
  const out = [];
  for (const [id, rows] of Object.entries(timeline || {})) {
    const domain = id.split('.')[0];
    const st = states && states[id];
    const cls = st && st.attributes && st.attributes.device_class;
    const worth =
      domain === 'person' ||
      domain === 'lock' ||
      domain === 'alarm_control_panel' ||
      (domain === 'binary_sensor' && EVENT_CLASSES.has(cls));
    if (!worth) continue;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i].state === rows[i - 1].state || rows[i].t < from) continue;
      if (['unavailable', 'unknown'].includes(rows[i].state)) continue;
      out.push({ t: rows[i].t, entity: id, state: rows[i].state, from: rows[i - 1].state });
    }
  }
  out.sort((a, b) => b.t - a.t);
  return out.slice(0, MAX_EVENTS);
}

/**
 * The last time nobody was home within the timeline: { from, to } (ms; `to` null while it lasts), or null when
 * someone was always home, or when no person is followed. `start`: the beginning of the span asked.
 */
export function lastAbsence(timeline, start, end) {
  const people = Object.keys(timeline || {}).filter((id) => id.startsWith('person.'));
  if (!people.length) return null;
  const moments = [...new Set(people.flatMap((id) => timeline[id].map((r) => r.t)).concat([start]))]
    .filter((t) => t >= start && t <= end)
    .sort((a, b) => a - b);
  const empty = (t) =>
    people.every((id) => {
      const r = rowAt(timeline[id], t);
      return !r || r.state !== 'home';
    });
  let found = null;
  let open = null;
  for (const t of moments) {
    const e = empty(t);
    if (e && open === null) open = t;
    if (!e && open !== null) {
      found = { from: open, to: t };
      open = null;
    }
  }
  if (open !== null) found = { from: open, to: null };
  return found;
}

/** The moment `t` kept within the span, then moved on by the play of `dt` seconds of the screen at `speed`. */
export function advance(t, dt, speed, start, end) {
  return Math.min(end, Math.max(start, t + dt * speed * 1000));
}
