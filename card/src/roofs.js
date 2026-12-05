// Roofs read from the surface model (LiDAR).
//
// A plan gives the walls of a house, seldom its roof: a hipped roof with a few slopes is long to draw. Where the
// terrain comes with a surface model (the top of what stands on the ground, roofs included, every half metre or so),
// the roof is read from it, over an outline drawn in the editor:
//   - roofPlanes() finds the slopes: groups of cells of the model that lie on one plane, grown from the flattest
//     spots, then the way each pair of neighbouring slopes meets;
//   - roofSurface() gives the roof at any point: the plane of the slope standing there. Between two slopes the
//     limit is the line where their planes cross: a ridge or a hip where the roof is the lower of the two, a valley
//     where it is the higher one;
//   - roofMesh() lays triangles over the outline, cut along its sides and along those lines, and finds its edges;
//   - buildRoofs() makes the meshes of the view, the edges closed down to the top of the walls.
// Everything is worked out in the frame of the terrain grid (x east, z south, altitudes), then set on the plan.
//
// Not every roof can be read: a shed under the trees, a pool house too small for the model, a house built since
// the survey, a terrain without a surface model. Such a roof is drawn instead (drawnRoof): a shape — flat, one
// slope, two, four — laid over its outline and stood on the walls of the plan under it. It makes the same model
// as a roof that was read, and goes through the same mesh and the same sides.
import * as THREE from 'three';
import { inPolygon } from './pools.js';

/** Bounds of the height correction of a roof (m). */
export const ROOF_DY = [-3, 3];
const NOT_ROOF = 1.5; // the surface model this close to the ground is not a roof (m)
const FASCIA = 0.12; // height of the edge of a roof (m)
const REACH = 2; // cells looked at around a point to tell which slopes stand there
const PARALLEL = 0.02; // two planes whose slopes differ by less than this do not cross in a line worth following
const DEPTH = 3; // slopes told apart inside one cell of the mesh
const WELD = 0.25; // triangles this close in height at one place are joined (m)
const STEEP = 2.2; // a plane steeper than this (65 degrees) is a wall or the edge of a roof, not a slope
const UNDER = 3; // cells a roof is carried past what was read of it: enough to reach its eaves and pass under the one above
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const UPSTAND = 0.25; // a wall is carried up to the roof in steps of this length (m)
const OVER_WALL = 1; // past this the edge of the roof is no longer the eaves over a wall but stands over nothing (m)
const SKIRT = 4; // how far down a side of the roof is closed at most, when the wall it reaches is far below (m)
const STRAIGHT = 0.6; // a turn of the limit between two roofs shallower than this is the grid of the model, not the roof (m)
const SLIVER = 0.05; // the limit is set out by this much, so that two roofs read side by side meet without a slit (m)
const OWN_STEP = 0.1; // the outline of one roof of a group is read on a grid of this (m)
const OWN_STRAIGHT = 0.15; // and straightened at this (m)
const SQUARE_MAX = 20; // a side this far from the square of the roof at most is turned onto it (degrees)
const PIECE_MIN = 3; // a piece of a roof smaller than this comes from the grid, not from the house (m2)
const COVERED = 0.5; // this much of a roof of the plan under the roofs read from the terrain, and it is left out
const REACH_UP = 1.5; // when the roof comes this close to its top somewhere (m)...
const LEVEL = 0.05; // ...or when it goes on from such a wall, their tops no further apart than this (m)

/** The shapes a roof can be drawn in when it is not read from the surface model ('' in the edits: read). */
export const ROOF_SHAPES = ['flat', 'mono', 'gable', 'hip'];
/** Bounds of the slope of a drawn roof (degrees), and the slope each shape is given at first. */
export const ROOF_PITCH = [0, 60];
export const SHAPE_PITCH = { flat: 0, mono: 12, gable: 30, hip: 25 };
/** How high the eaves of a drawn roof stand over the ground when no wall of the plan carries it (m). */
export const ROOF_H = [0.5, 12];
export const ROOF_H_DEFAULT = 2.3;
const CARRIED = 0.75; // a wall this close to the outline of a drawn roof, or inside it, carries it (m)

/**
 * A roof of the edits, defaults filled in: { id, pts, frame, dy, c, name, hidden, shape, pitch, turn, h }.
 * `shape` '' is a roof read from the surface model; else it is drawn: `pitch` its slope (null: the usual one of
 * its shape), `turn` the quarter turns given to its slope or its ridge, `h` the height of its eaves over the
 * ground when no wall carries it (null: the usual one).
 */
export function normalizeRoof(r) {
  const o = r && typeof r === 'object' ? r : {};
  const dy = Number.isFinite(o.dy) ? Math.min(ROOF_DY[1], Math.max(ROOF_DY[0], o.dy)) : 0;
  return {
    ...o,
    id: o.id || '',
    pts: Array.isArray(o.pts) ? o.pts.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) : [],
    frame: o.frame === 'plan' ? 'plan' : 'grid',
    // the point this roof stands at, when several were read in the same outline (a storey over a wing)
    at: Array.isArray(o.at) && o.at.length === 2 && o.at.every((v) => Number.isFinite(v)) ? [o.at[0], o.at[1]] : null,
    dy,
    c: typeof o.c === 'string' && /^#[0-9a-f]{6}$/i.test(o.c) ? o.c : '',
    // sides left open where no wall of the plan stands under them: a carport, the front of a porch
    open: !!o.open,
    shape: ROOF_SHAPES.includes(o.shape) ? o.shape : '',
    pitch: Number.isFinite(o.pitch) ? Math.min(ROOF_PITCH[1], Math.max(ROOF_PITCH[0], o.pitch)) : null,
    turn: Number.isFinite(o.turn) ? ((Math.round(o.turn) % 4) + 4) % 4 : 0,
    h: Number.isFinite(o.h) ? Math.min(ROOF_H[1], Math.max(ROOF_H[0], o.h)) : null,
    name: typeof o.name === 'string' ? o.name : '',
    hidden: !!o.hidden,
  };
}

/**
 * Outline of the building of the map (terrain.buildings, grid frame) standing at a grid point: the one that holds it,
 * else the nearest one within 15 m. Null without one. The outline is given open (no point twice).
 */
