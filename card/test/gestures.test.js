import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  FOLLOW_MOST,
  GLIDE_RATE,
  TILT_SLACK,
  TWIST_SLACK,
  afterSlack,
  bearing,
  centreShift,
  glideShare,
  levelShift,
  spread,
  tilted,
  together,
  turnAround,
  turnOf,
  zoomShift,
} from '../src/engine/gestures.js';

const HALF = [20, 15]; // half of what the camera sees at zoom 1

/** An orthographic camera looking at `target` from `polar` degrees off straight above, `az` degrees around. */
function camera(polar, az = 0, zoom = 1, target = [3, 1, -2]) {
  const cam = new THREE.OrthographicCamera(-HALF[0], HALF[0], HALF[1], -HALF[1], 0.1, 600);
  const p = (polar * Math.PI) / 180;
  const a = (az * Math.PI) / 180;
  cam.position.set(target[0] + 80 * Math.sin(p) * Math.sin(a), target[1] + 80 * Math.cos(p), target[2] + 80 * Math.sin(p) * Math.cos(a));
  cam.zoom = zoom;
  cam.lookAt(...target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

const axes = (cam) => ({
  right: new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion),
  up: new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion),
  dir: new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion),
});

/** Where a point of the world is in the picture, from -1 to 1. */
const seen = (cam, p) => {
  cam.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(cam);
  return [v.x, v.y];
};

/** Move the camera by [right, up] in the plane of its screen, then by what brings its target back to its level. */
function slide(cam, target, [sx, sy], most) {
  const { right, up, dir } = axes(cam);
  const move = right.multiplyScalar(sx).add(up.multiplyScalar(sy));
  const level = levelShift(move.y, dir, most);
  move.add(new THREE.Vector3(...level));
  cam.position.add(move);
  return [target[0] + move.x, target[1] + move.y, target[2] + move.z];
}

describe('the target kept at its level', () => {
  it('leaves the picture as it is: the ground follows the fingers, whatever the tilt', () => {
    for (const polar of [25, 45, 58, 65]) {
      const target = [3, 1, -2];
      const cam = camera(polar, 30);
      const ground = [10, 1, 4]; // a point of the ground, at the level of the target
      const before = seen(cam, ground);
      // the fingers went 4 m to the left and 6 m up in the picture: the camera goes the other way
      const moved = slide(cam, target, [4, -6]);
      const after = seen(cam, ground);
      expect(moved[1]).toBeCloseTo(1);
      expect((after[0] - before[0]) * HALF[0]).toBeCloseTo(-4);
      expect((after[1] - before[1]) * HALF[1]).toBeCloseTo(6);
    }
  });

  it('moves along the ground only when the camera looks from straight above', () => {
    expect(levelShift(0, { x: 0, y: -1, z: 0 })).toEqual([0, 0, 0]);
    // (nothing lifts the target there; a height that came from elsewhere is simply given back)
    expect(levelShift(0.5, { x: 0, y: -1, z: 0 })).toEqual([0, -0.5, 0]);
  });

  it('follows the fingers less in a view that skims the ground, where the target would run to the horizon', () => {
    const target = [3, 1, -2];
    const cam = camera(85);
    const ground = [3, 1, -2];
    const before = seen(cam, ground);
    const moved = slide(cam, target, [0, -2]);
    expect(moved[1]).toBeCloseTo(1);
    // the ground went FOLLOW_MOST times what the fingers did, not the 11 times the tilt asks for
    expect(Math.hypot(moved[0] - 3, moved[2] + 2)).toBeCloseTo(2 * FOLLOW_MOST);
    const after = seen(cam, ground);
    const went = (after[1] - before[1]) * HALF[1];
    expect(went).toBeGreaterThan(0);
    expect(went).toBeLessThan(2);
  });

  it('asks for nothing when nothing lifted the target', () => {
    expect(levelShift(0, { x: 0.5, y: -0.5, z: -0.7 })).toEqual([0, 0, 0]);
  });
});

