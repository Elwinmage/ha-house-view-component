// Objects of the house catalog placed by hand (furniture, appliances, decoration): what one is, how it is kept in
// the edits, which entity it follows. Plain data, no three.js: unit-tested; drawn by engine/objects-3d.js, edited
// by ui-objects.js.
//
// A placed object: { id, object (id in the catalog), name, at: [x, z] | null (not placed yet), base (height of the
// floor it stands on, or the top of the object it was put on), level, room, on (the id of the placed object it stands
// on: it follows that one when it moves), lift (raised over what it stands on, m), rot (degrees, the front of the object toward +z at 0), size: [w, h, d] | null
// (the size of the catalog), color ('' : the colours of the catalog; the parts marked `tint`, first versions), looks:
// { <colour of the catalog>: { color, material } } (what the parts of one colour of the entry are drawn with: a
// colour of the user's own, a material of the catalog, or both: the material recoloured), entity, tap:
// more-info|toggle|none, glow (lit in the colour of its light while the entity is on), cold (the watch of a fridge or a
// freezer: cold.js), hidden }

import { objectSize } from './catalog-lib.js';
import { cleanCold, coldState, isCold } from './cold.js';

/** When a screen shows its camera, and for how long after its trigger (s). */
export const CAMERA_WHEN = ['always', 'trigger'];
export const CAMERA_FOR = [5, 600];
export const CAMERA_FOR_DEFAULT = 60;
/** How often the picture of a camera shown on a screen is taken again (ms). */
export const CAMERA_REFRESH_MS = 2000;

/**
 * Is the camera of object `o` on its screen at `now`: always, or while its trigger is on and for `cameraFor` seconds
 * after it went off (a doorbell that rang, a person seen).
 */
export function cameraShown(o, states, now = Date.now()) {
  if (!o.camera || !states || !states[o.camera]) return false;
  if (o.cameraWhen === 'always') return true;
  const st = o.cameraTrigger ? states[o.cameraTrigger] : null;
  if (!st) return false;
  const v = String(st.state).toLowerCase();
  if (['on', 'detected', 'ringing', 'triggered', 'open'].includes(v)) return true;
  const n = Number(v);
  if (Number.isFinite(n) && n > 0) return true;
  const since = Date.parse(st.last_changed || '');
  return Number.isFinite(since) && now - since <= o.cameraFor * 1000 && v !== 'unavailable' && v !== 'unknown';
}

/** What the screen of a placed object shows: chosen from its entity (auto), or one of the pictures of screen-art.js. */
export const SCREENS = ['auto', 'tv', 'terminal', 'game', 'desktop', 'cycle'];
/** What a tap on a placed object does, when it follows an entity. */
export const TAPS = ['more-info', 'toggle', 'none'];
/** Families of the catalog (object.schema.json of house-catalog), in the order the lists show them. */
export const CATEGORIES = [
  'seating',
  'table',
  'bed',
  'storage',
  'appliance',
  'sanitary',
  'decoration',
  'garden',
  'vehicle',
  'camera',
  'other',
];
/** Lowest and highest an object is raised over what it stands on (m): a shelf on a wall, a television on a bracket. */
export const LIFT = [-0.5, 3];
/** Smallest and largest side of a placed object (m). */
export const SIZE = [0.05, 6];
/** Light of a lit object whose entity gives no colour. */
export const WARM = '#ffcf7a';
/** States of an entity that is "on": the object it is linked to lights up. */
const ON = ['on', 'open', 'opening', 'unlocked', 'playing', 'home', 'heat', 'cool', 'heat_cool', 'cleaning', 'running'];

const r2 = (v) => Math.round(v * 100) / 100;
const finite = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const color = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '');

/** The looks kept: by the colour of the catalog they replace, each a colour and/or a material, none empty. */
export function cleanLooks(looks) {
  const out = {};
  if (!looks || typeof looks !== 'object' || Array.isArray(looks)) return out;
  for (const [key, look] of Object.entries(looks)) {
    const k = color(key);
    if (!k || !look || typeof look !== 'object') continue;
    const one = {};
    if (color(look.color)) one.color = color(look.color);
    if (typeof look.material === 'string' && look.material) one.material = look.material;
    if (Object.keys(one).length) out[k] = one;
  }
  return out;
}

