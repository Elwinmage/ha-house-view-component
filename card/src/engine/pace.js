// What a frame costs, kept within what the display can draw: the quality the card asks for, the resolution lowered
// while the camera moves, and the shadows drawn again only when something that casts one has moved. No three.js here
// (the objects are only read): unit-tested.

/**
 * Quality of the picture (option `quality` of the card).
 * - `ratio`: the most pixels of the picture per pixel of the screen, when nothing moves;
 * - `move`: the same while the camera moves (null: never lowered), a start: it goes down while the frames are slow.
 *   Automatic starts from the still picture, so that a display that keeps up shows no difference; the low quality
 *   always moves with fewer pixels;
 * - `shadow`: side of the shadow map; `soft`: blurred shadow edges; `antialias`: smoothed edges of the picture;
 * - `lite`: the materials lit as matte surfaces, without reflections (lite.js).
 */
export const QUALITY = {
  low: { antialias: false, ratio: 1, move: 0.75, shadow: 1024, soft: false, lite: true },
  auto: { antialias: true, ratio: 2, move: 2, shadow: 2048, soft: true },
  high: { antialias: true, ratio: 2, move: null, shadow: 2048, soft: true },
};

export const qualityOf = (name) => (Object.hasOwn(QUALITY, name) ? name : 'auto');

const HOLD = 250; // ms the picture stays light after the last move of the camera (the damping, the steps of the wheel)
const FLOOR = 0.5; // the picture is never drawn below this many pixels per pixel of the screen
const STEP = 0.8; // one step down (a third fewer pixels), or back up
const SAMPLES = 5; // frames measured before a try at a higher resolution counts as a success
// Slow frames weigh 1 each and fade (x FADE at every frame): the resolution steps down past WEIGHT, that is after four
// slow frames in a row or when two frames out of three are slow. One slow frame (the browser was busy) changes nothing.
const FADE = 0.75;
const WEIGHT = 2.5;
const RETRY = 10000; // ms before a higher resolution is tried again, doubled each time the try fails
const RETRY_MAX = 160000;

/**
 * Pixel ratio of each frame. The still picture keeps its full resolution; while the camera moves the ratio starts
 * at `move` and steps down as long as the frames come too slowly, so that turning and zooming stay smooth on a small
 * graphics processor. What was learnt is kept for the next moves; a higher ratio is tried again now and then (a slow
 * moment may have been a passing one), less and less often when it fails.
 */
export class MotionScale {
  constructor(rest, move = null, floor = FLOOR) {
    this.adapt = move !== null;
    this.floor = floor;
    this.move = move;
    this.setRest(rest);
    this.until = 0;
    this.moving = false;
    this.wait = RETRY;
    this.tryAt = Infinity;
    this.trying = false;
    this._reset();
  }

  /** The ratio of the still picture (the screen changed, or the zoom of the browser). */
  setRest(rest) {
    this.rest = rest;
    this.top = this.adapt ? Math.min(rest, this.move) : rest;
    this.low = Math.min(this.floor, this.top);
    this.ratio = this.ratio === undefined ? this.top : Math.min(this.top, Math.max(this.low, this.ratio));
  }

  _reset() {
    this.n = 0;
    this.slow = 0;
    this.skip = true; // the frame after a change of resolution pays for it: not measured
  }

  /**
   * @param {number} now     ms
   * @param {boolean} moved  the camera moved since the previous frame
   * @param {number} dt      ms since the previous drawn frame
   * @param {number} wanted  ms between two frames when the display keeps up (the cap of the card)
   * @returns {number} the pixel ratio to draw this frame with
   */
  next(now, moved, dt, wanted) {
    if (moved) this.until = now + HOLD;
    const moving = now < this.until;
    if (!moving) {
      if (this.moving) this._settle(now);
      this.moving = false;
      return this.rest;
    }
    if (!this.adapt) return this.rest;
    if (!this.moving) {
      this.moving = true;
      this._reset();
      if (this.ratio < this.top && now >= this.tryAt) {
        this.before = this.ratio;
        this.ratio = Math.min(this.top, this.ratio / STEP);
        this.trying = true;
      }
      return this.ratio;
    }
    if (this.skip) this.skip = false;
    else {
      this.n++;
      this.slow = this.slow * FADE + (dt > Math.max(wanted * 1.4, 40) ? 1 : 0);
    }
    if (this.slow > WEIGHT && this.ratio > this.low) {
      this.ratio = Math.max(this.low, this.ratio * STEP);
      if (this.trying) this.wait = Math.min(RETRY_MAX, this.wait * 2); // the try failed: the next one comes later
      this.trying = false;
      this.tryAt = now + this.wait;
      this._reset();
    }
    return this.ratio;
  }

