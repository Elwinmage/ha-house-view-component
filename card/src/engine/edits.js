// Manual corrections kept apart from the plan (.sh3d) and the terrain (.json), so that re-importing
// either of them keeps what was fixed by hand. Exported / imported as a small JSON file.

import { normalizeSea } from './sea-3d.js';

export function emptyEdits() {
  return {
    version: 1,
    registration: {}, // plan <-> terrain registration: { base, rot, dx, dz, northOffsetDeg, showMns, showVec, showTrees }
    views: [], // optional user-defined camera views (replace the automatic ones when not empty)
    outdoor: {}, // id -> { dx, dz, dy, rot, hidden }   (detached objects: shed, gate, ...)
    // level id -> { dx, dz, dy } : a level of the plan drawn as an annex (shed, plant room) put back where the
    // terrain wants it, the rest of the plan left alone
    levels: {},
    terrain: [], // ground corrections: walls / terraces / brushes, see terrain-edit.js
    fences: [], // { pts (grid frame, closed), h, color, style: mesh|wood|wall, open: [segment index], parcel }
    gates: [], // gates set on the fences: { id, f (fence index), at: [x, z], w, open, fill, top, entity, ... } (see gates.js)
    paths: [], // drives and paths: { id, pts (centre line), frame, w, surface, edge, hidden } (see paths.js)
    // terraces, patios and decks: { id, pts (outline), frame, shape, surface, c, alt, h, feather, rot, hidden } (see terraces.js)
    terraces: [],
    // RGB LED strips: { id, pts (the line), frame, y, base, level, room, w, c, entity, glow, name, hidden } (leds.js)
    leds: [],
    beds: [], // flower beds: { pts (closed polygon), frame, count, colors: [{ c, w }], h, seed, hidden } (see flowerbeds.js)
    // roofs read from the surface model of the terrain (LiDAR): { id, pts (outline), frame, dy, c, name, hidden } (see roofs.js)
    roofs: [],
    // entities placed on the plan (sensors, lights, switches...):
    // { id, entity, at: [x, z], base, y, level, room, scope: general|level|room, display: badge|icon, color, label, icon,
    //   tap: toggle|more-info, kind / radius (lights: fixture and reach of the light source) }
    entities: [],
    room_areas: {}, // explicit room id -> HA area id (overrides the match by name)
    // entities listed on the left while zoomed on a room: room id -> { list: [entity ids], all: every entity of its area }
    room_entities: {},
    openings: {}, // openingKey -> { contact, opener, shutter } set by hand ('' = none)
    sea: null, // the sea or a wide water: { on, level, beach, waves, tide, clarity } (see sea-3d.js)
    pools: [], // drawn pools and ponds: { id, kind, shape, pts, frame, color, depth, robot }
    irrigation: { soil: 'loam', lines: [], circuits: [] }, // drip lines and sprinkler circuits (see irrigation.js)
    // robot vacuums: dock position and calibration of each one (see VAC_DEFAULTS in vacuum.js), `entity` naming it;
    // '' for the settings of the single robot of the first versions, taken by the card's robot
    vacuums: [],
    // general sensors and actuators shown on the left, under the level buttons: { id, entity, label, icon, tap: auto|toggle|more-info|none }
    panel: [],
    // central alarm badge: alarms found by their kind (auto), entities added by hand, entities left out
    alarms: { auto: true, rooms: true, extra: [], ignored: [], banner: {} },
    // clickable zones: a media player or an aquarium (reeftank), on a piece of furniture or a rectangle drawn on a
    // floor or a wall (see zones.js)
    zones: [],
    // solar panel fields stuck on the roofs: { id, name, model, anchor: { p, n }, rot, rows, cols, gap, landscape,
    // drawn: { azimuth, tilt } (what Enlighten drew, when the field came from there),
    // labels: what is written on each panel in the view ('none', 'now' in W, 'today' in Wh),
    // cells: [{ r, c, serial, serial2, entity (what it gives now), energy (what it gave today), hidden }],
    // cells: [{ r, c, entity, serial, hidden }] } (see solar.js)
    solar: [],
    // appliances standing on the floors (3D printer, washing machine, dishwasher): { id, kind, name, at, base,
    // rot, level, room, state, progress, remaining, problem, thumbnail, cameras, keep } (see appliances.js)
    appliances: [],
    // vehicles of the home, parked in the garage or on the drive: { id, name, model (a silhouette of the
    // catalog), color, at, base, lift, rot, level, room, presence, problem, energy, energy_min, energy_kind,
    // lights, lock, roof, image } (see vehicles.js)
    vehicles: [],
    // objects of the house catalog placed by hand (furniture, appliances, decoration): { id, object (its id in the
    // catalog), name, at, base, level, room, rot, size, color, entity, tap, glow, hidden } (see objects.js)
    objects: [],
    // people of the home shown in the room they are in: { id, entity (person / device_tracker), room (the sensor
    // saying the room), name, color, ring } (see presence.js)
    people: [],
    pets: [], // the animals of the home, found where a camera last saw them (pets.js)
    // equipment to find again with the search of the view (a tag, a phone, a remote): { id, name, entity, icon,
    // ring } (see find.js, ring.js)
    finds: [],
    // the flow of energy drawn over the view: { show, solar, grid, battery, home } — power sensors that override
    // those of the energy dashboard (see energy.js)
    energy: {},
    // the presence simulation: { entities, days, jitter, when } (simulation.js, read by the integration too)
    simulation: {},
    // the feasts the view dresses up for: { christmas, halloween, easter, fireworks } (festive.js)
    festive: {},
    room_views: {}, // room id -> camera view used when the room is tapped ({ pos, target, zoom, levels, roof })
    pool: { dy: 0 }, // vertical offset of the pool (basin, water, coping) from the ground
    // false: the roof the card invents over the top storey when the plan carries none is left out altogether
    planRoof: true,
    trees: {
      removed: { dsm: [], sd: [] }, // dsm: [gx, gz] in the terrain grid frame ; sd: index in the plan vegetation
      added: [], // { species, at: [x, z] in plan frame, h }
    },
  };
}

