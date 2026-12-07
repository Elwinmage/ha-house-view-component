// Terrain (DTM) support: a regular height grid in plan coordinates -> ground mesh.
//
// Terrain file format (JSON, produced by tools/fetch_terrain.py or by hand):
//   { "version": 1, "origin": [x0, z0], "step": 1.0, "nx": N, "nz": M,
//     "z": [N*M absolute altitudes in meters, row-major: index = j * nx + i],
//     "center": [cx, cz],     // plan point used as reference for the vertical alignment
//     "s": [N*M altitudes of the SURFACE model (roofs, trees) on the same grid],   // optional (MNS)
//     "buildings": [{poly:[[x,z]..], h}], "roads": [{pts:[[x,z]..], w}], "parcels": [{poly, id}] }
//   the vector layers (optional, BD TOPO / cadastre) are in the same frame as the grid.
// x = east, z = south in the plan frame, same as the scene model.
import * as THREE from 'three';
import { SPECIES } from './catalog.js';
import { pointInPolygon } from './geometry.js';
import { compileOps } from './terrain-edit.js';
import { houseFootprint } from './footprint.js';
import { buildWalls } from '../walls.js';
import { levelOps } from '../terraces.js';
import { normalizePath } from '../paths.js';
import { flightOutlines, flightReach } from '../stairs.js';
import { smoothPath } from '../irrigation.js';
import { tintBeach } from './sea-3d.js';
import { poolValid, centroidOf, inPolygon, nearestOnOutline, islandsOf } from '../pools.js';

const smooth01 = (u) => u * u * (3 - 2 * u);

export function parseTerrain(text) {
  const t = typeof text === 'string' ? JSON.parse(text) : text;
  if (!t || t.version !== 1 || !Array.isArray(t.z) || t.z.length !== t.nx * t.nz) throw new Error('Fichier terrain invalide (version 1 attendue)');
  if (t.s && t.s.length !== t.z.length) throw new Error('Fichier terrain invalide : surface (s) de taille différente');
  return t;
}

/** Bilinear height (absolute altitude) of the raw grid, clamped at the borders. */
export function gridHeight(t, x, z, arr = t.z) {
  const fx = Math.min(Math.max((x - t.origin[0]) / t.step, 0), t.nx - 1.0001);
  const fz = Math.min(Math.max((z - t.origin[1]) / t.step, 0), t.nz - 1.0001);
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const h = (a, b) => arr[b * t.nx + a];
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

/** A synthetic slope used for tests: rises toward -z (north) and toward x min. */
export function syntheticTerrain(center, size = 80, step = 1, slopeZ = 0.12, slopeX = 0.03) {
  const n = Math.round(size / step) + 1;
  const o = [center[0] - size / 2, center[1] - size / 2];
  const z = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) z.push(100 - (o[1] + j * step - center[1]) * slopeZ - (o[0] + i * step - center[0]) * slopeX);
  return { version: 1, origin: o, step, nx: n, nz: n, z, center };
}

const rectPoly = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];

/**
 * Build the ground mesh.
 * - the terrain is aligned so that its height at `t.center` equals `base` (meters, plan frame);
 * - under the rooms of the house and the walls around them the ground goes below the floor, and it is cut straight
 *   down along the outer face of the walls (footprint.js), so the house sits in the ground;
 * - pool / deck / path rectangles get a flat pad, the pool footprint is cut out of the mesh.
 * Returns { group, material, heightAt, pads } where pads holds the pad height of each element.
 */
/**
 * Plan point -> grid point. The grid is rotated by `rot` degrees and shifted by (dx, dz) meters
 * around its center, relative to the plan (used to register the plan on the DTM/DSM).
 */
