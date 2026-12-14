// NeonPlan 3D plans <-> house view (beta).
//
// NeonPlan 3D (github.com/Mastershort/neonplan3d, MIT) keeps a plan as a JSON "building". Two of its formats are read
// and written here:
//   - its own plan file, the one of "Export plan" ({ format: "neonplan3d", version: 1, building }), and the full
//     backup ({ format: "neonplan3d-backup", building, plans }) whose main plan is taken;
//   - its simple import format ({ format: "neonplan-import", floors: [{ rooms, walls, doors, windows, furniture }] },
//     docs/plan-format.md), meant for scripts: no entity in it.
// Both use the axes of the house view: metres, x to the right (east), z down the plan (south), room outlines along
// the middle of the walls, a north given in degrees clockwise from "up". Only the house goes across: the terrain,
// the garden, the pools, the vehicles and the rest of the edits stay in the house view.
//
// What an import gives:
//   { scene, edits: { entities, objects, openings, room_areas }, report }
// The edits are those NeonPlan links to Home Assistant (lamps, devices, cameras, door and window sensors, areas);
// their ids start with "np_" so that importing the plan again replaces them instead of adding them twice
// (mergeNeonplanEdits).

import { sceneFromPlan, slug } from '../plan-builder.js';
import { normalizePlaced } from '../objects.js';
import { openingKey } from '../openings.js';

export const NP_EXPORT = 'neonplan3d';
export const NP_BACKUP = 'neonplan3d-backup';
export const NP_SIMPLE = 'neonplan-import';
/** Prefix of the ids of what an import adds to the edits. */
export const NP_ID = 'np_';

const r3 = (v) => Math.round(v * 1000) / 1000;
const num = (v, d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
const DEG = Math.PI / 180;
const TILED = new Set(['tiles', 'stone', 'concrete']);
const TOGGLE = ['light', 'switch', 'fan', 'input_boolean', 'cover', 'lock', 'media_player', 'siren', 'humidifier', 'valve'];

// ---------------------------------------------------------------- furniture kinds <-> catalog objects

/** NeonPlan furniture kind -> object of the house catalog drawn in its place. */
export const NP_TO_CATALOG = {
  sofa: 'sofa-3-seats',
  sofa_l: 'sofa-3-seats',
  sofa_u: 'sofa-3-seats',
  armchair: 'armchair',
  stool: 'stool',
  coffee_table: 'coffee-table',
  tv_board: 'tv-stand',
  tv_wall: 'wall-tv',
  sideboard: 'sideboard',
  shelf: 'bookcase',
  plant: 'plant-pot',
  rug: 'rug',
  table: 'dining-table',
  table_round: 'round-table',
  chair: 'chair',
  bench: 'bench',
  corner_bench: 'bench',
  bar_stool: 'bar-stool',
  kitchen: 'kitchen-base-cabinet',
  kitchen_wall: 'kitchen-wall-cabinet',
  kitchen_tall: 'kitchen-tall-cabinet',
  island: 'kitchen-island',
  worktop: 'kitchen-base-cabinet',
  sink: 'kitchen-sink-unit',
  stove: 'cooker',
  dishwasher: 'dishwasher',
  fridge: 'fridge',
  fridge_smart: 'american-fridge',
  bed: 'double-bed',
  bunk_bed: 'single-bed',
  nightstand: 'bedside-table',
  wardrobe: 'wardrobe',
  dresser: 'chest-of-drawers',
  bathtub: 'bathtub',
  shower: 'shower',
  wc: 'toilet',
  washbasin: 'washbasin',
  washer: 'washing-machine',
  dryer: 'tumble-dryer',
  desk: 'desk',
  office_chair: 'office-chair',
  tall_cabinet: 'wardrobe',
};

/** Object of the house catalog -> NeonPlan furniture kind (the first kind that draws it, plus a few more). */
export const CATALOG_TO_NP = {
  ...Object.fromEntries(Object.entries(NP_TO_CATALOG).reverse().map(([k, v]) => [v, k])),
  'sofa-3-seats': 'sofa',
  'sofa-2-seats': 'sofa',
  'kitchen-base-cabinet': 'kitchen',
  wardrobe: 'wardrobe',
  bench: 'bench',
  television: 'tv_wall',
  'wall-tv': 'tv_wall',
  'vanity-unit': 'washbasin',
  'side-table': 'nightstand',
  'wall-shelf': 'shelf',
  'floor-lamp': 'lamp_floor',
  'table-lamp': 'lamp_table',
  cooktop: 'stove',
  oven: 'stove',
  'upright-freezer': 'fridge',
  'chest-freezer-small': 'fridge',
  'chest-freezer-medium': 'fridge',
  'chest-freezer-large': 'fridge',
  'wine-cooler': 'fridge',
  'gaming-chair': 'office_chair',
  'garden-chair': 'chair',
  'garden-table': 'table',
};

/** NeonPlan lamp kinds -> fixture of a light placed in the house view, and back. */
const LAMP_KIND = {
  lamp_ceiling: 'pendant',
  lamp_pendant: 'pendant',
  lamp_fan: 'pendant',
  lamp_downlight: 'spot',
  lamp_spot: 'spot',
  lamp_panel: 'spot',
  lamp_floor: 'lamp',
  lamp_uplight: 'lamp',
  lamp_table: 'lamp',
  lamp_wall: 'spot',
  led_strip: 'strip',
  lamp_bollard: 'lamp',
  lamp_garden: 'lamp',
};
const KIND_LAMP = { pendant: 'lamp_pendant', spot: 'lamp_ceiling', lamp: 'lamp_floor', strip: 'led_strip', none: 'lamp_ceiling' };
const isLamp = (type) => Object.hasOwn(LAMP_KIND, type);

/** Height of the light source above its floor for a NeonPlan lamp. */
function lampY(type, f, floorH) {
  if (type === 'lamp_floor' || type === 'lamp_uplight') return 1.6;
  if (type === 'lamp_table') return num(f.mount_y, 0.75) + 0.35;
  if (type === 'lamp_wall') return 1.9;
  if (type === 'lamp_bollard' || type === 'lamp_garden') return 0.6;
  if (type === 'led_strip') return num(f.mount_y, 0.1);
  return Math.max(1.8, floorH - 0.3);
}

// ---------------------------------------------------------------- geometry

function pointAlong(a, b, offset) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [a[0] + ((b[0] - a[0]) * offset) / L, a[1] + ((b[1] - a[1]) * offset) / L];
}