/** Size kept: three sides within SIZE, or null (the size of the catalog). */
export function cleanSize(size) {
  if (!Array.isArray(size) || size.length !== 3) return null;
  const out = size.map((v) => Number(v));
  if (!out.every((v) => Number.isFinite(v) && v > 0)) return null;
  return out.map((v) => r2(Math.min(SIZE[1], Math.max(SIZE[0], v))));
}

/** A placed object with every field, whatever was saved. */
export function normalizePlaced(raw = {}) {
  const at = Array.isArray(raw.at) && raw.at.length === 2 && raw.at.every((v) => Number.isFinite(v)) ? raw.at : null;
  return {
    id: String(raw.id || ''),
    object: typeof raw.object === 'string' ? raw.object : '',
    name: typeof raw.name === 'string' ? raw.name : '',
    at,
    base: finite(raw.base, 0),
    level: raw.level || null,
    room: raw.room || null,
    rot: ((finite(raw.rot, 0) % 360) + 360) % 360,
    lift: Math.min(LIFT[1], Math.max(LIFT[0], finite(raw.lift, 0))),
    on: typeof raw.on === 'string' ? raw.on : '',
    size: cleanSize(raw.size),
    color: color(raw.color),
    looks: cleanLooks(raw.looks),
    entity: typeof raw.entity === 'string' ? raw.entity : '',
    tap: TAPS.includes(raw.tap) ? raw.tap : 'more-info',
    glow: raw.glow !== false,
    screen: SCREENS.includes(raw.screen) ? raw.screen : 'auto',
    room_light: raw.room_light !== false,
    cold: cleanCold(raw.cold),
    // a camera shown on its screen: always, or for a while after its trigger (a doorbell rings, someone is seen)
    camera: typeof raw.camera === 'string' ? raw.camera : '',
    cameraWhen: CAMERA_WHEN.includes(raw.cameraWhen) ? raw.cameraWhen : 'trigger',
    cameraTrigger: typeof raw.cameraTrigger === 'string' ? raw.cameraTrigger : '',
    cameraFor: Math.min(
      CAMERA_FOR[1],
      Math.max(
        CAMERA_FOR[0],
        Number.isFinite(+raw.cameraFor) && raw.cameraFor !== '' && raw.cameraFor !== null ? +raw.cameraFor : CAMERA_FOR_DEFAULT,
      ),
    ),
    hidden: !!raw.hidden,
  };
}

/** A new object of the catalog, to be put somewhere. */
export const newPlaced = (id, object) => normalizePlaced({ id, object });

/** Has it been put somewhere in the view? */
export const placed = (o) => !!o && Array.isArray(o.at);

/** Name of an entry of the catalog in a language (English, then any, then its id). */
export function entryName(entry, id, lang = 'en') {
  const names = (entry && entry.name) || {};
  const short = String(lang || 'en').split('-')[0];
  return names[lang] || names[short] || names.en || Object.values(names)[0] || id;
}

/** Name of a placed object: its own, else the one of its entry. */
export const placedName = (o, catalog, lang) => o.name || entryName(catalog && catalog[o.object], o.object, lang);

/** Size of an entry of the catalog: [w, h, d] (m), rounded to the cm; null for an unknown entry. */
export function entrySize(entry) {
  if (!entry || !Array.isArray(entry.parts) || !entry.parts.length) return null;
  return objectSize(entry.parts).map(r2);
}

/** Size a placed object is drawn at: its own, else the one of its entry. */
export const sizeOf = (o, catalog) => o.size || entrySize(catalog && catalog[o.object]) || [0.5, 0.5, 0.5];

/**
 * The materials of an entry: its parts grouped by their colour, the largest first — what the user recolours or
 * covers together. [{ key (the colour), parts (how many), tint (one of them is marked `tint`), share (of the volume) }]
 */
