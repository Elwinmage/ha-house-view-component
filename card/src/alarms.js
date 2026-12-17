// Central alarm badge: the alarms raised in Home Assistant, found by their kind, plus the entities added by hand,
// minus the ones left out.
import { idsWhere } from './state-index.js';

/** Kinds of binary sensors that are alarms when on (a door left open or a presence is not). */
export const ALARM_CLASSES = new Set(['problem', 'safety', 'smoke', 'gas', 'carbon_monoxide', 'moisture', 'heat', 'cold', 'tamper']);

/** States that raise an alarm, whatever the domain of the entity. */
const RAISED = new Set(['on', 'triggered', 'problem', 'detected', 'unsafe', 'alarm']);

/** True when entity `st` (a state object) is an alarm by its kind, before any choice of the user. */
export function isAlarmKind(st) {
  if (!st || !st.entity_id) return false;
  const domain = st.entity_id.split('.')[0];
  if (domain === 'alarm_control_panel') return true;
  return domain === 'binary_sensor' && ALARM_CLASSES.has(st.attributes && st.attributes.device_class);
}

/**
 * The entities of `states` that are alarms by their kind (as isAlarmKind tells), found without reading every state
 * of the home each time (state-index.js): the alarms are asked for at every push and at every update of the card.
 */
const alarmKind = (domain, deviceClass) =>
  domain === 'alarm_control_panel' || (domain === 'binary_sensor' && ALARM_CLASSES.has(deviceClass));
const alarmKinds = (states) => idsWhere(states, 'alarm', alarmKind);

/** True when the alarm of `st` is raised. */
export function isRaised(st) {
  if (!st) return false;
  if (st.entity_id.startsWith('alarm_control_panel.')) return st.state === 'triggered';
  return RAISED.has(st.state);
}

/**
 * Alarms of `states` (hass.states) for the settings `cfg` ({ auto, extra, ignored }):
 * { raised: [state], ignored: [state] } — raised alarms counted on the badge, and those raised but left out.
 * Newest first. `skip` (a Set of entity ids): entities never found on their own, because the view already shows
 * them another way (the alerts of Window Airing, on the windows); one added by hand still counts.
 * `forced` (entity ids): entities the view knows to be raised whatever their state says — the count of messages
 * of a car is a number, not an `on`; they are counted once, and can be left out like the others.
 */
export function alarmList(states, cfg, skip = null, forced = null) {
  const c = { auto: true, extra: [], ignored: [], ...(cfg || {}) };
  const ignored = new Set(c.ignored);
  const ids = new Set(c.extra.filter((id) => states[id]));
  if (c.auto) for (const id of alarmKinds(states)) if (!(skip && skip.has(id))) ids.add(id);
  const sure = new Set((forced || []).filter((id) => states[id]));
  for (const id of sure) ids.add(id);
  const raised = [];
  const left = [];
  for (const id of ids) {
    const st = states[id];
    if (!sure.has(id) && !isRaised(st)) continue;
    (ignored.has(id) ? left : raised).push(st);
  }
  const newest = (a, b) => String(b.last_changed || '').localeCompare(String(a.last_changed || ''));
  return { raised: raised.sort(newest), ignored: left.sort(newest) };
}

/** Domains a tap toggles; the others open their dialog. */
const TOGGLED = new Set(['switch', 'light', 'input_boolean', 'fan', 'automation', 'siren', 'cover', 'valve']);

/** What a tap on a general entity does: 'toggle' | 'more-info' | 'none' (`tap`: choice of the user, 'auto' by default). */
export function tapAction(entityId, tap) {
  if (tap && tap !== 'auto') return tap;
  return TOGGLED.has(String(entityId).split('.')[0]) ? 'toggle' : 'more-info';
}

/** Centre of a polygon [[x, z], ...] (area-weighted; the mean of its points when it is flat). */
export function polyCentre(poly) {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    const k = x0 * z1 - x1 * z0;
    a += k;
    cx += (x0 + x1) * k;
    cz += (z0 + z1) * k;
  }
  if (Math.abs(a) < 1e-9) return [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
  return [cx / (3 * a), cz / (3 * a)];
}

/**
 * Raised alarms of each room: [{ room, level, pos: [x, y, z], alarms: [state] }], rooms without alarm left out.
 * raised: state objects (alarmList().raised); rooms: [{ id, level, y (floor), poly }]; roomAreas: room id -> area id;
 * areaOf(entityId): area of an entity. A room shares the alarms of its area (with the other rooms of that area).
 */
export function roomAlarms(raised, rooms, roomAreas, areaOf) {
  const byArea = new Map();
  for (const st of raised) {
    const a = areaOf(st.entity_id);
    if (!a) continue;
    if (!byArea.has(a)) byArea.set(a, []);
    byArea.get(a).push(st);
  }
  const out = [];
  for (const r of rooms) {
    const list = byArea.get(roomAreas[r.id]);
    if (!list || !r.poly || r.poly.length < 3) continue;
    const [x, z] = polyCentre(r.poly);
    out.push({ room: r.id, level: r.level, pos: [x, r.y + 0.05, z], alarms: list });
  }
  return out;
}

/** What sets one raising of an alarm apart from the next ones: its entity and the moment it was raised. */
export const alarmKey = (st) => `${st.entity_id}@${st.last_changed || ''}`;

/**
 * Alarms for the banner at the top of the view: those raised and not yet seen (`acked`: a Set of alarmKey), the
 * newest first. An alarm that goes off and is raised again is shown again.
 */
export function bannerAlarms(raised, acked) {
  const seen = acked || new Set();
  return (raised || [])
    .filter((st) => !seen.has(alarmKey(st)))
    .sort((a, b) => String(b.last_changed || '').localeCompare(String(a.last_changed || '')));
}

/** The keys still worth keeping among those seen: the raised ones (an alarm gone can be shown again when it comes back). */
export function keptAcks(raised, acked) {
  const live = new Set((raised || []).map(alarmKey));
  return new Set([...(acked || [])].filter((k) => live.has(k)));
}

/** Effects of the rooms in alarm, for the engine (setRoomFx): their floor flashes red. */
export function alarmRoomFx(roomList) {
  const out = {};
  for (const r of roomList || []) out[r.room] = { color: '#ff2a1f', mix: 0, blink: true };
  return out;
}

/** The room (of roomAlarms) an alarm belongs to, or null. */
export function roomOfAlarm(st, roomList) {
  const r = (roomList || []).find((x) => x.alarms.some((a) => a.entity_id === st.entity_id));
  return r ? r.room : null;
}
