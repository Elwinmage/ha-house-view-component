// Where an object Frigate tracks stands on the plan: the foot of its box in the picture of its camera (the middle of
// its bottom edge) brought to the ground. With a calibration of the camera (4 marks clicked on its picture, then the
// same 4 marks clicked on the ground of the plan) the picture is mapped to the ground exactly, whatever its lens;
// without one, a ray from the camera through the foot is cut by the ground (rough: the angle of view of a catalog
// model is never quite that of the real lens). Pure: no three.js, no DOM, unit-tested.

/** How long a trail keeps the steps of an object (ms), and how many it keeps at most. */
export const TRAIL_MS = 60000;
export const TRAIL_MAX = 14;
/** How far from its camera a position is believed (m): beyond, the box is too small to say. */
export const REACH_MAX = 60;
/** The labels of Frigate drawn, and their icons. */
export const LABEL_ICONS = {
  person: 'mdi:walk',
  car: 'mdi:car',
  truck: 'mdi:truck',
  bus: 'mdi:bus',
  motorcycle: 'mdi:motorbike',
  bicycle: 'mdi:bicycle',
  dog: 'mdi:dog',
  cat: 'mdi:cat',
  bird: 'mdi:bird',
  horse: 'mdi:horse',
  package: 'mdi:package-variant-closed',
};
export const LABEL_COLORS = { person: '#ffb74d', car: '#64b5f6', truck: '#64b5f6', bus: '#64b5f6', dog: '#a1887f', cat: '#a1887f' };

/** Solve the linear system A x = b (Gauss with partial pivoting); null when it has no single answer. */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/**
 * The homography that takes 4 points of the picture ([[u, v]], shares 0..1) to 4 points of the plan ([[x, z]]):
 * [h0..h7] (h8 = 1), or null when the points are not 4 or 3 of them are in a line.
 */
export function homography(img, plan) {
  if (!Array.isArray(img) || !Array.isArray(plan) || img.length !== 4 || plan.length !== 4) return null;
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = img[i];
    const [x, z] = plan[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * z, -v * z]);
    b.push(z);
  }
  const h = solve(A, b);
  return h && h.every(Number.isFinite) ? h : null;
}

/**
 * A point of the picture ([u, v]) on the plan through a homography: [x, z], or null over the horizon. `side`: the
 * sign the denominator has on the ground (that of the marks of the calibration, see sideOf).
 */
export function applyHomography(h, u, v, side = 1) {
  const w = h[6] * u + h[7] * v + 1;
  if (Math.abs(w) < 1e-9 || Math.sign(w) !== side) return null;
  return [(h[0] * u + h[1] * v + h[2]) / w, (h[3] * u + h[4] * v + h[5]) / w];
}

/** The side of the horizon the ground is on, for a homography: that of its first mark of the picture. */
export const sideOf = (h, mark) => (h[6] * mark[0] + h[7] * mark[1] + 1 < 0 ? -1 : 1);

/** The foot of a box ([x1, y1, x2, y2] in shares of the picture): the middle of its bottom edge. */
export const footOf = (box) => [(box[0] + box[2]) / 2, box[3]];

/** A box in shares of the picture, whatever unit it came in (`size`: [w, h] of the picture, for pixels). */
export function boxShares(obj, size) {
  if (obj.unit === 'share') return obj.box;
  if (!size || !(size[0] > 0) || !(size[1] > 0)) return null;
  return [obj.box[0] / size[0], obj.box[1] / size[1], obj.box[2] / size[0], obj.box[3] / size[1]];
}

/**
 * Without a calibration: the ray from the camera through the point (u, v) of its picture, cut by the ground
 * `height` m under the camera. `rig`: { pos, yaw, tilt (radians, down), hfov, vfov (degrees) }. [x, z] or null when
 * the ray goes over the horizon or too far.
 */
