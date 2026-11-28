// Generic scene format shared by the demo scene and the Sweet Home 3D importer.
//
//   { name,
//     site:      { latitude, northOffsetDeg, center?, plot?, pool?, deck?, path?, fence? },
//     levels:    [{ id, name, elevation, floorThickness, height,
//                   rooms: [{ id, name, area, floor, temp, poly, inset, noFloor }],
//                   walls: [{ a, b, thickness, height, exterior, joinStart, joinEnd }] }],
//     openings:  [{ level, type, at, width, sill, height, room }],
//     lights:    [{ id, name, level, room, kind, pos, color, brightness, on, radius }],
//     outdoor: [{ id, name, at, rot, size, elevation, color }],  // detached objects anchored to the terrain
//     furniture: [{ kind, level, at, rot, ... }],      // kind 'box' = generic bounding box
//     vegetation:[{ species, at, length? }],
//     roof?, views? }
//
// Lengths are meters; x = east, z = south (same axes as the Sweet Home 3D plan).
import { WALL_T, LEVEL_H, SLAB_T } from './scene-data.js';
import { buildWallSegments, locateOnEdge } from './geometry.js';

export function deriveWalls(rooms) {
  return buildWallSegments(rooms).map((s) => ({
    a: s.a,
    b: s.b,
    thickness: WALL_T,
    height: LEVEL_H,
    exterior: s.exterior,
    joinStart: true,
    joinEnd: true,
  }));
}

function bboxOf(levels) {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  const add = (x, z, m = 0) => {
    x0 = Math.min(x0, x - m);
    x1 = Math.max(x1, x + m);
    z0 = Math.min(z0, z - m);
    z1 = Math.max(z1, z + m);
  };
  for (const lv of levels) {
    for (const w of lv.walls) {
      add(w.a[0], w.a[1], w.thickness / 2);
      add(w.b[0], w.b[1], w.thickness / 2);
    }
    for (const r of lv.rooms) for (const p of r.poly) add(p[0], p[1]);
  }
  if (!isFinite(x0)) return { x0: 0, z0: 0, x1: 10, z1: 8 };
  return { x0, z0, x1, z1 };
}

function autoRoof(s) {
  const top = s.levels[s.levels.length - 1];
  const b = bboxOf([top]);
  const bw = b.x1 - b.x0;
  const bd = b.z1 - b.z0;
  // every room of the top level with the walls that run along it: one walled by a parapet is a terrace, it holds
  // nothing up and stays open to the sky
  const rooms = top.rooms.filter((r) => !r.noFloor);
  const slabs = rooms.map((r) => ({ poly: r.poly, h: roomWallH(top, r) })).filter((o) => o.h >= PARAPET);
  if (rooms.length && !slabs.length) return null;
  const topWalls = top.walls.length ? top.walls : [];
  const wallH = slabs.length
    ? Math.max(...slabs.map((o) => o.h))
    : topWalls.length
      ? Math.max(...topWalls.map((w) => w.height))
      : top.height;
  const eaveY = top.elevation + wallH;
  const area = slabs.reduce((sum, o) => sum + Math.abs(polyArea(o.poly)), 0);
  if (slabs.length && area / (bw * bd) >= 0.82) {
    return {
      auto: true,
      type: 'gable',
      fp: { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 },
      eaveY,
      ridgeH: Math.min(Math.max(Math.min(bw, bd) * 0.28, 1.2), 3.2),
      overhang: 0.5,
      axis: bw >= bd ? 'x' : 'z',
    };
  }
  // non-rectangular footprint: a flat roof over each room, each on the walls of that room
  if (!slabs.length) return { auto: true, type: 'flat', polys: [[[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]], y: eaveY, thickness: 0.2 }; // prettier-ignore
  return {
    auto: true,
    type: 'flat',
    polys: slabs.map((o) => o.poly),
    ys: slabs.map((o) => top.elevation + o.h),
    y: eaveY,
    thickness: 0.2,
  };
}

const PARAPET = 1.2; // m: walls lower than this hold nothing up — a terrace, a balcony, a light well

/**
 * How high the walls that run along a room stand (m): the height that holds the most of its outline, so that a
 * terrace reads as its parapet even where it leans against a wall of the storey. The height of its own level when
 * no wall is found along it at all.
 */
function roomWallH(level, room) {
  const runs = []; // [length of outline, height of the wall running along it]
  for (let i = 0; i < room.poly.length; i++) {
    const [ax, az] = room.poly[i];
    const [bx, bz] = room.poly[(i + 1) % room.poly.length];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 0.5));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const x = ax + (bx - ax) * u;
      const z = az + (bz - az) * u;
      let best = null;
      let bd = Infinity;
      for (const w of level.walls || []) {
        const d = distToSeg(w.a, w.b, x, z);
        if (d < bd && d <= (w.thickness || 0.2) / 2 + 0.3) {
          bd = d;
          best = w;
        }
      }
      if (best) runs.push([len / n, best.height]);
    }
  }
  if (!runs.length) return level.height;
  runs.sort((a, b) => a[1] - b[1]);
  const half = runs.reduce((s, r) => s + r[0], 0) / 2;
  let acc = 0;
  for (const [len, h] of runs) {
    acc += len;
    if (acc >= half) return h;
  }
  return runs[runs.length - 1][1];
}

