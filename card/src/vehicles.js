// Vehicles of the home: the cars that sleep in the garage or on the drive. Each one is a small model drawn from a
// silhouette of the house catalog (section `vehicles`), parked where the user put it. When Home Assistant says the
// car has left, the model gives way to its outline on the ground; it flashes red, under a warning sign, when the car
// reports a problem, and a blinking orange sign says its tank (or its battery) is running low.
//
// Vehicle: { id, name, model (id of a silhouette), color ('' = the one the car reports, else the one of the
//            silhouette), at: [x, z], base, lift (m over what it stands on), rot (degrees), level, room, hidden,
//            presence, problem, energy, lights, lock, roof, image (entities),
//            energy_min (the level under which the sign shows; null: the usual one for the unit of the sensor),
//            energy_kind ('auto' | 'fuel' | 'battery') }
// Everything here is pure: what a car is doing, the entities of its device, the outline of a silhouette. No
// three.js, no Home Assistant.
import { localName, matchEntry } from './catalog-lib.js';

export const PRESENCE_DOMAINS = ['device_tracker', 'person', 'binary_sensor', 'input_boolean'];
export const PROBLEM_DOMAINS = ['binary_sensor', 'sensor', 'input_boolean'];
export const ENERGY_DOMAINS = ['sensor', 'number', 'input_number'];
export const LIGHT_DOMAINS = ['binary_sensor', 'light', 'sensor', 'switch', 'input_boolean'];
export const LOCK_DOMAINS = ['sensor', 'lock', 'binary_sensor', 'input_boolean'];
export const ROOF_DOMAINS = ['sensor', 'binary_sensor', 'cover', 'input_boolean'];
export const PICTURE_DOMAINS = ['image', 'camera'];
export const ENERGY_KINDS = ['auto', 'fuel', 'battery'];
export const ROOFS = ['hard', 'soft', 'none'];
/** The entities a vehicle follows, by the field that names each one. */
export const ENTITY_FIELDS = ['presence', 'problem', 'energy', 'lights', 'lock', 'roof', 'image'];

/** How far a parked car can be raised or sunk (m): a slab, a ramp, a terrace the ground does not know. */
export const LIFT = [-1, 3];
/** Height of the floor of a car over the ground when its silhouette gives none (m). */
export const CLEARANCE = 0.16;
/** The level under which a tank is low, by the unit of the sensor: a share, litres, gallons, a range. */
export const ENERGY_MIN = { '%': 15, l: 8, gal: 2, km: 60, mi: 40 };

/**
 * The silhouettes the card knows on its own. The house catalog publishes the same ones (section `vehicles`): an
 * entry of the catalog takes the place of the one here with the same id, and a silhouette it adds needs no new
 * card. Lengths in metres; `hood`, `windscreen`, `rearWindow` and `deck` are shares of the length, from the nose
 * to the tail; `belt` is the foot of the windows as a share of the height.
 */