/** Where a point falls on a segment: { u (0..1), along (m), perp (m) }. */
function project(a, b, p) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const L2 = dx * dx + dz * dz;
  const u = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2 : 0;
  const uc = Math.max(0, Math.min(1, u));
  return { u, along: uc * Math.sqrt(L2), perp: Math.hypot(p[0] - a[0] - dx * uc, p[1] - a[1] - dz * uc) };
}

function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const roomAt = (rooms, p, poly = (r) => r.poly) => rooms.find((r) => inPoly(p, poly(r))) || null;

/**
 * An id NeonPlan takes (letters, digits, `_ - .`, at most 64 characters), the same each time for the same id of the
 * view, different for two different ids (`taken` holds those already given).
 */
function safeId(id, taken, fallback) {
  let base = String(id || '')
    .replace(/[^A-Za-z0-9_\-.]+/g, '_')
    .slice(0, 56);
  if (!base) base = fallback;
  let out = base;
  for (let n = 2; taken.has(out); n++) out = `${base}_${n}`;
  taken.add(out);
  return out;
}

const clip = (v, max) => String(v || '').slice(0, max);
/** Lengths and coordinates within what NeonPlan accepts. */
const len = (v) => r3(Math.min(100, Math.max(0, v)));
const crd = (v) => r3(Math.min(1000, Math.max(-1000, v)));

/** Is segment a-b one of the room edges (both ends on the same edge line, within it)? */
function onRoomEdge(a, b, rooms) {
  for (const r of rooms)
    for (let i = 0; i < r.poly.length; i++) {
      const p = r.poly[i];
      const q = r.poly[(i + 1) % r.poly.length];
      const pa = project(p, q, a);
      const pb = project(p, q, b);
      if (pa.perp < 0.06 && pb.perp < 0.06 && pa.u > -0.02 && pa.u < 1.02 && pb.u > -0.02 && pb.u < 1.02) return true;
    }
  return false;
}

// ---------------------------------------------------------------- reading

/** Which NeonPlan file a parsed JSON is: 'plan' (a building), 'simple' (the import format), or null. */
export function neonplanKind(data) {
  if (!data || typeof data !== 'object') return null;
  if (data.format === NP_SIMPLE && Array.isArray(data.floors)) return 'simple';
  const b = data.format === NP_EXPORT || data.format === NP_BACKUP ? data.building : data;
  if (b && b.version === 1 && Array.isArray(b.floors) && b.settings && typeof b.settings === 'object') return 'plan';
  return null;
}

/**
 * Plan of a NeonPlan file, as a scene of the house view and the Home Assistant links that come with it.
 * `opts`: { latitude, catalog (objects of the house catalog, by id), name }.
 */
