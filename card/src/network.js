// The network of the home, as the view shows it on demand: the devices that are offline right now, those that drop
// off the most (from the history), and the links of the Zigbee mesh between the devices placed on the plan, coloured
// by the quality of the link — from ZHA (its devices and their neighbours) or, for Zigbee2MQTT, the link quality each
// device reports. Pure: no three.js, no DOM, unit-tested.

/** Link quality (0..255) under which a link is weak, and under which it is poor. */
export const LQI_GOOD = 150;
export const LQI_WEAK = 80;
export const LQI_COLORS = { good: '#4cd964', weak: '#ffb74d', poor: '#ff5252' };
export const OFFLINE_COLOR = '#ff5252';

/** The colour of a link quality. */
export const lqiColor = (lqi) => (lqi >= LQI_GOOD ? LQI_COLORS.good : lqi >= LQI_WEAK ? LQI_COLORS.weak : LQI_COLORS.poor);

const isDown = (st) => !!st && st.state === 'unavailable';

/**
 * The devices offline among those of the plan: [{ device, entities: [id], name, pos }]. `placed`: the entities on
 * the plan with where they stand ({ entity: [x, y, z] }); `registry`: hass.entities; `devices`: hass.devices. A device
 * is offline when every entity of it on the plan is unavailable.
 */
export function offlineDevices(states, placed, registry = {}, devices = {}) {
  const byDevice = new Map();
  for (const [entity, pos] of Object.entries(placed || {})) {
    const dev = (registry[entity] && registry[entity].device_id) || `entity:${entity}`;
    if (!byDevice.has(dev)) byDevice.set(dev, { device: dev, entities: [], pos });
    byDevice.get(dev).entities.push(entity);
  }
  const out = [];
  for (const d of byDevice.values()) {
    if (!d.entities.every((id) => isDown(states && states[id]))) continue;
    const dev = devices[d.device];
    const st = states[d.entities[0]];
    const name = (dev && (dev.name_by_user || dev.name)) || (st && st.attributes && st.attributes.friendly_name) || d.entities[0];
    out.push({ ...d, name });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The devices that dropped off the most in a history (`timeline`: { id: [{ t, state }] }): [{ device, name, drops }]
 * — the drops of the entities of a device counted once per moment, the most unstable first, at most `max`.
 */
export function flakiest(timeline, registry = {}, devices = {}, max = 10) {
  const drops = new Map();
  for (const [id, rows] of Object.entries(timeline || {})) {
    const dev = (registry[id] && registry[id].device_id) || `entity:${id}`;
    const moments = drops.get(dev) || new Set();
    for (let i = 1; i < rows.length; i++)
      if (rows[i].state === 'unavailable' && rows[i - 1].state !== 'unavailable') moments.add(Math.round(rows[i].t / 60000));
    if (moments.size) drops.set(dev, moments);
  }
  const named = (dev) => {
    const d = devices[dev];
    return (d && (d.name_by_user || d.name)) || dev.replace(/^entity:/, '');
  };
  return [...drops.entries()]
    .map(([device, m]) => ({ device, name: named(device), drops: m.size }))
    .sort((a, b) => b.drops - a.drops || a.name.localeCompare(b.name))
    .slice(0, max);
}

/**
 * Where each device stands on the plan: the first of its entities placed, else the middle of the room of its area.
 * `placed`: { entity: [x, y, z] }; `rooms`: { areaId: [x, y, z] }. { deviceId: [x, y, z] }.
 */
export function devicePositions(placed, registry = {}, devices = {}, rooms = {}) {
  const out = {};
  for (const [entity, pos] of Object.entries(placed || {})) {
    const dev = registry[entity] && registry[entity].device_id;
    if (dev && !out[dev]) out[dev] = pos;
  }
  for (const [id, d] of Object.entries(devices || {})) if (!out[id] && d && d.area_id && rooms[d.area_id]) out[id] = rooms[d.area_id];
  return out;
}

/**
 * The links of a ZHA mesh between devices that have a place: [{ a, b, lqi, color }], each pair once with its best
 * quality. `zha`: the answer of `zha/devices` (each with its `ieee`, `device_reg_id` and `neighbors`).
 */
export function zhaLinks(zha, positions) {
  const byIeee = new Map((zha || []).map((d) => [d.ieee, d]));
  const best = new Map();
  for (const d of zha || []) {
    const a = positions[d.device_reg_id];
    if (!a) continue;
    for (const n of d.neighbors || []) {
      const other = byIeee.get(n.ieee);
      const b = other && positions[other.device_reg_id];
      if (!b || other === d) continue;
      const key = [d.ieee, n.ieee].sort().join('|');
      const lqi = Number(n.lqi) || 0;
      if (!best.has(key) || best.get(key).lqi < lqi) best.set(key, { a, b, lqi, color: lqiColor(lqi) });
    }
  }
  return [...best.values()];
}

/**
 * The link quality each device reports (Zigbee2MQTT: `sensor.<device>_linkquality`; ZHA: `sensor.<device>_lqi`):
 * [{ device, pos, lqi, color }] for the devices that have a place.
 */
export function reportedQuality(states, registry = {}, positions = {}) {
  const out = new Map();
  for (const [id, st] of Object.entries(states || {})) {
    if (!/^sensor\..*_(linkquality|lqi)$/.test(id)) continue;
    const dev = registry[id] && registry[id].device_id;
    const lqi = Number(st && st.state);
    if (!dev || !positions[dev] || !Number.isFinite(lqi)) continue;
    out.set(dev, { device: dev, pos: positions[dev], lqi, color: lqiColor(lqi) });
  }
  return [...out.values()];
}