const BUILTIN_VEHICLES = [
  {
    id: 'city-car',
    name: 'City car',
    icon: 'mdi:car-hatchback',
    keywords: ['city car', 'citadine'],
    length: 3.85,
    width: 1.73,
    height: 1.5,
    wheelbase: 2.5,
    wheel: 0.6,
    clearance: 0.15,
    hood: 0.2,
    windscreen: 0.14,
    rearWindow: 0.06,
    deck: 0.02,
    belt: 0.58,
    roof: 'hard',
    color: '#c7ccd1',
    top: '',
  },
  {
    id: 'hatchback',
    name: 'Hatchback',
    icon: 'mdi:car-hatchback',
    keywords: ['hatchback', 'compact'],
    length: 4.32,
    width: 1.8,
    height: 1.45,
    wheelbase: 2.67,
    wheel: 0.64,
    clearance: 0.15,
    hood: 0.24,
    windscreen: 0.15,
    rearWindow: 0.1,
    deck: 0.03,
    belt: 0.58,
    roof: 'hard',
    color: '#8f959c',
    top: '',
  },
  {
    id: 'sedan',
    name: 'Saloon',
    icon: 'mdi:car-side',
    keywords: ['sedan', 'saloon', 'berline', 'limousine'],
    length: 4.75,
    width: 1.83,
    height: 1.44,
    wheelbase: 2.85,
    wheel: 0.66,
    clearance: 0.14,
    hood: 0.26,
    windscreen: 0.15,
    rearWindow: 0.14,
    deck: 0.14,
    belt: 0.6,
    roof: 'hard',
    color: '#5c6168',
    top: '',
  },
  {
    id: 'estate',
    name: 'Estate car',
    icon: 'mdi:car-estate',
    keywords: ['estate', 'touring', 'break', 'kombi', 'wagon'],
    length: 4.75,
    width: 1.83,
    height: 1.46,
    wheelbase: 2.85,
    wheel: 0.66,
    clearance: 0.14,
    hood: 0.26,
    windscreen: 0.15,
    rearWindow: 0.08,
    deck: 0.02,
    belt: 0.6,
    roof: 'hard',
    color: '#3f5a7a',
    top: '',
  },
  {
    id: 'suv',
    name: 'SUV',
    icon: 'mdi:car-estate',
    keywords: ['suv', 'crossover', '4x4', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7'],
    length: 4.72,
    width: 1.89,
    height: 1.68,
    wheelbase: 2.86,
    wheel: 0.74,
    clearance: 0.2,
    hood: 0.25,
    windscreen: 0.13,
    rearWindow: 0.08,
    deck: 0.03,
    belt: 0.6,
    roof: 'hard',
    color: '#2f3a4a',
    top: '',
  },
  {
    id: 'coupe',
    name: 'Coupé',
    icon: 'mdi:car-sports',
    keywords: ['coupe'],
    length: 4.7,
    width: 1.85,
    height: 1.38,
    wheelbase: 2.85,
    wheel: 0.67,
    clearance: 0.13,
    hood: 0.28,
    windscreen: 0.16,
    rearWindow: 0.2,
    deck: 0.1,
    belt: 0.62,
    roof: 'hard',
    color: '#7a1f24',
    top: '',
  },
  {
    id: 'convertible',
    name: 'Convertible',
    icon: 'mdi:car-convertible',
    keywords: ['convertible', 'cabriolet', 'cabrio', 'roadster'],
    length: 4.7,
    width: 1.85,
    height: 1.38,
    wheelbase: 2.85,
    wheel: 0.67,
    clearance: 0.13,
    hood: 0.28,
    windscreen: 0.16,
    rearWindow: 0.13,
    deck: 0.17,
    belt: 0.64,
    roof: 'soft',
    color: '#e9eaec',
    top: '#1c1c1f',
  },
];

/** Every silhouette a vehicle can be given: the ones the card knows and the ones the catalog adds. */
export const VEHICLES = [...BUILTIN_VEHICLES];
/** The silhouette a car is given when nothing says which one it is. */
export const DEFAULT_VEHICLE = 'sedan';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const num = (v) => typeof v === 'number' && Number.isFinite(v);
/** A latitude or a longitude really given: a number, or a text that is one (nothing at all is not zero). */
const coord = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(+v);

/** Share of the length left to the roof, once the bonnet, the two windows and the boot are taken. */
export const roofShare = (m) => 1 - m.hood - m.windscreen - m.rearWindow - m.deck;

/** Can an entry of the catalog be drawn? (one of a newer format, or one that does not hold together, is left out) */
export function drawableVehicle(e) {
  if (!e || typeof e !== 'object') return false;
  for (const key of ['length', 'width', 'height', 'wheelbase', 'wheel', 'hood', 'windscreen', 'rear_window', 'deck', 'belt'])
    if (!num(e[key]) || e[key] < 0) return false;
  if (e.clearance !== undefined && !(num(e.clearance) && e.clearance > 0)) return false;
  if (e.roof !== undefined && !ROOFS.includes(e.roof)) return false;
  if (!(e.length > 1 && e.width > 0.5 && e.height > 0.5 && e.wheel > 0.2)) return false;
  if (e.width >= e.length || e.wheelbase + e.wheel > e.length) return false;
  if (e.wheel >= e.belt * e.height || (e.clearance ?? CLEARANCE) >= e.wheel / 2) return false;
  if (!(e.belt > 0.2 && e.belt < 0.9)) return false;
  return 1 - e.hood - e.windscreen - e.rear_window - e.deck >= (e.roof === 'none' ? 0 : 0.05);
}

/** One entry of the catalog as the card holds a silhouette. */
function catalogVehicle(id, e, lang) {
  if (!drawableVehicle(e)) return null;
  return {
    id,
    name: localName(e.name, lang, id),
    icon: typeof e.icon === 'string' ? e.icon : 'mdi:car-side',
    keywords: Array.isArray(e.keywords) ? e.keywords.filter((k) => typeof k === 'string') : [],
    length: e.length,
    width: e.width,
    height: e.height,
    wheelbase: e.wheelbase,
    wheel: e.wheel,
    clearance: e.clearance ?? CLEARANCE,
    hood: e.hood,
    windscreen: e.windscreen,
    rearWindow: e.rear_window,
    deck: e.deck,
    belt: e.belt,
    roof: e.roof || 'hard',
    color: COLOR_RE.test(e.color) ? e.color : '#8f959c',
    top: COLOR_RE.test(e.top) ? e.top : '',
  };
}

/**
 * Take the `vehicles` section of the house catalog: an entry replaces the silhouette of the same id the card
 * knows, a new one joins the list. `lang`: language of the names.
 */
export function setVehicleCatalog(items = {}, lang = 'en') {
  const models = BUILTIN_VEHICLES.slice();
  for (const id of Object.keys(items || {}).sort()) {
    const m = catalogVehicle(id, items[id], lang);
    if (!m) continue;
    const at = models.findIndex((s) => s.id === id);
    if (at >= 0) models[at] = m;
    else models.push(m);
  }
  VEHICLES.length = 0;
  VEHICLES.push(...models);
}

/** The silhouette of an id; the saloon when it is unknown. */
export const vehicleModel = (id) => VEHICLES.find((m) => m.id === id) || VEHICLES.find((m) => m.id === DEFAULT_VEHICLE) || VEHICLES[0];

/**
 * The silhouette a car is given from what describes it — its model, its series, its body code ("X3 xDrive20d
 * G01", "420i F33"): the one holding a keyword found there as whole words, the longest keyword winning. Null when
 * nothing matches.
 */
export function guessSilhouette(text, models = VEHICLES) {
  return matchEntry(text, Object.fromEntries(models.map((m) => [m.id, m])));
}

export function newVehicle(id, model = DEFAULT_VEHICLE) {
  return {
    id,
    name: '',
    model,
    color: '', // '' = the paint the car reports, else the colour of its silhouette
    at: null,
    base: 0, // the floor (or the ground) it was parked on
    lift: 0,
    rot: 0,
    level: null,
    room: null,
    hidden: false,
    presence: '',
    problem: '',
    energy: '',
    energy_min: null,
    energy_kind: 'auto',
    lights: '',
    lock: '',
    roof: '',
    image: '',
  };
}

/** The vehicle with its defaults filled in and its numbers in range (the stored document is left alone). */
export function normalizeVehicle(raw) {
  const v = { ...newVehicle((raw && raw.id) || 'car'), ...(raw || {}) };
  v.model = typeof v.model === 'string' && v.model ? v.model : DEFAULT_VEHICLE;
  v.rot = Number.isFinite(+v.rot) ? ((+v.rot % 360) + 360) % 360 : 0;
  v.base = Number.isFinite(+v.base) ? +v.base : 0;
  v.lift = Number.isFinite(+v.lift) ? Math.min(LIFT[1], Math.max(LIFT[0], +v.lift)) : 0;
  v.color = COLOR_RE.test(v.color) ? v.color.toLowerCase() : '';
  v.energy_kind = ENERGY_KINDS.includes(v.energy_kind) ? v.energy_kind : 'auto';
  v.energy_min = v.energy_min === null || v.energy_min === '' || !Number.isFinite(+v.energy_min) ? null : Math.max(0, +v.energy_min);
  for (const key of ENTITY_FIELDS) v[key] = typeof v[key] === 'string' ? v[key] : '';
  return v;
}

export const placed = (v) => !!(v && Array.isArray(v.at));

const text = (st) =>
  String((st && st.state) ?? '')
    .trim()
    .toLowerCase();
const NO_VALUE = ['', 'unknown', 'unavailable', 'none'];
const HOME_WORDS = ['home', 'on', 'true', 'present', 'parked', 'garage', 'yes'];
const BAD_WORDS = ['problem', 'error', 'fault', 'failure', 'warning', 'alarm', 'alert', 'critical'];
const ON_WORDS = ['on', 'true', 'yes', 'open', 'active', '1'];

/** Is the car at home? true, false, or null when nothing says (no entity, or one that answers nothing). */
export function presenceOf(st) {
  const s = text(st);
  if (!st || NO_VALUE.includes(s)) return null;
  const domain = String(st.entity_id || '').split('.')[0];
  // a tracker or a person names the zone it is in: anywhere but home is away
  if (domain === 'device_tracker' || domain === 'person') return s === 'home';
  return HOME_WORDS.includes(s);
}

/** How many problems the car reports: a count (a sensor of messages), 1 for a plain yes, 0 when all is well. */
export function problemsOf(st) {
  const s = text(st);
  if (!st || NO_VALUE.includes(s)) return 0;
  const domain = String(st.entity_id || '').split('.')[0];
  if (domain === 'binary_sensor' || domain === 'input_boolean') return s === 'on' ? 1 : 0;
  const n = Number(s);
  if (Number.isFinite(n)) return n > 0 ? Math.round(n) : 0;
  return BAD_WORDS.some((w) => s.includes(w)) ? 1 : 0;
}

/**
 * The tank or the battery of the car: { level, unit, kind ('fuel' | 'battery'), min, low }, or null when the
 * sensor gives no number. `min` is the level of the vehicle, else the usual one for the unit of the sensor.
 */
export function energyOf(v, st) {
  if (!st || NO_VALUE.includes(text(st))) return null;
  const level = Number(st.state);
  if (!Number.isFinite(level)) return null;
  const attrs = st.attributes || {};
  const unit = String(attrs.unit_of_measurement || '').trim();
  const id = String(st.entity_id || '').toLowerCase();
  const electric = attrs.device_class === 'battery' || /batter|_soc|soc_|state_of_charge|electric/.test(id);
  const kind = v.energy_kind === 'fuel' || v.energy_kind === 'battery' ? v.energy_kind : electric ? 'battery' : 'fuel';
  const usual = ENERGY_MIN[unit.toLowerCase()] ?? ENERGY_MIN['%'];
  const min = v.energy_min ?? usual;
  return { level, unit, kind, min, low: level < min };
}

/**
 * Is the car locked? true, false (unlocked, or only some of its doors locked: someone can open it), or null when
 * nothing says. A lock says `locked`; a contact of the kind `lock` is on when it is open; a sensor says it in a
 * word ("SECURED", "SELECTIVE-LOCKED").
 */
export function lockedOf(st) {
  const s = text(st);
  if (!st || NO_VALUE.includes(s)) return null;
  const domain = String(st.entity_id || '').split('.')[0];
  if (domain === 'binary_sensor') return s === 'on' ? false : s === 'off' ? true : null;
  if (domain === 'input_boolean') return s === 'on' ? true : s === 'off' ? false : null; // "the car is locked"
  const word = s.replace(/[^a-z]/g, '');
  if (word === 'locked' || word === 'secured') return true;
  if (word.includes('unlock') || word === 'selectivelocked' || word === 'open' || word === 'jammed') return false;
  return null;
}

/** Kilometres between two points of the globe (great circle). */
export function distanceKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(coord)) return null;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Compass bearing (degrees, 0 = north, clockwise) from a point of the globe to another. */
export function bearingDeg(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(coord)) return null;
  const rad = Math.PI / 180;
  const y = Math.sin((lon2 - lon1) * rad) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lon2 - lon1) * rad);
  return (((Math.atan2(y, x) / rad) % 360) + 360) % 360;
}