export function rayToGround(rig, u, v, height) {
  const toRad = Math.PI / 180;
  const a = (u - 0.5) * rig.hfov * toRad; // right of the axis
  const down = (rig.tilt || 0) + (v - 0.5) * rig.vfov * toRad; // under the horizon
  if (down <= 0.01) return null;
  const d = height / Math.tan(down);
  if (!(d > 0) || d > REACH_MAX) return null;
  // the camera looks along (sin yaw, cos yaw) on the plan; right of it is (cos yaw, -sin yaw)… as the field of view
  // is drawn (engine/cameras-3d.js): an angle `a` to the right turns the yaw by -a
  const yaw = (rig.yaw || 0) - a;
  const r2 = (n) => Math.round(n * 100) / 100;
  return [r2(rig.pos[0] + Math.sin(yaw) * d), r2(rig.pos[2] + Math.cos(yaw) * d)];
}

/** The name Frigate gives a placed camera: the one set, else the camera of Frigate it takes its detections from. */
export function frigateName(cam) {
  if (cam.frigateName) return cam.frigateName;
  const id = cam.frigate || (cam.source === 'frigate' ? cam.entity : '') || cam.entity || '';
  return String(id).split('.')[1] || '';
}

/**
 * Where the objects of Frigate stand: [{ id, label, icon, color, cam, pos: [x, y, z], level }]. `objects`: those
 * the integration sends; `cams`: the placed cameras (cameras.js) with their calibration (`calib`: { img, plan, y });
 * `rigs`: how they are drawn ({ id, pos, yaw, tilt, hfov, vfov, level }); `heights`: how high each hangs.
 */
export function placeObjects(objects, cams, rigs, heights = {}) {
  const byName = new Map();
  for (const cam of cams || []) {
    const name = frigateName(cam);
    if (name && !byName.has(name)) byName.set(name, cam);
  }
  const out = [];
  for (const o of objects || []) {
    const cam = byName.get(o.camera);
    if (!cam) continue;
    const rig = (rigs || []).find((r) => r.id === cam.id);
    const box = boxShares(o, cam.frigateSize);
    if (!box) continue;
    const [u, v] = footOf(box);
    const H = cam.calib ? homography(cam.calib.img, cam.calib.plan) : null;
    let at = null;
    let y = 0;
    if (H) {
      at = applyHomography(H, u, v, sideOf(H, cam.calib.img[0]));
      y = Number.isFinite(cam.calib.y) ? cam.calib.y : rig ? rig.pos[1] - (heights[cam.id] || 2.4) : 0;
    } else if (rig) {
      const h = heights[cam.id] || 2.4;
      at = rayToGround(rig, u, v, h);
      y = rig.pos[1] - h;
    }
    if (!at) continue;
    const r2 = (n) => Math.round(n * 100) / 100;
    out.push({
      id: `fr:${o.id}`,
      label: o.label,
      icon: LABEL_ICONS[o.label] || 'mdi:shape',
      color: LABEL_COLORS[o.label] || '#ffd54f',
      cam: cam.id,
      pos: [r2(at[0]), r2(y), r2(at[1])],
      level: (rig && rig.level) || null,
    });
  }
  return out;
}

/**
 * The trails: the steps of each object kept for a minute ({ id: [{ t, pos }] }), the positions of `now` added when
 * they moved, the objects gone for long dropped. Returns a new map.
 */
export function updateTrails(trails, placed, now) {
  const out = {};
  for (const [id, steps] of Object.entries(trails || {})) {
    const kept = steps.filter((s) => now - s.t <= TRAIL_MS);
    if (kept.length) out[id] = kept;
  }
  for (const p of placed || []) {
    const steps = out[p.id] || [];
    const last = steps[steps.length - 1];
    if (!last || Math.hypot(last.pos[0] - p.pos[0], last.pos[2] - p.pos[2]) > 0.25) steps.push({ t: now, pos: p.pos });
    out[p.id] = steps.slice(-TRAIL_MAX);
  }
  return out;
}