  /**
   * End of a move. A try that held is kept, and the next one may come after the usual delay; a move too short to
   * tell leaves things as they were (the try is made again at the next move).
   */
  _settle(now) {
    if (this.trying) {
      if (this.n >= SAMPLES) {
        this.wait = RETRY;
        this.tryAt = now + this.wait;
      } else this.ratio = this.before;
    }
    this.trying = false;
  }
}

/** The picture may creep by this share of a pixel between two frames and still count as standing still. */
export const STILL = 0.1;

/**
 * Did the camera move since it was last seen to? The controls let it glide to a stop (their damping): the glide
 * never quite ends, its last steps far smaller than a pixel, and a camera compared to the last bit would count as
 * moving for hundreds of frames after the pointer was let go. It has moved when the picture went farther than STILL
 * pixels from where it was when it last counted as moved — a creep adds up, and is seen in the end.
 * @param {{pos: object, quat: object, zoom: number}} seen  the camera as it was when it last moved
 * @param {object} cam     the camera (position, quaternion, zoom)
 * @param {number} pixel   metres of the world a pixel of the view shows
 * @param {number} span    pixels from the middle of the view to its corner (a turn moves the corner most)
 */
export function cameraMoved(seen, cam, pixel, span) {
  const dx = cam.position.x - seen.pos.x;
  const dy = cam.position.y - seen.pos.y;
  const dz = cam.position.z - seen.pos.z;
  const far = STILL * pixel;
  if (dx * dx + dy * dy + dz * dz > far * far) return true;
  if (Math.abs(cam.zoom - seen.zoom) * span > STILL * seen.zoom) return true;
  // (the angle between two orientations: 1 - |q.q'| is its square over 8)
  const q = seen.quat;
  const c = cam.quaternion;
  const turn = STILL / span;
  return 1 - Math.abs(q.x * c.x + q.y * c.y + q.z * c.z + q.w * c.w) > (turn * turn) / 8;
}

/**
 * The cap of the frames (option `fps_cap`): when the frame the browser offers at `now` is drawn. `next` is when the
 * next one is due (0 at the start), `every` the ms between two frames the cap allows (0: no cap). Returns the next
 * due time when this one is drawn, null when it is left. The frames are kept at the pace of the cap on average, not
 * spaced by a whole period each: a browser that offers a frame every 29 ms (a display that cannot keep up with its
 * screen) or every 13.3 ms (a 75 Hz screen) then draws 30 a second, where waiting for 33.3 ms in full would draw one
 * offer in two (17 a second) or one in three (25 a second). Late, the view starts again from now (never a burst).
 */
export function capStep(now, next, every) {
  if (!every) return 0;
  if (now < next - 1) return null; // (a millisecond early is in time: the clock of the frames wavers)
  return now - next > every ? now + every : next + every;
}

/**
 * A number that changes when what casts a shadow changes: an object moved, turned, was resized, shown or hidden, added
 * or removed, or its shape was edited in place. Read after a frame is drawn (the world matrices are then up to date);
 * the objects hidden with one of their parents are skipped, as the renderer does.
 */
export function castersSign(root) {
  let sum = 0;
  let n = 0;
  const stack = [root];
  while (stack.length) {
    const o = stack.pop();
    if (!o.visible) continue;
    if (o.castShadow && o.geometry) {
      const e = o.matrixWorld.elements;
      const pos = o.geometry.attributes && o.geometry.attributes.position;
      n++;
      sum +=
        (e[12] * 1.13 + e[13] * 2.27 + e[14] * 3.41 + e[0] * 5.3 + e[5] * 7.1 + e[10] * 11.9 + e[1] * 13.7 + e[2] * 17.3 + e[6] * 19.1) *
          (1 + (n % 31)) +
        o.geometry.id * 0.37 +
        (pos ? pos.version * 0.73 : 0) +
        // (the plants are drawn as instances: where they stand and how many show is in their matrices)
        (o.isInstancedMesh ? o.instanceMatrix.version * 0.91 + o.count * 0.29 : 0);
    }
    const kids = o.children;
    for (let i = 0; i < kids.length; i++) stack.push(kids[i]);
  }
  return sum + n * 1000003;
}

