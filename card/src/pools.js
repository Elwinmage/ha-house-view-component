// Pools, spas and ponds drawn on the ground (top view): outline, colour, depth, height over the ground, a cleaning robot, the lamps,
// a roller cover, the waterfalls pouring into the water and the aerators bubbling in it. Pure helpers, no three / HA knowledge: polygon
// tests, outline of a rectangle, frame of a side of the outline, the wandering of the robot on the bottom, and the reading of the
// entities of a pool.

// `up`: how high the rim stands over the ground (m). 0 digs the basin in, as a pool is; a spa stands on the
// ground by default, its whole height out, and a value in between sinks it part of the way.
export const POOL_KINDS = {
  pool: { color: '#2a9fd6', depth: 1.5, up: 0 },
  pond: { color: '#3d6b4a', depth: 0.8, up: 0 },
  // a spa is a small basin, drawn with the rectangle tool and then sized to the centimetre (see rectSize)
  spa: { color: '#1f7fa8', depth: 0.9, up: 0.9 },
};

/** Highest a basin may stand over the ground (m). */
export const MAX_UP = 3;

/** Shell of a basin standing over the ground, when none was chosen: the taupe of the usual spa cabinets. */
export const SHELL_COLOR = '#5c5349';

/**
 * Colour of the shell of basin `p`, seen from outside — a real spa is one colour inside, in the water, and
 * another outside, on its cabinet. The coping is the top of that shell, so it takes the same colour.
 */
export function shellOf(p) {
  const c = p && p.shell;
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : SHELL_COLOR;
}

/** How high basin `p` stands over the ground: 0 (dug in, like a pool) to MAX_UP. */
export function standsUp(p) {
  const v = Number(p && p.up);
  return Number.isFinite(v) ? Math.min(Math.max(v, 0), MAX_UP) : 0;
}

/** Point inside polygon [[x, z], ...] (even-odd rule). */
export function inPolygon(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Closest point of the outline of a closed polygon: { d, px, pz }. */
export function nearestOnOutline(poly, x, z) {
  let best = { d: Infinity, px: x, pz: z };
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dz = bz - az;
    const L2 = dx * dx + dz * dz;
    const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, px, pz };
  }
  return best;
}

/** Signed area (positive: counter-clockwise in x/z). */
export function polygonArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function centroidOf(poly) {
  const n = poly.length;
  return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n];
}

/** Rectangle from two opposite corners (axis aligned in the frame of the points). */
export function rectFromCorners(a, b) {
  return [
    [a[0], a[1]],
    [b[0], a[1]],
    [b[0], b[1]],
    [a[0], b[1]],
  ];
}

/**
 * Length and width of a four-point outline, read in the frame of its first side: { l (along that side), w (across
 * it) }, or null when the outline is not a quadrilateral. A spa is drawn with the rectangle tool, so its size can
 * then be shown and corrected to the centimetre.
 */
export function rectSize(pts) {
  if (!Array.isArray(pts) || pts.length !== 4) return null;
  const e = sideExtent(pts, sideFrame(pts, 0));
  return { l: e.u1 - e.u0, w: Math.abs(e.v1 - e.v0) };
}

/** Shortest side of a basin sized by hand (m). */
export const MIN_SIDE = 0.4;

/**
 * The same rectangle with a new length and width (metres, at least MIN_SIDE): it keeps its middle, its orientation
 * and the order of its sides, so the lamps and the cover stay where they were put.
 */
export function resizeRect(pts, l, w) {
  const f = sideFrame(pts, 0);
  const e = sideExtent(pts, f);
  const cu = (e.u0 + e.u1) / 2;
  const cv = (e.v0 + e.v1) / 2;
  const hu = Math.max(Number(l) || 0, MIN_SIDE) / 2;
  const hv = Math.max(Number(w) || 0, MIN_SIDE) / 2;
  const at = (u, v) => [f.x + f.ux * u + f.nx * v, f.z + f.uz * u + f.nz * v];
  return [at(cu - hu, cv - hv), at(cu + hu, cv - hv), at(cu + hu, cv + hv), at(cu - hu, cv + hv)];
}

/** Prefix of the id of the room that stands for a pool or a pond (see HouseEngine.poolRooms). */
export const POOL_ROOM = 'pool:';