export function importNeonplan(text, opts = {}) {
  let data;
  try {
    data = typeof text === 'string' ? JSON.parse(text) : text;
  } catch {
    throw new Error('Not a JSON file.');
  }
  const kind = neonplanKind(data);
  if (kind === 'simple') return fromSimple(data, opts);
  if (kind === 'plan') return fromBuilding(data.building || data, opts, data.format === NP_BACKUP);
  throw new Error('Not a NeonPlan 3D plan (neither "Export plan" nor the import format).');
}

function fromBuilding(b, opts, backup) {
  const catalog = opts.catalog || {};
  const warnings = [];
  if (backup) warnings.push('Sauvegarde complète NeonPlan : seul le plan principal est importé.');
  const settings = b.settings || {};
  const wallExt = num(settings.wall_exterior, 0.24);
  const wallInt = num(settings.wall_interior, 0.12);
  const floors = [...b.floors].filter((f) => f && Array.isArray(f.rooms)).sort((x, y) => num(x.elevation, 0) - num(y.elevation, 0));
  const edits = { entities: [], objects: [], openings: {}, room_areas: {} };
  const levels = [];
  const openings = [];
  const boxes = [];
  const freeWalls = [];
  let skippedOpenings = 0;
  let outdoorAreas = 0;
  let lamps = 0;
  let devices = 0;
  let pieces = 0;
  const usedLevelIds = new Set();

  floors.forEach((f, fi) => {
    let id = String(f.id || `L${fi}`);
    if (usedLevelIds.has(id)) id = `${id}_${fi}`;
    usedLevelIds.add(id);
    const elevation = r3(num(f.elevation, 0));
    const height = r3(num(f.height, 2.5));
    const rooms = f.rooms
      .filter((r) => Array.isArray(r.points) && r.points.length >= 3)
      .map((r, ri) => ({
        id: String(r.id || `${id}_r${ri + 1}`),
        name: String(r.name || `Pièce ${ri + 1}`),
        area: r.area_id || null,
        poly: r.points.map((p) => [r3(+p[0]), r3(+p[1])]),
        _floor: r.floor_material,
      }));
    for (const r of rooms) if (r.area) edits.room_areas[r.id] = r.area;
    levels.push({ id, name: String(f.name || `Niveau ${fi + 1}`), elevation, height, rooms });
    outdoorAreas += (f.outdoor || []).length;
    const walls = (f.walls || []).filter((w) => Array.isArray(w.a) && Array.isArray(w.b));
    for (const w of walls)
      freeWalls.push({
        level: id,
        id: w.id,
        a: [r3(+w.a[0]), r3(+w.a[1])],
        b: [r3(+w.b[0]), r3(+w.b[1])],
        thickness: num(w.thickness, wallInt),
        height: w.height === null || w.height === undefined ? height : num(w.height, height),
      });

    // doors, windows and garage doors: from their edge and offset to a point on the wall
    for (const o of f.openings || []) {
      let a;
      let c;
      const wall = o.wall ? walls.find((w) => w.id === o.wall) : null;
      const room = rooms.find((r) => r.id === o.room_id);
      if (wall) [a, c] = [wall.a, wall.b];
      else if (room) {
        const e = Math.max(0, Math.min(room.poly.length - 1, Math.floor(num(o.edge, 0))));
        [a, c] = [room.poly[e], room.poly[(e + 1) % room.poly.length]];
      } else {
        skippedOpenings++;
        continue;
      }
      const at = pointAlong(a, c, num(o.offset, 0)).map(r3);
      const sill = r3(num(o.sill, 0));
      let type = o.type === 'garage' ? 'garage' : o.type === 'window' ? (sill < 0.1 ? 'patio' : 'window') : 'door';
      if (type === 'door' && (o.style === 'glass' || o.style === 'sliding')) type = 'patio';
      const op = {
        level: id,
        type,
        at,
        width: r3(num(o.width, type === 'door' ? 0.9 : 1.2)),
        sill: type === 'door' || type === 'garage' ? 0 : sill,
        height: r3(num(o.height, type === 'window' ? 1.25 : 2.1)),
        room: room ? room.id : null,
        name: String(o.style || o.type || type),
      };
      openings.push(op);
      const links = {};
      if (o.contact) links.contact = o.contact;
      if (o.cover) links.shutter = o.cover;
      if (Object.keys(links).length) edits.openings[openingKey(op)] = links;
    }

    // furniture: lamps with a light become placed lights; the rest objects of the catalog (or boxes)
    for (const m of f.furniture || []) {
      const type = String(m.type || '');
      const at = [r3(num(m.x, 0)), r3(num(m.z, 0))];
      const room = roomAt(rooms, at);
      const rot = (((num(m.rotation, 0) % 360) + 360) % 360);
      if (isLamp(type)) {
        if (m.entity && m.entity !== 'none') {
          lamps++;
          edits.entities.push(placedEntity(`${NP_ID}${m.id || `lamp${lamps}`}`, m.entity, at, id, room, elevation, {
            kind: LAMP_KIND[type],
            lightY: r3(lampY(type, m, height)),
            label: m.name || '',
          }));
        }
        continue;
      }
      const size = [num(m.w, 0.6), num(m.h, 0.8), num(m.d, 0.6)].map(r3);
      const object = NP_TO_CATALOG[type];
      if (object && catalog[object]) {
        pieces++;
        edits.objects.push(
          normalizePlaced({
            id: `${NP_ID}${m.id || `obj${pieces}`}`,
            object,
            name: m.name || '',
            at,
            base: elevation,
            lift: num(m.mount_y, 0),
            level: id,
            room: room ? room.id : null,
            rot,
            size,
            entity: m.entity && m.entity !== 'none' ? m.entity : '',
          }),
        );
        continue;
      }
      boxes.push({
        kind: 'box',
        level: id,
        at,
        rot: r3(rot * DEG),
        size,
        elevation: r3(num(m.mount_y, 0)),
        color: '#c8bfae',
        colored: false,
        name: m.name || type.replace(/_/g, ' '),
      });
    }

    // devices placed on the plan: cameras become camera objects, the rest pins of the house view
    for (const p of f.placements || []) {
      const ent = String(p.entity_id || '');
      if (!ent) continue;
      const at = [r3(num(p.x, 0)), r3(num(p.z, 0))];
      const room = roomAt(rooms, at);
      devices++;
      const pid = `${NP_ID}${slug(ent) || `dev${devices}`}_${id}`;
      if (ent.startsWith('camera.') && catalog['camera-dome']) {
        edits.objects.push(
          normalizePlaced({
            id: pid,
            object: 'camera-dome',
            at,
            base: elevation,
            lift: Math.max(0, num(p.y, height - 0.3)),
            level: id,
            room: room ? room.id : null,
            rot: num(p.rotation, 0),
            entity: ent,
            camera: ent,
          }),
        );
        continue;
      }
      edits.entities.push(placedEntity(pid, ent, at, id, room, elevation, { label: p.name || '' }));
    }
  });

  if (!levels.some((l) => l.rooms.length)) throw new Error('This NeonPlan plan holds no room.');
  const roofType = settings.roof && settings.roof.type;
  const scene = sceneFromPlan({
    name: opts.name || 'NeonPlan',
    latitude: opts.latitude,
    north: r3(num(settings.north, 0)),
    levels: levels.map(({ rooms, ...l }) => ({ ...l, rooms: rooms.map(({ _floor, ...r }) => r) })),
    openings,
    roof: roofType === 'flat' || roofType === 'gable' ? roofType : undefined,
  });
  if (roofType === 'none') scene.roof = null;
  if (roofType === 'custom') warnings.push('Toit en sections NeonPlan : remplacé par le toit automatique de la vue.');
  // floors of the rooms, wall thicknesses of the plan, free-standing walls
  for (const lv of scene.levels) {
    const src = levels.find((l) => l.id === lv.id);
    for (const r of lv.rooms) {
      const mat = src && (src.rooms.find((x) => x.id === r.id) || {})._floor;
      if (mat) r.floor = TILED.has(mat) ? '#cfcfc8' : '#b99a6b';
    }
    for (const w of lv.walls) w.thickness = w.exterior ? wallExt : wallInt;
    for (const w of freeWalls.filter((x) => x.level === lv.id))
      lv.walls.push({ a: w.a, b: w.b, thickness: w.thickness, height: w.height, exterior: false, joinStart: true, joinEnd: true });
  }
  scene.furniture = boxes;
  if (skippedOpenings) warnings.push(`${skippedOpenings} ouverture(s) sans pièce ni mur ignorée(s)`);
  if (outdoorAreas) warnings.push(`${outdoorAreas} zone(s) extérieure(s) NeonPlan non reprise(s) (jardin, allées : à refaire dans la vue)`);
  const n = (t) => openings.filter((o) => o.type === t).length;
  return {
    scene,
    edits,
    report: {
      counts: {
        niveaux: scene.levels.length,
        pièces: scene.levels.reduce((s, l) => s + l.rooms.length, 0),
        fenêtres: n('window') + n('patio'),
        portes: n('door') + n('garage'),
        meubles: pieces + boxes.length,
        lumières: lamps,
        appareils: devices,
      },
      warnings,
    },
  };
}

