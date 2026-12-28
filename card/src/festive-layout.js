// Where the decorations of the feasts go, worked out from the home itself: the edges of its roofs (string lights), the
// free ground beside its front door (the Christmas tree, the pumpkins), the garden the rabbits run across and the
// places they hide their eggs in. Pure geometry on the plan (x to the east, z to the south), without three.js.

const CELL = 1; // metres of a cell of the index of the roofs
const ASIDE = 0.12; // metres looked at on each side of an edge of a roof
const SAME = 0.5; // two pieces of roof closer than this in height are the same roof

// ---------------------------------------------------------------- roofs

/** Height of a triangle ([x, y, z] x 3, flat) at a point of the plan, null out of it. */
function heightIn(t, x, z) {
  const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]);
  if (Math.abs(d) < 1e-12) return null;
  const a = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d;
  const b = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d;
  const c = 1 - a - b;
  if (a < -1e-6 || b < -1e-6 || c < -1e-6) return null;
  return a * t[1] + b * t[4] + c * t[7];
}

/** The pieces of roof over any point of the plan: heightsAt(x, z) -> [y]. `tris`: triangles as flat arrays of 9. */
function roofIndex(tris) {
  const grid = new Map();
  const key = (i, j) => `${i},${j}`;
  tris.forEach((t) => {
    const i0 = Math.floor(Math.min(t[0], t[3], t[6]) / CELL);
    const i1 = Math.floor(Math.max(t[0], t[3], t[6]) / CELL);
    const j0 = Math.floor(Math.min(t[2], t[5], t[8]) / CELL);
    const j1 = Math.floor(Math.max(t[2], t[5], t[8]) / CELL);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(t);
      }
  });
  return (x, z) => {
    const out = [];
    for (const t of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
      const y = heightIn(t, x, z);
      if (y !== null) out.push(y);
    }
    return out;
  };
}

/**
 * The outer edges of the roofs (eaves and verges), from their triangles whatever they were built from: a list of
 * { a: [x, y, z], b: [x, y, z], out: [nx, nz] (away from the roof) }. An edge two pieces of roof share, one lying
 * under a higher roof, and the underside of a slab are left out. `positions`: flat arrays of corners, three by three.
 */
export function roofEdges(positions) {
  let tris = [];
  for (const P of positions) {
    for (let k = 0; k + 8 < P.length; k += 9) {
      const t = Array.from(P.slice(k, k + 9));
      const [ux, uy, uz] = [t[3] - t[0], t[4] - t[1], t[5] - t[2]];
      const [vx, vy, vz] = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const len = Math.hypot(...n);
      if (len > 1e-9 && Math.abs(n[1]) / len > 0.25) tris.push(t); // (a side of a slab, a gable: not the roof)
    }
  }
  const every = roofIndex(tris);
  // (the underside of a slab: the top of it lies just over)
  tris = tris.filter((t) => {
    const y = (t[1] + t[4] + t[7]) / 3;
    return !every((t[0] + t[3] + t[6]) / 3, (t[2] + t[5] + t[8]) / 3).some((o) => o > y + 0.03 && o < y + 0.8);
  });
  const over = roofIndex(tris);
  const corner = (t, i) => `${Math.round(t[i] * 100)},${Math.round(t[i + 1] * 100)},${Math.round(t[i + 2] * 100)}`;
  const seen = new Map();
  for (const t of tris) {
    for (const [i, j] of [
      [0, 3],
      [3, 6],
      [6, 0],
    ]) {
      const [p, q] = [corner(t, i), corner(t, j)];
      if (p === q) continue;
      const k = p < q ? `${p}|${q}` : `${q}|${p}`;
      const e = seen.get(k);
      if (e) e.n += 1;
      else seen.set(k, { n: 1, a: t.slice(i, i + 3), b: t.slice(j, j + 3) });
    }
  }
  const out = [];
  for (const { n, a, b } of seen.values()) {
    if (n > 1) continue;
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (L < 0.01) continue;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const nx = -(b[2] - a[2]) / L;
    const nz = (b[0] - a[0]) / L;
    const side = (s) => over(m[0] + nx * ASIDE * s, m[2] + nz * ASIDE * s);
    const [plus, minus] = [side(1), side(-1)];
    const same = (list) => list.some((y) => Math.abs(y - m[1]) < SAME);
    if (same(plus) === same(minus)) continue; // roof on both sides (a seam of its mesh), or a sliver on none
    const s = same(plus) ? -1 : 1;
    if ((s > 0 ? plus : minus).some((y) => y > m[1])) continue; // tucked under a higher roof
    out.push({ a, b, out: [nx * s, nz * s] });
  }
  return out;
}

