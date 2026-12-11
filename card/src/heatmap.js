// Maps of the rooms coloured by what their sensors measure: the temperature, the humidity, the CO₂. Each room takes
// the sensor its Home Assistant area names for that measure (the temperature and humidity sensors an area can be
// given), else the first sensor of that kind found in the area. Pure: no three.js, no DOM, unit-tested.

/**
 * The measures a map can show, in the order the button goes through them. `stops`: the colour of the floor at
 * some values, the colours between two stops blended; a value out of the stops takes the colour of the nearest one.
 */
export const METRICS = {
  temp: {
    device_class: 'temperature',
    area_key: 'temperature_entity_id',
    unit: '°C',
    digits: 1,
    icon: 'mdi:thermometer',
    stops: [
      [16, '#4a90e2'],
      [20, '#7bd88f'],
      [24, '#f2994a'],
      [28, '#e53935'],
    ],
  },
  humidity: {
    device_class: 'humidity',
    area_key: 'humidity_entity_id',
    unit: '%',
    digits: 0,
    icon: 'mdi:water-percent',
    stops: [
      [25, '#f2c94c'],
      [40, '#7bd88f'],
      [60, '#7bd88f'],
      [70, '#4a90e2'],
      [80, '#3949ab'],
    ],
  },
  co2: {
    device_class: 'carbon_dioxide',
    area_key: null,
    unit: 'ppm',
    digits: 0,
    icon: 'mdi:molecule-co2',
    stops: [
      [450, '#7bd88f'],
      [800, '#c6dd5a'],
      [1000, '#f2c94c'],
      [1400, '#f2994a'],
      [2000, '#e53935'],
    ],
  },
};

/** Keys of the maps, 'none' first: what the button of the levels goes through. */
export const LAYERS = ['none', ...Object.keys(METRICS)];

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Colour of a value on the map of a measure ('#rrggbb'), null for an unknown measure or a value that is no number. */
export function metricColor(metric, value) {
  const m = METRICS[metric];
  const v = Number(value);
  if (!m || value === null || value === undefined || value === '' || !Number.isFinite(v)) return null;
  const s = m.stops;
  if (v <= s[0][0]) return s[0][1];
  if (v >= s[s.length - 1][0]) return s[s.length - 1][1];
  for (let i = 1; i < s.length; i++) {
    if (v > s[i][0]) continue;
    const [a, ca] = s[i - 1];
    const [b, cb] = s[i];
    const k = b === a ? 0 : (v - a) / (b - a);
    const [x, y] = [hex(ca), hex(cb)];
    return toHex(x.map((c, j) => c + (y[j] - c) * k));
  }
  return s[s.length - 1][1];
}

/** A value of a measure as text: "21.5 °C", "48 %", "620 ppm". */
export function metricText(metric, value) {
  const m = METRICS[metric];
  const v = Number(value);
  if (!m || !Number.isFinite(v)) return '';
  return `${v.toFixed(m.digits)} ${m.unit}`;
}

/**
 * The sensor of every area for a measure: the one the area names (temperature, humidity), else the first sensor of
 * that kind in the area, by id. `areaOf(entityId)` -> area id. { areaId: entityId }.
 */
export function areaSensors(hass, metric, areaOf) {
  const m = METRICS[metric];
  const out = {};
  if (!m || !hass) return out;
  if (m.area_key) for (const a of Object.values(hass.areas || {})) if (a && a[m.area_key]) out[a.area_id] = a[m.area_key];
  const ids = Object.keys(hass.states || {}).sort();
  for (const id of ids) {
    const st = hass.states[id];
    if (!id.startsWith('sensor.') || !st || !st.attributes || st.attributes.device_class !== m.device_class) continue;
    const area = areaOf(id);
    if (area && !out[area]) out[area] = id;
  }
  return out;
}

/**
 * The value of a measure in each room of the plan: { roomId: number }. `roomToArea`: { roomId: areaId } (rooms not
 * linked to an area have none); rooms whose sensor says nothing usable are left out.
 */
export function roomMetric(hass, metric, roomToArea, areaOf) {
  const byArea = areaSensors(hass, metric, areaOf);
  const out = {};
  for (const [roomId, area] of Object.entries(roomToArea || {})) {
    const st = byArea[area] && hass.states[byArea[area]];
    const v = st ? parseFloat(st.state) : NaN;
    if (Number.isFinite(v)) out[roomId] = v;
  }
  return out;
}

/** Every measure in every room: { temp: {…}, humidity: {…}, co2: {…} }. */
export function roomMetrics(hass, roomToArea, areaOf) {
  return Object.fromEntries(Object.keys(METRICS).map((k) => [k, roomMetric(hass, k, roomToArea, areaOf)]));
}

/** The maps that have something to show (a room with a value), in the order of LAYERS, 'none' first. */
export function availableLayers(metrics) {
  return LAYERS.filter((k) => k === 'none' || (metrics && metrics[k] && Object.keys(metrics[k]).length > 0));
}

/** The map after `current` among those that can be shown (back to 'none' after the last). */
export function nextLayer(current, metrics) {
  const list = availableLayers(metrics);
  const i = list.indexOf(current);
  return list[(i + 1) % list.length];
}