export function normalizeEdits(raw) {
  const e = emptyEdits();
  if (!raw || typeof raw !== 'object') return e;
  if (raw.outdoor && typeof raw.outdoor === 'object') e.outdoor = raw.outdoor;
  if (raw.levels && typeof raw.levels === 'object') e.levels = raw.levels;
  if (raw.registration && typeof raw.registration === 'object') e.registration = raw.registration;
  if (typeof raw.planRoof === 'boolean') e.planRoof = raw.planRoof;
  if (Array.isArray(raw.views)) e.views = raw.views;
  if (Array.isArray(raw.terrain)) e.terrain = raw.terrain;
  if (Array.isArray(raw.fences)) e.fences = raw.fences;
  if (Array.isArray(raw.gates)) e.gates = raw.gates.filter((g) => g && typeof g === 'object' && Array.isArray(g.at));
  if (Array.isArray(raw.paths)) e.paths = raw.paths.filter((p) => p && typeof p === 'object' && Array.isArray(p.pts));
  if (Array.isArray(raw.terraces)) e.terraces = raw.terraces.filter((t) => t && typeof t === 'object' && Array.isArray(t.pts));
  if (Array.isArray(raw.beds)) e.beds = raw.beds.filter((b) => b && typeof b === 'object' && Array.isArray(b.pts));
  if (Array.isArray(raw.roofs)) e.roofs = raw.roofs.filter((r) => r && typeof r === 'object' && Array.isArray(r.pts));
  if (Array.isArray(raw.leds)) e.leds = raw.leds.filter((l) => l && typeof l === 'object' && Array.isArray(l.pts));
  if (Array.isArray(raw.entities)) e.entities = raw.entities;
  else if (Array.isArray(raw.sensors)) e.entities = raw.sensors; // first name of the list (0.2 previews)
  if (raw.room_areas && typeof raw.room_areas === 'object') e.room_areas = raw.room_areas;
  if (raw.room_entities && typeof raw.room_entities === 'object') e.room_entities = raw.room_entities;
  if (raw.openings && typeof raw.openings === 'object' && !Array.isArray(raw.openings)) e.openings = raw.openings;
  e.sea = normalizeSea(raw.sea);
  if (Array.isArray(raw.pools)) e.pools = raw.pools.filter((p) => p && typeof p === 'object' && p.id);
  if (raw.room_views && typeof raw.room_views === 'object') e.room_views = raw.room_views;
  if (raw.irrigation && typeof raw.irrigation === 'object') {
    e.irrigation = { soil: raw.irrigation.soil || 'loam', lines: raw.irrigation.lines || [], circuits: raw.irrigation.circuits || [] };
  }
  if (Array.isArray(raw.vacuums)) e.vacuums = raw.vacuums.filter((v) => v && typeof v === 'object');
  else if (raw.vacuum && typeof raw.vacuum === 'object' && Object.keys(raw.vacuum).length) e.vacuums = [{ entity: '', ...raw.vacuum }]; // one robot before: its settings, for the robot of the card
  if (Array.isArray(raw.panel)) e.panel = raw.panel;
  if (Array.isArray(raw.zones)) e.zones = raw.zones;
  if (Array.isArray(raw.solar)) e.solar = raw.solar.filter((f) => f && typeof f === 'object' && f.id);
  if (Array.isArray(raw.appliances)) e.appliances = raw.appliances.filter((a) => a && typeof a === 'object' && a.id);
  if (Array.isArray(raw.vehicles)) e.vehicles = raw.vehicles.filter((v) => v && typeof v === 'object' && v.id);
  if (Array.isArray(raw.objects)) e.objects = raw.objects.filter((o) => o && typeof o === 'object' && o.id);
  if (Array.isArray(raw.pets)) e.pets = raw.pets.filter((p) => p && typeof p === 'object' && p.id);
  if (Array.isArray(raw.people)) e.people = raw.people.filter((p) => p && typeof p === 'object' && p.id);
  if (Array.isArray(raw.finds)) e.finds = raw.finds.filter((f) => f && typeof f === 'object' && f.id);
  if (raw.energy && typeof raw.energy === 'object' && !Array.isArray(raw.energy)) e.energy = raw.energy;
  if (raw.simulation && typeof raw.simulation === 'object' && !Array.isArray(raw.simulation)) e.simulation = raw.simulation;
  if (raw.festive && typeof raw.festive === 'object' && !Array.isArray(raw.festive)) e.festive = raw.festive;
  if (raw.alarms && typeof raw.alarms === 'object') {
    const a = raw.alarms;
    e.alarms = {
      auto: a.auto !== false,
      rooms: a.rooms !== false,
      extra: Array.isArray(a.extra) ? a.extra : [],
      ignored: Array.isArray(a.ignored) ? a.ignored : [],
      // alarms put on the banner, or taken off it, by hand (critical.js): { entity id: bool }
      banner:
        a.banner && typeof a.banner === 'object' && !Array.isArray(a.banner)
          ? Object.fromEntries(Object.entries(a.banner).filter(([, v]) => typeof v === 'boolean'))
          : {},
    };
  }
  if (raw.pool && Number.isFinite(raw.pool.dy)) e.pool.dy = raw.pool.dy;
  const t = raw.trees || {};
  if (t.removed) {
    e.trees.removed.dsm = Array.isArray(t.removed.dsm) ? t.removed.dsm : [];
    e.trees.removed.sd = Array.isArray(t.removed.sd) ? t.removed.sd : [];
  }
  e.trees.added = Array.isArray(t.added) ? t.added : [];
  return e;
}