/** Edges put end to end: lists of edges following one another ({ a, b, out }, turned where they have to be). */
export function chainEdges(edges, tol = 0.05) {
  const key = (p) => `${Math.round(p[0] / tol)},${Math.round(p[1] / tol)},${Math.round(p[2] / tol)}`;
  const at = new Map();
  edges.forEach((e, i) => {
    for (const p of [e.a, e.b]) {
      const k = key(p);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push(i);
    }
  });
  const used = new Set();
  const follow = (from) => {
    const line = [];
    let k = from;
    for (;;) {
      const i = at.get(k).find((x) => !used.has(x));
      if (i === undefined) return line;
      used.add(i);
      const e = edges[i];
      const fwd = key(e.a) === k;
      line.push(fwd ? e : { a: e.b, b: e.a, out: e.out });
      k = key(fwd ? e.b : e.a);
    }
  };
  const out = [];
  // the lines that end somewhere first, then the loops
  for (const [k, list] of at) if (list.length !== 2) for (let line = follow(k); line.length; line = follow(k)) out.push(line);
  for (const k of at.keys()) for (let line = follow(k); line.length; line = follow(k)) out.push(line);
  return out;
}

const lengthOf = (e) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1], e.b[2] - e.a[2]);
/** Length of a set of lines of edges (m). */
export const totalLength = (lines) => lines.reduce((s, l) => s + l.reduce((q, e) => q + lengthOf(e), 0), 0);

/**
 * Bulbs every `step` metres along lines of edges: [{ p: [x, y, z], out, run (metres from the start of its line),
 * line }]. More than `most` of them are never set: they are spread further apart instead.
 */
export function bulbsAlong(lines, step, most = Infinity) {
  const every = Math.max(step, totalLength(lines) / most);
  const out = [];
  lines.forEach((line, n) => {
    let next = every / 2;
    let run = 0;
    for (const e of line) {
      const L = lengthOf(e);
      while (next <= run + L) {
        const k = L ? (next - run) / L : 0;
        out.push({ p: [0, 1, 2].map((i) => e.a[i] + (e.b[i] - e.a[i]) * k), out: e.out, run: next, line: n });
        next += every;
      }
      run += L;
    }
  });
  return out;
}

/**
 * A string of lights hung along a side of a fence, from `a` to `b` ([x, z]) at the height `topAt(x, z)`, sagging
 * between its hooks every `span` metres: edges, as roofEdges gives them.
 */
export function swags(a, b, topAt, { span = 2, sag = 0.16, cuts = 5 } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.2) return [];
  const n = Math.max(1, Math.round(L / span));
  const at = (k) => {
    const u = k / (n * cuts);
    const x = a[0] + (b[0] - a[0]) * u;
    const z = a[1] + (b[1] - a[1]) * u;
    const w = (k % cuts) / cuts;
    return [x, topAt(x, z) - 4 * sag * w * (1 - w), z];
  };
  const out = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  return Array.from({ length: n * cuts }, (_, k) => ({ a: at(k), b: at(k + 1), out }));
}

// ---------------------------------------------------------------- the front door, the free ground

const FRONT = /entr|hall|foyer|ingress|eingang|flur|diele|wejsc|przedpok|vestib|zagu|hal$/;
const plain = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l');

/**
 * The door the decorations are put beside, among the outer ones (`doors`: [{ type, width, base (height of its sill),
 * out, center, room }]): one the usual view of the home shows (`eye`: [x, z] toward the camera, when it is known),
 * then one of a room named after an entrance, then a door rather than a glass one, then the widest;
 * one of an annex (`annex`: a shed) only for want of another. Null without a
 * door on the ground. `groundAt(x, z)`: the ground outside; `nameOf(room)`: the name of a room.
 */
export function frontDoor(doors, groundAt, nameOf = () => '', eye = null) {
  const reach = doors.filter((d) => {
    const y = groundAt(d.center[0] + d.out[0] * 1.2, d.center[2] + d.out[1] * 1.2);
    return Math.abs(d.base - y) < 1.3;
  });
  const seen = (d) => !!eye && (d.out[0] * eye[0] + d.out[1] * eye[1]) / (Math.hypot(...eye) || 1) > 0.2;
  const rank = (d) =>
    (d.annex ? -60 : 0) +
    (seen(d) ? 40 : 0) +
    (FRONT.test(plain(nameOf(d.room))) ? 20 : 0) +
    (d.type === 'door' ? 10 : 0) +
    Math.min(d.width, 9);
  return reach.sort((a, b) => rank(b) - rank(a))[0] || null;
}