/** An entity placed on the plan, as the editor of the house view makes them (editors.js addEntity). */
function placedEntity(id, entity, at, level, room, base, extra = {}) {
  const domain = entity.split('.')[0];
  const light = domain === 'light';
  return {
    id,
    entity,
    at,
    base,
    mount: 'floor',
    y: 1,
    lightY: extra.lightY ?? 2.3,
    kind: extra.kind ?? 'spot',
    radius: 4.5,
    level,
    room: room ? room.id : null,
    scope: room ? 'room' : 'level',
    display: light ? 'icon' : 'badge',
    tap: TOGGLE.includes(domain) ? 'toggle' : 'more-info',
    color: '',
    label: extra.label || '',
    icon: '',
  };
}

function fromSimple(d, opts) {
  const k = { m: 1, cm: 0.01, mm: 0.001 }[d.units || 'm'] || 1;
  const P = (p) => [r3(+p[0] * k), r3(+p[1] * k)];
  const warnings = [];
  if (d.rooms_at === 'inner') warnings.push('rooms_at "inner" : contours lus comme axes des murs (pièces décalées d’une demi-épaisseur).');
  let y = 0;
  const floors = d.floors.map((f, fi) => {
    const height = num(f.height, 2.5) * (f.height !== undefined && k !== 1 ? k : 1);
    const elevation = f.elevation !== undefined ? num(f.elevation, 0) * k : y;
    y = elevation + height + 0.25;
    const id = `floor_${fi + 1}`;
    const rooms = (f.rooms || []).filter((r) => Array.isArray(r.points) && r.points.length >= 3);
    return {
      id,
      name: f.name || `Niveau ${fi + 1}`,
      elevation,
      height,
      rooms: rooms.map((r, ri) => ({ id: `${id}_r${ri + 1}`, name: r.name || `Pièce ${ri + 1}`, area_id: null, points: r.points.map(P) })),
      walls: (f.walls || []).map((w, wi) => ({
        id: `${id}_w${wi + 1}`,
        a: P(w.from),
        b: P(w.to),
        thickness: w.thickness !== undefined ? +w.thickness * k : null,
        height: w.height !== undefined ? +w.height * k : null,
      })),
      _doors: (f.doors || []).map((o) => ({ ...o, _t: 'door' })),
      _windows: (f.windows || []).map((o) => ({ ...o, _t: 'window' })),
      furniture: (f.furniture || []).map((m, mi) => ({
        id: `${id}_f${mi + 1}`,
        type: m.type || '',
        name: m.name || null,
        x: +m.at[0] * k,
        z: +m.at[1] * k,
        rotation: num(m.rotation, 0),
        w: num(m.width, 0.6 / k) * k,
        d: num(m.depth, 0.6 / k) * k,
        h: num(m.height, 0.8 / k) * k,
        mount_y: m.elevation !== undefined ? +m.elevation * k : 0,
      })),
      placements: [],
    };
  });
  // doors and windows given by a point: put on the room edge closest to it
  for (const f of floors) {
    f.openings = [];
    for (const o of [...f._doors, ...f._windows]) {
      const at = P(o.at);
      let best = null;
      for (const r of f.rooms)
        r.points.forEach((p, e) => {
          const q = r.points[(e + 1) % r.points.length];
          const pr = project(p, q, at);
          if (pr.perp < 0.3 && (!best || pr.perp < best.perp)) best = { room: r.id, edge: e, offset: pr.along, perp: pr.perp };
        });
      if (!best) {
        // not on a room edge: on a free-standing wall, in the room it stands in
        const w = f.walls.find((x) => project(x.a, x.b, at).perp < 0.3);
        const r = w && (f.rooms.find((x) => inPoly(w.a, x.points) || inPoly(w.b, x.points)) || f.rooms[0]);
        if (!w || !r) continue;
        best = { room: r.id, edge: 0, offset: project(w.a, w.b, at).along, wall: w.id };
      }
      f.openings.push({
        ...(best.wall ? { wall: best.wall } : {}),
        room_id: best.room,
        edge: best.edge,
        offset: best.offset,
        type: o._t,
        width: num(o.width, o._t === 'door' ? 0.9 / k : 1.2 / k) * k,
        height: o.height !== undefined ? +o.height * k : o._t === 'door' ? 2.01 : 1.25,
        sill: o._t === 'door' ? 0 : num(o.sill, 0.9 / k) * k,
      });
    }
    delete f._doors;
    delete f._windows;
  }
  const out = fromBuilding({ version: 1, floors, settings: {} }, opts, false);
  out.report.warnings.unshift(...warnings);
  return out;
}

