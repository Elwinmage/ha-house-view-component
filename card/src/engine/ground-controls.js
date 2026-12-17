// The camera controls of the view: the orbit controls of three.js, with the picture following the pointer and the
// fingers (gestures.js). A slide moves the picture as far as the pointer went, in both directions of the screen, and
// a zoom holds what is under the pointer or between the fingers where it is; the target the camera turns around
// stays at its level all the while.
import { Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { centreShift, glideShare, levelShift, zoomShift } from './gestures.js';

const _right = new Vector3();
const _up = new Vector3();
const _dir = new Vector3();

export class GroundControls extends OrbitControls {
  constructor(camera, element) {
    super(camera, element);
    // the controls move in the plane of the screen (the picture then goes as far as the pointer did): update() puts
    // the target back at its level
    this.screenSpacePanning = true;
    /**
     * Where a zoom holds the picture: [x, y] from -1 to 1 across the view (up is positive), or null for its middle.
     * Set by the engine: under the pointer of the wheel, between the two fingers of a pinch.
     */
    this.anchor = null;
    /**
     * The share of what is left of a move that is made in a frame at 30 frames a second (see glideShare), or null
     * for the damping of the controls as three.js counts it, in frames. Needs the time of each frame (update).
     */
    this.glide = null;
  }

  /** @param {number|null} deltaTime  seconds since the previous frame (null: not known) */
  update(deltaTime = null) {
    // (the glide lasts the same time on a slow display as on a fast one)
    if (this.glide !== null && deltaTime > 0) this.dampingFactor = glideShare(this.glide, deltaTime);
    const cam = this.object;
    const y0 = this.target.y;
    const z0 = cam.zoom;
    const changed = super.update(deltaTime);
    // what the controls did in the plane of the screen lifted the target: given back along the line of sight
    // (the last bit of a number, which they may change while nothing moves, is not a lift)
    let lifted = this.target.y - y0;
    if (Math.abs(lifted) < 1e-9) lifted = 0;
    // the zoom changed (the wheel, a pinch): the picture is held where the engine said
    const hold = cam.zoom !== z0 && this.anchor ? zoomShift(this.anchor, this._half(), z0, cam.zoom) : null;
    if (hold) this._move(this.screenMove(hold[0], hold[1], lifted));
    else if (lifted) this._move(this.screenMove(0, 0, lifted));
    return changed;
  }

  /** Half the width and the height of what the camera sees at zoom 1. */
  _half() {
    const cam = this.object;
    return [(cam.right - cam.left) / 2, (cam.top - cam.bottom) / 2];
  }

  /**
   * The move of the camera and its target, [x, y, z], that takes the picture `sx` to the left and `sy` down (the
   * camera goes right and up in the plane of its screen) and leaves the target at its level. `lifted`: a height the
   * target already gained from a move of that kind, given back too.
   */
  screenMove(sx, sy, lifted = 0) {
    const q = this.object.quaternion;
    _right.set(1, 0, 0).applyQuaternion(q);
    _up.set(0, 1, 0).applyQuaternion(q);
    _dir.set(0, 0, -1).applyQuaternion(q);
    const x = _right.x * sx + _up.x * sy;
    const y = _right.y * sx + _up.y * sy;
    const z = _right.z * sx + _up.z * sy;
    const level = levelShift(y + lifted, _dir);
    return [x + level[0], y + level[1], z + level[2]];
  }

  /** The camera moved by (sx, sy) in the plane of its screen, its target kept at its level. */
  slide(sx, sy) {
    this._move(this.screenMove(sx, sy));
  }

  /** The move that brings the point of the picture at `at` (-1 to 1 across the view) to its middle. */
  centreMove(at) {
    const [sx, sy] = centreShift(at, this._half(), this.object.zoom);
    return this.screenMove(sx, sy);
  }

  /** The zoom set (within its limits), the picture held at `at` (-1 to 1 across the view). */
  zoomTo(zoom, at) {
    const cam = this.object;
    const z0 = cam.zoom;
    const z1 = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    if (z1 === z0) return;
    cam.zoom = z1;
    cam.updateProjectionMatrix();
    const [sx, sy] = zoomShift(at, this._half(), z0, z1);
    this.slide(sx, sy);
  }

  _move(m) {
    this.object.position.x += m[0];
    this.object.position.y += m[1];
    this.object.position.z += m[2];
    this.target.x += m[0];
    this.target.y += m[1];
    this.target.z += m[2];
  }
}