/**
 * What a car is doing: { present, away, problem, problems, energy, low, lights, locked, roofOpen, distanceKm,
 * bearing, since }.
 *  - `present`: true at home, false away, null when nothing says — and then it is drawn at home
 *  - `problem`: the car reports something (`problems`: how many messages)
 *  - `energy`: energyOf(); `low`: its level is under the one that raises the sign
 *  - `distanceKm`, `bearing`: where the car is from `home` ({ latitude, longitude }) while it is away, when its
 *    tracker gives its position
 *  - `since`: when it left or came back (ms)
 */
export function vehicleState(v, states, home = null) {
  const pres = v.presence ? states[v.presence] : null;
  const present = presenceOf(pres);
  const away = present === false;
  const problems = problemsOf(v.problem ? states[v.problem] : null);
  const energy = energyOf(v, v.energy ? states[v.energy] : null);
  const roof = text(v.roof ? states[v.roof] : null);
  let km = null;
  let bearing = null;
  const pos = (pres && pres.attributes) || {};
  if (away && home && coord(pos.latitude) && coord(pos.longitude)) {
    km = distanceKm(+home.latitude, +home.longitude, +pos.latitude, +pos.longitude);
    bearing = bearingDeg(+home.latitude, +home.longitude, +pos.latitude, +pos.longitude);
  }
  const changed = pres ? Date.parse(pres.last_changed) : NaN;
  return {
    present,
    away,
    problem: problems > 0,
    problems,
    energy,
    low: !!energy && energy.low,
    lights: ON_WORDS.includes(text(v.lights ? states[v.lights] : null)),
    locked: lockedOf(v.lock ? states[v.lock] : null),
    // "OPENSECURED" of a convertible, the `open` of a cover, the `on` of a contact
    roofOpen: (roof.includes('open') && !roof.includes('closed')) || roof === 'on',
    distanceKm: km,
    bearing,
    since: Number.isFinite(changed) ? changed : null,
  };
}