export function buildingOutline(t, gx, gz) {
  const list = ((t && t.buildings) || []).filter((b) => b && Array.isArray(b.poly) && b.poly.length >= 3);
  let best = list.find((b) => inPolygon(b.poly, gx, gz)) || null;
  let bd = 15;
  if (!best) {
    for (const b of list) {
      const d = Math.hypot(
        b.poly.reduce((s, p) => s + p[0], 0) / b.poly.length - gx,
        b.poly.reduce((s, p) => s + p[1], 0) / b.poly.length - gz,
      );
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
  }
  if (!best) return null;
  const pts = best.poly.map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
  const [a, b] = [pts[0], pts[pts.length - 1]];
  if (pts.length > 3 && a[0] === b[0] && a[1] === b[1]) pts.pop();
  return pts;
}

/**
 * Where a roof stands, from the surface model: (gx, gz) (grid frame) -> its altitude, null where the surface is the
 * ground or nearly so, or out of the model.
 */
export function roofAltitude(t) {
  if (!t || !Array.isArray(t.s)) return () => null;
  return (gx, gz) => {
    const i = Math.round((gx - t.origin[0]) / t.step);
    const j = Math.round((gz - t.origin[1]) / t.step);
    if (i < 0 || j < 0 || i >= t.nx || j >= t.nz) return null;
    const k = j * t.nx + i;
    return Number.isFinite(t.s[k]) && t.s[k] - t.z[k] >= NOT_ROOF ? t.s[k] : null;
  };
}

/** Plane z = a x + b y + c through points given as sums ([n, x, y, z, xx, xy, yy, xz, yz]); null when they are in line. */
function solvePlane(s) {
  const [n, x, y, z, xx, xy, yy, xz, yz] = s;
  const d = xx * (yy * n - y * y) - xy * (xy * n - y * x) + x * (xy * y - yy * x);
  if (Math.abs(d) < 1e-9) return null;
  const a = (xz * (yy * n - y * y) - xy * (yz * n - y * z) + x * (yz * y - yy * z)) / d;
  const b = (xx * (yz * n - y * z) - xz * (xy * n - y * x) + x * (xy * z - yz * x)) / d;
  const c = (xx * (yy * z - yz * y) - xy * (xy * z - yz * x) + xz * (xy * y - yy * x)) / d;
  return [a, b, c];
}
const addTo = (s, x, y, z) => {
  s[0]++;
  s[1] += x;
  s[2] += y;
  s[3] += z;
  s[4] += x * x;
  s[5] += x * y;
  s[6] += y * y;
  s[7] += x * z;
  s[8] += y * z;
};
const sums = () => [0, 0, 0, 0, 0, 0, 0, 0, 0];

/**
 * Which of the slopes standing around a point is the roof there. `around`: their numbers (the one of the nearest cell,
 * `first`, among them), `z(k)`: the height of the plane of slope k at the point, `rel`: how two slopes meet.
 * A roof is made of bodies that bulge (their slopes meet in ridges and hips: the body is the lowest of its planes),
 * and where two bodies cross in a valley the roof is the higher one. So: down from the first slope to the lowest of
 * those it meets in a ridge, then up to a slope that crosses it in a valley and stands higher, when that one is
 * itself the lowest of its own body. Slopes that do not meet in a line are left out of it.
 */
function choose(around, first, z, rel) {
  if (around.length < 2) return first;
  const lower = (k) => around.find((l) => rel(k, l) === 'min' && z(l) < z(k) - 1e-9);
  let k = first;
  for (let l = lower(k); l !== undefined; l = lower(k)) k = l;
  for (let pass = 0; pass < 2; pass++) {
    for (const l of around) if (rel(k, l) === 'max' && z(l) > z(k) + 1e-9 && lower(l) === undefined) k = l;
  }
  return k;
}

/**
 * The slopes of the roof standing in an outline (grid frame) of a terrain with a surface model `t.s`.
 * Returns null without a surface model or without a roof there, else
 * { planes: [{ a, b, c, cells, slope (degrees), rms }], rel(k, l): 'min'|'max'|'step', win: { i0, j0, w, h, near } }
 * where a plane gives the altitude a * x + b * z + c at a grid point counted from the corner of the window (metres),
 * and `near` the plane of the nearest cell that lies on one, for every cell of the window.
 */
export function roofPlanes(t, poly, { at = null } = {}) {
  if (!t || !Array.isArray(t.s) || !Array.isArray(poly) || poly.length < 3) return null;
  const step = t.step;
  const [ox, oz] = t.origin;
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const i0 = Math.max(0, Math.floor((Math.min(...xs) - ox) / step) - REACH);
  const j0 = Math.max(0, Math.floor((Math.min(...zs) - oz) / step) - REACH);
  const i1 = Math.min(t.nx - 1, Math.ceil((Math.max(...xs) - ox) / step) + REACH);
  const j1 = Math.min(t.nz - 1, Math.ceil((Math.max(...zs) - oz) / step) + REACH);
  const w = i1 - i0 + 1;
  const h = j1 - j0 + 1;
  if (w < 3 || h < 3) return null;
  const S = (i, j) => t.s[(j0 + j) * t.nx + i0 + i];
  // the cells of the roof: in the outline, and well above the ground
  const zone = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = (j0 + j) * t.nx + i0 + i;
      if (!inPolygon(poly, ox + (i0 + i) * step, oz + (j0 + j) * step)) continue;
      if (Number.isFinite(t.s[k]) && t.s[k] - t.z[k] >= NOT_ROOF) zone[j * w + i] = 1;
    }
  }
  const seedTol = 0.05 + 0.06 * step; // how flat a spot must be to start a slope
  const tol = 0.08 + 0.2 * step; // how far a cell may stand from the plane of its slope
  const least = Math.max(6, Math.round(2.5 / (step * step))); // cells of the smallest slope kept (2.5 m2)
  const along = Math.max(2, Math.round(2 / step)); // cells two slopes share, on each side, when they meet in a line
  const X = (i) => i * step;
  const planeAt = (p, i, j) => p[0] * X(i) + p[1] * X(j) + p[2];
  // how flat the roof is around each cell: the worst distance to the plane through its 3 x 3 neighbours
  const seeds = [];
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      if (!zone[j * w + i]) continue;
      const s = sums();
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) if (zone[(j + b) * w + i + a]) addTo(s, X(i + a), X(j + b), S(i + a, j + b));
      // (seven cells at least: six may be two rows on the very edge of a roof, which any plane goes through)
      if (s[0] < 7) continue;
      const p = solvePlane(s);
      if (!p || Math.hypot(p[0], p[1]) > STEEP) continue;
      let worst = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++)
          if (zone[(j + b) * w + i + a]) worst = Math.max(worst, Math.abs(planeAt(p, i + a, j + b) - S(i + a, j + b)));
      if (worst <= seedTol) seeds.push([worst, i, j, p]);
    }
  }
  seeds.sort((a, b) => a[0] - b[0]);
  const label = new Int16Array(w * h).fill(-1);
  let planes = [];
  const refit = (cells) => {
    const s = sums();
    for (const k of cells) addTo(s, X(k % w), X(Math.floor(k / w)), S(k % w, Math.floor(k / w)));
    return solvePlane(s);
  };
  for (const [, si, sj, sp] of seeds) {
    if (label[sj * w + si] >= 0) continue;
    const id = planes.length;
    let p = sp;
    const cells = [sj * w + si];
    label[sj * w + si] = id;
    let front = [sj * w + si];
    let fitted = 1;
    while (front.length) {
      const next = [];
      for (const k of front) {
        const i = k % w;
        const j = Math.floor(k / w);
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const u = i + a;
          const v = j + b;
          if (u < 0 || v < 0 || u >= w || v >= h) continue;
          const n = v * w + u;
          if (!zone[n] || label[n] >= 0 || Math.abs(planeAt(p, u, v) - S(u, v)) > tol) continue;
          label[n] = id;
          cells.push(n);
          next.push(n);
        }
      }
      front = next;
      // the plane is worked out again as the slope grows by half
      if (cells.length >= 6 && cells.length >= fitted * 1.5) {
        p = refit(cells) || p;
        fitted = cells.length;
      }
    }
    if (cells.length < least) {
      for (const k of cells) label[k] = -1;
      continue;
    }
    planes.push({ p: refit(cells) || p, cells });
  }
  if (!planes.length) return null;
  // cells left over (edges, a chimney): to the neighbouring slope whose plane they are closest to, when close enough
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        if (!zone[k] || label[k] >= 0) continue;
        let best = -1;
        let bd = 2 * tol;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const u = i + a;
          const v = j + b;
          if (u < 0 || v < 0 || u >= w || v >= h || label[v * w + u] < 0) continue;
          const d = Math.abs(planeAt(planes[label[v * w + u]].p, i, j) - S(i, j));
          if (d < bd) {
            bd = d;
            best = label[v * w + u];
          }
        }
        if (best >= 0) {
          label[k] = best;
          planes[best].cells.push(k);
        }
      }
    }
  }
  // two slopes on the same plane are one, side by side or not (a slope that another roof crosses is in two parts)
  const apart = (A, B) => {
    let d = 0;
    for (const k of A.cells) d += Math.abs(planeAt(A.p, k % w, Math.floor(k / w)) - planeAt(B.p, k % w, Math.floor(k / w)));
    for (const k of B.cells) d += Math.abs(planeAt(A.p, k % w, Math.floor(k / w)) - planeAt(B.p, k % w, Math.floor(k / w)));
    return d / (A.cells.length + B.cells.length);
  };
  for (let merged = true; merged;) {
    merged = false;
    for (let a = 0; a < planes.length && !merged; a++) {
      for (let b = a + 1; b < planes.length && !merged; b++) {
        const A = planes[a];
        const B = planes[b];
        if (Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) > 0.06 || apart(A, B) > tol / 2) continue;
        A.cells.push(...B.cells);
        A.p = refit(A.cells) || A.p;
        planes.splice(b, 1);
        merged = true;
      }
    }
  }
  const ctx = { w, h, step, zone, S, tol, along, x0: ox + i0 * step, z0: oz + j0 * step };
  const model = finishModel(ctx, planes, null);
  if (!Array.isArray(at)) return model;
  // one roof only is wanted: the group of slopes standing at that point. The ones standing lower hold it back where
  // they are, the ones standing higher do not — a roof goes on under the eaves of the one above it.
  const groups = roofGroups(model);
  if (groups.length < 2) return model;
  const g = groups.reduce((a, b) => (Math.hypot(b.at[0] - at[0], b.at[1] - at[1]) < Math.hypot(a.at[0] - at[0], a.at[1] - at[1]) ? b : a));
  const keep = new Set(g.planes);
  // each roof takes the cells it was read on and those nearer to it than to any other roof, so that together they
  // cover the whole outline without ever overlapping, and it is carried a little way under the one standing over it
  const owner = new Int16Array(w * h).fill(-1);
  let front = [];
  groups.forEach((o, id) => {
    for (const k of o.planes)
      for (const c of planes[k].cells)
        if (owner[c] < 0) {
          owner[c] = id;
          front.push(c);
        }
  });
  while (front.length) {
    const next = [];
    for (const k of front) {
      const i = k % w;
      const j = (k - i) / w;
      for (const [a2, b2] of NEIGHBOURS) {
        const u = i + a2;
        const v = j + b2;
        const n = v * w + u;
        if (u < 0 || v < 0 || u >= w || v >= h || owner[n] >= 0) continue;
        owner[n] = owner[k];
        next.push(n);
      }
    }
    front = next;
  }
  const me = groups.indexOf(g);
  const blocked = Uint8Array.from(owner, (o) => (o === me ? 0 : 1));
  // the band slipped under the eaves of the roofs standing higher
  front = [];
  for (let k = 0; k < w * h; k++) if (!blocked[k]) front.push(k);
  for (let d = 0; d < UNDER && front.length; d++) {
    const next = [];
    for (const k of front) {
      const i = k % w;
      const j = (k - i) / w;
      for (const [a2, b2] of NEIGHBOURS) {
        const u = i + a2;
        const v = j + b2;
        const n = v * w + u;
        if (u < 0 || v < 0 || u >= w || v >= h || !blocked[n]) continue;
        if (owner[n] < 0 || groups[owner[n]].alt <= g.alt) continue;
        blocked[n] = 0;
        next.push(n);
      }
    }
    front = next;
  }
  return finishModel(
    ctx,
    planes.filter((_, k) => keep.has(k)),
    blocked,
    true,
  );
}