export function planToGrid(t, cfg) {
  const a = (-(cfg.rot || 0) * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const [cx, cz] = t.center;
  const dx = cfg.dx || 0;
  const dz = cfg.dz || 0;
  return (x, z) => {
    const px = x - cx - dx;
    const pz = z - cz - dz;
    return [cx + px * c - pz * s, cz + px * s + pz * c];
  };
}

/** Inverse of planToGrid: grid point -> plan point (used to draw grid-frame vectors on the plan). */
export function gridToPlan(t, cfg) {
  const a = ((cfg.rot || 0) * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const [cx, cz] = t.center;
  return (x, z) => {
    const px = x - cx;
    const pz = z - cz;
    return [cx + px * c - pz * s + (cfg.dx || 0), cz + px * s + pz * c + (cfg.dz || 0)];
  };
}

const M_PER_DEG = 111320;
const R_MERC = 6378137;

/** Grid offset from the fetch center (m, x east / z south of the plan) -> [lon, lat] (same formula as the fetcher). */
export function gridToLonLat(dx, dz, lat0, lon0, northDeg) {
  const a = (northDeg * Math.PI) / 180;
  const east = dx * Math.cos(a) + dz * Math.sin(a);
  const nrth = dx * Math.sin(a) - dz * Math.cos(a);
  return [lon0 + east / (M_PER_DEG * Math.cos((lat0 * Math.PI) / 180)), lat0 + nrth / M_PER_DEG];
}

export function mercator(lon, lat) {
  return [((lon * Math.PI) / 180) * R_MERC, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * R_MERC];
}

/** Parcel (grid frame) that holds the house: the one containing the plan center, else the nearest by centroid. */
export function houseParcel(t, cfg, sd) {
  if (!t.parcels || !t.parcels.length) return null;
  const b = sd.bbox;
  const [gx, gz] = planToGrid(t, cfg)((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
  const inside = t.parcels.find((p) => pointInPolygon([gx, gz], p.poly));
  if (inside) return inside;
  let best = null;
  let bd = Infinity;
  for (const p of t.parcels) {
    const cx = p.poly.reduce((a, q) => a + q[0], 0) / p.poly.length;
    const cz = p.poly.reduce((a, q) => a + q[1], 0) / p.poly.length;
    const d = Math.hypot(cx - gx, cz - gz);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** Roads draped on the ground: asphalt ribbons subdivided every meter so they follow the relief. */
function buildRoads(roads, g2p, heightAt, extent) {
  const pos = [];
  const idx = [];
  const inside = (x, z) => x >= extent.x0 && x <= extent.x1 && z >= extent.z0 && z <= extent.z1;
  for (const r of roads) {
    const pl = r.pts.map((p) => g2p(p[0], p[1]));
    const hw = Math.max(1.5, r.w || 4) / 2;
    for (let i = 0; i < pl.length - 1; i++) {
      const [ax, az] = pl[i];
      const [bx, bz] = pl[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.01) continue;
      const nx = (-(bz - az) / L) * hw;
      const nz = ((bx - ax) / L) * hw;
      const n = Math.max(1, Math.ceil(L));
      for (let k = 0; k < n; k++) {
        const x1 = ax + ((bx - ax) * k) / n;
        const z1 = az + ((bz - az) * k) / n;
        const x2 = ax + ((bx - ax) * (k + 1)) / n;
        const z2 = az + ((bz - az) * (k + 1)) / n;
        if (!inside(x1, z1) || !inside(x2, z2)) continue;
        const b = pos.length / 3;
        const y = (x, z) => heightAt(x, z) + 0.06;
        pos.push(x1 + nx, y(x1 + nx, z1 + nz), z1 + nz, x1 - nx, y(x1 - nx, z1 - nz), z1 - nz);
        pos.push(x2 - nx, y(x2 - nx, z2 - nz), z2 - nz, x2 + nx, y(x2 + nx, z2 + nz), z2 + nz);
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#55595f', roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true;
  m.name = 'roads';
  m.renderOrder = 2;
  return m;
}

// (one number per terrain document, to tell one from another in a signature)
const DOCS = new WeakMap();
let docs = 0;

/**
 * What the ground is built from, as one string: the terrain document, its registration and layers, the corrections,
 * the pools, the terraces, the flights of steps and the sea of the edits, the house and the pads of the plan, and
 * `rev`, which the caller changes when something else the ground is drawn with did (the catalog of facings).
 * Two builds with the same string give the same ground: the engine keeps it from one rebuild to the next instead of
 * working it out again (most edits, a fence or a path, do not touch it). Everything buildTerrain() reads belongs here.
 */
export function terrainSign(t, sd, cfg, rev = 0) {
  if (!DOCS.has(t)) DOCS.set(t, ++docs);
  const photo = cfg.ortho && cfg.ortho.texture ? [cfg.ortho.texture.uuid, cfg.ortho.bbox, cfg.ortho.lat, cfg.ortho.lon, cfg.ortho.north] : null;
  return JSON.stringify([
    DOCS.get(t),
    rev,
    [cfg.base, cfg.rot, cfg.dx, cfg.dz, cfg.showMns, cfg.showVec, cfg.showRoads],
    photo,
    cfg.ops || [],
    // (of a basin, only what digs the ground: its outline and its islands, not its lamps, its fish or its aerators)
    (cfg.pools || []).map((p) => p && [p.id, p.frame, p.pts, (Array.isArray(p.islands) ? p.islands : []).map((i) => i && [i.frame, i.pts])]),
    cfg.terraces || [],
    // (a path only shapes the ground when it is a flight of steps)
    (cfg.paths || []).filter((p) => p && p.stairs),
    cfg.sea || null,
    sd.levels.map((l) => [l.elevation, (l.rooms || []).map((r) => [r.poly, !!r.noFloor]), (l.walls || []).map((w) => [w.a, w.b, w.thickness, !!w.joinStart, !!w.joinEnd])]),
    [sd.site.pool || null, sd.site.deck || null, sd.site.path || null],
  ]);
}

/**
 * The terrain document with the ground as the view shows it, at every point of its grid: the relief with the
 * corrections of the editor (retaining walls, platforms, brushes), levelled under the terraces and around the pools.
 * `terrain` is the ground built from `t` with the registration `cfg`. A step at a wall is no sharper than the grid;
 * the basins themselves are not dug in it. The surface model is kept, never under the ground; the other layers are
 * left as they are. `corrected` tells the document from a terrain as it was fetched: the corrections it holds are
 * still in the edits, and would be applied a second time on it.
 */
export function correctedTerrain(t, cfg, terrain) {
  const g2p = gridToPlan(t, cfg);
  const z = new Array(t.nx * t.nz);
  for (let j = 0; j < t.nz; j++) {
    for (let i = 0; i < t.nx; i++) {
      const [x, pz] = g2p(t.origin[0] + i * t.step, t.origin[1] + j * t.step);
      z[j * t.nx + i] = Math.round((terrain.heightAt(x, pz) - cfg.base + terrain.zRef) * 1000) / 1000;
    }
  }
  const doc = { ...t, z, corrected: true };
  if (Array.isArray(t.s)) doc.s = t.s.map((v, k) => Math.max(v, z[k]));
  return doc;
}

export function buildTerrain(t, sd, cfg) {
  const base = cfg.base;
  const cell = Math.max(0.5, Math.max((t.nx - 1) * t.step, (t.nz - 1) * t.step) / 260);
  const zRef = gridHeight(t, t.center[0], t.center[1]);
  const toGrid = planToGrid(t, cfg);
  const raw0 = (x, z) => {
    const [gx, gz] = toGrid(x, z);
    return gridHeight(t, gx, gz) - zRef + base;
  };
  // the ground is levelled under the terraces of the garden first (terraces.js), then the manual corrections
  // (retaining walls, platforms, brushes) are applied in their order: a wall holding a terrace keeps its step
  const levelled = levelOps(cfg.terraces, (o) => (o.frame === 'plan' ? toGrid : (x, z) => [x, z]), (gx, gz) => gridHeight(t, gx, gz));
  const ops = [...levelled, ...(cfg.ops || [])];
  const eops = ops.length ? compileOps(ops, gridToPlan(t, cfg), (alt) => alt - zRef + base, { cell }) : null;
  const raw1 = eops ? (x, z) => eops.apply(x, z, raw0(x, z), raw0) : raw0;
  // pools and ponds drawn in the editor: a flat rim around them, the ground is cut out over their outline
  const digs = (cfg.pools || [])
    .filter(poolValid)
    .map((pl) => {
      const toPlanOf = (frame) => (frame === 'plan' ? (x, z) => [x, z] : gridToPlan(t, cfg));
      const conv = toPlanOf(pl.frame);
      const poly = pl.pts.map(([x, z]) => conv(x, z));
      const [cx, cz] = centroidOf(poly);
      // islands of a pond: ground kept inside the water, a little above it
      const islands = islandsOf(pl).map((i) => i.pts.map(([x, z]) => toPlanOf(i.frame || pl.frame)(x, z)));
      return { id: pl.id, poly, islands, rim: raw1(cx, cz) };
    });
  // the ground is opened under the flights of steps (stairs.js): cut out along their outline like a pool, without a
  // flat rim around them, the flight itself and its cheek walls closing the gap
  const stairs = (cfg.paths || []).map(normalizePath);
  const stairsToPlan = (p) => (p.frame === 'plan' ? (x, z) => [x, z] : gridToPlan(t, cfg));
  const rounded = (pts) => smoothPath(pts, 0.5);
  const flights = flightOutlines(stairs, stairsToPlan, rounded);
  const holes = [...digs, ...flights.map((poly) => ({ poly, islands: [] }))];
  const ISLAND = 0.1; // height of the bank of an island above the rim; the middle rises up to 0.35 m more
  const inIsland = (d, x, z) => d.islands.find((i) => inPolygon(i, x, z)) || null;
  const RIM = 0.6; // flat band around the water
  const FEATHER = 2;
  const raw = digs.length
    ? (x, z) => {
        let h = raw1(x, z);
        for (const d of digs) {
          const isl = d.islands.length ? inIsland(d, x, z) : null;
          if (isl) return d.rim + ISLAND + 0.35 * smooth01(Math.min(1, nearestOnOutline(isl, x, z).d / 2));
          const near = inPolygon(d.poly, x, z) ? null : nearestOnOutline(d.poly, x, z);
          const q = near ? near.d : 0;
          if (q >= RIM + FEATHER) continue;
          // a retaining wall between the basin and this point holds the ground up: the rim of the basin stops at
          // it, instead of pulling down the ground behind a wall that stands close to the water
          if (near && eops && eops.crosses(x, z, near.px, near.pz)) continue;
          const k = q <= RIM ? 1 : 1 - smooth01((q - RIM) / FEATHER);
          h += (d.rim - h) * k;
        }
        return h;
      }
    : raw1;
  // vertices near an outline are moved onto it (just outside), so the cut follows the drawn shape
  // (islands: just inside them, the ground being kept there)
  const snapPool = (x, z) => {
    for (const d of holes) {
      for (const isl of d.islands) {
        const q = nearestOnOutline(isl, x, z);
        if (q.d >= cell * 0.75) continue;
        if (q.d < 1e-6) return [x, z];
        const side = inPolygon(isl, x, z) ? 1 : -1;
        return [q.px + ((x - q.px) / q.d) * 0.03 * side, q.pz + ((z - q.pz) / q.d) * 0.03 * side];
      }
      const q = nearestOnOutline(d.poly, x, z);
      if (q.d >= cell * 0.75) continue;
      const out = inPolygon(d.poly, x, z) ? -1 : 1;
      if (q.d < 1e-6) return [x, z];
      return [q.px + ((x - q.px) / q.d) * 0.03 * out, q.pz + ((z - q.pz) / q.d) * 0.03 * out];
    }
    return [x, z];
  };
  const surf = (x, z) => {
    const [gx, gz] = toGrid(x, z);
    return gridHeight(t, gx, gz, t.s) - zRef + base;
  };

  // the house in the ground (footprint.js): its rooms and the walls around them, level by level
  const house = houseFootprint(sd.levels);
  const UNDER = 0.3; // the ground stays this far under a floor
  const pad = {};
  const pads = [];
  const addPad = (key, rect) => {
    const cx = (rect[0] + rect[2]) / 2;
    const cz = (rect[1] + rect[3]) / 2;
    pad[key] = raw(cx, cz);
    pads.push({ key, inner: rect, poly: rectPoly(rect), rect: [rect[0] - 0.5, rect[1] - 0.5, rect[2] + 0.5, rect[3] + 0.5], y: pad[key] });
  };
  const pool = sd.site.pool;
  if (pool) addPad('pool', [pool.x0, pool.z0, pool.x1, pool.z1]);
  if (sd.site.deck) addPad('deck', sd.site.deck.rect);
  if (sd.site.path) addPad('path', sd.site.path.rect);

  const heightAt = (x, z) => {
    for (const p of pads) {
      if (x < p.rect[0] || x > p.rect[2] || z < p.rect[1] || z > p.rect[3]) continue;
      // a retaining wall holds its own ground (as around a drawn basin): in the margin around a pad when it stands
      // in between, and in the strip of the pad that goes a little past it (the wall drawn just inside the pad)
      const nx = Math.min(Math.max(x, p.inner[0]), p.inner[2]);
      const nz = Math.min(Math.max(z, p.inner[1]), p.inner[3]);
      if (eops && (nx !== x || nz !== z ? eops.crosses(x, z, nx, nz) : eops.spills(p.poly, x, z))) continue;
      return p.y;
    }
    return raw(x, z);
  };
  // dug height used for the mesh only: under a floor of the house (`floor`, null elsewhere) the ground goes below it
  const dugHeight = (x, z, floor) => (floor === null ? heightAt(x, z) : Math.min(heightAt(x, z), floor - UNDER));
  const meshHeight = (x, z) => dugHeight(x, z, house ? house.floorAt(x, z) : null);

  const x0 = t.origin[0];
  const z0 = t.origin[1];
  const nx = Math.floor(((t.nx - 1) * t.step) / cell);
  const nz = Math.floor(((t.nz - 1) * t.step) / cell);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      let x = x0 + i * cell;
      let z = z0 + j * cell;
      if (eops && eops.walls.length) [x, z] = eops.snap(x, z, cell);
      if (holes.length) {
        // onto the outline of a pool or of a flight of steps, but never across a wall: the ground would take the
        // level of the other side, and sink behind the wall
        const [sx, sz] = snapPool(x, z);
        if (!eops || !eops.crosses(x, z, sx, sz)) [x, z] = [sx, sz];
      }
      if (house) {
        // onto the outline of the house, and inside it onto the limit of a lower level, where the ground stands
        // higher than the pit under the floor: the cut then follows the outer face of the walls (never across a
        // retaining wall, as above)
        const e = house.edge(x, z, cell * 0.75);
        if (e && heightAt(e.x, e.z) > e.y - UNDER + 0.02 && (!eops || !eops.crosses(x, z, e.x, e.z))) [x, z] = [e.x, e.z];
      }
      const k = (j * (nx + 1) + i) * 3;
      pos[k] = x;
      pos[k + 1] = heightAt(x, z) - 0.02;
      pos[k + 2] = z;
    }
  }
  const X = (v) => pos[v * 3];
  const Z = (v) => pos[v * 3 + 2];
  if (house) {
    // one vertex on every corner of these limits, so that no triangle cuts across a corner of the house
    const taken = new Set();
    for (const c of house.corners) {
      if (heightAt(c.x, c.z) <= c.y - UNDER + 0.02) continue;
      const ci = Math.round((c.x - x0) / cell);
      const cj = Math.round((c.z - z0) / cell);
      let best = -1;
      let bd = cell * 0.75;
      for (let j = Math.max(0, cj - 1); j <= Math.min(nz, cj + 1); j++) {
        for (let i = Math.max(0, ci - 1); i <= Math.min(nx, ci + 1); i++) {
          const v = j * (nx + 1) + i;
          const d = Math.hypot(X(v) - c.x, Z(v) - c.z);
          if (!taken.has(v) && d < bd) {
            bd = d;
            best = v;
          }
        }
      }
      if (best < 0 || (eops && eops.crosses(X(best), Z(best), c.x, c.z))) continue;
      taken.add(best);
      pos[best * 3] = c.x;
      pos[best * 3 + 1] = heightAt(c.x, c.z) - 0.02;
      pos[best * 3 + 2] = c.z;
    }
  }
  // under the house the triangles go down below the floor that stands over them, each with its own copy of its
  // corners: the ground is then cut straight down along the walls, instead of sloping from the garden to the pit
  // through them (mounds of earth inside the rooms of a level sunk in the ground)
  const sunk = []; // positions of the copies, after those of the grid
  const copies = new Map();
  const count = (nx + 1) * (nz + 1);
  const under = (v, floor) => {
    const id = `${v}:${floor}`;
    if (!copies.has(id)) {
      copies.set(id, count + sunk.length / 3);
      sunk.push(pos[v * 3], dugHeight(pos[v * 3], pos[v * 3 + 2], floor) - 0.02, pos[v * 3 + 2]);
    }
    return copies.get(id);
  };
  // (a cell is looked at when it reaches the box of the house)
  const near = (mx, mz) => !!house && mx >= house.box[0] - 2 * cell && mx <= house.box[2] + 2 * cell && mz >= house.box[1] - 2 * cell && mz <= house.box[3] + 2 * cell;
  // how well a triangle keeps to one side of the limits: how many of its sides, seen from a little inside it, stand
  // over the same floor as its middle
  const clean = (p, q, r) => {
    const mx = (X(p) + X(q) + X(r)) / 3;
    const mz = (Z(p) + Z(q) + Z(r)) / 3;
    const floor = house.floorAt(mx, mz);
    let n = 0;
    for (const [u, v] of [[p, q], [q, r], [r, p]]) {
      const ex = (X(u) + X(v)) / 2;
      const ez = (Z(u) + Z(v)) / 2;
      if (house.floorAt(ex + (mx - ex) * 0.1, ez + (mz - ez) * 0.1) === floor) n++;
    }
    return n;
  };
  const idx = [];
  const sides = new Map(); // sides of the triangles around the house, with the floor each triangle stands under
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * cell;
      const cz = z0 + (j + 0.5) * cell;
      if (pool && cx > pool.x0 && cx < pool.x1 && cz > pool.z0 && cz < pool.z1) continue; // pool cut-out
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + (nx + 1);
      const d = c + 1;
      // centre of the (snapped) cell
      const mx = (pos[a * 3] + pos[b * 3] + pos[c * 3] + pos[d * 3]) / 4;
      const mz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2] + pos[d * 3 + 2]) / 4;
      // inside a drawn pool or under a flight of steps: cut out
      if (holes.length && holes.some((g) => inPolygon(g.poly, mx, mz) && !inIsland(g, mx, mz))) continue;
      if (!near(mx, mz)) {
        idx.push(a, c, b, b, c, d); // counter-clockwise seen from +y
        continue;
      }
      // around the house: the diagonal that best keeps each triangle on one side of its limits
      const cut = clean(a, c, b) + clean(b, c, d) >= clean(a, c, d) + clean(a, d, b) ? [a, c, b, b, c, d] : [a, c, d, a, d, b];
      for (let k = 0; k < 6; k += 3) {
        const [p, q, r] = [cut[k], cut[k + 1], cut[k + 2]];
        const floor = house.floorAt((X(p) + X(q) + X(r)) / 3, (Z(p) + Z(q) + Z(r)) / 3);
        if (floor === null) idx.push(p, q, r);
        else idx.push(under(p, floor), under(q, floor), under(r, floor));
        for (const [u, v, w] of [[p, q, r], [q, r, p], [r, p, q]]) {
          const id = u < v ? u * count + v : v * count + u;
          if (!sides.has(id)) sides.set(id, []);
          sides.get(id).push({ u, v, w, floor });
        }
      }
    }
  }
  // the earth standing behind the walls: a face straight down wherever two triangles that share a side stand at
  // different levels (seen through a window of a basement, and where a level is hidden)
  for (const pair of sides.values()) {
    if (pair.length !== 2 || pair[0].floor === pair[1].floor) continue;
    const yOf = (v, floor) => dugHeight(X(v), Z(v), floor) - 0.02;
    const [lo, hi] = yOf(pair[0].u, pair[0].floor) + yOf(pair[0].v, pair[0].floor) <= yOf(pair[0].u, pair[1].floor) + yOf(pair[0].v, pair[1].floor) ? pair : [pair[1], pair[0]];
    const { u, v, w } = lo;
    if (yOf(u, hi.floor) - yOf(u, lo.floor) < 0.01 && yOf(v, hi.floor) - yOf(v, lo.floor) < 0.01) continue;
    // (turned toward the low side: the pit it stands around)
    const turned = -(Z(v) - Z(u)) * (X(w) - X(u)) + (X(v) - X(u)) * (Z(w) - Z(u)) >= 0;
    const [a, b] = turned ? [u, v] : [v, u];
    const base = count + sunk.length / 3;
    sunk.push(X(a), yOf(a, lo.floor), Z(a), X(b), yOf(b, lo.floor), Z(b), X(b), yOf(b, hi.floor), Z(b), X(a), yOf(a, hi.floor), Z(a));
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  const all = new Float32Array(pos.length + sunk.length);
  all.set(pos);
  all.set(sunk, pos.length);
  geo.setAttribute('position', new THREE.BufferAttribute(all, 3));
  geo.setIndex(idx);
  // aerial photo / map draped on the ground: each vertex -> grid -> lon/lat -> Web Mercator -> texture
  const photo = cfg.ortho && cfg.ortho.texture ? cfg.ortho : null;
  if (photo) {
    const [bx0, by0, bx1, by1] = photo.bbox;
    const uv = new Float32Array((all.length / 3) * 2);
    for (let k = 0; k < all.length / 3; k++) {
      const [gx, gz] = toGrid(all[k * 3], all[k * 3 + 2]);
      const [lon, lat] = gridToLonLat(gx - t.center[0], gz - t.center[1], photo.lat, photo.lon, photo.north || 0);
      const [mx, my] = mercator(lon, lat);
      uv[k * 2] = (mx - bx0) / (bx1 - bx0);
      uv[k * 2 + 1] = (my - by0) / (by1 - by0);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  geo.computeVertexNormals();
  // slope shading: banks get darker and earthier so the relief reads like a hillshade
  const nrm = geo.getAttribute('normal');
  const col = new Float32Array(nrm.count * 3);
  for (let k = 0; k < nrm.count; k++) {
    const steep = Math.min(Math.max((1 - nrm.getY(k)) * 4, 0), 1);
    col[k * 3] = 1 - 0.28 * steep;
    col[k * 3 + 1] = 1 - 0.42 * steep;
    col[k * 3 + 2] = 1 - 0.55 * steep;
  }
  // a sea: the beach around the waterline (the aerial photo, when there is one, already shows it)
  const seaY = cfg.sea ? cfg.sea.level - zRef + base : null;
  // (the material is then white and the grass green goes into the vertex colours, so that the sand is not turned green)
  const seaTint = !!cfg.sea && !photo;
  if (seaTint) {
    for (let k = 0; k < col.length; k += 3) {
      col[k] *= 0.145; // the grass #6aa84f, in linear colour
      col[k + 1] *= 0.4;
      col[k + 2] *= 0.076;
    }
    tintBeach(geo.getAttribute('position').array, nrm.array, col, seaY, cfg.sea.beach);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

  // skirt so the slab edge does not look paper-thin
  const skirt = [];
  const sk = (ax, az, bx, bz) => {
    const ya = meshHeight(ax, az) - 0.02;
    const yb = meshHeight(bx, bz) - 0.02;
    skirt.push(ax, ya, az, bx, yb, bz, ax, ya - 4, az, bx, yb, bz, bx, yb - 4, bz, ax, ya - 4, az);
  };
  const xe = x0 + nx * cell;
  const ze = z0 + nz * cell;
  for (let i = 0; i < nx; i++) {
    sk(x0 + i * cell, z0, x0 + (i + 1) * cell, z0);
    sk(x0 + (i + 1) * cell, ze, x0 + i * cell, ze);
  }
  for (let j = 0; j < nz; j++) {
    sk(x0, z0 + (j + 1) * cell, x0, z0 + j * cell);
    sk(xe, z0 + j * cell, xe, z0 + (j + 1) * cell);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
  sg.computeVertexNormals();

  // DSM overlay: smooth orange surface where the DSM is > 2.5 m above the ground (buildings, tall trees)
  let mns = null;
  if (t.s && cfg.showMns !== false) {
    const mc = 1;
    const mw = Math.floor((nx * cell) / mc);
    const mh = Math.floor((nz * cell) / mc);
    const ex = t.center[0];
    const ez = t.center[1];
    const mp = new Float32Array((mw + 1) * (mh + 1) * 3);
    const ok = new Uint8Array((mw + 1) * (mh + 1));
    for (let j = 0; j <= mh; j++) {
      for (let i = 0; i <= mw; i++) {
        const x = x0 + i * mc;
        const z = z0 + j * mc;
        const [gx, gz] = toGrid(x, z);
        const gh = gridHeight(t, gx, gz) - zRef + base;
        const sh = gridHeight(t, gx, gz, t.s) - zRef + base;
        const k = j * (mw + 1) + i;
        mp[k * 3] = x;
        mp[k * 3 + 1] = sh;
        mp[k * 3 + 2] = z;
        ok[k] = sh - gh >= 2.5 && Math.hypot(x - ex, z - ez) <= 45 ? 1 : 0;
      }
    }
    const mi = [];
    for (let j = 0; j < mh; j++) {
      for (let i = 0; i < mw; i++) {
        const a = j * (mw + 1) + i;
        const b2 = a + 1;
        const c = a + (mw + 1);
        const d = c + 1;
        if (ok[a] && ok[b2] && ok[c] && ok[d]) mi.push(a, c, b2, b2, c, d);
      }
    }
    if (mi.length) {
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
      mg.setIndex(mi);
      mg.computeVertexNormals();
      mns = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: '#ff8a00', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
      mns.renderOrder = 4;
      mns.name = 'mns';
    }
  }

  // Vector overlay: BD TOPO buildings (red), roads (grey), cadastral parcels (yellow)
  const roads = t.roads && cfg.showRoads !== false ? buildRoads(t.roads, gridToPlan(t, cfg), heightAt, { x0, z0, x1: xe, z1: ze }) : null;
  let vec = null;
  if ((t.buildings || t.roads || t.parcels) && cfg.showVec !== false) {
    vec = new THREE.Group();
    vec.name = 'vectors';
    const g2p = gridToPlan(t, cfg);
    const P = (pt) => g2p(pt[0], pt[1]);
    const lineMat = (c) => new THREE.LineBasicMaterial({ color: c });
    const lift = (x, z, dy) => heightAt(x, z) + dy;
    const outline = (poly, color, dy, closed) => {
      const pts = poly.map(P).map(([x, z]) => new THREE.Vector3(x, lift(x, z, dy), z));
      const l = closed ? new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat(color)) : new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(color));
      l.renderOrder = 5;
      vec.add(l);
    };
    for (const p of t.parcels || []) outline(p.poly, '#ffe14d', 0.2, true);
    const bpos = [];
    const bidx = [];
    for (const b of t.buildings || []) {
      outline(b.poly, '#ff4d4d', 0.3, true);
      const pl = b.poly.map(P);
      if (pl.length > 3 && pl[0][0] === pl[pl.length - 1][0] && pl[0][1] === pl[pl.length - 1][1]) pl.pop();
      const tris = THREE.ShapeUtils.triangulateShape(pl.map(([x, z]) => new THREE.Vector2(x, z)), []);
      const base = bpos.length / 3;
      const cy = lift(pl[0][0], pl[0][1], 0.25);
      for (const [x, z] of pl) bpos.push(x, cy, z);
      for (const [a, b2, c] of tris) bidx.push(base + a, base + b2, base + c);
    }
    if (bidx.length) {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3));
      bg.setIndex(bidx);
      const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      bm.renderOrder = 4;
      vec.add(bm);
    }
    const rpos = [];
    const ridx = [];
    for (const r of roads ? [] : t.roads || []) {
      const pl = r.pts.map(P);
      const hw = (r.w || 4) / 2;
      for (let i = 0; i < pl.length - 1; i++) {
        const [ax, az] = pl[i];
        const [bx, bz] = pl[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.01) continue;
        const nx = (-(bz - az) / L) * hw;
        const nz = ((bx - ax) / L) * hw;
        const k = rpos.length / 3;
        const ya = lift(ax, az, 0.08);
        const yb = lift(bx, bz, 0.08);
        rpos.push(ax + nx, ya, az + nz, ax - nx, ya, az - nz, bx - nx, yb, bz - nz, bx + nx, yb, bz + nz);
        ridx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    if (ridx.length) {
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3));
      rg.setIndex(ridx);
      const rm = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#8a8f98', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      rm.renderOrder = 3;
      vec.add(rm);
    }
  }

  const material = new THREE.MeshStandardMaterial({
    color: photo || seaTint ? '#ffffff' : '#6aa84f',
    roughness: 1,
    side: THREE.DoubleSide,
    vertexColors: !photo, // the photo has its own shading
    map: photo ? photo.texture : null,
  });
  const group = new THREE.Group();
  group.name = 'terrain';
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  const skirtMesh = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#4a3b2a', roughness: 1, side: THREE.DoubleSide }));
  group.add(mesh, skirtMesh);
  if (mns) group.add(mns);
  if (vec) group.add(vec);
  if (roads) group.add(roads);

  // masonry of the retaining walls: faced as the catalog says, from under the foot up to the top (walls.js)
  // a wall is cut where a flight of steps goes through it or ends on it: over all the flight takes up
  const masonry = eops ? buildWalls(eops.walls, flightOutlines(stairs, stairsToPlan, rounded, flightReach)) : null;
  if (masonry) group.add(masonry);

  // Vertical profile between two plan points: original ground, corrected ground and DSM (when available)
  const profile = (ax, az, bx, bz, n = 120) => {
    const out = { d: [], ground0: [], ground: [], surf: t.s ? [] : null };
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n;
      const z = az + ((bz - az) * i) / n;
      out.d.push((Math.hypot(bx - ax, bz - az) * i) / n);
      out.ground0.push(raw0(x, z));
      out.ground.push(raw(x, z));
      if (t.s) out.surf.push(surf(x, z));
    }
    return out;
  };
  // (wallAt: where a move on the ground first meets a retaining wall, for what is laid on it)
  return { group, material, heightAt, wallAt: eops ? eops.meet : null, digs, pad, profile, ground: mesh, hasMns: !!mns, hasVec: !!vec, photo: !!photo, seaY, seaTint, hasRoads: !!roads, roadMaterial: roads ? roads.material : null, extent: { x0, z0, x1: xe, z1: ze }, zRef };
}

/**
 * Register the plan on the DSM: search rotation + shift that maximize the overlap (IoU) between the
 * plan footprint (rooms of every level) and the "above ground" mask of the DSM, then estimate the
 * vertical base from the median DSM height over the footprint versus the top of the plan walls.
 */
/**
 * Tall vegetation from the DSM: local maxima of (surface - ground) above 2.5 m that are not on a
 * building. Returns vegetation placements (plan coordinates) with a scale relative to the species height.
 */
export function treesFromDsm(t, cfg, sd, isRemoved = null) {
  if (!t.s) return [];
  const g2p = gridToPlan(t, cfg);
  const bpolys = (t.buildings || []).map((b) => b.poly);
  const rooms = sd.levels.flatMap((l) => l.rooms.map((r) => r.poly));
  const H = (i, j) => t.s[j * t.nx + i] - t.z[j * t.nx + i];
  const rad = Math.max(2, Math.round(2.5 / t.step)); // a tree crown is ~5 m wide
  const found = [];
  for (let j = 1; j < t.nz - 1; j++) {
    for (let i = 1; i < t.nx - 1; i++) {
      const h = H(i, j);
      if (h < 2.5 || h > 30) continue;
      let peak = true;
      for (let dj = -rad; dj <= rad && peak; dj++) {
        for (let di = -rad; di <= rad; di++) {
          if ((di || dj) && H(Math.min(Math.max(i + di, 0), t.nx - 1), Math.min(Math.max(j + dj, 0), t.nz - 1)) >= h + (di < 0 || dj < 0 ? 0 : 1e-6)) peak = false;
        }
      }
      if (!peak) continue;
      const gx = t.origin[0] + i * t.step;
      const gz = t.origin[1] + j * t.step;
      if (bpolys.some((p) => pointInPolygon([gx, gz], p))) continue;
      if (isRemoved && isRemoved(gx, gz)) continue; // deleted by hand in the tree editor
      const [x, z] = g2p(gx, gz);
      if (rooms.some((p) => pointInPolygon([x, z], p))) continue;
      found.push({ x, z, h, gx, gz });
    }
  }
  found.sort((a, b) => b.h - a.h);
  return found.slice(0, 500).map(({ x, z, h, gx, gz }) => {
    const species = h < 4.5 ? 'olive' : 'oak';
    return { species, at: [x, z], scale: h / SPECIES[species].height, _src: { kind: 'dsm', gx, gz } };
  });
}

export function autoCalibrate(t, sd) {
  const hasB = !!(t.buildings && t.buildings.length);
  if (!t.s && !hasB) throw new Error('Ce terrain ne contient ni MNS ni bâtiments : relancer fetch_terrain.py avec --mns et/ou --vectors');
  const polys = sd.levels.flatMap((l) => l.rooms.map((r) => r.poly));
  if (!polys.length) throw new Error('Aucune pièce dans le plan : rien à caler');
  const xs = polys.flat().map((p) => p[0]);
  const zs = polys.flat().map((p) => p[1]);
  const cells = [];
  for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x += 1) {
    for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z += 1) if (polys.some((p) => pointInPolygon([x, z], p))) cells.push([x, z]);
  }
  const mask = new Uint8Array(t.z.length);
  let maskCount = 0;
  const bpolys = hasB ? t.buildings.map((b) => b.poly) : [];
  for (let j = 0; j < t.nz; j++) {
    for (let i = 0; i < t.nx; i++) {
      const x = t.origin[0] + i * t.step;
      const z = t.origin[1] + j * t.step;
      if (Math.hypot(x - t.center[0], z - t.center[1]) > 30) continue;
      const on = hasB ? bpolys.some((p) => pointInPolygon([x, z], p)) : t.s[j * t.nx + i] - t.z[j * t.nx + i] > 2.5;
      if (on) {
        mask[j * t.nx + i] = 1;
        maskCount++;
      }
    }
  }
  const maskArea = maskCount * t.step * t.step; // plan cells are 1 m x 1 m
  if (!maskCount) throw new Error('Aucun bâti détecté autour de la maison');
  const score = (rot, dx, dz) => {
    const f = planToGrid(t, { rot, dx, dz });
    let hit = 0;
    for (const [x, z] of cells) {
      const [gx, gz] = f(x, z);
      const i = Math.round((gx - t.origin[0]) / t.step);
      const j = Math.round((gz - t.origin[1]) / t.step);
      if (i >= 0 && j >= 0 && i < t.nx && j < t.nz && mask[j * t.nx + i]) hit++;
    }
    return hit / (cells.length + maskArea - hit);
  };
  let best = { rot: 0, dx: 0, dz: 0, v: -1 };
  // 3 stages around the current best: the plan may be rotated by any angle (compass often left at 0)
  const scan = (rc, rr, rs, xc, zc, dr, ds) => {
    for (let rot = rc - rr; rot <= rc + rr + 1e-9; rot += rs) {
      for (let dx = xc - dr; dx <= xc + dr + 1e-9; dx += ds) {
        for (let dz = zc - dr; dz <= zc + dr + 1e-9; dz += ds) {
          const v = score(rot, dx, dz);
          if (v > best.v) best = { rot, dx, dz, v };
        }
      }
    }
  };
  scan(0, 180, 3, 0, 0, 14, 2);
  scan(best.rot, 4, 1, best.dx, best.dz, 3, 1);
  scan(best.rot, 1, 0.25, best.dx, best.dz, 1, 0.25);
  const out = { rot: Math.round(best.rot * 100) / 100, dx: Math.round(best.dx * 100) / 100, dz: Math.round(best.dz * 100) / 100, iou: best.v, source: hasB ? 'bâtiments BD TOPO' : 'MNS' };
  if (t.s) {
    // vertical: median DSM over the footprint vs the highest wall top of the plan (eaves)
    const f = planToGrid(t, best);
    const zRef = gridHeight(t, t.center[0], t.center[1]);
    const hs = cells.map(([x, z]) => {
      const [gx, gz] = f(x, z);
      return gridHeight(t, gx, gz, t.s) - zRef;
    }).sort((a, b) => a - b);
    const med = hs[Math.floor(hs.length / 2)];
    const top = Math.max(...sd.levels.map((l) => l.elevation + Math.max(0, ...l.walls.map((w) => w.height))));
    out.base = Math.round((top - med) * 100) / 100;
  }
  return out;
}
