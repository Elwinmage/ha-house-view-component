// "Where is…?": the search of the view. Everything the view knows is an item — the rooms, the people at home, the
// equipment to find again (a tag, a phone, a remote), the placed entities and objects, the machines, the cars, the
// cameras — searched by its name in any language, and found in its room. Pure: the items are given, nothing here
// touches the DOM.
//
// An equipment to find again: { id, name, entity (a tracker, or any entity of an area), icon, ring } (ring.js)

/** Kinds of the results, in the order they come when they match as well. */
export const FIND_KINDS = ['room', 'person', 'find', 'entity', 'object', 'appliance', 'vehicle', 'camera'];
export const FIND_ICONS = {
  room: 'mdi:floor-plan',
  person: 'mdi:account',
  find: 'mdi:map-marker-question',
  entity: 'mdi:map-marker',
  object: 'mdi:sofa',
  appliance: 'mdi:washing-machine',
  vehicle: 'mdi:car',
  camera: 'mdi:cctv',
};
/** The most results shown. */
export const FIND_MAX = 24;

export const normText = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** An equipment to find again with every field, whatever was saved. */
export function normalizeFind(raw, i = 0) {
  const f = raw && typeof raw === 'object' ? raw : {};
  return {
    id: String(f.id || `f${i}`),
    name: typeof f.name === 'string' ? f.name : '',
    entity: typeof f.entity === 'string' ? f.entity : '',
    icon: typeof f.icon === 'string' ? f.icon : '',
    ring: f.ring && typeof f.ring === 'object' ? f.ring : {},
  };
}

/**
 * How well an item answers a search: 0 not at all, up to 100 for its very name. Every word of the search must be
 * found in its name or its other words; a word found at the start of a word counts more.
 */
export function score(item, query) {
  const q = normText(query);
  if (!q) return 0;
  const name = normText(item.name);
  const all = `${name} ${normText((item.words || []).join(' '))}`.trim();
  if (name === q) return 100;
  const words = q.split(' ');
  let total = 0;
  for (const w of words) {
    if (!all.includes(w)) return 0;
    total += all.startsWith(w) || all.includes(` ${w}`) ? 12 : 6;
  }
  if (name.startsWith(q)) total += 30;
  return Math.min(99, total);
}

/** The items answering a search, the best first (then by kind, the shortest name, then by name), at most FIND_MAX. */
export function findMatches(items, query, max = FIND_MAX) {
  return (items || [])
    .map((it) => ({ it, s: score(it, query) }))
    .filter((x) => x.s > 0)
    .sort(
      (a, b) =>
        b.s - a.s ||
        FIND_KINDS.indexOf(a.it.kind) - FIND_KINDS.indexOf(b.it.kind) ||
        String(a.it.name).length - String(b.it.name).length ||
        String(a.it.name).localeCompare(String(b.it.name)),
    )
    .slice(0, max)
    .map((x) => x.it);
}

/**
 * The room of the plan an entity is in by its area: the area of its entity or device, else the `area` attribute of
 * a tracker (Bermuda). `areaOf(id)` -> area id; `roomOfArea(areaId)` -> room id; `roomOfWord(word)` -> room id.
 */
export function entityRoom(entityId, states, areaOf, roomOfArea, roomOfWord) {
  const a = areaOf(entityId);
  if (a) {
    const r = roomOfArea(a);
    if (r) return r;
  }
  const st = states && states[entityId];
  const word = st && st.attributes && (st.attributes.area || st.attributes.area_name || st.attributes.room);
  return word ? roomOfWord(String(word)) : null;
}