/** The points of a line that matter, those further than `tol` from the line through their neighbours (Douglas-Peucker). */
function straighten(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const walk = (lo, hi) => {
    const [ax, az] = pts[lo];
    const [bx, bz] = pts[hi];
    const dx = bx - ax;
    const dz = bz - az;
    const L = Math.hypot(dx, dz);
    let at = -1;
    let far = tol;
    for (let k = lo + 1; k < hi; k++) {
      const [x, z] = pts[k];
      const d = L ? Math.abs(dx * (z - az) - dz * (x - ax)) / L : Math.hypot(x - ax, z - az);
      if (d > far) {
        far = d;
        at = k;
      }
    }
    if (at < 0) return;
    keep[at] = 1;
    walk(lo, at);
    walk(at, hi);
  };
  walk(0, pts.length - 1);
  return pts.filter((_, k) => keep[k]);
}

/**
 * The limit of the cells a mask holds, as rings of the grid frame, each straightened at `tol`: a roof read cell by
 * cell comes out with a limit in steps of the grid — battlements along the edge of the mesh — where the roof itself
 * has a straight line, a gable or a hip. Every ring turns the same way, the mask on the left of each of its sides.
 */
function maskRings(stands, w, h, step, x0, z0, tol) {
  const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && stands(i, j);
  const P = (i, j) => [x0 + (i - 0.5) * step, z0 + (j - 0.5) * step];
  const key = (p) => `${Math.round(p[0] * 1e3)}:${Math.round(p[1] * 1e3)}`;
  const from = new Map(); // where a side of the limit starts -> where it ends
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!on(i, j)) continue;
      // (its four sides, each kept when nothing of the roof stands on the other side of it)
      const sides = [
        [!on(i, j - 1), P(i, j), P(i + 1, j)],
        [!on(i + 1, j), P(i + 1, j), P(i + 1, j + 1)],
        [!on(i, j + 1), P(i + 1, j + 1), P(i, j + 1)],
        [!on(i - 1, j), P(i, j + 1), P(i, j)],
      ];
      for (const [out, a, b] of sides) if (out) from.set(key(a), [a, b]);
    }
  }
  const rings = [];
  while (from.size) {
    const start = from.keys().next().value;
    const ring = [];
    let at = start;
    while (from.has(at)) {
      const [a, b] = from.get(at);
      from.delete(at);
      ring.push(a);
      at = key(b);
    }
    if (ring.length < 4) continue;
    // (closed: the first point is put at the end so that the last side is straightened too, then dropped again)
    const line = straighten([...ring, ring[0]], tol);
    line.pop();
    if (line.length >= 3) rings.push(line);
  }
  return rings;
}

/** The limit of the cells a roof stands on, as straightened rings (see maskRings). */
const regionRings = (near, w, h, step, x0, z0) => maskRings((i, j) => near[j * w + i] >= 0, w, h, step, x0, z0, STRAIGHT);

/**
 * The model from the slopes that were grown: every cell of the window given the nearest slope, how the slopes meet,
 * and the limit between them drawn where their planes cross. `blocked` (one byte a cell) holds the roof back: the
 * cells of a roof standing lower, which this one must not cover.
 */
function finishModel(ctx, planes, blocked, noStep = false) {
  const { w, h, step, zone, S, tol, along, x0, z0 } = ctx;
  const X = (i) => i * step;
  const planeAt = (p, i, j) => p[0] * X(i) + p[1] * X(j) + p[2];
  planes.sort((a, b) => b.cells.length - a.cells.length);
  const label = new Int16Array(w * h).fill(-1);
  planes.forEach((pl, id) => pl.cells.forEach((k) => (label[k] = id)));
  // the slope of the nearest such cell, for every cell of the window: the roof goes on to the outline with the plane
  // of the slope standing next to it, whatever the model shows on its very edge
  const near = Int16Array.from(label);
  let front = [];
  for (let k = 0; k < w * h; k++) if (near[k] >= 0) front.push(k);
  while (front.length) {
    const next = [];
    for (const k of front) {
      const i = k % w;
      const j = Math.floor(k / w);
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const u = i + a;
          const v = j + b;
          if (u < 0 || v < 0 || u >= w || v >= h || near[v * w + u] >= 0) continue;
          if (blocked && blocked[v * w + u]) continue;
          near[v * w + u] = near[k];
          next.push(v * w + u);
        }
      }
    }
    front = next;
  }
  // how two neighbouring slopes meet: on the cells of each one that touch the other, is its plane under the other
  // (the roof is the lower of the two: a ridge, a hip) or over it (the higher one: a valley)? Else a step, with no
  // line to follow. Only the cells of the roof count, and only the ones side by side: a third slope standing between
  // two others says nothing of how those two meet.
  const diff = planes.map(() => planes.map(() => [0, 0]));
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const A = zone[j * w + i] ? near[j * w + i] : -1;
      if (A < 0) continue;
      const seen = new Set();
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const u = i + a;
          const v = j + b;
          if (u < 0 || v < 0 || u >= w || v >= h || !zone[v * w + u]) continue;
          const B = near[v * w + u];
          if (B >= 0 && B !== A) seen.add(B);
        }
      }
      for (const B of seen) {
        diff[A][B][0] += planeAt(planes[A].p, i, j) - planeAt(planes[B].p, i, j);
        diff[A][B][1]++;
      }
    }
  }
  const rel = (k, l) => {
    const r = relRead(k, l);
    return noStep && r === 'step' ? 'min' : r;
  };
  const relRead = (k, l) => {
    // (two slopes that only touch around a point, where others meet, do not meet in a line)
    if (k === l || !diff[k] || !diff[k][l] || Math.min(diff[k][l][1], diff[l][k][1]) < along) return 'step';
    if (Math.hypot(planes[k].p[0] - planes[l].p[0], planes[k].p[1] - planes[l].p[1]) < PARALLEL) return 'step';
    // each side has its say: the one that says it loudest is followed, unless the other one says the opposite as
    // clearly (one roof standing over another: a step). The cells right on the line have little to say either way.
    const dk = diff[k][l][0] / diff[k][l][1];
    const dl = diff[l][k][0] / diff[l][k][1];
    const [loud, faint] = Math.abs(dk) >= Math.abs(dl) ? [dk, dl] : [dl, dk];
    if (loud * faint < 0 && Math.abs(faint) >= tol) return 'step';
    return loud < 0 ? 'min' : loud > 0 ? 'max' : 'step';
  };
  // the limit between two slopes that meet in a line is that line: a cell goes to the slope the roof takes there among
  // those of its neighbours, as long as what was measured on that cell goes with it. Where two planes cross at a
  // small angle the line is a little away from where the slopes were grown.
  for (let pass = 0, moved = 1; moved && pass < 30; pass++) {
    moved = 0;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        if (near[k] < 0) continue;
        const around = [];
        for (let b = -1; b <= 1; b++) {
          for (let a = -1; a <= 1; a++) {
            const u = i + a;
            const v = j + b;
            if (u >= 0 && v >= 0 && u < w && v < h && near[v * w + u] >= 0 && !around.includes(near[v * w + u]))
              around.push(near[v * w + u]);
          }
        }
        const to = choose(around, near[k], (l) => planeAt(planes[l].p, i, j), rel);
        if (to === near[k]) continue;
        // (a measured cell stays with its slope when the plane of that slope goes better with what was measured)
        const was = zone[k] ? Math.abs(planeAt(planes[near[k]].p, i, j) - S(i, j)) : Infinity;
        if (was <= 2 * tol && Math.abs(planeAt(planes[to].p, i, j) - S(i, j)) > was + 0.03) continue;
        near[k] = to;
        moved++;
      }
    }
  }
  return {
    planes: planes.map(({ p, cells }) => {
      let e = 0;
      for (const k of cells) e += (planeAt(p, k % w, Math.floor(k / w)) - S(k % w, Math.floor(k / w))) ** 2;
      return {
        a: p[0],
        b: p[1],
        c: p[2],
        cells: cells.length,
        slope: (Math.atan(Math.hypot(p[0], p[1])) * 180) / Math.PI,
        rms: Math.sqrt(e / cells.length),
      };
    }),
    rel,
    // the roof stands on part of the window only when another one was read beside it: the mesh stops on this limit
    inside: blocked ? regionRings(near, w, h, step, x0, z0) : null,
    win: { x0, z0, step, w, h, near },
  };
}