/** How far (x, z) stands from a segment. */
function distToSeg(a, b, x, z) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const L = dx * dx + dz * dz;
  const u = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0;
  return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
}

function polyArea(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, z0] = p[i];
    const [x1, z1] = p[(i + 1) % p.length];
    s += x0 * z1 - x1 * z0;
  }
  return s / 2;
}

function autoViews(s) {
  const b = s.bbox;
  const cx = (b.x0 + b.x1) / 2;
  const cz = (b.z0 + b.z1) / 2;
  const size = Math.max(b.x1 - b.x0, b.z1 - b.z0);
  const top = s.levels[s.levels.length - 1];
  const totalH = top.elevation + top.height + (s.roof && s.roof.type === 'gable' ? s.roof.ridgeH : 0);
  const zoom = Math.min(Math.max(24 / (size * 1.15 + totalH * 0.6), 0.3), 6);
  const dist = 50 + size;
  const dir = [0.62, 0.58, 0.7];
  const target = [cx, totalH * 0.3, cz];
  const pos = (ty = target[1]) => [cx + dir[0] * dist, ty + dir[1] * dist, cz + dir[2] * dist];
  const all = Object.fromEntries(s.levels.map((l) => [l.id, true]));
  const views = [
    { id: 'general', pos: pos(), target, zoom, levels: all, roof: true },
    { id: 'no_roof', pos: pos(), target, zoom: zoom * 1.15, levels: all, roof: false },
  ];
  s.levels.forEach((lv, i) => {
    const vis = Object.fromEntries(s.levels.map((l, j) => [l.id, j <= i]));
    const ty = lv.elevation + 0.5;
    views.push({ id: `${CUT}${lv.id}`, pos: pos(ty), target: [cx, ty, cz], zoom: zoom * 1.35, levels: vis, roof: false });
  });
  views.push({ id: 'top', pos: [cx, 70 + size, cz + 0.01], target: [cx, 0, cz], zoom: zoom * 1.25, levels: all, roof: false });
  return views;
}

const CUT = 'cut:'; // a view that cuts the house at one level: its id carries the id of that level

/** Level a cutaway view cuts at, from a list of levels; null for the other views. */
function cutLevel(id, levels) {
  return (String(id).startsWith(CUT) && levels.find((l) => l.id === String(id).slice(CUT.length))) || null;
}

/**
 * Name shown for a view: the one its owner gave it, and failing that the name of a view of the plan in the language
 * of the interface (a cutaway carries the name of its level, which comes from the plan and belongs to its owner too).
 * `i` is its place in the list, to name a view saved without one.
 */
