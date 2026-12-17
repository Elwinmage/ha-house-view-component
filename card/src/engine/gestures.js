// How the picture follows the pointer and the fingers. The camera of the view is an orthographic one: when it moves in
// the plane of the screen, every point of the picture moves by exactly as much. So a zoom can hold what is under the
// fingers where it is, a slide can move the ground as far as the fingers went whatever the tilt of the view, and a long
// press can bring the point pressed to the middle. The target of the camera (what it turns around) must stay at its
// level meanwhile: what a move in the plane of the screen lifts it by is given back along the line of sight, which
// changes nothing to an orthographic picture. Plain numbers and arrays, no three.js here: unit-tested.

/** How many times farther than the fingers the ground may go, in a view that skims it (it follows less beyond). */
export const FOLLOW_MOST = 3;
/** Two fingers must turn this much (radians, about 8°) before the view turns with them: a pinch never turns it. */
export const TWIST_SLACK = 0.14;
/** Two fingers must slide this far together (px) before the view tilts with them. */
export const TILT_SLACK = 8;
const TOGETHER_KEPT = 12; // px a finger may be ahead of the other and still count when the other follows

/**
 * The camera and its target were moved in the plane of the screen, which lifted the target by `dy`. The move
 * [x, y, z] to add to both so that the target is back at its level: along the line of sight where the picture is
 * left as it is (the ground then follows the fingers), and less far in a view that skims the ground, where a
 * finger's width would send the target to the horizon.
 * @param {number} dy                           height the target gained
 * @param {{x: number, y: number, z: number}} dir  where the camera looks (unit vector, downwards)
 */
export function levelShift(dy, dir, most = FOLLOW_MOST) {
  const sin = -dir.y; // sine of the angle of the line of sight with the ground
  const cos = Math.hypot(dir.x, dir.z);
  if (!dy) return [0, 0, 0];
  // seen from straight above the plane of the screen is level: nothing lifts the target (and nothing can lower it)
  if (cos < 1e-6 || sin <= 0) return [0, -dy, 0];
  const along = (dy / cos) * (Math.min(1 / sin, most) - sin); // on the ground, towards where the camera looks
  return [(dir.x / cos) * along, -dy, (dir.z / cos) * along];
}

/**
 * The move in the plane of the screen [right, up] that holds the point of the picture at `at` where it is while the
 * zoom goes from `z0` to `z1`.
 * @param {[number, number]} at    the point, from -1 to 1 across the view (0, 0: its middle; up is positive)
 * @param {[number, number]} half  half the width and the height of what the camera sees at zoom 1
 */
export function zoomShift(at, half, z0, z1) {
  const k = 1 / z0 - 1 / z1;
  return [at[0] * half[0] * k, at[1] * half[1] * k];
}

/** The move in the plane of the screen [right, up] that brings the point of the picture at `at` to the middle. */
export function centreShift(at, half, zoom) {
  return [(at[0] * half[0]) / zoom, (at[1] * half[1]) / zoom];
}

/** A point [x, y, z] turned by `angle` (radians, anticlockwise seen from above) around the upright through `pivot` [x, z]. */
export function turnAround(p, pivot, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = p[0] - pivot[0];
  const z = p[2] - pivot[1];
  return [pivot[0] + x * c + z * s, p[1], pivot[1] - x * s + z * c];
}

/**
 * The camera at `pos` tilted by `angle` (radians, positive towards the ground) around its `target`, kept between
 * `min` and `max` from straight above.
 */
export function tilted(pos, target, angle, min, max) {
  const x = pos[0] - target[0];
  const y = pos[1] - target[1];
  const z = pos[2] - target[2];
  const r = Math.hypot(x, y, z);
  const flat = Math.hypot(x, z);
  if (r < 1e-9) return [...pos];
  const from = Math.atan2(flat, y); // angle from straight above
  const to = Math.min(max, Math.max(Math.max(min, 1e-4), from + angle));
  // (seen from straight above the camera has no side of its own: it tilts towards the bottom of its picture, +z)
  const [ux, uz] = flat > 1e-9 ? [x / flat, z / flat] : [0, 1];
  return [target[0] + r * Math.sin(to) * ux, target[1] + r * Math.cos(to), target[2] + r * Math.sin(to) * uz];
}

/** How far apart two fingers are (px). */
export const spread = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Which way the line from a finger to the other points (radians; growing clockwise on the screen, whose y goes down). */
export const bearing = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** The turn from an angle to another, the short way round (radians, between -π and π). */
export function turnOf(from, to) {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * A gate that lets nothing through until what it was given adds up to `limit` (either way), then everything: the
 * small turns and slides fingers make without meaning to are not followed, and what is meant starts without a jump.
 */
export function afterSlack(limit) {
  let sum = 0;
  let open = false;
  return (d) => {
    if (open) return d;
    sum += d;
    if (Math.abs(sum) >= limit) open = true;
    return 0;
  };
}

/**
 * What two fingers slid together: each finger tells how far it went (`d`, finger `i` of the two), and what both did
 * the same way is returned once the second one has followed. Fingers that go opposite ways (a pinch, a twist) slide
 * nothing together. `acc`: [0, 0] at the start of the gesture, kept between the calls.
 */
export function together(acc, i, d) {
  acc[i] += d;
  const [a, b] = acc;
  if (a * b < 0) {
    acc[0] = acc[1] = 0;
    return 0;
  }
  const m = Math.min(Math.abs(a), Math.abs(b)) * Math.sign(a) || 0;
  acc[0] = Math.max(-TOGETHER_KEPT, Math.min(TOGETHER_KEPT, a - m));
  acc[1] = Math.max(-TOGETHER_KEPT, Math.min(TOGETHER_KEPT, b - m));
  return m;
}

/** Frames a second the glide of the camera is told for (the usual cap of the card). */
export const GLIDE_RATE = 30;
/** A frame longer than this many seconds counts for this many (the view was hidden, the page was held). */
const GLIDE_LONGEST = 1;

/**
 * The glide of the camera to a stop, whatever the display draws. The controls leave part of a move for the frames to
 * come, `share` of what is left being made at each frame: counted in frames, a glide of two seconds at 30 frames a
 * second lasts twenty on a small device that draws 3. This is the share to make in a frame that took `dt` seconds,
 * so that as much is left after as long: `share` itself for a frame at GLIDE_RATE frames a second.
 */
export function glideShare(share, dt) {
  return 1 - Math.pow(1 - share, Math.min(dt, GLIDE_LONGEST) * GLIDE_RATE);
}