/**
 * Free ground beside a door: the first place [x, z], a circle of `r` metres across which `free(x, z)` is true, from
 * the nearest of the door outward. `side`: which side of the door is tried first (1 or -1). Null when none is found.
 */
export function spotBeside(door, r, free, { side = 1, from = 1.1 } = {}) {
  const clear = (x, z) => {
    if (!free(x, z)) return false;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      if (!free(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false;
    }
    return true;
  };
  const [ox, oz] = door.out;
  for (let far = Math.max(from, r + 0.25); far < 9; far += 0.6) {
    for (let aside = door.width / 2 + r + 0.25; aside < 6; aside += 0.7) {
      for (const s of [side, -side]) {
        const x = door.center[0] + ox * far - oz * aside * s;
        const z = door.center[2] + oz * far + ox * aside * s;
        if (clear(x, z)) return [x, z];
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------- the garden the rabbits run across

const STEP = 0.5; // metres of a cell of the garden
const MOST = 140; // cells along a side of it at most

/**
 * The garden as cells one may run across. `box`: { x0, z0, x1, z1 } of the plan; `open(x, z)`: may a rabbit be there;
 * `heightAt(x, z)`: the ground (a slope steeper than `steep` stops it); `walls`: [[ax, az, bx, bz]] nothing crosses.
 * Returns { path(from, to) -> [[x, z]] or null, near(x, z, reach) -> the open point closest to one, or null,
 * joined(a, b) -> can one be reached from the other, points: every open point }.
 */
export function gardenGrid({ box, open, heightAt, walls = [], steep = 0.9 }) {
  const step = Math.max(STEP, (box.x1 - box.x0) / MOST, (box.z1 - box.z0) / MOST);
  const nx = Math.max(2, Math.floor((box.x1 - box.x0) / step) + 1);
  const nz = Math.max(2, Math.floor((box.z1 - box.z0) / step) + 1);
  const at = (i) => [box.x0 + (i % nx) * step, box.z0 + Math.floor(i / nx) * step];
  const free = new Uint8Array(nx * nz);
  const H = new Float32Array(nx * nz);
  for (let i = 0; i < free.length; i++) {
    const [x, z] = at(i);
    free[i] = open(x, z) ? 1 : 0;
    H[i] = heightAt(x, z);
  }
  // a wall, a fence: the cells it goes over are shut
  for (const [ax, az, bx, bz] of walls) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (step * 0.45)));
    for (let k = 0; k <= n; k++) {
      const i = Math.round((ax + ((bx - ax) * k) / n - box.x0) / step);
      const j = Math.round((az + ((bz - az) * k) / n - box.z0) / step);
      if (i >= 0 && j >= 0 && i < nx && j < nz) free[j * nx + i] = 0;
    }
  }
  const NEXT = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  /** The cells reached from one, with how far they are. */
  const around = (i) => {
    const cx = i % nx;
    const cz = Math.floor(i / nx);
    const out = [];
    for (const [dx, dz] of NEXT) {
      const [x, z] = [cx + dx, cz + dz];
      if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
      const j = z * nx + x;
      if (!free[j]) continue;
      if (dx && dz && (!free[cz * nx + x] || !free[z * nx + cx])) continue; // (never through the corner of a wall)
      const d = Math.hypot(dx, dz) * step;
      if (Math.abs(H[j] - H[i]) > steep * d) continue;
      out.push([j, d]);
    }
    return out;
  };
  // the parts of the garden, each on its own (the other side of a fence)
  const part = new Int32Array(nx * nz).fill(-1);
  const sizes = [];
  for (let i = 0; i < free.length; i++) {
    if (!free[i] || part[i] >= 0) continue;
    const id = sizes.length;
    const queue = [i];
    part[i] = id;
    for (let k = 0; k < queue.length; k++)
      for (const [j] of around(queue[k]))
        if (part[j] < 0) {
          part[j] = id;
          queue.push(j);
        }
    sizes.push(queue.length);
  }
  const cellNear = (x, z, reach = 1.5, within = -1) => {
    const ci = Math.round((x - box.x0) / step);
    const cj = Math.round((z - box.z0) / step);
    const R = Math.ceil(reach / step);
    let best = -1;
    let bd = Infinity;
    for (let j = cj - R; j <= cj + R; j++)
      for (let i = ci - R; i <= ci + R; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        const k = j * nx + i;
        if (!free[k] || (within >= 0 && part[k] !== within)) continue;
        const [px, pz] = at(k);
        const d = Math.hypot(px - x, pz - z);
        if (d <= reach && d < bd) {
          bd = d;
          best = k;
        }
      }
    return best;
  };
  const straight = (a, b) => {
    const [ax, az] = at(a);
    const [bx, bz] = at(b);
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (step * 0.4));
    let last = H[a];
    for (let k = 1; k <= n; k++) {
      const i = Math.round((ax + ((bx - ax) * k) / n - box.x0) / step);
      const j = Math.round((az + ((bz - az) * k) / n - box.z0) / step);
      const c = j * nx + i;
      if (!free[c] || Math.abs(H[c] - last) > steep * step * 1.5) return false;
      last = H[c];
    }
    return true;
  };
  const path = (from, to) => {
    const s = cellNear(...from);
    if (s < 0) return null;
    const e = cellNear(to[0], to[1], 1.5, part[s]);
    if (e < 0) return null;
    // (A*: a heap of the cells to look at, the most promising first)
    const cost = new Map([[s, 0]]);
    const via = new Map();
    const [ex, ez] = at(e);
    const heap = [[0, s]];
    const push = (it) => {
      let i = heap.push(it) - 1;
      while (i && heap[(i - 1) >> 1][0] > heap[i][0]) {
        [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]];
        i = (i - 1) >> 1;
      }
    };
    const pop = () => {
      const top = heap[0];
      const end = heap.pop();
      if (heap.length) {
        heap[0] = end;
        for (let i = 0; ;) {
          let k = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[k][0]) k = c;
          if (k === i) break;
          [heap[i], heap[k]] = [heap[k], heap[i]];
          i = k;
        }
      }
      return top[1];
    };
    const done = new Set();
    while (heap.length) {
      const i = pop();
      if (i === e) break;
      if (done.has(i)) continue;
      done.add(i);
      for (const [j, d] of around(i)) {
        const c = cost.get(i) + d;
        if (c >= (cost.get(j) ?? Infinity)) continue;
        cost.set(j, c);
        via.set(j, i);
        const [x, z] = at(j);
        push([c + Math.hypot(x - ex, z - ez), j]);
      }
    }
    const cells = [e];
    while (via.has(cells[0])) cells.unshift(via.get(cells[0]));
    // the corners it goes round, not every cell
    const keep = [cells[0]];
    for (let i = 0; i < cells.length - 1;) {
      let j = cells.length - 1;
      while (j > i + 1 && !straight(cells[i], cells[j])) j--;
      keep.push(cells[j]);
      i = j;
    }
    return keep.map(at);
  };
  const largest = sizes.indexOf(Math.max(0, ...sizes));
  return {
    path,
    near(x, z, reach) {
      const i = cellNear(x, z, reach);
      return i < 0 ? null : at(i);
    },
    joined(a, b) {
      const i = cellNear(...a);
      const j = cellNear(...b);
      return i >= 0 && j >= 0 && part[i] === part[j];
    },
    /** The open points of the largest part of the garden. */
    get points() {
      const out = [];
      for (let i = 0; i < part.length; i++) if (part[i] >= 0 && part[i] === largest) out.push(at(i));
      return out;
    },
  };
}

/**
 * The hiding places kept among `wanted` ([[x, z]], the best first is of no matter): `count` of them at most, shuffled
 * by `rand`, each one an open point reached from `home` ([x, z]) and never two within `apart` metres. Without
 * enough of them, points of the garden taken at random fill the rest.
 */
export function hidingPlaces(garden, home, wanted, count, rand, apart = 1.6) {
  const out = [];
  const take = ([x, z]) => {
    if (out.length >= count || out.some((p) => Math.hypot(p[0] - x, p[1] - z) < apart)) return;
    const p = garden.near(x, z, 1);
    if (p && garden.joined(p, home) && !out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < apart)) out.push(p);
  };
  const shuffled = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  shuffled(wanted).forEach(take);
  if (out.length < count) shuffled(garden.points).slice(0, 400).forEach(take);
  return out;
}
