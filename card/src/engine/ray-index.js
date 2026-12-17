// Is anything in the way of a ray? What the house hides of a label is asked with a ray from the camera, against the
// walls, floors and roof. The walls of a level are one mesh (geometry.js): its bounding sphere holds the whole level,
// so three.js tried every triangle of it at every question — milliseconds on a small processor, for dozens of labels.
// Here the triangles of a mesh are kept in world space, in small blocks with a box around each: a ray only looks at
// the triangles of the blocks it crosses, and stops at the first one in the way. No three.js (plain arrays):
// unit-tested.

const BLOCK = 16; // triangles of a block
const EPS = 1e-9;

/** Which faces a ray can hit, as three.js says it of a material: 0 the front, 1 the back, 2 both. */
export const FRONT = 0;
export const BACK = 1;
export const BOTH = 2;

/**
 * The triangles of a geometry in world space, by blocks.
 * @param {ArrayLike<number>} positions  x, y, z of the vertices (the position attribute)
 * @param {ArrayLike<number>|null} index  three vertices a triangle, or null (three vertices after another)
 * @param {ArrayLike<number>} m           the world matrix of the mesh (16 numbers, by columns, as three.js keeps it)
 * @param {number} [from, count]          the triangles to take (a draw range), all by default
 */
export function rayIndex(positions, index, m, from = 0, count = Infinity) {
  const total = Math.floor((index ? index.length : positions.length / 3) / 3);
  const first = Math.max(0, Math.min(total, Math.floor(from)));
  const n = Math.max(0, Math.min(total - first, count));
  const tri = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) {
    for (let k = 0; k < 3; k++) {
      const v = index ? index[(first + t) * 3 + k] : (first + t) * 3 + k;
      const x = positions[v * 3];
      const y = positions[v * 3 + 1];
      const z = positions[v * 3 + 2];
      const o = t * 9 + k * 3;
      tri[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      tri[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      tri[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
  }
  const blocks = Math.ceil(n / BLOCK);
  const boxes = new Float32Array(blocks * 6);
  for (let b = 0; b < blocks; b++) {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = b * BLOCK * 9; i < Math.min(n, (b + 1) * BLOCK) * 9; i += 3)
      for (let a = 0; a < 3; a++) {
        if (tri[i + a] < box[a]) box[a] = tri[i + a];
        if (tri[i + a] > box[a + 3]) box[a + 3] = tri[i + a];
      }
    boxes.set(box, b * 6);
  }
  return { tri, n, boxes };
}

/** Does the ray from `o` along `d` (a unit vector) cross the box `b` (at `at` in `boxes`) before `far`? */
function crosses(boxes, at, o, d, far) {
  let near = 0;
  let end = far;
  for (let a = 0; a < 3; a++) {
    const lo = boxes[at + a];
    const hi = boxes[at + a + 3];
    if (Math.abs(d[a]) < EPS) {
      if (o[a] < lo || o[a] > hi) return false;
      continue;
    }
    let t0 = (lo - o[a]) / d[a];
    let t1 = (hi - o[a]) / d[a];
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > near) near = t0;
    if (t1 < end) end = t1;
    if (near > end) return false;
  }
  return true;
}

/**
 * Is a triangle of `ix` on the ray from `o` along `d` (a unit vector) closer than `far`? `side`: the faces it can
 * hit (FRONT: those turned to the ray, as a material drawn on its front side only; BACK; BOTH).
 */
export function anyHit(ix, o, d, far, side = FRONT) {
  const { tri, n, boxes } = ix;
  for (let b = 0; b * BLOCK < n; b++) {
    if (!crosses(boxes, b * 6, o, d, far)) continue;
    for (let t = b * BLOCK; t < Math.min(n, (b + 1) * BLOCK); t++) {
      const i = t * 9;
      const e1x = tri[i + 3] - tri[i];
      const e1y = tri[i + 4] - tri[i + 1];
      const e1z = tri[i + 5] - tri[i + 2];
      const e2x = tri[i + 6] - tri[i];
      const e2y = tri[i + 7] - tri[i + 1];
      const e2z = tri[i + 8] - tri[i + 2];
      // (Möller–Trumbore; det > 0: the ray meets the front of the triangle, its vertices turning anticlockwise)
      const px = d[1] * e2z - d[2] * e2y;
      const py = d[2] * e2x - d[0] * e2z;
      const pz = d[0] * e2y - d[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (side === FRONT ? det < EPS : side === BACK ? det > -EPS : Math.abs(det) < EPS) continue;
      const inv = 1 / det;
      const sx = o[0] - tri[i];
      const sy = o[1] - tri[i + 1];
      const sz = o[2] - tri[i + 2];
      const u = (sx * px + sy * py + sz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y;
      const qy = sz * e1x - sx * e1z;
      const qz = sx * e1y - sy * e1x;
      const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t1 = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t1 >= 0 && t1 < far) return true;
    }
  }
  return false;
}
