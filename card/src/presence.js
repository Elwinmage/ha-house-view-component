// What the people of the home carry, in the room it is in: a phone, keys with a tag, a watch… is marked where it is
// (no figure is drawn for anybody: the view shows the object found, not a guess of a person), from
// a sensor that says the room (Bermuda's `sensor.<device>_area`, ESPresense's room sensor, a template of one's own),
// or from the `area` attribute of a tracker. Pure: no three.js, no DOM, unit-tested.
//
// A person: { id, entity (person.* or device_tracker.*), room (the sensor saying the room, '' : the `area` of the
// entity), name, color, ring (what "make it ring" does, see ring.js) }

/** The kinds of objects followed, and their icons. */
export const TRACK_KINDS = {
  phone: 'mdi:cellphone',
  keys: 'mdi:key-variant',
  watch: 'mdi:watch',
  tag: 'mdi:tag-outline',
  wallet: 'mdi:wallet',
  bag: 'mdi:bag-personal',
};
/** The kind of an object from its name: an iPhone or a Galaxy is a phone, a Tile or an AirTag a tag… */
export function guessKind(name) {
  const n = norm(name);
  if (/\b(key|keys|cle|cles|clef|clefs|keyring|porte cle|porte cles)\b/.test(n)) return 'keys';
  if (/\b(watch|montre|uhr|reloj|orologio|zegarek|relogio|horloge)\b/.test(n)) return 'watch';
  if (/\b(wallet|portefeuille|geldborse|cartera|portafoglio|portfel|carteira|portemonnee)\b/.test(n)) return 'wallet';
  if (/\b(bag|sac|tasche|bolso|borsa|torba|mochila|tas|backpack|cartable)\b/.test(n)) return 'bag';
  if (/\b(tile|airtag|nut|tag|smarttag|chipolo|balise|beacon|airtags|tags)\b/.test(n)) return 'tag';
  return 'phone';
}

/** Colours given to the people in turn. */
export const PEOPLE_COLORS = ['#4fc3f7', '#ff8a65', '#aed581', '#ba68c8', '#ffd54f', '#4db6ac', '#f06292', '#90a4ae'];
/** Domains of the entity of a person, and of the sensor of the room. */
export const PERSON_DOMAINS = ['person', 'device_tracker'];
export const ROOM_DOMAINS = ['sensor', 'input_select', 'select', 'input_text', 'device_tracker'];
/** States of a person away, or unknown. */
const AWAY = new Set(['not_home', 'away', 'unavailable', 'unknown', '']);
/** Attributes a tracker may say the room in. */
const ROOM_ATTRS = ['area', 'area_name', 'area_id', 'room', 'current_room'];
/** How far apart two people of a room stand (m). */
const SPREAD = 0.55;

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** A person with every field, whatever was saved. */
export function normalizePerson(raw, i = 0) {
  const p = raw && typeof raw === 'object' ? raw : {};
  return {
    id: String(p.id || `p${i}`),
    entity: typeof p.entity === 'string' ? p.entity : '',
    room: typeof p.room === 'string' ? p.room : '',
    name: typeof p.name === 'string' ? p.name : '',
    color: typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : PEOPLE_COLORS[i % PEOPLE_COLORS.length],
    ring: p.ring && typeof p.ring === 'object' ? p.ring : {},
    kind: TRACK_KINDS[p.kind] ? p.kind : 'phone',
    hidden: !!p.hidden,
  };
}

/** Name of a person: the one given, else the one Home Assistant knows. */
export function personName(p, states) {
  const st = states && states[p.entity];
  return p.name || (st && st.attributes && st.attributes.friendly_name) || p.entity || p.id;
}

/** Is a person at home (or at least not known to be away)? */
export function atHome(p, states) {
  const st = states && states[p.entity];
  if (!st) return !p.entity; // a person followed by the room sensor only
  return !AWAY.has(String(st.state).toLowerCase()) && (String(st.state).toLowerCase() === 'home' || !p.entity.startsWith('person.'));
}

/** What says the room of a person: the state of its room sensor, else an attribute of its entity. '' when nothing. */
export function roomWord(p, states) {
  const from = (st) => {
    if (!st) return '';
    for (const k of ROOM_ATTRS) if (st.attributes && st.attributes[k]) return String(st.attributes[k]);
    return '';
  };
  if (p.room) {
    const st = states && states[p.room];
    if (!st) return '';
    const s = String(st.state);
    return AWAY.has(s.toLowerCase()) || s.toLowerCase() === 'none' ? from(st) : s;
  }
  return from(states && states[p.entity]);
}