const REST_FLOOR = 0.6; // the still picture is never drawn below this many pixels per pixel of the screen
const REST_WINDOW = 2000; // ms of still frames looked at before the resolution changes
const REST_SLOW = 0.5; // share of slow frames in a window that steps the resolution down
const REST_OK = 0.1; // share of slow frames below which a window counts as a success when a higher ratio is tried
const REST_RETRY = 30000; // ms before a higher resolution is tried again, doubled each time the try fails
const REST_RETRY_MAX = 480000;
const FPS_SMOOTH = 0.9; // weight of the past in the measured frame rate

/**
 * Pixel ratio of the still picture, measured (option `adaptive_resolution`). The view keeps drawing while nothing
 * moves (rain, water, fish, lights): when the display cannot keep the frame rate of the card over a few seconds, the
 * resolution steps down; a higher one is tried again now and then, less and less often when it fails. The frames drawn
 * while the camera moves are left to MotionScale. Also measures the frame rate (shown with `show_fps`).
 */
export class RestScale {
  /**
   * @param {number} top    the most pixels per pixel of the screen (screen, quality, `max_pixel_ratio`)
   * @param {boolean} adapt measure and adapt (false: always `top`)
   */
  constructor(top, adapt = true, floor = REST_FLOOR) {
    this.adapt = adapt;
    this.floor = floor;
    this.fps = 0;
    this.wait = REST_RETRY;
    this.tryAt = Infinity;
    this.trying = false;
    this.setTop(top);
    this._open(0);
  }

  /** The highest ratio changed (another screen, the zoom of the browser, the options). */
  setTop(top) {
    // a ratio at the top follows it; a lowered one stays where it was learnt
    const atTop = this.ratio === undefined || !this.adapt || this.ratio >= this.top;
    this.top = top;
    this.low = Math.min(this.floor, top);
    this.ratio = atTop ? top : Math.min(top, Math.max(this.low, this.ratio));
  }

  _open(now) {
    this.start = now;
    this.n = 0;
    this.slow = 0;
  }

  /**
   * @param {number} now     ms
   * @param {boolean} moving the camera moves (the frame is not measured for the still picture)
   * @param {number} dt      ms since the previous drawn frame
   * @param {number} wanted  ms between two frames when the display keeps up (the cap of the card)
   * @returns {number} the ratio of the still picture
   */
  next(now, moving, dt, wanted) {
    if (dt > 0 && dt < 1000) this.fps = this.fps ? this.fps * FPS_SMOOTH + (1000 / dt) * (1 - FPS_SMOOTH) : 1000 / dt;
    if (!this.adapt) return this.ratio;
    if (moving || dt >= 1000) {
      this._open(now); // a move, or a pause of the view (hidden tab): the window starts again
      return this.ratio;
    }
    this.n++;
    if (dt > Math.max(wanted * 1.4, 40)) this.slow++;
    if (now - this.start < REST_WINDOW || this.n < 10) return this.ratio;
    const share = this.slow / this.n;
    if (share > REST_SLOW && this.ratio > this.low) {
      this.ratio = Math.max(this.low, this.ratio * STEP);
      if (this.trying) this.wait = Math.min(REST_RETRY_MAX, this.wait * 2); // the try failed: the next one comes later
      this.trying = false;
      this.tryAt = now + this.wait;
    } else if (this.trying && share <= REST_OK) {
      this.trying = false; // the higher ratio holds
      this.wait = REST_RETRY;
      this.tryAt = this.ratio < this.top ? now + this.wait : Infinity;
    } else if (!this.trying && this.ratio < this.top && now >= this.tryAt) {
      this.ratio = Math.min(this.top, this.ratio / STEP);
      this.trying = true;
    }
    this._open(now);
    return this.ratio;
  }
}
