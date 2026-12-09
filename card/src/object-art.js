// Picture of an object of the house catalog, for the lists of the editor: its parts seen from three quarters, as
// render_previews.py of house-catalog draws them (same view, same light), with flat faces in an SVG — no WebGL, no
// network. Plain functions: unit-tested.

/** Camera: turned about the vertical axis, then tilted down (degrees), as OBJECT_VIEW of render_previews.py. */
const VIEW = [35, 28];
/** Where the light comes from, and how dark a face turned away gets. */
const LIGHT = [-0.45, 0.8, 0.4];
const SHADE = 0.58;
/** Sides of a round part. */
const ROUND = 12;
const DEG = Math.PI / 180;

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const SUN = norm(LIGHT);

/** Faces of a unit solid (sizes 1, centred on 0), each a list of points turned outward (counter-clockwise). */
export function unitFaces(shape) {
  if (shape === 'box') {
    const c = (x, y, z) => [x * 0.5, y * 0.5, z * 0.5];
    return [
      [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)],
      [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)],
      [c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)],
      [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)],
      [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)],
      [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)],
    ];
  }
  const ring = (y, r) =>
    Array.from({ length: ROUND }, (_, i) => [Math.cos((i / ROUND) * 2 * Math.PI) * r, y, -Math.sin((i / ROUND) * 2 * Math.PI) * r]);
  if (shape === 'cylinder' || shape === 'cone') {
    const low = ring(-0.5, 0.5);
    const top = shape === 'cylinder' ? ring(0.5, 0.5) : null;
    const faces = [[...low].reverse()];
    for (let i = 0; i < ROUND; i++) {
      const j = (i + 1) % ROUND;
      faces.push(top ? [low[i], low[j], top[j], top[i]] : [low[i], low[j], [0, 0.5, 0]]);
    }
    if (top) faces.push(top);
    return faces;
  }
  if (shape === 'sphere') {
    const lat = 6;
    const pt = (a, b) => [Math.cos(b) * Math.sin(a) * 0.5, Math.cos(a) * 0.5, -Math.sin(b) * Math.sin(a) * 0.5];
    const faces = [];
    for (let i = 0; i < lat; i++)
      for (let j = 0; j < ROUND; j++) {
        const a0 = (i / lat) * Math.PI;
        const a1 = ((i + 1) / lat) * Math.PI;
        const b0 = (j / ROUND) * 2 * Math.PI;
        const b1 = ((j + 1) / ROUND) * 2 * Math.PI;
        faces.push([pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1)]);
      }
    return faces;
  }
  return [];
}

/** Turn of a part (Ry(yaw) · Rx(pitch) · Rz(roll), as doc/format.md of house-catalog says) applied to a point. */
export function turn(p, part) {
  const [x0, y0, z0] = p;
  const r = (part.roll || 0) * DEG;
  const x1 = x0 * Math.cos(r) - y0 * Math.sin(r);
  const y1 = x0 * Math.sin(r) + y0 * Math.cos(r);
  const t = (part.pitch || 0) * DEG;
  const y2 = y1 * Math.cos(t) - z0 * Math.sin(t);
  const z2 = y1 * Math.sin(t) + z0 * Math.cos(t);
  const w = (part.yaw || 0) * DEG;
  return [x1 * Math.cos(w) + z2 * Math.sin(w), y2, -x1 * Math.sin(w) + z2 * Math.cos(w)];
}

/** Point of the object seen by the camera: [x right, y up, z toward the eye]. */
function view(p) {
  const a = -VIEW[0] * DEG;
  const x = p[0] * Math.cos(a) + p[2] * Math.sin(a);
  const z = -p[0] * Math.sin(a) + p[2] * Math.cos(a);
  const t = VIEW[1] * DEG;
  return [x, p[1] * Math.cos(t) - z * Math.sin(t), p[1] * Math.sin(t) + z * Math.cos(t)];
}

const hex = (c) => {
  const m = /^#([0-9a-f]{6})$/i.exec(c || '');
  const n = m ? parseInt(m[1], 16) : 0x999999;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (c, k) =>
  `#${hex(c)
    .map((v) =>
      Math.round(Math.min(255, v * k))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/**
 * The faces of an object seen by the camera, farthest first: [{ pts: [[x, y]] (y down), fill }]. `paint` is the
 * colour the parts marked `tint` take, or a function giving the colour of each part.
 */
export function objectFaces(entry, paint = '') {
  const colorOf = typeof paint === 'function' ? paint : (part) => (part.tint && paint ? paint : part.color);
  const out = [];
  for (const part of (entry && entry.parts) || []) {
    const size = [part.width, part.height, part.depth];
    const at = [part.x || 0, (part.elevation || 0) + part.height / 2, part.z || 0];
    const fill = colorOf(part);
    for (const face of unitFaces(part.shape)) {
      const world = face.map((p) => {
        const q = turn([p[0] * size[0], p[1] * size[1], p[2] * size[2]], part);
        return [q[0] + at[0], q[1] + at[1], q[2] + at[2]];
      });
      const seen = world.map(view);
      // only the faces turned to the eye
      const n = cross(sub(seen[1], seen[0]), sub(seen[2], seen[0]));
      if (n[2] <= 1e-9) continue;
      const wn = norm(cross(sub(world[1], world[0]), sub(world[2], world[0])));
      const light = SHADE + (1 - SHADE) * Math.max(0, dot(wn, SUN));
      out.push({ pts: seen.map((p) => [p[0], -p[1]]), depth: seen.reduce((s, p) => s + p[2], 0) / seen.length, fill: shade(fill, light) });
    }
  }
  return out.sort((a, b) => a.depth - b.depth).map(({ pts, fill }) => ({ pts, fill }));
}

/** The picture as an SVG (a square of `px`), the object filling it with a small margin. */
export function objectSvg(entry, paint = '', px = 96) {
  const faces = objectFaces(entry, paint);
  const xs = faces.flatMap((f) => f.pts.map((p) => p[0]));
  const ys = faces.flatMap((f) => f.pts.map((p) => p[1]));
  if (!xs.length) return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}"></svg>`;
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = (px * 0.88) / Math.max(x1 - x0, y1 - y0, 1e-6);
  const ox = (px - (x1 - x0) * k) / 2 - x0 * k;
  const oy = (px - (y1 - y0) * k) / 2 - y0 * k;
  const r = (v) => Math.round(v * 10) / 10;
  const polys = faces
    .map(
      (f) =>
        `<polygon points="${f.pts.map((p) => `${r(p[0] * k + ox)},${r(p[1] * k + oy)}`).join(' ')}" fill="${f.fill}" stroke="${f.fill}" stroke-width="0.4"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">${polys}</svg>`;
}

const cache = new Map();

/**
 * The picture as a data URL, kept for the next lists (by entry and `key`: the colour given, or what a function of
 * the colours stands for).
 */
export function objectThumb(entry, paint = '', key = typeof paint === 'string' ? paint : '') {
  if (!entry) return '';
  let byKey = cache.get(entry);
  if (!byKey) cache.set(entry, (byKey = new Map()));
  if (!byKey.has(key)) byKey.set(key, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(objectSvg(entry, paint))}`);
  return byKey.get(key);
}