describe('a zoom held under the fingers', () => {
  it('keeps the point of the ground under them where it is', () => {
    const target = [3, 1, -2];
    const cam = camera(55, -20);
    const ground = [-6, 1, 5];
    const at = seen(cam, ground);
    const shift = zoomShift(at, HALF, 1, 2.5);
    cam.zoom = 2.5;
    cam.updateProjectionMatrix();
    const moved = slide(cam, target, shift);
    const after = seen(cam, ground);
    expect(after[0]).toBeCloseTo(at[0]);
    expect(after[1]).toBeCloseTo(at[1]);
    expect(moved[1]).toBeCloseTo(1);
  });

  it('does not move the view when the fingers are at its middle, or the zoom did not change', () => {
    for (const v of zoomShift([0, 0], HALF, 1, 3)) expect(v).toBeCloseTo(0);
    for (const v of zoomShift([0.4, -0.7], HALF, 2, 2)) expect(v).toBeCloseTo(0);
  });
});

describe('a long press', () => {
  it('brings the point pressed to the middle of the view', () => {
    const target = [3, 1, -2];
    const cam = camera(50, 70, 1.8);
    const ground = [9, 1, -7];
    const at = seen(cam, ground);
    slide(cam, target, centreShift(at, HALF, cam.zoom));
    const after = seen(cam, ground);
    expect(after[0]).toBeCloseTo(0);
    expect(after[1]).toBeCloseTo(0);
  });
});