/**
 * The roofs standing in one outline: slopes that meet in a ridge or a valley belong to the same roof, a step starts
 * another one — a storey over a wing, a carport against a gable. Each comes with what tells a roof of the house from
 * a tree or a shed: { planes (their places in the model), alt (the altitude it stands at, median of its cells), m2,
 * slope, rms }, highest first.
 */
export function roofGroups(model) {
  const { planes, rel, win } = model;
  const of = planes.map(() => -1);
  const groups = [];
  for (let a = 0; a < planes.length; a++) {
    if (of[a] >= 0) continue;
    const id = groups.length;
    const mine = [a];
    of[a] = id;
    for (let n = 0; n < mine.length; n++)
      for (let b = 0; b < planes.length; b++)
        if (of[b] < 0 && rel(mine[n], b) !== 'step') {
          of[b] = id;
          mine.push(b);
        }
    groups.push(mine);
  }
  const out = groups.map((mine, id) => {
    const alts = [];
    for (let j = 0; j < win.h; j++)
      for (let i = 0; i < win.w; i++) {
        const k = win.near[j * win.w + i];
        if (k < 0 || of[k] !== id) continue;
        const p = planes[k];
        alts.push(p.a * i * win.step + p.b * j * win.step + p.c);
      }
    alts.sort((x, y) => x - y);
    const cells = mine.reduce((n, k) => n + planes[k].cells, 0);
    return {
      planes: mine,
      at: hold(model, of, id),
      alt: alts.length ? alts[alts.length >> 1] : 0,
      m2: cells * win.step * win.step,
      slope: mine.reduce((v, k) => v + planes[k].slope * planes[k].cells, 0) / cells,
      rms: mine.reduce((v, k) => v + planes[k].rms * planes[k].cells, 0) / cells,
    };
  });
  return out.sort((a, b) => b.alt - a.alt);
}

/** A point standing on this group of slopes (grid frame): one of its own cells, the nearest its centre of mass. */
function hold(model, of, id) {
  const { win } = model;
  const mine = [];
  let sx = 0;
  let sz = 0;
  for (let j = 0; j < win.h; j++)
    for (let i = 0; i < win.w; i++) {
      const k = win.near[j * win.w + i];
      if (k < 0 || of[k] !== id) continue;
      mine.push([i, j]);
      sx += i;
      sz += j;
    }
  if (!mine.length) return [win.x0, win.z0];
  const cx = sx / mine.length;
  const cz = sz / mine.length;
  const [i, j] = mine.reduce((a, b) => (Math.hypot(b[0] - cx, b[1] - cz) < Math.hypot(a[0] - cx, a[1] - cz) ? b : a));
  return [Math.round((win.x0 + i * win.step) * 100) / 100, Math.round((win.z0 + j * win.step) * 100) / 100];
}

const PART_MIN = 4; // m2 of model a roof must cover to be worth reading
const PART_OVER = 5; // m a roof may stand over the largest one before it is taken for a tree over the house (m)
const PART_RMS = 0.25; // m: a plane fitted to foliage wanders far more than a roof
const PART_STEEP = 55; // degrees: steeper than any roof

/**
 * The roofs to read in one outline, as { alt, m2 }: the groups of slopes that are roofs of the building. What stands
 * well over the main roof (the crown of a tree), what no plane really fits (foliage), what is too small or too steep
 * is left out, and so is, when `over` is given (the walls of the plan, grid frame), whatever stands away from the
 * house — a carport the plan knows nothing about is not a roof of the house. Highest first.
 */
export function roofParts(model, { over = null, reach = 1.5 } = {}) {
  if (!model) return [];
  const { planes, win } = model;
  const groups = roofGroups(model).filter((g) => g.m2 >= PART_MIN && g.rms <= PART_RMS && g.slope <= PART_STEEP);
  if (!groups.length) return [];
  const main = groups.reduce((a, b) => (b.m2 > a.m2 ? b : a));
  // a roof of the house stands over the house: enough of what was read of it falls on the walls of the plan
  const touches = (g) => {
    if (!over || !over.length) return true;
    let on = 0;
    for (const k of g.planes)
      for (let j = 0; j < win.h; j++)
        for (let i = 0; i < win.w; i++) {
          if (win.near[j * win.w + i] !== k) continue;
          const x = win.x0 + i * win.step;
          const z = win.z0 + j * win.step;
          if (over.some((poly) => inPolygon(poly, x, z) || nearPoly(poly, x, z, reach))) on++;
        }
    return on * win.step * win.step >= PART_MIN;
  };
  return groups
    .filter((g) => g.alt <= main.alt + PART_OVER && touches(g))
    .map(({ at, alt, m2, slope, rms }) => ({ at, alt, m2, slope, rms }));
}

/** The slope a drawn roof has (degrees): its own, else the usual one of its shape. */
export const roofPitch = (r) => (r.shape === 'flat' ? 0 : (r.pitch ?? SHAPE_PITCH[r.shape] ?? 0));

/**
 * The model of a roof drawn over an outline (grid frame), its eaves at the height `eaves`: the same thing
 * roofPlanes() reads from the surface model, made from the shape alone. The roof is set out along the longest
 * side of its outline: two slopes meet in a ridge along its length, one slope comes down across it, four come
 * down to its four sides; a quarter turn (`r.turn`) takes the ridge across, or the slope to the next side.
 * Null when the roof is not a drawn one, or has no outline.
 */
