// Objects of the house catalog placed by hand (furniture, appliances, decoration): what one is, how it is kept in
// the edits, which entity it follows. Plain data, no three.js: unit-tested; drawn by engine/objects-3d.js, edited
// by ui-objects.js.
//
// A placed object: { id, object (id in the catalog), name, at: [x, z] | null (not placed yet), base (height of the
// floor it stands on), level, room, rot (degrees, the front of the object toward +z at 0), size: [w, h, d] | null
// (the size of the catalog), color ('' : the colours of the catalog; the parts marked `tint`, first versions), looks:
// { <colour of the catalog>: { color, material } } (what the parts of one colour of the entry are drawn with: a
// colour of the user's own, a material of the catalog, or both: the material recoloured), entity, tap:
// more-info|toggle|none, glow (lit in the colour of its light while the entity is on), hidden }

import { objectSize } from './catalog-lib.js';

/** What a tap on a placed object does, when it follows an entity. */
export const TAPS = ['more-info', 'toggle', 'none'];
/** Families of the catalog (object.schema.json of house-catalog), in the order the lists show them. */
export const CATEGORIES = ['seating', 'table', 'bed', 'storage', 'appliance', 'sanitary', 'decoration', 'garden', 'vehicle', 'other'];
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
    size: cleanSize(raw.size),
    color: color(raw.color),
    looks: cleanLooks(raw.looks),
    entity: typeof raw.entity === 'string' ? raw.entity : '',
    tap: TAPS.includes(raw.tap) ? raw.tap : 'more-info',
    glow: raw.glow !== false,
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

/**
 * What every placed object shows: { id: { on, glow } } — `glow` the colour it is lit in, null when it is not lit.
 * `states`: the states of Home Assistant.
 */
export function objectStates(list, states) {
  const out = {};
  for (const o of list || []) {
    if (!o.entity) continue;
    const st = states && states[o.entity];
    const on = isActive(st);
    out[o.id] = { on, glow: on && o.glow ? glowOf(st) : null };
  }
  return out;
}