export function viewLabel(v, t, levels = [], i = 0) {
  if (!v) return '';
  if (v.label) return v.label;
  const lv = cutLevel(v.id, levels);
  if (lv) return `${lv.name} (${t('view_cut')})`;
  if (v.id === 'general' || v.id === 'no_roof' || v.id === 'top') return t(`view_${v.id}`);
  return v.name || t('view_nth').replace('{n}', String(i + 1));
}

/**
 * Name a view of the plan went by before the views had ids. Views and card options written back then name a view
 * that way, so it is still how they are recognized.
 */
export function legacyViewName(v, levels = []) {
  const lv = v && cutLevel(v.id, levels);
  if (lv) return `${lv.name} (coupe)`;
  return { general: 'Vue générale', no_roof: 'Sans toit', top: 'Dessus' }[v && v.id] || null;
}

/**
 * Views of the edits saved before the ids: each is given back the id of the view of the plan it was taken from,
 * recognized by the name it had then; one that no longer matches (renamed, or made by hand) becomes a view of its
 * owner, keeping its name as its label. Returns the list unchanged once every view has an id.
 */
export function migrateViews(views, auto = [], levels = []) {
  if (!views.some((v) => !v.id)) return views;
  const taken = new Set(views.map((v) => v.id).filter(Boolean));
  return views.map((v) => {
    if (v.id) return v;
    const { name, ...rest } = v;
    const twin = auto.find((a) => !taken.has(a.id) && legacyViewName(a, levels) === name);
    if (twin) {
      taken.add(twin.id);
      return { id: twin.id, ...rest };
    }
    const id = newViewId(taken);
    taken.add(id);
    return { id, label: name || '', ...rest };
  });
}

/** Id for a view its owner saves: short, and taken by no other view of the list. */
export function newViewId(taken = new Set()) {
  for (let n = 1; ; n++) {
    const id = `v-${n}`;
    if (!taken.has(id)) return id;
  }
}

/**
 * Do two views put the camera, the visible levels and the roof in the same place? Used to tell a view that has been
 * moved by hand from one still where the plan puts it (and so whether there is anything to put back).
 */
export function sameView(a, b, levelIds = []) {
  if (!a || !b) return false;
  const near = (p, q) => Array.isArray(p) && Array.isArray(q) && p.length === q.length && p.every((n, i) => Math.abs(n - q[i]) < 0.01);
  if (!near(a.pos, b.pos) || !near(a.target, b.target) || Math.abs(a.zoom - b.zoom) >= 0.01) return false;
  if (!a.roof !== !b.roof) return false;
  const on = (v, id) => !v.levels || v.levels[id] !== false;
  return levelIds.every((id) => on(a, id) === on(b, id));
}

/** Fill defaults and derived data. Mutates and returns the scene. */
export function normalizeScene(s) {
  s.levels.sort((a, b) => a.elevation - b.elevation);
  for (const lv of s.levels) {
    lv.floorThickness ??= SLAB_T;
    lv.height ??= LEVEL_H;
    lv.walls ??= deriveWalls(lv.rooms);
    for (const r of lv.rooms) r.inset ??= WALL_T / 2;
  }
  s.openings ??= [];
  s.lights ??= [];
  s.furniture ??= [];
  s.vegetation ??= [];
  s.outdoor ??= [];
  s.bbox ??= bboxOf(s.levels);
  const b = s.bbox;
  s.site = { latitude: 43.6, northOffsetDeg: 0, ...s.site };
  s.site.center ??= [(b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2];
  const m = 9;
  s.site.plot ??= { x0: b.x0 - m, z0: b.z0 - m, x1: b.x1 + m, z1: b.z1 + m };
  s.roof = s.roof === undefined ? autoRoof(s) : s.roof;
  s.views ??= autoViews(s);

  // attach every opening to its closest wall (per level)
  for (const o of s.openings) {
    const lv = s.levels.find((l) => l.id === o.level);
    o._wall = -1;
    if (!lv) continue;
    let best = Infinity;
    lv.walls.forEach((w, i) => {
      const loc = locateOnEdge(w.a, w.b, o.at, w.thickness / 2 + 0.12);
      if (loc && loc.perp < best) {
        best = loc.perp;
        o._wall = i;
      }
    });
  }
  return s;
}