export function drawnRoof(r, poly, eaves = 0, { step = 0.25 } = {}) {
  if (!r || !ROOF_SHAPES.includes(r.shape) || !Array.isArray(poly) || poly.length < 3) return null;
  // its frame: u along the longest side of the outline, v across
  let ux = 1;
  let uz = 0;
  let longest = 0;
  poly.forEach(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len > longest + 1e-9) [longest, ux, uz] = [len, (bx - ax) / len, (bz - az) / len];
  });
  if (!longest) return null;
  const us = poly.map(([x, z]) => x * ux + z * uz);
  const vs = poly.map(([x, z]) => -x * uz + z * ux);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  // the four slopes a roof may come down in, each one rising from a side of that frame: [du, dv, where it starts]
  const long = u1 - u0 >= v1 - v0; // the outline is longer along u: the ridge of two slopes runs that way
  const sides = [
    [0, 1, v0],
    [-1, 0, -u1],
    [0, -1, -v1],
    [1, 0, u0],
  ];
  const turn = r.turn || 0;
  const across = (long ? 0 : 1) + turn; // the side one slope rises from, and with the one facing it the pair of two
  const used =
    r.shape === 'flat'
      ? []
      : r.shape === 'mono'
        ? [sides[across % 4]]
        : r.shape === 'gable'
          ? [sides[across % 4], sides[(across + 2) % 4]]
          : sides;
  const tan = Math.tan((roofPitch(r) * Math.PI) / 180);
  // the window of the model: the outline and a margin, as roofPlanes() takes it
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const x0 = Math.min(...xs) - REACH * step;
  const z0 = Math.min(...zs) - REACH * step;
  const w = Math.ceil((Math.max(...xs) - x0) / step) + REACH + 1;
  const h = Math.ceil((Math.max(...zs) - z0) / step) + REACH + 1;
  // a plane gives the altitude a * x + b * z + c at a point counted from the corner of the window
  const planes = (used.length && tan > 1e-6 ? used : [[0, 0, 0]]).map(([du, dv, from]) => {
    const a = tan * (du * ux - dv * uz);
    const b = tan * (du * uz + dv * ux);
    return { a, b, c: eaves + a * x0 + b * z0 - tan * from, cells: 0, slope: (Math.atan(Math.hypot(a, b)) * 180) / Math.PI, rms: 0 };
  });
  // every cell takes the lowest slope standing there: they meet in ridges and hips, never in a valley
  const near = new Int16Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let best = 0;
      let low = Infinity;
      planes.forEach((p, k) => {
        const y = p.a * i * step + p.b * j * step + p.c;
        if (y < low - 1e-9) [low, best] = [y, k];
      });
      near[j * w + i] = best;
      planes[best].cells++;
    }
  }
  for (const p of planes) p.cells = Math.max(1, p.cells);
  // the roof at a point of the grid, exactly: the lowest of its slopes
  const at = (x, z) => Math.min(...planes.map((p) => p.a * (x - x0) + p.b * (z - z0) + p.c));
  return { planes, rel: (k, l) => (k === l ? 'step' : 'min'), inside: null, drawn: true, at, win: { x0, z0, step, w, h, near } };
}

/**
 * Where the eaves of a drawn roof stand (height of the view): on the highest wall of the plan under its outline
 * (`polyPlan`, on the plan), else `h` over the ground at its middle. Returns { y, carried }.
 */
export function drawnEaves(r, polyPlan, walls, groundAt = null) {
  let top = -Infinity;
  for (const w of walls || []) {
    // (its middle and its quarters: a wall that only crosses a corner of the outline does not carry the roof)
    const under = [0.25, 0.5, 0.75].filter((s) => {
      const x = w.a[0] + (w.b[0] - w.a[0]) * s;
      const z = w.a[1] + (w.b[1] - w.a[1]) * s;
      return inPolygon(polyPlan, x, z) || nearPoly(polyPlan, x, z, CARRIED);
    });
    if (under.length >= 2) top = Math.max(top, w.top);
  }
  if (Number.isFinite(top)) return { y: top, carried: true };
  const mx = polyPlan.reduce((s, p) => s + p[0], 0) / polyPlan.length;
  const mz = polyPlan.reduce((s, p) => s + p[1], 0) / polyPlan.length;
  const ground = groundAt ? groundAt(mx, mz) : 0;
  return { y: (Number.isFinite(ground) ? ground : 0) + (r.h ?? ROOF_H_DEFAULT), carried: false };
}

/** Is (x, z) within `d` of the outline (its sides, not its inside)? */
function nearPoly(poly, x, z, d) {
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dz = bz - az;
    const L = dx * dx + dz * dz;
    const u = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    if (Math.hypot(x - ax - dx * u, z - az - dz * u) <= d) return true;
  }
  return false;
}

/**
 * The roof at a grid point: (x, z) -> { y (altitude), k (its slope) }, null where no slope stands.
 */
export function roofSurface(model) {
  const { planes, rel, win } = model;
  const zOf = (k, u, v) => planes[k].a * u + planes[k].b * v + planes[k].c;
  return (x, z) => {
    const u = x - win.x0;
    const v = z - win.z0;
    const ci = Math.min(win.w - 1, Math.max(0, Math.round(u / win.step)));
    const cj = Math.min(win.h - 1, Math.max(0, Math.round(v / win.step)));
    let k = win.near[cj * win.w + ci];
    // (past the cells this roof stands on — its mesh is cut on a straight limit, a little off the grid of the model)
    if (k < 0) {
      let far = Infinity;
      for (let b = -REACH; b <= REACH; b++) {
        for (let a = -REACH; a <= REACH; a++) {
          const i = ci + a;
          const j = cj + b;
          if (i < 0 || j < 0 || i >= win.w || j >= win.h || win.near[j * win.w + i] < 0) continue;
          const d = a * a + b * b;
          if (d < far) {
            far = d;
            k = win.near[j * win.w + i];
          }
        }
      }
      if (k < 0) return null;
    }
    // the slopes standing around: the roof takes the lower of two planes that meet in a ridge, the higher of two that
    // meet in a valley
    const around = [];
    for (let b = -REACH; b <= REACH; b++) {
      for (let a = -REACH; a <= REACH; a++) {
        const i = ci + a;
        const j = cj + b;
        if (i < 0 || j < 0 || i >= win.w || j >= win.h) continue;
        const l = win.near[j * win.w + i];
        if (l >= 0 && !around.includes(l)) around.push(l);
      }
    }
    k = choose(around, k, (l) => zOf(l, u, v), rel);
    return { y: zOf(k, u, v), k };
  };
}

/** Part of a polygon on one side of a line f(x, z) = 0 (kept where f * sign >= 0). */
function clip(poly, f, sign) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = f(p[0], p[1]) * sign;
    const fq = f(q[0], q[1]) * sign;
    if (fp >= 0) out.push(p);
    if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) {
      const s = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]);
    }
  }
  return out;
}
const areaOf = (poly) => {
  let a = 0;
  for (let i = 0; i < poly.length; i++) a += poly[i][0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * poly[i][1];
  return a / 2;
};

/**
 * Triangles of the roof over an outline (grid frame), in cells of `cell` metres cut along the outline and along the
 * lines where two slopes meet. Returns { pos: [x, altitude, z, ...] (three points a triangle), slope: [the slope of
 * each triangle], edge: [[x, altitude, z], [x, altitude, z]] (the sides of the roof along the outline) }.
 */
/** A point of the window this roof stands on inside `ring`, the nearest its middle; null when it stands nowhere. */
function standsIn(model, ring) {
  const { x0, z0, step, w, h, near } = model.win;
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
  const cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  let at = null;
  let far = Infinity;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (near[j * w + i] < 0) continue;
      const x = x0 + i * step;
      const z = z0 + j * step;
      const d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d >= far || !inPolygon(ring, x, z)) continue;
      far = d;
      at = [x, z];
    }
  }
  return at;
}

/**
 * The outlines of one of the roofs standing in `poly`: the parts of `poly` it covers, straightened, the largest
 * first, each with a point it stands on. Several roofs read in one outline would otherwise share it, and moving a
 * point of it would move all of them; with this each is drawn, moved and squared on its own. There is more than one
 * when a storey cuts a roof in two, each side of it being a surface of its own. Empty when nothing can be read.
 */