export function entryMaterials(entry) {
  const by = new Map();
  let total = 0;
  for (const p of (entry && entry.parts) || []) {
    const key = color(p.color);
    if (!key) continue;
    const v = (p.width || 0) * (p.height || 0) * (p.depth || 0);
    total += v;
    const m = by.get(key) || { key, parts: 0, tint: false, volume: 0 };
    m.parts += 1;
    m.tint = m.tint || !!p.tint;
    m.volume += v;
    by.set(key, m);
  }
  return [...by.values()]
    .sort((a, b) => b.volume - a.volume || a.key.localeCompare(b.key))
    .map(({ volume, ...m }) => ({ ...m, share: total > 0 ? volume / total : 0 }));
}

/**
 * What a part of a placed object is drawn with: { color, material } — the colour of its material chosen by the
 * user, else the colour of the first versions for a part marked `tint`, else its own; and the material laid over it
 * ('' : none).
 */
export function partLook(o, part) {
  const key = color(part.color);
  const look = (o.looks && o.looks[key]) || {};
  return {
    color: look.color || (part.tint && o.color) || key || '#999999',
    material: look.material || '',
    recolored: !!look.color,
  };
}

/** Does the entry take the colour chosen for it (a part marked `tint`)? */
export const tintable = (entry) => !!entry && Array.isArray(entry.parts) && entry.parts.some((p) => p && p.tint);

/**
 * Entries of the catalog to choose from, narrowed to `query` (in the names of every language, the id, the keywords,
 * the category), sorted by family then by name: [[id, entry, name]].
 */