/** A distance written short: 850 m, 4.2 km, 42 km. */
export function distanceText(km) {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 100) * 10} m`;
  return km < 10 ? `${Math.round(km * 10) / 10} km` : `${Math.round(km)} km`;
}

/** A time gone by, written short: 12 min, 3 h 05, { days: 2 } for the card to write in its language. */
export function elapsedText(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${String(minutes % 60).padStart(2, '0')}`;
  return { days: Math.floor(hours / 24) };
}

/** What a chip of the view takes on the screen (px), and how far from the edges it keeps: the bars of the card. */
export const CHIP = { w: 200, h: 34, side: 108, top: 58, bottom: 58 };

/**
 * Where the chips of the cars that are away stand: at the edge of a view of `w` x `h` pixels, on the side each
 * car is. `dirs`: one per chip, the unit [dx, dy] its bearing has on the screen (y down), or null when nobody
 * knows where the car is — those are stacked in the bottom right corner. Two chips that would overlap are pushed
 * apart, towards the middle of the edge. Returns the centre of each chip: [[x, y], ...].
 */
export function chipSpots(dirs, w, h, box = CHIP) {
  const cx = w / 2;
  const cy = h / 2;
  const hx = Math.max(0, cx - box.side);
  const up = Math.max(0, cy - box.top);
  const down = Math.max(0, cy - box.bottom);
  const taken = [];
  let stacked = 0;
  return (dirs || []).map((dir) => {
    let x = cx + hx;
    let y = cy + down - stacked * (box.h + 4);
    if (dir && Number.isFinite(dir[0]) && Number.isFinite(dir[1]) && (dir[0] || dir[1])) {
      const tx = dir[0] ? hx / Math.abs(dir[0]) : Infinity;
      const ty = dir[1] ? (dir[1] > 0 ? down : up) / Math.abs(dir[1]) : Infinity;
      const t = Math.min(tx, ty);
      x = cx + dir[0] * t;
      y = cy + dir[1] * t;
    } else stacked++;
    // (always the same way, so that two chips never trade places for ever: up from the lower half, else down)
    const step = y > cy ? -(box.h + 4) : box.h + 4;
    for (let tries = 0; tries < 12 && taken.some((p) => Math.abs(p[0] - x) < box.w && Math.abs(p[1] - y) < box.h + 2); tries++) y += step;
    taken.push([x, y]);
    return [x, y];
  });
}