/**
 * Adds what an import links to Home Assistant to the edits of the view: what a former NeonPlan import added (ids
 * "np_…") goes first. Mutates and returns `edits`.
 */
export function mergeNeonplanEdits(edits, add) {
  const mine = (x) => !String((x && x.id) || '').startsWith(NP_ID);
  edits.entities = [...(edits.entities || []).filter(mine), ...add.entities];
  edits.objects = [...(edits.objects || []).filter(mine), ...add.objects];
  edits.openings = { ...(edits.openings || {}), ...add.openings };
  edits.room_areas = { ...(edits.room_areas || {}), ...add.room_areas };
  return edits;
}

// ---------------------------------------------------------------- writing

/**
 * Floors, rooms, walls, openings and furniture of the view in the frame of NeonPlan. `ctx`: { edits, catalog,
 * catalogObjectFor (name -> entry id or null), areas (set of the area ids of Home Assistant) }.
 */
function collect(scene, ctx) {
  const edits = ctx.edits || {};
  const areas = ctx.areas || null;
  const roomAreas = edits.room_areas || {};
  const levels = [...scene.levels].sort((a, b) => a.elevation - b.elevation);
  const ground = levels.reduce((g, l) => (!g || Math.abs(l.elevation) < Math.abs(g.elevation) ? l : g), null);
  const report = { openings: 0, skipped: 0, furniture: 0, lamps: 0, devices: 0 };
  const ids = new Set();
  const floors = levels.slice(0, 20).map((lv, li) => {
    const fid = safeId(lv.id, ids, `floor_${li + 1}`);
    return {
      lv,
      id: lv.id,
      npId: fid,
      name: clip(lv.name || lv.id, 100),
      elevation: r3(Math.min(500, Math.max(-100, lv.elevation))),
      height: r3(Math.min(20, Math.max(1, lv.height || 2.5))),
      rooms: lv.rooms
        .filter((r) => Array.isArray(r.poly) && r.poly.length >= 3)
        .slice(0, 200)
        .map((r, ri) => {
          const area = roomAreas[r.id] || r.area || null;
          return {
            id: safeId(r.id, ids, `room_${li + 1}_${ri + 1}`),
            src: r.id,
            name: clip(r.name, 100),
            area_id: area && (!areas || areas.has(area)) ? area : null,
            points: r.poly.slice(0, 200).map((p) => [crd(p[0]), crd(p[1])]),
            floor_material: r.floor === '#cfcfc8' ? 'tiles' : 'wood',
          };
        }),
      walls: (lv.walls || [])
        .filter((w) => !onRoomEdge(w.a, w.b, lv.rooms))
        .map((w, i) => ({
          id: safeId(`wall_${fid}_${i + 1}`, ids, `wall_${i + 1}`),
          a: w.a.map(crd),
          b: w.b.map(crd),
          thickness: r3(Math.min(1, Math.max(0.02, w.thickness || 0.12))),
          height: r3(Math.min(20, Math.max(0.05, w.height || lv.height || 2.5))),
        })),
      openings: [],
      furniture: [],
      placements: [],
    };
  });
  const floorOf = (levelId, y = null) =>
    floors.find((f) => f.id === levelId) || (y === null ? floors.find((f) => f.lv === ground) : floors.reduce((b, f) => (y >= f.elevation - 0.3 ? f : b), floors[0]));

  for (const o of scene.openings || []) {
    const f = floorOf(o.level);
    if (!f || f.id !== o.level) {
      report.skipped++;
      continue;
    }
    let best = null;
    const rooms = o.room ? [...f.rooms.filter((r) => r.src === o.room), ...f.rooms.filter((r) => r.src !== o.room)] : f.rooms;
    for (const r of rooms)
      r.points.forEach((p, e) => {
        const pr = project(p, r.points[(e + 1) % r.points.length], o.at);
        if (pr.perp < 0.35 && (!best || pr.perp < best.perp - 0.01)) best = { room: r, edge: e, offset: pr.along, perp: pr.perp };
      });
    let wall = null;
    if (!best)
      for (const w of f.walls) {
        const pr = project(w.a, w.b, o.at);
        if (pr.perp < 0.35 && (!wall || pr.perp < wall.perp)) wall = { w, offset: pr.along, perp: pr.perp };
      }
    if ((!best && !wall) || f.openings.length >= 1000) {
      report.skipped++;
      continue;
    }
    const links = (edits.openings || {})[openingKey(o)] || {};
    const type = o.type === 'garage' ? 'garage' : o.type === 'door' ? 'door' : 'window';
    report.openings++;
    f.openings.push({
      id: safeId(`opening_${f.npId}_${f.openings.length + 1}`, ids, 'opening'),
      room_id: best ? best.room.id : (roomAt(f.rooms, wall.w.a, (r) => r.points) || f.rooms[0] || { id: f.npId }).id,
      edge: best ? best.edge : 0,
      offset: len(best ? best.offset : wall.offset),
      ...(wall ? { wall: wall.w.id } : {}),
      width: len(o.width),
      type,
      sill: type === 'window' ? len(o.type === 'patio' ? 0 : o.sill || 0) : 0,
      height: len(o.height),
      hinge: 'left',
      leaves: o.type === 'patio' && o.width >= 1.4 ? 2 : 1,
      swing: 'in',
      style: null,
      cover: links.shutter || null,
      contact: links.contact || null,
      contact2: null,
      tilt: null,
    });
  }

  const add = (f, item) => {
    if (f.furniture.length >= 1000) return;
    if (!isLamp(item.type)) report.furniture++;
    f.furniture.push({
      id: safeId(`furn_${f.npId}_${f.furniture.length + 1}`, ids, 'furn'),
      variant: null,
      power: null,
      ...item,
      x: crd(item.x),
      z: crd(item.z),
      w: len(item.w),
      d: len(item.d),
      h: len(item.h),
      ...(item.name ? { name: clip(item.name, 60) } : {}),
    });
  };
  const pin = (f, item) => {
    if (f.placements.length >= 1000) return;
    report.devices++;
    f.placements.push({ ...item, x: crd(item.x), z: crd(item.z), ...(item.name ? { name: clip(item.name, 100) } : {}) });
  };
  // boxes of the plan (Sweet Home 3D furniture), drawn by an object of the catalog when one goes by their name
  for (const it of scene.furniture || []) {
    if (it.kind !== 'box' || !Array.isArray(it.size)) continue;
    const f = floorOf(it.level);
    if (!f) continue;
    const obj = ctx.catalogObjectFor ? ctx.catalogObjectFor(it.name) : null;
    const type = (obj && CATALOG_TO_NP[obj]) || 'sideboard';
    add(f, {
      type,
      x: r3(it.at[0]),
      z: r3(it.at[1]),
      rotation: r3((((it.rot || 0) / DEG) % 360 + 360) % 360),
      w: r3(it.size[0]),
      d: r3(it.size[2]),
      h: r3(it.size[1]),
      entity: null,
      ...(type === 'sideboard' && it.name ? { name: String(it.name).slice(0, 60) } : {}),
      ...(it.elevation > 0.05 ? { mount_y: r3(it.elevation) } : {}),
    });
  }
  // objects placed by hand (catalog), with their entity
  for (const o of edits.objects || []) {
    if (!Array.isArray(o.at) || o.hidden) continue;
    const entry = (ctx.catalog || {})[o.object] || {};
    const camera = entry.category === 'camera' || /^camera[.-]/.test(o.object) || /camera/.test(o.object);
    const ent = camera ? o.camera || o.entity : o.entity;
    const f = floorOf(o.level, o.base || 0);
    if (!f) continue;
    if (camera) {
      if (!ent) continue;
      pin(f, { entity_id: ent, x: o.at[0], z: o.at[1], y: len((o.lift || 0) + 0.1), rotation: r3(o.rot || 0), mount: null });
      continue;
    }
    const type = CATALOG_TO_NP[o.object] || 'sideboard';
    const size = o.size || ctx.sizeOf?.(o) || [0.6, 0.8, 0.6];
    add(f, {
      type,
      x: r3(o.at[0]),
      z: r3(o.at[1]),
      rotation: r3(o.rot || 0),
      w: r3(size[0]),
      d: r3(size[2]),
      h: r3(size[1]),
      entity: o.entity || null,
      ...(o.name || type === 'sideboard' ? { name: String(o.name || o.object).slice(0, 60) } : {}),
      ...(o.lift > 0.05 ? { mount_y: r3(o.lift) } : {}),
    });
  }
  // entities placed on the plan: lights become lamps, the rest devices
  for (const e of edits.entities || []) {
    if (!e.entity || !Array.isArray(e.at) || e.mount === 'hud') continue;
    const f = floorOf(e.level, e.base || 0);
    if (!f) continue;
    if (e.entity.startsWith('light.')) {
      const type = KIND_LAMP[e.kind] || 'lamp_ceiling';
      const s = { lamp_pendant: [0.4, 0.4, 0.8], lamp_ceiling: [0.4, 0.4, 0.08], lamp_floor: [0.4, 0.4, 1.7], led_strip: [2.0, 0.04, 0.03] }[type];
      report.lamps++;
      add(f, { type, x: r3(e.at[0]), z: r3(e.at[1]), rotation: 0, w: s[0], d: s[1], h: s[2], entity: e.entity, ...(e.label ? { name: e.label } : {}) });
      continue;
    }
    pin(f, { entity_id: e.entity, x: e.at[0], z: e.at[1], y: null, rotation: 0, mount: null, ...(e.label ? { name: e.label } : {}) });
  }
  return { floors, report };
}

