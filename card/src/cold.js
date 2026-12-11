// Fridges and freezers placed from the catalog (objects.js): a door left open, or a temperature gone too high,
// is an alarm — the appliance turns red and flashes, a pin says why, and the badge of the alarms counts it. Its door
// (or the lid of a chest freezer) is drawn open while it is open. Pure: no three.js, no DOM, unit-tested.
//
// Kept on a placed object: cold: { door (binary_sensor of its door), temp (sensor of its temperature), max (°C,
// null: what the catalog says), delay (seconds a door may stay open before it is an alarm) }.
// The catalog marks the entries it applies to with `cold: { max }` (object.schema.json of house-catalog).

/** How long a door may stay open before it is an alarm (s): its range, and the default. */
export const COLD_DELAY = [0, 3600];
export const COLD_DELAY_DEFAULT = 60;
/** Highest temperature of a fridge and of a freezer when the catalog says nothing (°C). */
export const FRIDGE_MAX = 8;
export const FREEZER_MAX = -15;
/** Range of the threshold that can be set (°C). */
export const COLD_MAX = [-40, 20];
/** Pictograms of the pin, by the reason of the alarm. */
export const COLD_ICON = { door: 'mdi:fridge-alert', temp: 'mdi:thermometer-alert' };
export const DOOR_DOMAINS = ['binary_sensor', 'input_boolean'];
export const TEMP_DOMAINS = ['sensor', 'input_number', 'number'];

const OPEN = new Set(['on', 'open', 'true', 'opened']);

/** Is an entry of the catalog a fridge or a freezer (one the alarm applies to)? */
export const isCold = (entry) => !!(entry && entry.cold && typeof entry.cold === 'object');

/** The settings of the cold watch of a placed object, whatever was saved. */
export function cleanCold(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const max = c.max === null || c.max === undefined || c.max === '' ? null : Number(c.max);
  const delay = Number(c.delay);
  return {
    door: typeof c.door === 'string' ? c.door : '',
    temp: typeof c.temp === 'string' ? c.temp : '',
    max: Number.isFinite(max) ? Math.min(COLD_MAX[1], Math.max(COLD_MAX[0], max)) : null,
    delay: Number.isFinite(delay) ? Math.min(COLD_DELAY[1], Math.max(COLD_DELAY[0], Math.round(delay))) : COLD_DELAY_DEFAULT,
  };
}

/** The highest temperature allowed: the one set, else the one of the catalog, else that of a fridge. */
export function coldMax(cold, entry) {
  if (cold && Number.isFinite(cold.max)) return cold.max;
  const m = entry && entry.cold && Number(entry.cold.max);
  return Number.isFinite(m) ? m : FRIDGE_MAX;
}

const changedAt = (st) => {
  const ms = st ? Date.parse(st.last_changed || st.last_updated || '') : NaN;
  return Number.isFinite(ms) ? ms : null;
};

/**
 * Where a fridge stands: { open (its door), temp (°C or null), alarm: 'door' | 'temp' | null, entity (the one in
 * alarm), wait (ms before a door already open becomes an alarm, null when nothing is waiting) }. The door counts
 * before the temperature: an open door is the likely reason of a temperature going up.
 */
export function coldState(cold, entry, states, now = Date.now()) {
  const c = cleanCold(cold);
  const out = { open: false, temp: null, alarm: null, entity: '', wait: null };
  const door = c.door && states ? states[c.door] : null;
  if (door && OPEN.has(String(door.state).toLowerCase())) {
    out.open = true;
    const since = changedAt(door);
    const age = since === null ? Infinity : now - since;
    const left = c.delay * 1000 - age;
    if (left <= 0) {
      out.alarm = 'door';
      out.entity = c.door;
    } else out.wait = left;
  }
  const temp = c.temp && states ? states[c.temp] : null;
  const v = temp ? parseFloat(temp.state) : NaN;
  if (Number.isFinite(v)) {
    out.temp = v;
    if (!out.alarm && v > coldMax(c, entry)) {
      out.alarm = 'temp';
      out.entity = c.temp;
    }
  }
  return out;
}

/**
 * The fridges in alarm among the placed objects: [{ id, alarm, entity }] — `objects`: normalized placed objects,
 * `catalog`: the objects of the catalog by id. Only the entries of the catalog marked cold are watched.
 */
export function coldAlarms(objects, catalog, states, now = Date.now()) {
  const out = [];
  for (const o of objects || []) {
    if (!o || o.hidden || !isCold(catalog && catalog[o.object])) continue;
    const st = coldState(o.cold, catalog[o.object], states, now);
    if (st.alarm) out.push({ id: o.id, alarm: st.alarm, entity: st.entity });
  }
  return out;
}

/** When the view has to look again (ms from now): the soonest door that becomes an alarm; null when none waits. */
export function nextColdCheck(objects, catalog, states, now = Date.now()) {
  let soonest = null;
  for (const o of objects || []) {
    if (!o || o.hidden || !isCold(catalog && catalog[o.object])) continue;
    const st = coldState(o.cold, catalog[o.object], states, now);
    if (st.wait !== null && (soonest === null || st.wait < soonest)) soonest = st.wait;
  }
  return soonest;
}