/** The colour a car is drawn in: the one of the user, else the paint the car reports, else its silhouette's. */
export function paintOf(v, states) {
  if (COLOR_RE.test(v.color)) return v.color.toLowerCase();
  const picture = v.image ? states[v.image] : null;
  const reported = picture && picture.attributes && picture.attributes.paint_color;
  if (typeof reported === 'string' && COLOR_RE.test(reported)) return reported.toLowerCase();
  return vehicleModel(v.model).color;
}

/** The entities whose problem is raised, one per vehicle in trouble: what the alarm badge counts. */
export function vehicleAlarms(list, states) {
  const out = [];
  for (const raw of list || []) {
    const v = normalizeVehicle(raw);
    if (v.hidden || !v.problem || !states[v.problem] || out.includes(v.problem)) continue;
    if (problemsOf(states[v.problem]) > 0) out.push(v.problem);
  }
  return out;
}

/** What each field is, for the integrations that say it in the name they give their entities (translation keys). */
const KEYS = {
  // BavarianData (BMW CarData): one key per descriptor of the car
  presence: ['car'],
  problem: ['vehicle_status_checkcontrolmessages'],
  energy: [
    'vehicle_drivetrain_fuelsystem_level',
    'vehicle_drivetrain_fuelsystem_remainingfuel',
    'vehicle_drivetrain_batterymanagement_header',
  ],
  lights: ['vehicle_body_lights_isrunningon'],
  lock: ['vehicle_cabin_door_status', 'vehicle_cabin_door_lock_status'],
  roof: ['vehicle_cabin_convertible_roofstatus'],
  image: ['vehicle_image'],
};
const FIELD_DOMAINS = {
  presence: ['device_tracker'],
  problem: PROBLEM_DOMAINS,
  energy: ['sensor'],
  lights: ['binary_sensor', 'sensor'],
  lock: ['sensor', 'lock', 'binary_sensor'],
  roof: ['sensor', 'binary_sensor', 'cover'],
  image: ['image'],
};