/**
 * Where the editor opens for what is zoomed on in the view (`focus`: the id of a room, of the room standing for a
 * pool, or nothing): { section, pool? }, or null when nothing is selected. A room opens on its layer of entities,
 * and so does a pool or a pond, which counts as one: what is added most often to a basin that exists is an entity.
 * `pool` names the basin zoomed on when it is one of the list (not the pool the plan draws): the section of the
 * pools, one tap away, is then found unfolded on it.
 */
export function editTarget(focus, pools) {
  if (!focus) return null;
  const target = { section: 'entities' };
  const id = focus.startsWith(POOL_ROOM) ? focus.slice(POOL_ROOM.length) : '';
  if (id && (pools || []).some((p) => p && p.id === id)) target.pool = id;
  return target;
}

/** Defaults of a pool or pond of kind `kind`. */
export function newPool(kind, id) {
  const k = POOL_KINDS[kind] ? kind : 'pool';
  const d = POOL_KINDS[k];
  return { id, kind: k, shape: 'rect', pts: [], color: d.color, shell: SHELL_COLOR, depth: d.depth, up: d.up, robot: '' };
}

// ---------------------------------------------------------------- entities of a pool

/**
 * Domains offered for the cleaning robot: a robot is seldom a `vacuum`, more often read through its plug (`switch`,
 * and a plug exposed as a `light`), a contact, or the power it draws (`sensor`). Any other entity can still be
 * chosen by typing its id in the picker.
 */
export const ROBOT_DOMAINS = ['binary_sensor', 'switch', 'input_boolean', 'vacuum', 'light', 'fan', 'sensor'];

/** Domains offered for a lamp of the water: a coloured light, or a plug that only switches it on. */
export const LAMP_DOMAINS = ['light', 'switch', 'input_boolean'];

/**
 * Domains offered for the roller cover and the laid sheet: a `cover` (with a position), anything that says open /
 * closed, or the *Cover type* sensor of the pool_cover integration (it names the cover on the water).
 */
export const COVER_DOMAINS = ['cover', 'switch', 'input_boolean', 'binary_sensor', 'sensor'];

/** Kinds of sheet laid over the water by hand: a bubble (solar) cover, or a winter cover. */
export const SHEET_KINDS = ['bubble', 'winter'];

/** Default colour of each kind of sheet. */
export const SHEET_COLORS = { bubble: '#2f6fc9', winter: '#3f5a4c' };

const ON_WORDS = ['on', 'cleaning', 'running', 'active', 'true', 'playing'];

/** The cleaning robot is running: an `on`-like state, or a reading above zero (the power of its plug). */
export function robotRunning(st) {
  if (!st) return false;
  const s = String(st.state).trim().toLowerCase();
  if (ON_WORDS.includes(s)) return true;
  const v = Number(s);
  return Number.isFinite(v) && v > 0;
}

/** Defaults of a lamp of the water: a projector in the wall of side `side`, half way along it, 0.6 m under the rim. */
export function newLamp(id, side = 0) {
  return { id, entity: '', color: '#49e0ff', side, t: 0.5, depth: 0.6 };
}

/** Lamps of a pool that are linked to an entity (the ones the view draws). */
export function lampsOf(p) {
  return (p && Array.isArray(p.lights) ? p.lights : []).filter((l) => l && l.entity);
}