export function searchObjects(catalog, query = '', lang = 'en') {
  const words = String(query || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const rank = (c) => {
    const i = CATEGORIES.indexOf(c);
    return i < 0 ? CATEGORIES.length : i;
  };
  return Object.entries(catalog || {})
    .map(([id, entry]) => [id, entry, entryName(entry, id, lang)])
    .filter(([id, entry]) => {
      if (!words.length) return true;
      const text = plain([id, entry.category || '', ...Object.values(entry.name || {}), ...(entry.keywords || [])].join(' '));
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => rank(a[1].category) - rank(b[1].category) || a[2].localeCompare(b[2]));
}

/** Is the entity "on" (a lamp lit, a door open, a player playing…)? */
export const isActive = (st) => !!st && ON.includes(st.state);

/** Colour a lit object glows in: the one of its light, else a warm one. */
export function glowOf(st) {
  const rgb = st && st.attributes && st.attributes.rgb_color;
  if (Array.isArray(rgb) && rgb.length === 3 && rgb.every((v) => Number.isFinite(v)))
    return `#${rgb
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  return WARM;
}

/** The parts of an entry that light up (`glow` of the catalog): a set of 'screen', 'led', 'lamp'. */
export function glowRoles(entry) {
  const out = new Set();
  for (const p of (entry && entry.parts) || []) if (['screen', 'led', 'lamp'].includes(p && p.glow)) out.add(p.glow);
  return out;
}

/**
 * Where a device stands: 'off', 'standby', 'on', 'playing' or 'paused'. A media player says it; anything else is on
 * or off (a switch, a plug, a sensor), or on standby when its state says so.
 */
export function deviceMode(entityId, st) {
  if (!st || ['unavailable', 'unknown'].includes(st.state)) return 'off';
  if (String(entityId).startsWith('media_player.')) {
    if (['off', 'standby', 'playing', 'paused'].includes(st.state)) return st.state;
    return 'on'; // idle, on, buffering
  }
  if (isActive(st)) return 'on';
  return st.state === 'standby' ? 'standby' : 'off';
}

/** The picture a screen shows: the one chosen, else a television for a media player and the three of a computer in turn. */
export const screenKind = (o) => (o.screen !== 'auto' ? o.screen : String(o.entity).startsWith('media_player.') ? 'tv' : 'cycle');

/**
 * What every placed object shows: { id: { on, mode, glow, lamp, screen, light } } — `mode` where its device stands
 * (deviceMode); `glow` the colour the whole object is lit in, for an object without parts that light up (null when
 * it is not lit); `lamp` the colour of its shade; `screen` what its screen shows ({ kind, label (the app, else the
 * input), title, picture (address of the picture of what plays) }); `light` whether it throws light in the room.
 * `states`: the states of Home Assistant; `catalog`: the objects of the catalog; `url(path)`: the full address of a
 * picture of Home Assistant.
 */
export function objectStates(list, states, catalog = {}, url = (path) => path, now = Date.now()) {
  const out = {};
  for (const o of list || []) {
    const entry = catalog && catalog[o.object];
    // a fridge or a freezer: its door drawn open, red and flashing in alarm (cold.js)
    const cold = isCold(entry) && o.cold && (o.cold.door || o.cold.temp) ? coldState(o.cold, entry, states, now) : null;
    // a camera on the screen: shown whatever the screen itself is doing, its picture taken again now and then
    const roles0 = glowRoles(entry);
    if (roles0.has('screen') && cameraShown(o, states, now)) {
      const a = (states[o.camera] && states[o.camera].attributes) || {};
      const pic = typeof a.entity_picture === 'string' && a.entity_picture ? url(a.entity_picture) : '';
      const tick = Math.floor(now / CAMERA_REFRESH_MS);
      out[o.id] = {
        on: true,
        mode: 'playing',
        glow: null,
        screen: {
          kind: 'camera',
          label: String(a.friendly_name || o.camera),
          title: '',
          picture: pic ? `${pic}${pic.includes('?') ? '&' : '?'}_=${tick}` : '',
        },
        light: o.room_light,
      };
      continue;
    }
    if (!o.entity) {
      if (cold) out[o.id] = { on: false, mode: 'off', glow: null, open: cold.open, alarm: cold.alarm };
      continue;
    }
    const st = states && states[o.entity];
    const mode = deviceMode(o.entity, st);
    const on = mode !== 'off' && mode !== 'standby';
    const roles = glowRoles(catalog && catalog[o.object]);
    const one = { on, mode, glow: on && o.glow && !roles.size ? glowOf(st) : null };
    if (roles.has('lamp')) one.lamp = on ? glowOf(st) : null;
    if (roles.has('screen')) {
      const a = (st && st.attributes) || {};
      const picture = typeof a.entity_picture === 'string' && a.entity_picture ? url(a.entity_picture) : '';
      one.screen = { kind: screenKind(o), label: String(a.app_name || a.source || ''), title: String(a.media_title || ''), picture };
    }
    if (roles.has('screen') || roles.has('lamp')) one.light = o.room_light;
    if (cold) Object.assign(one, { open: cold.open, alarm: cold.alarm });
    out[o.id] = one;
  }
  return out;
}

/**
 * The ids of what stands on a placed object, and on those, and so on (never the object itself, even when a broken
 * list goes round in a circle). `list`: the raw objects of the edits.
 */
export function standingOn(list, id) {
  const out = new Set();
  const next = [id];
  while (next.length) {
    const under = next.pop();
    for (const o of list || []) {
      if (o && o.on === under && o.id !== id && !out.has(o.id)) {
        out.add(o.id);
        next.push(o.id);
      }
    }
  }
  return out;
}

/**
 * What stands on an object follows it: `from` and `to` its place before and after ({ at, base, rot, level, room }).
 * Each of them is moved by as much, turned with it about its middle, and takes its level and room. Mutates the raw
 * objects of `list`; returns the ids moved.
 */
export function carryAlong(list, id, from, to) {
  const moved = standingOn(list, id);
  if (!moved.size || !Array.isArray(from.at) || !Array.isArray(to.at)) return [];
  const turn = (((to.rot || 0) - (from.rot || 0)) * Math.PI) / 180;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const r2 = (v) => Math.round(v * 100) / 100;
  for (const o of list) {
    if (!moved.has(o.id) || !Array.isArray(o.at)) continue;
    // (three.js turns about y counter-clockwise seen from above: x' = x cos + z sin, z' = -x sin + z cos)
    const dx = o.at[0] - from.at[0];
    const dz = o.at[1] - from.at[1];
    o.at = [r2(to.at[0] + dx * c + dz * s), r2(to.at[1] - dx * s + dz * c)];
    o.base = r2((o.base || 0) + (to.base || 0) - (from.base || 0) + (to.lift || 0) - (from.lift || 0));
    o.rot = ((Math.round((o.rot || 0) + (to.rot || 0) - (from.rot || 0)) % 360) + 360) % 360;
    o.level = to.level || null;
    o.room = to.room || null;
  }
  return [...moved];
}