/**
 * The entities of a car found from one of them: every entity of the same device, read by what it is. `hass` is
 * what Home Assistant gives the card ({ states, entities, devices }). Returns what was found, ready to be filled
 * in: { presence, problem, energy, lights, lock, roof, image, name, model }.
 *  - an integration that names its entities (BavarianData) is read by those names;
 *  - any other by the kind of its entities: its tracker, a problem sensor, a battery or a fuel level, its picture;
 *  - `model` is the silhouette its description points at (guessSilhouette).
 */
export function discoverVehicle(entityId, hass) {
  const registry = (hass && hass.entities) || {};
  const states = (hass && hass.states) || {};
  const reg = registry[entityId];
  if (!reg || !reg.device_id) return {};
  const mine = Object.keys(registry)
    .filter((id) => registry[id].device_id === reg.device_id && states[id])
    .sort();
  const domainOf = (id) => id.split('.')[0];
  const out = {};
  for (const field of Object.keys(KEYS)) {
    for (const key of KEYS[field]) {
      const found = mine.find((id) => registry[id].translation_key === key && FIELD_DOMAINS[field].includes(domainOf(id)));
      if (found) {
        out[field] = found;
        break;
      }
    }
  }
  const cls = (id) => (states[id].attributes || {}).device_class;
  const first = (test) => mine.find(test);
  out.presence ||= first((id) => domainOf(id) === 'device_tracker');
  out.problem ||= first((id) => domainOf(id) === 'binary_sensor' && cls(id) === 'problem');
  out.energy ||=
    first((id) => domainOf(id) === 'sensor' && /fuel/.test(id) && /level|remaining|percent/.test(id)) ||
    first((id) => domainOf(id) === 'sensor' && cls(id) === 'battery');
  out.lock ||= first((id) => domainOf(id) === 'lock');
  out.image ||= first((id) => domainOf(id) === 'image');
  for (const field of Object.keys(out)) if (!out[field]) delete out[field];
  // what the car is: its device, and what its picture or its tracker says of it (BavarianData)
  const device = (hass.devices && hass.devices[reg.device_id]) || {};
  const basic =
    [out.image, out.presence].map((id) => id && states[id].attributes && states[id].attributes.vehicle_basic_data).find(Boolean) || {};
  const name = device.name_by_user || device.name || basic.model_name || '';
  if (name) out.name = String(name);
  const described = [device.model, device.name, device.hw_version, basic.model_name, basic.series, basic.body_type]
    .filter(Boolean)
    .join(' ');
  const model = guessSilhouette(described);
  if (model) out.model = model;
  return out;
}

