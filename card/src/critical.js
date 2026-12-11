// Critical alarms: the few that are worth the red banner in the middle of the view, the others staying on the badge
// of the toolbar. A fire, a gas or a leak, a fridge left open or warming up, too much CO2 in a room, a window open
// while it rains, someone seen by a camera while nobody is home, the alarm of the house going off. Pure: the states
// are given, nothing here touches the DOM or Home Assistant.

/** Kinds of binary sensors whose alarm is critical. */
export const CRITICAL_CLASSES = new Set(['smoke', 'gas', 'carbon_monoxide', 'moisture', 'heat', 'cold', 'safety']);
/** CO2 (ppm) above which the air of a room is an alarm: the default, and the range of the option. */
export const CO2_DEFAULT = 1500;
export const CO2_RANGE = [0, 5000];
/** Kinds of binary sensors that are a window (an opening to the rain). */
export const WINDOW_CLASSES = new Set(['window']);
/** States of an alarm panel saying the house is left empty. */
const ARMED_AWAY = new Set(['armed_away', 'armed_vacation']);
/** States of a person away. */
const AWAY = new Set(['not_home', 'away']);

const numberOf = (st) => {
  const v = st ? Number(st.state) : NaN;
  return Number.isFinite(v) ? v : null;
};

/** The CO2 level that raises an alarm, from the option `co2_alarm` (0: never). */
export function co2Threshold(config) {
  const v = Number(config && config.co2_alarm);
  if (config && config.co2_alarm !== undefined && config.co2_alarm !== null && config.co2_alarm !== '' && Number.isFinite(v))
    return Math.min(CO2_RANGE[1], Math.max(CO2_RANGE[0], Math.round(v)));
  return CO2_DEFAULT;
}

/** The CO2 sensors over the threshold: [entity id]. */
export function co2Alarms(states, threshold) {
  if (!threshold) return [];
  const out = [];
  for (const [id, st] of Object.entries(states || {})) {
    if (!id.startsWith('sensor.') || !st.attributes || st.attributes.device_class !== 'carbon_dioxide') continue;
    const v = numberOf(st);
    if (v !== null && v >= threshold) out.push(id);
  }
  return out.sort();
}

/** The windows left open while it rains: [entity id] (none when it does not rain). */
export function rainWindowAlarms(states, raining) {
  if (!raining) return [];
  const out = [];
  for (const [id, st] of Object.entries(states || {})) {
    if (!id.startsWith('binary_sensor.') || !st.attributes || !WINDOW_CLASSES.has(st.attributes.device_class)) continue;
    if (st.state === 'on') out.push(id);
  }
  return out.sort();
}

/**
 * Is the home empty: an alarm panel armed for an absence, or people known to Home Assistant and all of them away.
 * Null when it cannot tell (nobody followed, no panel armed): then no camera raises an alarm for an intruder.
 */
export function homeEmpty(states) {
  const all = Object.entries(states || {});
  if (all.some(([id, st]) => id.startsWith('alarm_control_panel.') && ARMED_AWAY.has(st.state))) return true;
  const people = all.filter(([id]) => id.startsWith('person.')).map(([, st]) => String(st.state));
  const known = people.filter((s) => s !== 'unknown' && s !== 'unavailable');
  if (!known.length) return null;
  return known.every((s) => AWAY.has(s) || (s !== 'home' && s !== 'on'));
}

const seesNow = (st) => {
  if (!st) return false;
  const n = Number(st.state);
  if (Number.isFinite(n)) return n > 0;
  return ['on', 'true', 'detected'].includes(String(st.state).toLowerCase());
};

/**
 * The cameras that see someone while the home is empty: [entity id of their person detector]. `cams`: the cameras
 * (cameras.js), those with `intruder: false` left out.
 */
export function intruderAlarms(cams, states, empty) {
  if (empty !== true) return [];
  const out = new Set();
  for (const cam of cams || []) {
    if (!cam || cam.intruder === false || !cam.person) continue;
    if (seesNow(states && states[cam.person])) out.add(cam.person);
  }
  return [...out].sort();
}

/**
 * Is the raised alarm `st` critical: the choice made for it in the list of the alarms (`overrides`: { id: bool }),
 * else its kind, else being one the view raised itself as critical (`critical`: a Set of ids: fridges, CO2, windows
 * in the rain, intruders).
 */
export function isCritical(st, critical, overrides) {
  if (!st) return false;
  const id = st.entity_id;
  if (overrides && typeof overrides[id] === 'boolean') return overrides[id];
  if (critical && critical.has(id)) return true;
  if (id.startsWith('alarm_control_panel.')) return true;
  return id.startsWith('binary_sensor.') && CRITICAL_CLASSES.has(st.attributes && st.attributes.device_class);
}

/**
 * Every alarm the view raises itself, beside those Home Assistant raises: { ids: [entity id], why: { id: reason } }
 * where a reason is 'co2' | 'rain' | 'intruder'. `cams`: the cameras; `raining`: does it rain now.
 */
export function viewAlarms(states, { cams = [], raining = false, co2 = CO2_DEFAULT } = {}) {
  const why = {};
  for (const id of co2Alarms(states, co2)) why[id] = 'co2';
  for (const id of rainWindowAlarms(states, raining)) why[id] = 'rain';
  for (const id of intruderAlarms(cams, states, homeEmpty(states))) why[id] = 'intruder';
  return { ids: Object.keys(why), why };
}