export function roofOutlines(t, poly, at) {
  const model = Array.isArray(at) && poly.length >= 3 ? roofPlanes(t, poly, { at }) : null;
  const rings = model && model.inside;
  if (!rings || !rings.length) return [];
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const x0 = Math.min(...xs) - OWN_STEP;
  const z0 = Math.min(...zs) - OWN_STEP;
  const w = Math.ceil((Math.max(...xs) - x0) / OWN_STEP) + 2;
  const h = Math.ceil((Math.max(...zs) - z0) / OWN_STEP) + 2;
  const stands = (i, j) => {
    const x = x0 + i * OWN_STEP;
    const z = z0 + j * OWN_STEP;
    return inPolygon(poly, x, z) && rings.some((ring) => inPolygon(ring, x, z));
  };
  return maskRings(stands, w, h, OWN_STEP, x0, z0, OWN_STRAIGHT)
    .map((ring) => {
      // (two points a few centimetres apart come from the grid the outline was read on, not from the roof)
      const thin = ring.filter((q, i) => {
        const [px, pz] = ring[(i + ring.length - 1) % ring.length];
        return Math.hypot(q[0] - px, q[1] - pz) > OWN_STRAIGHT;
      });
      return thin.length >= 3 ? thin : ring;
    })
    .filter((ring) => ring.length >= 3 && Math.abs(areaOf(ring)) >= PIECE_MIN)
    .sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a)))
    .map((ring) => ({ pts: ring, at: standsIn(model, ring) }))
    .filter((o) => o.at);
}

/**
 * An outline brought square: the main direction of its sides is taken, every side within SQUARE_MAX of it or of a
 * quarter turn from it is turned onto it about its middle, the others are left as they are (a hip, a cut corner),
 * and the points come back where the sides now cross. An outline read from the model wanders by a few centimetres
 * and its right angles are never quite right: this gives them back.
 */
export function squareOutline(pts) {
  const n = Array.isArray(pts) ? pts.length : 0;
  if (n < 3) return pts;
  const sides = pts.map(([ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % n];
    return { ax, az, dx: bx - ax, dz: bz - az, len: Math.hypot(bx - ax, bz - az) };
  });
  // the square of the roof: a direction that repeats every quarter turn, so the sides are weighed four times round
  let ux = 0;
  let uz = 0;
  for (const e of sides) {
    if (!e.len) continue;
    const a = 4 * Math.atan2(e.dz, e.dx);
    ux += e.len * Math.cos(a);
    uz += e.len * Math.sin(a);
  }
  if (!ux && !uz) return pts;
  const base = Math.atan2(uz, ux) / 4;
  const QUARTER = Math.PI / 2;
  const most = (SQUARE_MAX * Math.PI) / 180;
  const lines = sides.map((e) => {
    if (!e.len) return null;
    const a = Math.atan2(e.dz, e.dx);
    const to = base + Math.round((a - base) / QUARTER) * QUARTER;
    if (Math.abs(a - to) > most) return { px: e.ax, pz: e.az, dx: e.dx / e.len, dz: e.dz / e.len };
    return { px: e.ax + e.dx / 2, pz: e.az + e.dz / 2, dx: Math.cos(to), dz: Math.sin(to) };
  });
  return pts.map((was, i) => {
    const u = lines[(i + n - 1) % n];
    const v = lines[i];
    const det = u && v ? u.dx * v.dz - u.dz * v.dx : 0;
    if (!det) return was;
    const k = ((v.px - u.px) * v.dz - (v.pz - u.pz) * v.dx) / det;
    const at = [u.px + u.dx * k, u.pz + u.dz * k];
    // (two sides that barely turn cross far away: the point is left where it was)
    if (Math.hypot(at[0] - was[0], at[1] - was[1]) > 2) return was;
    return at.map((q) => Math.round(q * 1e4) / 1e4);
  });
}

export function roofMesh(model, poly, { cell = 0.25 } = {}) {
  const surface = roofSurface(model);
  const { planes, rel, win } = model;
  const zOf = (k, x, z) => planes[k].a * (x - win.x0) + planes[k].b * (z - win.z0) + planes[k].c;
  const pos = [];
  const slope = [];
  const sides = []; // sides of triangles along the outline, as the places of their two ends in `pos`
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) / cell) * cell;
  const z0 = Math.floor(Math.min(...zs) / cell) * cell;
  const nu = Math.ceil((Math.max(...xs) - x0) / cell);
  const nv = Math.ceil((Math.max(...zs) - z0) / cell);
  // where this roof stops beside another one read next to it: its mesh is cut on these lines, the roof on their left
  const limits = (model.inside || []).flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]));
  // the sides of the mesh: those of the outline and those limits
  const lines = [...poly.map((p, i) => [p, poly[(i + 1) % poly.length]]), ...limits];
  // the cells they go through
  const key = (u, v) => (v + 2) * (nu + 5) + u + 2;
  const onEdge = new Set();
  for (const [[ax, az], [bx, bz]] of lines) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (cell / 4)));
    for (let k = 0; k <= n; k++) {
      const u = Math.floor((ax + ((bx - ax) * k) / n - x0) / cell);
      const v = Math.floor((az + ((bz - az) * k) / n - z0) / cell);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) onEdge.add(key(u + a, v + b));
    }
  }
  // (is a point on a side of the mesh?)
  const onSide = (p, [[ax, az], [bx, bz]]) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (!L || Math.abs((p[0] - ax) * (bz - az) - (p[1] - az) * (bx - ax)) / L > 1e-6) return false;
    const s = ((p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az)) / L;
    return s >= -1e-6 && s <= L + 1e-6;
  };
  const lay = (piece, boundary) => {
    if (piece.length < 3 || Math.abs(areaOf(piece)) < 1e-8) return;
    const cx = piece.reduce((s, p) => s + p[0], 0) / piece.length;
    const cz = piece.reduce((s, p) => s + p[1], 0) / piece.length;
    const mid = surface(cx, cz);
    if (!mid) return;
    // (a corner standing on another slope that does not meet this one in a line keeps its own height: a step)
    const yOf = (p) => {
      const own = surface(p[0], p[1]);
      return own && own.k !== mid.k && rel(own.k, mid.k) === 'step' ? own.y : zOf(mid.k, p[0], p[1]);
    };
    const tris = THREE.ShapeUtils.triangulateShape(
      piece.map((p) => new THREE.Vector2(p[0], p[1])),
      [],
    );
    for (const tri of tris) {
      // (turned so that its face looks up; three points in line make no triangle)
      const [a, b, c] = tri.map((n) => piece[n]);
      const turn = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if (Math.abs(turn) < 1e-10) continue;
      if (turn < 0) tri.reverse();
      const base = pos.length;
      for (const n of tri) pos.push(piece[n][0], yOf(piece[n]), piece[n][1]);
      slope.push(mid.k);
      if (!boundary) continue;
      // its sides that lie along the outline are edges of the roof
      for (let e = 0; e < 3; e++) {
        const p = piece[tri[e]];
        const q = piece[tri[(e + 1) % 3]];
        if (lines.some((l) => onSide(p, l) && onSide(q, l))) sides.push([base + e * 3, base + ((e + 1) % 3) * 3]);
      }
    }
  };
  // a piece standing on several slopes is cut along the line where the planes of two of them cross, and so on
  const cut = (piece, boundary, depth) => {
    // (the slopes standing at its corners and in the middle of its sides: a slope may come in through a side)
    const found = [];
    piece.forEach((p, i) => {
      const q = piece[(i + 1) % piece.length];
      for (const [x, z] of [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]]) {
        const s = surface(x, z);
        if (s && !found.includes(s.k)) found.push(s.k);
      }
    });
    let pair = null;
    for (let a = 0; a < found.length && !pair && depth < DEPTH; a++)
      for (let b = a + 1; b < found.length && !pair; b++) if (rel(found[a], found[b]) !== 'step') pair = [found[a], found[b]];
    if (!pair) return lay(piece, boundary);
    const f = (x, z) => zOf(pair[0], x, z) - zOf(pair[1], x, z);
    cut(clip(piece, f, 1), boundary, depth + 1);
    cut(clip(piece, f, -1), boundary, depth + 1);
  };
  for (let v = -1; v <= nv; v++) {
    for (let u = -1; u <= nu; u++) {
      const ax = x0 + u * cell;
      const az = z0 + v * cell;
      let piece = [[ax, az], [ax + cell, az], [ax + cell, az + cell], [ax, az + cell]]; // prettier-ignore
      const boundary = onEdge.has(key(u, v));
      if (boundary) {
        // the part of the outline standing in the cell
        piece = poly;
        if (areaOf(piece) < 0) piece = [...piece].reverse();
        piece = clip(piece, (x) => x - ax, 1);
        piece = clip(piece, (x) => ax + cell - x, 1);
        piece = clip(piece, (x, z) => z - az, 1);
        piece = clip(piece, (x, z) => az + cell - z, 1);
      } else if (!inPolygon(poly, ax + cell / 2, az + cell / 2)) continue;
      // (set out by SLIVER, so that the roof read beside this one overlaps it rather than leaving a slit)
      for (const [[lax, laz], [lbx, lbz]] of limits) {
        if (Math.min(lax, lbx) > ax + cell || Math.max(lax, lbx) < ax || Math.min(laz, lbz) > az + cell || Math.max(laz, lbz) < az)
          continue;
        const dx = lbx - lax;
        const dz = lbz - laz;
        const L = Math.hypot(dx, dz) || 1;
        piece = clip(piece, (x, z) => (dx * (z - laz) - dz * (x - lax)) / L + SLIVER, 1);
        if (piece.length < 3) break;
      }
      if (piece.length < 3) continue;
      if (limits.length) {
        // (what is left of the cell stands on this roof, or it belongs to the one read beside it)
        const cx = piece.reduce((t, q) => t + q[0], 0) / piece.length;
        const cz = piece.reduce((t, q) => t + q[1], 0) / piece.length;
        if (!model.inside.some((ring) => inPolygon(ring, cx, cz) || nearPoly(ring, cx, cz, 2 * SLIVER))) continue;
      }
      cut(piece, boundary, 0);
    }
  }
  // where several slopes meet in one point their planes seldom cross exactly there: the triangles around are brought
  // to one height, so that the roof has no slit (a real step between two roofs is left as it is)
  const places = new Map();
  for (let k = 0; k < pos.length; k += 3) {
    const id = `${Math.round(pos[k] * 1e4)}:${Math.round(pos[k + 2] * 1e4)}`;
    if (!places.has(id)) places.set(id, []);
    places.get(id).push(k + 1);
  }
  for (const list of places.values()) {
    const ys = list.map((k) => pos[k]);
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    if (hi - lo < 1e-9 || hi - lo > WELD) continue;
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    for (const k of list) pos[k] = mean;
  }
  const edge = sides.map(([a, b]) => [
    [pos[a], pos[a + 1], pos[a + 2]],
    [pos[b], pos[b + 1], pos[b + 2]],
  ]);
  return { pos, slope, edge };
}