/** Effective edit of one outdoor object (defaults filled in). */
export function outdoorEdit(edits, id) {
  return { dx: 0, dz: 0, dy: 0, rot: 0, hidden: false, ...(edits.outdoor[id] || {}) };
}

/** Effective shift of one level of the plan (defaults filled in). */
export function levelEdit(edits, id) {
  return { dx: 0, dz: 0, dy: 0, ...((edits.levels && edits.levels[id]) || {}) };
}

/**
 * Levels moved by hand (`levels` of the edits): an annex drawn in the plan — a shed, a plant room — seldom sits
 * where the terrain wants it, so the geometry of that level alone is moved before the world is built: its walls,
 * rooms, doors and windows, furniture and lights, and its elevation. Mutates and returns the scene, before
 * normalizeScene, so that everything read from the plan (bounding box, plot, views, walls of the openings) is read
 * where the level now stands. Entities, zones and the other things placed by hand on the view do not follow: they
 * were dropped on the world, not on the plan.
 */
export function shiftLevels(scene, levels) {
  if (!scene || !levels) return scene;
  for (const lv of scene.levels || []) {
    const e = levels[lv.id];
    if (!e) continue;
    const dx = Number(e.dx) || 0;
    const dz = Number(e.dz) || 0;
    const dy = Number(e.dy) || 0;
    if (!dx && !dz && !dy) continue;
    lv.elevation += dy;
    const move = (p) => {
      p[0] += dx;
      p[1] += dz;
    };
    for (const w of lv.walls || []) {
      move(w.a);
      move(w.b);
    }
    for (const r of lv.rooms || []) for (const p of r.poly || []) move(p);
    for (const o of scene.openings || []) if (o.level === lv.id) move(o.at);
    for (const f of scene.furniture || []) if (f.level === lv.id) move(f.at);
    for (const l of scene.lights || [])
      if (l.level === lv.id) {
        l.pos[0] += dx;
        l.pos[1] += dy;
        l.pos[2] += dz;
      }
  }
  return scene;
}

/** True when a DSM tree at grid position (gx, gz) was removed (2 m tolerance: peaks move a little between fetches). */
export function isDsmRemoved(edits, gx, gz) {
  return edits.trees.removed.dsm.some(([x, z]) => Math.hypot(x - gx, z - gz) < 2);
}