/** The roof of the view as the roof settings of NeonPlan. */
function roofSettings(scene) {
  const r = scene.roof;
  if (!r) return { type: 'none', pitch: 35, overhang: 0.5 };
  if (r.type === 'gable' && r.fp) {
    const span = r.axis === 'x' ? r.fp.z1 - r.fp.z0 : r.fp.x1 - r.fp.x0;
    const pitch = Math.atan2(r.ridgeH || 1.5, Math.max(span / 2, 0.5)) / DEG;
    return { type: 'gable', pitch: Math.round(Math.min(60, Math.max(10, pitch))), overhang: r3(r.overhang ?? 0.5) };
  }
  return { type: 'flat', pitch: 35, overhang: 0.3 };
}

function median(list, d) {
  if (!list.length) return d;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/**
 * The view as a NeonPlan plan file (what "Export plan" writes and "Import …" reads), entities included.
 * `ctx`: see collect; `north`: degrees clockwise from up (the registration of the view when there is one).
 */
export function exportNeonplan(scene, ctx = {}) {
  if (!scene || !Array.isArray(scene.levels) || !scene.levels.length) throw new Error('No plan to export.');
  const { floors, report } = collect(scene, ctx);
  const walls = scene.levels.flatMap((l) => l.walls || []);
  const building = {
    version: 1,
    floors: floors.map((f) => ({
      id: f.npId,
      name: f.name,
      elevation: f.elevation,
      height: f.height,
      cut_height: 1.15,
      rooms: f.rooms.map(({ src, ...r }) => ({ ...r, panel: [] })),
      openings: f.openings,
      furniture: f.furniture,
      placements: f.placements,
      background: null,
      outdoor: [],
      walls: f.walls,
      ha_floor: null,
    })),
    settings: {
      wall_exterior: r3(Math.min(1, Math.max(0.02, median(walls.filter((w) => w.exterior).map((w) => w.thickness), 0.24)))),
      wall_interior: r3(Math.min(1, Math.max(0.02, median(walls.filter((w) => !w.exterior).map((w) => w.thickness), 0.12)))),
      grid: 0.05,
      north: r3(((num(ctx.north, (scene.site && scene.site.northOffsetDeg) || 0) % 360) + 360) % 360),
      roof: roofSettings(scene),
    },
  };
  return {
    file: { format: NP_EXPORT, version: 1, exported_at: new Date().toISOString(), building },
    report,
  };
}

/** The view in the simple import format of NeonPlan: rooms, walls, doors, windows and furniture, no entity. */
export function exportNeonplanSimple(scene, ctx = {}) {
  if (!scene || !Array.isArray(scene.levels) || !scene.levels.length) throw new Error('No plan to export.');
  const { floors, report } = collect(scene, { ...ctx, edits: { ...(ctx.edits || {}), entities: [] } });
  const pt = (room, e, offset) => pointAlong(room.points[e], room.points[(e + 1) % room.points.length], offset).map(r3);
  const file = {
    format: NP_SIMPLE,
    units: 'm',
    rooms_at: 'centre',
    floors: floors.map((f) => {
      const at = (o) => {
        const w = o.wall && f.walls.find((x) => x.id === o.wall);
        if (w) return pointAlong(w.a, w.b, o.offset).map(r3);
        const r = f.rooms.find((x) => x.id === o.room_id);
        return r ? pt(r, o.edge, o.offset) : null;
      };
      const doors = [];
      const windows = [];
      for (const o of f.openings) {
        const p = at(o);
        if (!p) continue;
        if (o.type === 'window') windows.push({ at: p, width: o.width, height: o.height, sill: o.sill });
        else doors.push({ at: p, width: o.width, height: o.height });
      }
      return {
        name: f.name,
        elevation: f.elevation,
        height: f.height,
        rooms: f.rooms.map((r) => ({ name: r.name, points: r.points })),
        ...(f.walls.length ? { walls: f.walls.map((w) => ({ from: w.a, to: w.b, thickness: w.thickness, height: w.height })) } : {}),
        doors,
        windows,
        furniture: f.furniture.map((m) => ({
          ...(m.type === 'sideboard' && m.name ? { name: m.name } : { type: m.type }),
          at: [m.x, m.z],
          width: m.w,
          depth: m.d,
          height: m.h,
          rotation: m.rotation,
          ...(m.mount_y ? { elevation: m.mount_y } : {}),
        })),
      };
    }),
  };
  return { file, report };
}