const hexToRgb = (hex) => {
  const h = String(hex || '').replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [255, 255, 255];
};
const rgbToHex = (rgb) =>
  `#${rgb
    .map((v) =>
      Math.round(Math.min(Math.max(v, 0), 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/**
 * Light the lamps put in the water: { on, color, level (0..1.3), lamps: { lampId: { on, color, level } } }. The
 * colour of the water is the mean of the lamps that are on; a lamp whose entity has no colour of its own (a plug, a
 * white light) keeps the colour chosen in the editor. `lightOf(entityId)` -> { on, color?, brightness } (see
 * `entityLight` in ha-bridge.js).
 */
export function poolLight(lamps, lightOf) {
  const out = { on: false, color: '#ffffff', level: 0, lamps: {} };
  const lit = [];
  for (const l of lamps) {
    const st = lightOf(l.entity, l.id) || { on: false };
    const color = st.color || l.color || '#49e0ff';
    const level = st.on ? Math.min(Math.max(st.brightness ?? 0.9, 0.15), 1.3) : 0;
    out.lamps[l.id] = { on: !!st.on, color, level };
    if (st.on) lit.push({ color, level });
  }
  if (!lit.length) return out;
  const sum = lit.reduce(
    (acc, l) => {
      const rgb = hexToRgb(l.color);
      return [acc[0] + rgb[0], acc[1] + rgb[1], acc[2] + rgb[2]];
    },
    [0, 0, 0],
  );
  out.on = true;
  out.color = rgbToHex(sum.map((v) => v / lit.length));
  out.level = Math.min(lit.reduce((a, l) => a + l.level, 0) / lit.length, 1.3);
  return out;
}

// ---------------------------------------------------------------- waterfalls

/** How high a waterfall pours from, over the rim of the basin (m): a spill stone .. a wall of water. */
export const FALL_H = [0.1, 3];
/** How long the sheet of water is, along the side (m). */
export const FALL_L = [0.1, 8];
/** Colour of the sheet when none was chosen: clear water catching the light. */
export const FALL_COLOR = '#cfe9f5';

/** Defaults of a waterfall: a sheet half a meter high pouring in the middle of side `side`. */
export function newFall(id, side = 0) {
  return { id, side, t: 0.5, length: 0.6, height: 0.5, color: FALL_COLOR, entity: '' };
}

const within = (value, [low, high], fallback) => {
  const v = Number(value);
  return Number.isFinite(v) ? Math.min(Math.max(v, low), high) : fallback;
};

/** One waterfall, within its bounds: a basin may hold as many as it likes. */
export function normalizeFall(f) {
  const raw = f || {};
  return {
    id: raw.id || '',
    side: Math.max(0, Math.round(Number(raw.side) || 0)),
    t: within(raw.t, [0, 1], 0.5),
    length: within(raw.length, FALL_L, 0.6),
    height: within(raw.height, FALL_H, 0.5),
    color: /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : FALL_COLOR,
    entity: raw.entity ? String(raw.entity) : '',
  };
}

/** The waterfalls of a basin, each within its bounds. */
export function fallsOf(p) {
  return (p && Array.isArray(p.falls) ? p.falls : []).filter(Boolean).map(normalizeFall);
}

/**
 * Is a waterfall pouring? One linked to no entity always is (it is only decoration); one linked to a pump pours
 * while that pump says it is on, and nothing is read from an entity that is away.
 */
export function fallRunning(cfg, st) {
  if (!cfg || !cfg.entity) return true;
  return robotRunning(st);
}

// ---------------------------------------------------------------- aerators

/**
 * Domains offered for an aerator: what switches its air pump (a plug, a helper, a fan), or what only tells that it
 * runs (a contact, the power its plug draws). The first ones are switched by a click on the bubbles.
 */
export const AERATOR_DOMAINS = ['switch', 'input_boolean', 'fan', 'light', 'binary_sensor', 'sensor'];
/** Domains a click can switch: the others only say whether the aerator runs. */
export const AERATOR_SWITCHED = ['switch', 'input_boolean', 'fan', 'light'];
/** How wide the water boils over an aerator (m): an air stone .. the blower of a spa. */
export const AERATOR_SIZE = [0.2, 2];

/** Defaults of an aerator: an air stone on the bottom, not placed yet (`at`: its point, in the frame of the basin). */
export function newAerator(id) {
  return { id, entity: '', at: null, size: 0.6 };
}

/** One aerator, within its bounds; `at` stays null until it is placed. */
export function normalizeAerator(a) {
  const raw = a || {};
  const at = Array.isArray(raw.at) && raw.at.length === 2 && raw.at.every((v) => Number.isFinite(v)) ? [raw.at[0], raw.at[1]] : null;
  return { id: raw.id || '', entity: raw.entity ? String(raw.entity) : '', at, size: within(raw.size, AERATOR_SIZE, 0.6) };
}

/** The aerators of a basin, each within its bounds (placed or not). */
export function aeratorsOf(p) {
  return (p && Array.isArray(p.aerators) ? p.aerators : []).filter(Boolean).map(normalizeAerator);
}

/**
 * Is an aerator bubbling? As for the cleaning robot: an `on`-like state, or a reading above zero (the power of
 * its plug). One linked to nothing never does: it is drawn at rest until it is linked or tried in the editor.
 */
export function aeratorRunning(cfg, st) {
  if (!cfg || !cfg.entity) return false;
  return robotRunning(st);
}

/** Can a click switch this aerator (its entity is one that is switched, not one that is only read)? */
export function aeratorSwitched(cfg) {
  return !!cfg && !!cfg.entity && AERATOR_SWITCHED.includes(cfg.entity.split('.')[0]);
}

/**
 * Does the water of a basin freeze over in a long frost? A pond and a pool do; a spa is kept warm, so it never
 * does.
 */
export function freezes(p) {
  return !!p && p.kind !== 'spa';
}

/** Defaults of the roller cover of a pool: rolled on the deck, at the side `side` of the outline. */
export function newCover(side = 0) {
  return { entity: '', side, color: '#dfe4e8', roller: 'deck', invert: false };
}

/** Defaults of a sheet laid over the water (bubble or winter cover): no roller, it is put on and taken off. */
export function newSheet(kind = 'bubble') {
  return { entity: '', kind, color: SHEET_COLORS[kind] || SHEET_COLORS.bubble, invert: false };
}

/**
 * Does the kind of cover a camera saw match the cover `kind` drawn ('shutter' for the roller cover, or the kind of
 * the sheet)? `seen` comes from the pool_cover integration: the `cover_type` attribute of its binary sensor, or the
 * state of its *Cover type* sensor. A pool closed two ways has the right one drawn; an unnamed cover ('other', or
 * none yet) stands for the roller cover, the one a pool most often has.
 */
export function coverKindMatches(kind, seen) {
  if (seen === undefined) return true; // not a pool_cover entity: nothing to filter on
  if (seen === null || seen === 'other') return kind === 'shutter';
  return seen === kind;
}

/**
 * How far the cover is drawn over the water: { closed (0 = rolled up, 1 = over the whole pool), moving } or null
 * when nothing can be told (no entity, unavailable). A `cover` entity gives its position (Home Assistant: 100 =
 * open); the other domains only say on / off, `on` taken as closed. `invert` swaps the two readings.
 *
 * `kind` is the cover drawn: 'shutter' for the roller cover, 'bubble' or 'winter' for a sheet. Linked to the
 * pool_cover integration, which tells which cover lies on the water, each one closes only for its own kind: its
 * *Cover type* sensor (empty while the pool is open), or its binary sensor and the `cover_type` attribute.
 */
export function coverClosed(cfg, st, kind = 'shutter') {
  if (!cfg || !cfg.entity || !st) return null;
  const s = String(st.state).trim().toLowerCase();
  if (s === 'unavailable' || s === '') return null;
  const a = st.attributes || {};
  if (cfg.entity.startsWith('sensor.')) {
    // the *Cover type* sensor: the kind on the water, unknown while the pool is open
    let closed = s === 'unknown' ? 0 : coverKindMatches(kind, s) ? 1 : 0;
    if (cfg.invert) closed = 1 - closed;
    return { closed, moving: false };
  }
  if (s === 'unknown') return null;
  let closed;
  let moving = false;
  if (cfg.entity.startsWith('cover.')) {
    const pos = a.current_position;
    moving = s === 'opening' || s === 'closing';
    closed = Number.isFinite(pos) ? 1 - pos / 100 : s === 'closed' || s === 'closing' ? 1 : 0;
  } else closed = ON_WORDS.includes(s) ? 1 : 0;
  if (cfg.invert) closed = 1 - closed;
  if ('cover_type' in a && !coverKindMatches(kind, a.cover_type)) closed = 0;
  return { closed: Math.min(Math.max(closed, 0), 1), moving };
}

// ---------------------------------------------------------------- the pool_cover integration, linked as a device

/**
 * A basin may be linked to a device of the Pool Cover Detection integration (`pool_cover`, a camera that watches
 * the water): `p.detect` is its device id. The device says whether a cover is on the water (its binary sensor) and
 * which one (its *Cover type* sensor: shutter, bubble, winter, other). The roller cover and the laid sheet of the
 * basin that have no entity of their own then follow it: a shutter (or a cover it cannot name) closes the roller,
 * a bubble or winter cover lays the sheet, drawn as that kind. A shutter seen on a basin that has no roller drawn
 * is laid as a sheet of slats.
 */
export const DETECT_PLATFORM = 'pool_cover';

/** Kinds of cover the pool_cover integration names, and the default colour each is drawn in as a laid sheet. */
export const DETECT_COLORS = { shutter: '#dfe4e8', bubble: SHEET_COLORS.bubble, winter: SHEET_COLORS.winter };

const detectIndex = new WeakMap(); // hass.entities -> Map(device id -> [registry entries of pool_cover])

/** The pool_cover entities of the registry, by device (kept as long as the registry is the same object). */
function detectEntities(entities) {
  if (!entities) return new Map();
  let byDevice = detectIndex.get(entities);
  if (!byDevice) {
    byDevice = new Map();
    for (const e of Object.values(entities)) {
      if (!e || e.platform !== DETECT_PLATFORM || !e.device_id) continue;
      if (!byDevice.has(e.device_id)) byDevice.set(e.device_id, []);
      byDevice.get(e.device_id).push(e);
    }
    detectIndex.set(entities, byDevice);
  }
  return byDevice;
}

/**
 * The devices of the pool_cover integration, one per watched camera: [{ id, name }], sorted by name. Empty when the
 * integration is not installed (the editor then offers nothing).
 */
export function detectDevices(hass) {
  const devices = (hass && hass.devices) || {};
  return [...detectEntities(hass && hass.entities).keys()]
    .map((id) => {
      const d = devices[id] || {};
      return { id, name: d.name_by_user || d.name || id };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The entities of a pool_cover device: { deployed (its binary sensor), type (its *Cover type* sensor) }, each null
 * when it is not found. Found by their translation key, or else by their domain (one binary sensor; the sensor whose
 * options name the kinds of cover).
 */
export function detectEntitiesOf(hass, deviceId) {
  const list = (deviceId && detectEntities(hass && hass.entities).get(deviceId)) || [];
  const states = (hass && hass.states) || {};
  const by = (key) => list.find((e) => e.translation_key === key);
  const deployed = by('cover_deployed') || list.find((e) => e.entity_id.startsWith('binary_sensor.'));
  const type =
    by('cover_type') ||
    list.find((e) => {
      const st = states[e.entity_id];
      const options = st && st.attributes && st.attributes.options;
      return e.entity_id.startsWith('sensor.') && Array.isArray(options) && options.includes('bubble');
    });
  return { deployed: deployed ? deployed.entity_id : null, type: type ? type.entity_id : null };
}

const NOT_KNOWN = ['unknown', 'unavailable', 'none', ''];

/**
 * What the camera of a pool_cover device sees: { on (a cover is on the water), type ('shutter', 'bubble', 'winter'
 * or 'other'; null when it is not named) }, or null when nothing can be told (no device, its binary sensor
 * unavailable or undecided).
 */
export function detectedCover(states, ids) {
  const st = ids && ids.deployed && states ? states[ids.deployed] : null;
  if (!st) return null;
  const s = String(st.state).trim().toLowerCase();
  if (s !== 'on' && s !== 'off') return null;
  const typed = ids.type && states[ids.type] ? String(states[ids.type].state).trim().toLowerCase() : '';
  const attr = st.attributes && st.attributes.cover_type ? String(st.attributes.cover_type).toLowerCase() : '';
  const type = !NOT_KNOWN.includes(typed) ? typed : attr || null;
  return { on: s === 'on', type };
}

/**
 * The covers of basin `p` that follow what the camera sees (`seen`, from detectedCover): { cover: { closed } for the
 * roller cover, sheet: { closed, kind } for the laid sheet }, each left out when it does not follow the detection
 * (it has an entity of its own, or the basin has none of it). The sheet tells its kind only when it is laid, so that
 * it fades out looking as it was.
 */
export function detectCovers(p, seen) {
  if (!p || !p.detect || !seen || p.kind === 'pond') return {};
  const shutter = !seen.type || seen.type === 'shutter' || !DETECT_COLORS[seen.type];
  const out = {};
  const roller = p.cover && !p.cover.entity;
  if (roller) out.cover = { closed: seen.on && shutter ? 1 : 0, moving: false };
  if (!(p.sheet && p.sheet.entity)) {
    const kind = shutter ? (p.cover ? null : 'shutter') : seen.type;
    out.sheet = seen.on && kind ? { closed: 1, kind } : { closed: 0 };
  }
  return out;
}

/** Colour of the laid sheet of basin `p` when it is drawn as `kind`: its own colour for its kind, else the default. */
export function sheetColor(p, kind) {
  const c = (p && p.sheet) || {};
  if (c.colors && c.colors[kind]) return c.colors[kind];
  if (c.color && (c.kind || 'bubble') === kind) return c.color;
  return DETECT_COLORS[kind] || SHEET_COLORS.bubble;
}

// ---------------------------------------------------------------- frame of a side of the outline

/**
 * Frame of side `i` of an outline (its index is taken around the outline): { x, z (its first point), ux, uz (along
 * the side), nx, nz (toward the water), len }. A lamp and the cover are placed in that frame, so they follow the
 * outline whatever the frame the points are stored in.
 */
export function sideFrame(poly, i) {
  const n = poly.length;
  const k = ((Math.round(i) % n) + n) % n;
  const [ax, az] = poly[k];
  const [bx, bz] = poly[(k + 1) % n];
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const s = polygonArea(poly) > 0 ? 1 : -1;
  return { x: ax, z: az, ux: dx / len, uz: dz / len, nx: (-s * dz) / len, nz: (s * dx) / len, len };
}

/** Extent of an outline in the frame of one of its sides: { u0, u1, v0, v1 } (v grows toward the water). */
export function sideExtent(poly, f) {
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const [x, z] of poly) {
    const u = (x - f.x) * f.ux + (z - f.z) * f.uz;
    const v = (x - f.x) * f.nx + (z - f.z) * f.nz;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  return { u0, u1, v0, v1 };
}

/** Side of an outline nearest to a point, both in the same frame: its index (0 without an outline). */
export function nearestSide(poly, x, z) {
  let best = 0;
  let near = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / len2, 0), 1);
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < near) {
      near = d;
      best = i;
    }
  }
  return best;
}

/** Point of side `i` of an outline, `t` (0..1) along it, pushed `inward` metres toward the water: [x, z, frame]. */
export function sidePoint(poly, i, t, inward = 0) {
  const f = sideFrame(poly, i);
  const k = Math.min(Math.max(Number(t) || 0, 0), 1);
  return [f.x + f.ux * f.len * k + f.nx * inward, f.z + f.uz * f.len * k + f.nz * inward, f];
}

/** Islands of a pond with a usable outline: [{ pts, frame }] (same rule as a pool). */
export function islandsOf(p) {
  return (p && Array.isArray(p.islands) ? p.islands : []).filter((i) => poolValid(i));
}

/** A usable pool: at least 3 points and a positive area. */
export function poolValid(p) {
  return !!p && Array.isArray(p.pts) && p.pts.length >= 3 && Math.abs(polygonArea(p.pts)) > 0.05;
}

/**
 * One step of the cleaning robot wandering on the bottom: it goes straight and turns when the wall is near.
 * `r` = { x, z, h (heading, rad) }; `rand()` in [0, 1). Returns the new state.
 */
export function robotStep(poly, r, dt, speed = 0.35, margin = 0.3, rand = Math.random) {
  const tryAt = (h) => {
    const x = r.x + Math.cos(h) * speed * dt;
    const z = r.z + Math.sin(h) * speed * dt;
    return inPolygon(poly, x, z) && nearestOnOutline(poly, x, z).d >= margin ? { x, z, h } : null;
  };
  const ahead = tryAt(r.h);
  if (ahead) return ahead;
  // at the wall: a new direction, roughly back toward the middle
  for (let i = 0; i < 12; i++) {
    const h = r.h + Math.PI * (0.5 + rand());
    const n = tryAt(h);
    if (n) return n;
  }
  // stuck against the wall (or parked too close to it): back toward the middle
  const [cx, cz] = centroidOf(poly);
  const h = Math.atan2(cz - r.z, cx - r.x);
  return { x: r.x + Math.cos(h) * speed * dt, z: r.z + Math.sin(h) * speed * dt, h };
}

/**
 * Rooms that stand for the pools and ponds built in the 3D scene (`items`: { id, pond, poly, rim }), on `level`:
 * { id, name, level, poly, pool, rim }. A pool without a name takes `label(kind)`. The height of the water side is
 * `rim`, never `floor`: on a room of the plan, `floor` is the colour of its floor.
 */
export function poolRoomsOf(items, pools, level, label) {
  return items.map((it) => {
    const p = (pools || []).find((x) => x.id === it.id) || {};
    return {
      id: `${POOL_ROOM}${it.id}`,
      name: p.name || label(POOL_KINDS[p.kind] ? p.kind : it.pond ? 'pond' : 'pool'),
      level,
      poly: it.poly,
      pool: it.id,
      rim: it.rim,
    };
  });
}

/**
 * What the camera frames to show a room: { target: [x, y, z], span } (the point looked at, half a metre above the
 * floor, and the size the view must hold). The floor is the one of the level (`elevation`), or the rim of a pool.
 */
export function roomFocus(room, elevation) {
  const xs = room.poly.map((p) => p[0]);
  const zs = room.poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const floor = Number.isFinite(room.rim) ? room.rim : elevation;
  return { target: [(x0 + x1) / 2, floor + 0.5, (z0 + z1) / 2], span: Math.max(x1 - x0, z1 - z0) * 1.25 + 1 };
}