/** What a roof read from the model comes to: { planes, slope (degrees, mean by area), rise (m, ridge over the edges) }. */
export function roofInfo(model, mesh) {
  if (!model || !mesh || !mesh.pos.length) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 1; k < mesh.pos.length; k += 3) {
    lo = Math.min(lo, mesh.pos[k]);
    hi = Math.max(hi, mesh.pos[k]);
  }
  const used = new Set(mesh.slope);
  const cells = [...used].reduce((s, k) => s + model.planes[k].cells, 0);
  return {
    planes: used.size,
    slope: [...used].reduce((s, k) => s + model.planes[k].slope * model.planes[k].cells, 0) / cells,
    rise: hi - lo,
    eaves: lo, // altitude of its lowest edge: what tells two roofs of one outline apart
  };
}

/**
 * The walls of the plan that carry a roof: its outer walls, level by level, on which no wall of a higher level
 * stands. Returns [{ a, b, thickness, top (height of their top), joinStart, joinEnd }] on the plan.
 */
export function topWalls(levels) {
  const out = [];
  (levels || []).forEach((level, li) => {
    for (const w of level.walls || []) {
      const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      if (!w.exterior || len < 0.02) continue;
      const mid = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
      // (a wall of a level above over its middle: this one stops under a floor, not under the roof)
      const under = levels.slice(li + 1).some((up) =>
        (up.walls || []).some((v) => {
          const dx = v.b[0] - v.a[0];
          const dz = v.b[1] - v.a[1];
          const l2 = dx * dx + dz * dz;
          if (!l2) return false;
          const s = ((mid[0] - v.a[0]) * dx + (mid[1] - v.a[1]) * dz) / l2;
          return s >= 0 && s <= 1 && Math.hypot(mid[0] - v.a[0] - dx * s, mid[1] - v.a[1] - dz * s) <= (v.thickness + w.thickness) / 2;
        }),
      );
      if (!under)
        out.push({
          a: w.a,
          b: w.b,
          thickness: w.thickness,
          top: (level.elevation || 0) + w.height,
          joinStart: !!w.joinStart,
          joinEnd: !!w.joinEnd,
        });
    }
  });
  return out;
}

/** Do two walls touch: an end of one within the thickness of the other? */
function wallsMeet(w, v) {
  const reach = (w.thickness + v.thickness) / 2 + 0.05;
  const near = (p, a, b) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const s = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - dx * s, p[1] - a[1] - dz * s) <= reach;
  };
  return near(w.a, v.a, v.b) || near(w.b, v.a, v.b) || near(v.a, w.a, w.b) || near(v.b, w.a, w.b);
}

/**
 * Roofs of the edits read from the surface model of the terrain `t`.
 * opts: toGrid(roof) and toPlan(x, z) between the frames, altToY (altitude -> height of the view), walls (those of
 * the plan that carry a roof, see topWalls), material(roof) for its slopes, edgeMaterial for its sides and for the
 * walls carried up to it.
 * A roof stands where it was measured, the walls of the plan where they were drawn: seldom at the same height. Under
 * the roof the walls are carried up to it, so that it never floats over them; `seat` is the height correction that
 * would bring it down (or up) onto the highest of them.
 * A drawn roof (drawnRoof) has no height of its own: it is stood on those walls by itself — its eaves on the
 * highest one under its outline, then brought down until the slope rests on it — or over the ground (`groundAt`,
 * on the plan) when none carries it; its info says `drawn`, and `carried` when walls hold it.
 * Returns { group, info: [per roof: { planes, slope, rise, seat } or null when nothing could be read], outlines:
 * [those of the roofs set in the view, on the plan] }.
 */