/**
 * The room of the plan a word names: an area (its id or its name) linked to rooms of the plan, or a room of the plan
 * by its name. `rooms`: [{ id, name }]; `roomToArea`: { roomId: areaId }; `areas`: hass.areas. The first room of
 * the area wins. Null when nothing matches.
 */
export function roomOfWord(word, rooms, roomToArea, areas) {
  const w = norm(word);
  if (!w) return null;
  const areaIds = new Set();
  for (const a of Object.values(areas || {})) if (a && (norm(a.area_id) === w || norm(a.name) === w)) areaIds.add(a.area_id);
  for (const r of rooms || []) if (areaIds.has(roomToArea[r.id])) return r.id;
  const byName = (rooms || []).find((r) => norm(r.name) === w || norm(r.id) === w);
  return byName ? byName.id : null;
}

/**
 * Where the people of the home stand: [{ id, name, color, room, pos: [x, y, z], level }] — those at home whose room
 * is known, set around the middle of their room when several share it. `rooms`: [{ id, name, level, y, centre:
 * [x, z] }].
 */
export function peopleAt(people, states, rooms, roomToArea, areas) {
  const byRoom = new Map();
  const out = [];
  (people || []).forEach((raw, i) => {
    const p = normalizePerson(raw, i);
    if (p.hidden || !atHome(p, states)) return;
    const room = roomOfWord(roomWord(p, states), rooms, roomToArea || {}, areas);
    const r = room && rooms.find((x) => x.id === room);
    if (!r) return;
    const k = byRoom.get(room) || 0;
    byRoom.set(room, k + 1);
    out.push({
      id: p.id,
      name: personName(p, states),
      color: p.color,
      kind: p.kind,
      icon: TRACK_KINDS[p.kind],
      room,
      level: r.level,
      base: [r.centre[0], r.y, r.centre[1]],
      k,
    });
  });
  // several in a room: on a small circle around its middle
  return out.map(({ base, k, ...rest }) => {
    const n = byRoom.get(rest.room);
    const a = n > 1 ? (k / n) * Math.PI * 2 : 0;
    const d = n > 1 ? SPREAD : 0;
    const r2 = (v) => Math.round(v * 100) / 100;
    return { ...rest, pos: [r2(base[0] + Math.cos(a) * d), r2(base[1]), r2(base[2] + Math.sin(a) * d)] };
  });
}

/**
 * The people of Home Assistant, with the sensor of their room when one can be found: every person.*, and for each
 * the `<tracker>_area` / `_room` sensor of one of its trackers (Bermuda, ESPresense). [{ entity, room }].
 */
export function guessPeople(states) {
  const ids = Object.keys(states || {});
  const known = new Set(ids);
  const out = [];
  for (const id of ids.filter((x) => x.startsWith('person.')).sort()) {
    const st = states[id];
    const trackers = (st.attributes && st.attributes.device_trackers) || [];
    const stems = [id.split('.')[1], ...trackers.map((t) => String(t).split('.')[1])].filter(Boolean);
    let room = '';
    for (const stem of stems) {
      const found = [`sensor.${stem}_area`, `sensor.${stem}_room`, `sensor.${stem}_ble_room`, `sensor.${stem}_espresense`].find((x) =>
        known.has(x),
      );
      if (found) {
        room = found;
        break;
      }
    }
    out.push({ entity: id, room, kind: 'phone' });
  }
  return out;
}

/**
 * The objects whose room a sensor says (Bermuda gives a `sensor.<device>_area` to each phone, watch or tag it
 * follows), less those in `used` (room sensors already taken): [{ entity: '', room, name, kind }]. `registry`:
 * hass.entities, to know the sensors of Bermuda; without it, every `_area` sensor of a device tracker name.
 */
export function guessTrackers(states, registry, used = new Set()) {
  const out = [];
  for (const id of Object.keys(states || {}).sort()) {
    if (!id.startsWith('sensor.') || !/_area$/.test(id) || used.has(id)) continue;
    const reg = registry && registry[id];
    if (registry && reg && reg.platform && reg.platform !== 'bermuda') continue;
    const st = states[id];
    const name = String((st.attributes && st.attributes.friendly_name) || id.split('.')[1])
      .replace(/\s*(area|zone|pièce|piece|bereich|zona|obszar|ruimte)$/i, '')
      .trim();
    out.push({ entity: '', room: id, name, kind: guessKind(`${name} ${id}`) });
  }
  return out;
}