/**
 * The outline of a silhouette seen from the side, in metres: x along the car (0 in its middle, the nose towards
 * +x), y up from the ground. Returns:
 *  - `body`: the lower body, from the floor to the belt line, walked anticlockwise from the rear bumper (the
 *    wheel arches are left to whoever draws it: `axles` and `arch` say where they are)
 *  - `cabin`: the windows, between the belt line and the roof ([] for a car that has no roof)
 *  - `x`: { rear, deck, roofRear, roofFront, screen, front } the points the lengths of the silhouette share out
 *  - `floor`, `belt`, `top`: heights of the floor, of the belt line and of the roof
 */
export function sideProfile(m) {
  const L = m.length;
  const rear = -L / 2;
  const front = L / 2;
  const floor = m.clearance ?? CLEARANCE;
  const belt = m.belt * m.height;
  const top = m.height;
  const deck = rear + m.deck * L;
  const screen = front - m.hood * L;
  const roofFront = screen - m.windscreen * L;
  const roofRear = Math.min(deck + m.rearWindow * L, roofFront);
  const side = belt - floor;
  const body = [
    [rear + 0.02 * L, floor],
    [front - 0.02 * L, floor],
    [front, floor + 0.38 * side],
    [front - 0.03 * L, floor + 0.84 * side],
    [screen, belt],
    [deck, belt],
    [rear + 0.008 * L, floor + 0.95 * side],
    [rear, floor + 0.4 * side],
  ];
  const cabin =
    m.roof === 'none'
      ? []
      : [
          [deck, belt],
          [screen, belt],
          [roofFront, top],
          [roofRear, top],
        ];
  const radius = m.wheel / 2;
  return {
    body,
    cabin,
    x: { rear, deck, roofRear, roofFront, screen, front },
    floor,
    belt,
    top,
    axles: [-m.wheelbase / 2, m.wheelbase / 2],
    radius,
    arch: radius + 0.05,
  };
}