describe('two fingers that turn', () => {
  it('are told by the line between them, the short way round', () => {
    expect(spread([0, 0], [30, 40])).toBe(50);
    expect(bearing([0, 0], [10, 0])).toBe(0);
    expect(bearing([0, 0], [0, 10])).toBeCloseTo(Math.PI / 2); // (clockwise on a screen, whose y goes down)
    expect(turnOf(0.1, 0.3)).toBeCloseTo(0.2);
    expect(turnOf(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(turnOf(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2);
    expect(turnOf(0, 4 * Math.PI + 0.3)).toBeCloseTo(0.3);
  });

  it('turn the camera around what is between them: the ground there stays, the rest goes round', () => {
    const cam = camera(55, 10);
    const pivot = [8, 5];
    const under = [8, 1, 5];
    const aside = [14, 1, 5];
    const before = { under: seen(cam, under), aside: seen(cam, aside) };
    const angle = 0.6;
    const target = turnAround([3, 1, -2], pivot, angle);
    cam.position.set(...turnAround(cam.position.toArray(), pivot, angle));
    cam.lookAt(...target);
    expect(target[1]).toBe(1);
    const after = { under: seen(cam, under), aside: seen(cam, aside) };
    expect(after.under[0]).toBeCloseTo(before.under[0]);
    expect(after.under[1]).toBeCloseTo(before.under[1]);
    // the camera went anticlockwise seen from above: what it shows turns clockwise, as the fingers did
    const a0 = Math.atan2(-(before.aside[1] - before.under[1]) * HALF[1], (before.aside[0] - before.under[0]) * HALF[0]);
    const a1 = Math.atan2(-(after.aside[1] - after.under[1]) * HALF[1], (after.aside[0] - after.under[0]) * HALF[0]);
    expect(turnOf(a0, a1)).toBeGreaterThan(0.3);
  });

  it('are not followed until they mean it, and then without a jump', () => {
    const gate = afterSlack(TWIST_SLACK);
    expect(gate(0.05)).toBe(0);
    expect(gate(-0.04)).toBe(0); // (back and forth: a pinch)
    expect(gate(0.06)).toBe(0);
    expect(gate(0.08)).toBe(0); // the slack is used up by this one: it is swallowed with it
    expect(gate(0.02)).toBe(0.02);
    expect(gate(-0.5)).toBe(-0.5);
  });
});

describe('two fingers that slide together', () => {
  it('tilt the view by what both did the same way', () => {
    const acc = [0, 0];
    expect(together(acc, 0, -5)).toBe(0); // the second finger has not followed yet
    expect(together(acc, 1, -5)).toBe(-5);
    expect(acc).toEqual([0, 0]);
    expect(together(acc, 0, -3)).toBe(0);
    expect(together(acc, 1, -7)).toBe(-3); // (4 px ahead: counted when the other one catches up)
    expect(together(acc, 0, -4)).toBe(-4);
  });

  it('slide nothing together when they go opposite ways: a pinch, a twist', () => {
    const acc = [0, 0];
    expect(together(acc, 0, -6)).toBe(0);
    expect(together(acc, 1, 6)).toBe(0);
    expect(acc).toEqual([0, 0]);
    expect(together(acc, 0, -6)).toBe(0);
    expect(together(acc, 1, 5)).toBe(0);
  });

  it('forget what one finger did alone long ago', () => {
    const acc = [0, 0];
    for (let i = 0; i < 20; i++) together(acc, 0, 10); // one finger went 200 px down, the other stood still
    expect(acc[0]).toBeLessThanOrEqual(12);
    // both go up now: the old slide is cancelled at once, then they count together
    expect(together(acc, 1, -4)).toBe(0);
    expect(together(acc, 0, -4)).toBe(0);
    expect(together(acc, 1, -4)).toBe(-4);
  });

  it('and only past a few pixels', () => {
    const gate = afterSlack(TILT_SLACK);
    expect(gate(-3)).toBe(0);
    expect(gate(-6)).toBe(0);
    expect(gate(-2)).toBe(-2);
  });
});

describe('a camera tilted around its target', () => {
  const polarOf = (pos, target) => Math.atan2(Math.hypot(pos[0] - target[0], pos[2] - target[2]), pos[1] - target[1]);

  it('keeps its distance and its side, and goes down towards the ground', () => {
    const target = [3, 1, -2];
    const cam = camera(40, 25);
    const pos = cam.position.toArray();
    const next = tilted(pos, target, 0.2, 0, Math.PI / 2 - 0.02);
    expect(Math.hypot(next[0] - 3, next[1] - 1, next[2] + 2)).toBeCloseTo(80);
    expect(polarOf(next, target)).toBeCloseTo((40 * Math.PI) / 180 + 0.2);
    expect(Math.atan2(next[0] - 3, next[2] + 2)).toBeCloseTo((25 * Math.PI) / 180);
  });

  it('stops at the limits of the view', () => {
    const target = [0, 0, 0];
    const pos = camera(80, 0, 1, target).position.toArray();
    const max = Math.PI / 2 - 0.02;
    expect(polarOf(tilted(pos, target, 1, 0, max), target)).toBeCloseTo(max);
    const top = tilted(pos, target, -3, 0, max);
    expect(polarOf(top, target)).toBeCloseTo(1e-4);
    // from straight above it comes back down on the side of the bottom of the picture
    const again = tilted([0, 80, 0], target, 0.5, 0, max);
    expect(again[0]).toBeCloseTo(0);
    expect(again[2]).toBeGreaterThan(0);
    expect(tilted([1, 2, 3], [1, 2, 3], 0.5, 0, max)).toEqual([1, 2, 3]);
  });
});

describe('the glide of the camera to a stop', () => {
  it('is the one of the controls at the pace it is told for', () => {
    expect(glideShare(0.1, 1 / GLIDE_RATE)).toBeCloseTo(0.1, 12);
    expect(glideShare(0.25, 1 / GLIDE_RATE)).toBeCloseTo(0.25, 12);
  });

  it('leaves as much of a move after as long, whatever the display draws', () => {
    /** What is left of a move after `seconds`, drawn at `fps` frames a second. */
    const left = (fps, seconds) => {
      let rest = 1;
      for (let i = 0; i < Math.round(fps * seconds); i++) rest *= 1 - glideShare(0.1, 1 / fps);
      return rest;
    };
    expect(left(30, 0.8)).toBeCloseTo(Math.pow(0.9, 24), 12);
    for (const fps of [2.5, 18.75, 60, 150]) expect(left(fps, 0.8)).toBeCloseTo(left(30, 0.8), 9);
    expect(left(30, 2)).toBeLessThan(0.002); // (two seconds end a glide)
    // counted in frames, as the controls do, a display at 3.5 frames a second would still be half way after two
    expect(Math.pow(0.9, 7)).toBeGreaterThan(0.45);
  });

  it('makes more of the move in a longer frame, never all of it, and no more than a second of it', () => {
    expect(glideShare(0.1, 1 / 60)).toBeLessThan(0.1);
    expect(glideShare(0.1, 0.3)).toBeGreaterThan(0.6);
    expect(glideShare(0.1, 1)).toBeLessThan(1);
    expect(glideShare(0.1, 60)).toBe(glideShare(0.1, 1));
  });
});