export function buildRoofs(roofs, t, { toGrid, toPlan, altToY, walls = [], material, edgeMaterial, groundAt = null }) {
  const group = new THREE.Group();
  group.name = 'roofs-read';
  const info = [];
  const outlines = []; // of the roofs set in the view, on the plan
  for (const raw of roofs || []) {
    const r = normalizeRoof(raw);
    const conv = toGrid(r);
    const poly = r.pts.map(([x, z]) => conv(x, z));
    const drawn = !!r.shape && r.pts.length >= 3;
    // (a drawn roof is worked out in the heights of the view: nothing is read from the altitudes of the terrain)
    const stands = drawn ? drawnEaves(r, poly.map(([x, z]) => toPlan(x, z)), walls, groundAt) : null; // prettier-ignore
    const toY = drawn ? (y) => y : altToY;
    const model = drawn
      ? drawnRoof(r, poly, stands.y)
      : r.pts.length >= 3
        ? roofPlanes(t, poly, { at: r.at && conv(r.at[0], r.at[1]) })
        : null;
    const mesh = model ? roofMesh(model, poly) : null;
    // (where three slopes of a drawn roof meet, the mesh is cut a few centimetres off: its points are put back on
    // the roof, which is known exactly)
    if (drawn && mesh) {
      for (let k = 0; k < mesh.pos.length; k += 3) mesh.pos[k + 1] = model.at(mesh.pos[k], mesh.pos[k + 2]);
      for (const end of mesh.edge.flat()) end[1] = model.at(end[0], end[2]);
    }
    const about = roofInfo(model, mesh);
    info.push(about);
    if (!about) continue;
    if (drawn) Object.assign(about, { drawn: true, carried: stands.carried });
    // the roof over a point of the plan, before its height correction (null out of its outline)
    const surface = roofSurface(model);
    const planToGrid = toGrid({ frame: 'plan' });
    const over = (x, z) => {
      const [gx, gz] = planToGrid(x, z);
      const here = inPolygon(poly, gx, gz) ? surface(gx, gz) : null;
      return here ? toY(here.y) : null;
    };
    // the two faces of the walls under it, in steps of 25 cm: [x, z, top of the wall, roof] or null out of the roof
    const under = []; // { w, both: its two faces, least: how close the roof comes over it, most: how far it stands in it }
    about.seat = null;
    for (const w of walls) {
      const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const ux = (w.b[0] - w.a[0]) / len;
      const uz = (w.b[1] - w.a[1]) / len;
      // (as it is drawn: half its thickness longer at an end that joins another wall)
      const from = w.joinStart ? -w.thickness / 2 : 0;
      const to = len + (w.joinEnd ? w.thickness / 2 : 0);
      const n = Math.max(1, Math.ceil((to - from) / UPSTAND));
      const both = [];
      let least = Infinity; // how close the roof comes over the wall
      let most = -Infinity;
      for (const side of [1, -1]) {
        const at = (d) => {
          const x = w.a[0] + ux * d - uz * (w.thickness / 2) * side;
          const z = w.a[1] + uz * d + ux * (w.thickness / 2) * side;
          return [x, z, over(x, z)];
        };
        const face = [];
        let was = null; // [d, is the roof over it?] of the step before
        for (let k = 0; k <= n; k++) {
          const d = from + ((to - from) * k) / n;
          const [x, z, y] = at(d);
          // where the roof begins or ends along the wall, the wall is cut there and not on the next step: without
          // this the edge of the roof is followed in steps of UPSTAND, which shows as battlements
          if (was && was[1] !== (y !== null)) {
            let [on, off] = y === null ? [was[0], d] : [d, was[0]];
            for (let b = 0; b < 8; b++) {
              const m = (on + off) / 2;
              if (at(m)[2] === null) off = m;
              else on = m;
            }
            const [bx, bz, by] = at(on);
            if (by !== null) face.push([bx, bz, w.top, by]);
          }
          if (y !== null) {
            least = Math.min(least, y - w.top);
            most = Math.max(most, w.top - y);
          }
          face.push(y === null ? null : [x, z, w.top, y]);
          was = [d, y !== null];
        }
        both.push(face);
      }
      if (Number.isFinite(least)) under.push({ w, both, least, most });
    }
    // The walls that carry the roof: those it comes close to somewhere (a wall the roof stays far above all along
    // does not carry it: a low wall under a porch, a wall of the garden), and the walls of the same height that go on
    // from one of them. A door set back in a facade, the back of a porch stand further under the slope than the walls
    // along the eaves: the roof is higher over them, and they would leave a gap under it.
    const carrying = new Set(under.filter((u) => u.least <= REACH_UP));
    for (let grew = true; grew;) {
      grew = false;
      for (const u of under) {
        if (carrying.has(u)) continue;
        for (const v of carrying) {
          if (Math.abs(v.w.top - u.w.top) > LEVEL || !wallsMeet(u.w, v.w)) continue;
          carrying.add(u);
          grew = true;
          break;
        }
      }
    }
    const faces = [];
    for (const u of carrying) {
      about.seat = Math.max(about.seat ?? -Infinity, u.most);
      faces.push(...u.both);
    }
    if (about.seat !== null) about.seat = Math.round(about.seat * 100) / 100;
    // a drawn roof is seated by itself; the correction of the user comes on top of that
    const dy = r.dy + (drawn && about.seat !== null ? about.seat : 0);
    if (drawn) about.seat = null;
    if (!mesh.pos.length || r.hidden) continue;
    outlines.push(poly.map(([x, z]) => toPlan(x, z)));
    const P = new Float32Array(mesh.pos.length);
    for (let k = 0; k < mesh.pos.length; k += 3) {
      const [x, z] = toPlan(mesh.pos[k], mesh.pos[k + 2]);
      P[k] = x;
      P[k + 1] = toY(mesh.pos[k + 1]) + dy;
      P[k + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.computeVertexNormals(); // (not indexed: every triangle keeps the normal of its slope)
    const top = new THREE.Mesh(geo, material(r));
    top.castShadow = true;
    top.receiveShadow = true;
    top.name = `roof-read-${r.id}`;
    group.add(top);
    // How far down a side of the roof goes at a point of the plan: to the top of the nearest wall that carries the
    // roof, when none stands under that point (the roof oversails it, or the wall below belongs to another storey).
    // Null under a wall, which is carried up to the roof by itself: a fascia is enough there.
    const carry = [...carrying];
    const down = (x, z) => {
      let best = null;
      let far = Infinity;
      for (const { w } of carry) {
        const dx = w.b[0] - w.a[0];
        const dz = w.b[1] - w.a[1];
        const l2 = dx * dx + dz * dz;
        const u = l2 ? Math.max(0, Math.min(1, ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / l2)) : 0;
        const d = Math.hypot(x - w.a[0] - dx * u, z - w.a[1] - dz * u) - w.thickness / 2;
        if (d < far) {
          far = d;
          best = w;
        }
      }
      return best && far > OVER_WALL ? best.top : null;
    };
    // its sides: a fascia along the edge of the slopes, carried down to the walls where the roof stands over nothing
    const E = [];
    for (const [p, q] of mesh.edge) {
      const [px, pz] = toPlan(p[0], p[2]);
      const [qx, qz] = toPlan(q[0], q[2]);
      const py = toY(p[1]) + dy;
      const qy = toY(q[1]) + dy;
      const foot = r.open ? null : down((px + qx) / 2, (pz + qz) / 2);
      const pb = foot === null ? py - FASCIA : Math.min(py - FASCIA, Math.max(foot, py - SKIRT));
      const qb = foot === null ? qy - FASCIA : Math.min(qy - FASCIA, Math.max(foot, qy - SKIRT));
      E.push(px, py, pz, qx, qy, qz, qx, qb, qz, px, py, pz, qx, qb, qz, px, pb, pz);
    }
    // the walls of the plan carried up to it, where they stop short of it (their two faces; the roof closes the top)
    for (const face of faces) {
      for (let k = 0; k < face.length - 1; k++) {
        const [p, q] = [face[k], face[k + 1]];
        if (!p || !q) continue;
        const pt = p[3] + dy - 0.01;
        const qt = q[3] + dy - 0.01;
        if (pt <= p[2] && qt <= q[2]) continue;
        E.push(
          p[0],
          p[2],
          p[1],
          q[0],
          q[2],
          q[1],
          q[0],
          Math.max(qt, q[2]),
          q[1],
          p[0],
          p[2],
          p[1],
          q[0],
          Math.max(qt, q[2]),
          q[1],
          p[0],
          Math.max(pt, p[2]),
          p[1],
        );
      }
    }
    if (E.length) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(E, 3));
      eg.computeVertexNormals();
      const sides = new THREE.Mesh(eg, edgeMaterial);
      sides.castShadow = true;
      sides.name = `roof-read-sides-${r.id}`;
      group.add(sides);
    }
  }
  return { group, info, outlines };
}

/**
 * The roof of the plan (scene-model.js) without what stands under the roofs read from the model: the slabs of a flat
 * roof whose middle is in one of their outlines, a roof of two slopes when its middle is. Null when nothing is left.
 */
export function uncoveredRoof(spec, outlines) {
  if (!spec || !outlines || !outlines.length) return spec || null;
  const under = (x, z) => outlines.some((poly) => inPolygon(poly, x, z));
  // (how much of it stands under them, which its middle alone does not tell: the middle of a roof of the plan can
  // fall between two roofs read side by side, or outside a roof shaped like an L, and the slab would stay)
  const covered = (poly) => {
    const xs = poly.map((q) => q[0]);
    const zs = poly.map((q) => q[1]);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
    const step = Math.max((x1 - x0) / 24, (z1 - z0) / 24, 0.25);
    let on = 0;
    let all = 0;
    for (let z = z0 + step / 2; z < z1; z += step) {
      for (let x = x0 + step / 2; x < x1; x += step) {
        if (!inPolygon(poly, x, z)) continue;
        all++;
        if (under(x, z)) on++;
      }
    }
    return all ? on / all : 0;
  };
  if (spec.type === 'flat') {
    const keep = spec.polys.map((p, i) => i).filter((i) => covered(spec.polys[i]) < COVERED);
    if (!keep.length) return null;
    const out = { ...spec, polys: keep.map((i) => spec.polys[i]) };
    if (spec.ys) out.ys = keep.map((i) => spec.ys[i]);
    return out;
  }
  if (!spec.fp) return spec;
  const { x0, z0, x1, z1 } = spec.fp;
  return covered([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) >= COVERED ? null : spec; // prettier-ignore
}
