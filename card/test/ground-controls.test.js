import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { GroundControls } from '../src/engine/ground-controls.js';

const W = 800;
const H = 600;

/** The canvas of the view, as far as the controls know it: they listen to it, and it tells them its size. */
function fakeCanvas() {
  const listeners = {};
  const root = { addEventListener() {}, removeEventListener() {} };
  return {
    listeners,
    style: {},
    clientWidth: W,
    clientHeight: H,
    addEventListener: (type, fn) => (listeners[type] = fn),
    removeEventListener: (type) => delete listeners[type],
    getRootNode: () => root,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
    setPointerCapture() {},
    releasePointerCapture() {},
  };
}

/** The view: an orthographic camera `polar` degrees off straight above its target, and its controls. */
function view(polar = 55, az = 30) {
  const cam = new THREE.OrthographicCamera(-20, 20, 15, -15, 0.1, 600);
  const target = new THREE.Vector3(3, 1, -2);
  const p = (polar * Math.PI) / 180;
  const a = (az * Math.PI) / 180;
  cam.position.set(target.x + 80 * Math.sin(p) * Math.sin(a), target.y + 80 * Math.cos(p), target.z + 80 * Math.sin(p) * Math.cos(a));
  const el = fakeCanvas();
  const controls = new GroundControls(cam, el);
  controls.target.copy(target);
  controls.minZoom = 0.2;
  controls.maxZoom = 9;
  controls.update();
  return { cam, controls, el };
}

/** Where a point of the world is on the canvas (px). */
function onScreen(cam, p) {
  cam.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(cam);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
}

/** The point at the level of the target that is under a point of the canvas. */
function under(cam, controls, [x, y]) {
  cam.updateMatrixWorld();
  const origin = new THREE.Vector3((x / W) * 2 - 1, 1 - (y / H) * 2, -1).unproject(cam);
  const dir = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
  const k = (controls.target.y - origin.y) / dir.y;
  return [origin.x + dir.x * k, controls.target.y, origin.z + dir.z * k];
}

const mouse = (x, y, button = 0) => ({
  pointerId: 1,
  pointerType: 'mouse',
  button,
  clientX: x,
  clientY: y,
  pageX: x,
  pageY: y,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  preventDefault() {},
});

describe('the camera controls of the view', () => {
  it('move the ground as far as the pointer went, sideways and upwards, whatever the tilt', () => {
    for (const polar of [20, 45, 60, 68]) {
      const { cam, controls, el } = view(polar);
      const from = [300, 380];
      const to = [470, 250];
      const ground = under(cam, controls, from);
      el.listeners.pointerdown(mouse(...from, 2)); // the right button moves the view
      el.listeners.pointermove(mouse(350, 330, 2));
      el.listeners.pointermove(mouse(...to, 2));
      el.listeners.pointerup(mouse(...to, 2));
      const now = onScreen(cam, ground);
      expect(now[0]).toBeCloseTo(to[0], 3);
      expect(now[1]).toBeCloseTo(to[1], 3);
      expect(controls.target.y).toBeCloseTo(1);
    }
  });

  it('zoom with the wheel where the pointer is', () => {
    const { cam, controls, el } = view();
    const at = [620, 170];
    const ground = under(cam, controls, at);
    controls.anchor = [(at[0] / W) * 2 - 1, 1 - (at[1] / H) * 2];
    for (let i = 0; i < 5; i++) el.listeners.wheel({ ...mouse(...at), deltaY: -120, deltaMode: 0 });
    expect(cam.zoom).toBeGreaterThan(1.3);
    const now = onScreen(cam, ground);
    expect(now[0]).toBeCloseTo(at[0], 3);
    expect(now[1]).toBeCloseTo(at[1], 3);
    expect(controls.target.y).toBeCloseTo(1);
  });

  it('zoom around the middle of the view when nothing says where', () => {
    const { cam, controls, el } = view();
    const middle = [controls.target.x, controls.target.y, controls.target.z];
    el.listeners.wheel({ ...mouse(620, 170), deltaY: -120, deltaMode: 0 });
    expect(cam.zoom).toBeGreaterThan(1);
    const now = onScreen(cam, middle);
    expect(now[0]).toBeCloseTo(W / 2, 3);
    expect(now[1]).toBeCloseTo(H / 2, 3);
  });

  it('still turn around the target, which does not move', () => {
    const { cam, controls, el } = view();
    const before = controls.getAzimuthalAngle();
    el.listeners.pointerdown(mouse(300, 300));
    el.listeners.pointermove(mouse(400, 300));
    el.listeners.pointerup(mouse(400, 300));
    expect(controls.getAzimuthalAngle()).not.toBeCloseTo(before, 2);
    expect(controls.target.toArray()).toEqual([3, 1, -2]);
    expect(onScreen(cam, [3, 1, -2])[0]).toBeCloseTo(W / 2, 3);
  });

  it('set a zoom that holds a point of the picture, within the limits', () => {
    const { cam, controls } = view(50, -40);
    const at = [150, 480];
    const ground = under(cam, controls, at);
    controls.zoomTo(2.4, [(at[0] / W) * 2 - 1, 1 - (at[1] / H) * 2]);
    expect(cam.zoom).toBe(2.4);
    const now = onScreen(cam, ground);
    expect(now[0]).toBeCloseTo(at[0], 3);
    expect(now[1]).toBeCloseTo(at[1], 3);
    controls.zoomTo(50, [0, 0]);
    expect(cam.zoom).toBe(9);
    const pos = cam.position.clone();
    controls.zoomTo(9, [0.5, 0.5]); // already there: nothing moves
    expect(cam.position.equals(pos)).toBe(true);
  });

  it('tell the move that brings a point of the picture to the middle', () => {
    const { cam, controls } = view(62, 10);
    const at = [640, 130];
    const ground = under(cam, controls, at);
    const move = new THREE.Vector3(...controls.centreMove([(at[0] / W) * 2 - 1, 1 - (at[1] / H) * 2]));
    expect(move.y).toBeCloseTo(0);
    cam.position.add(move);
    controls.target.add(move);
    const now = onScreen(cam, ground);
    expect(now[0]).toBeCloseTo(W / 2, 3);
    expect(now[1]).toBeCloseTo(H / 2, 3);
  });

  it('slide the camera in the plane of the screen', () => {
    const { cam, controls } = view(40, 0);
    const ground = under(cam, controls, [400, 300]);
    controls.slide(4, 0); // the camera goes 4 m to the right: the picture goes left by as much
    expect(onScreen(cam, ground)[0]).toBeCloseTo(W / 2 - (4 / 40) * W, 3);
    expect(controls.target.y).toBeCloseTo(1);
  });
  it('glide to a stop in the same time whatever the pace of the display', () => {
    /** The camera `seconds` after a turn was let go, on a display that draws `fps` frames a second. */
    const after = (fps, seconds, glide = 0.1) => {
      const { cam, controls, el } = view();
      controls.enableDamping = true;
      controls.dampingFactor = 0.1;
      controls.glide = glide;
      el.listeners.pointerdown(mouse(300, 300));
      el.listeners.pointermove(mouse(360, 300));
      el.listeners.pointermove(mouse(420, 310));
      el.listeners.pointerup(mouse(420, 310));
      for (let i = 0; i < Math.round(fps * seconds); i++) controls.update(1 / fps);
      return cam.position.clone();
    };
    const start = view().cam.position;
    const usual = after(30, 2);
    expect(usual.distanceTo(start)).toBeGreaterThan(5); // (the view did turn)
    for (const fps of [4, 15, 60]) expect(after(fps, 2).distanceTo(usual)).toBeLessThan(0.02);
    // half a second after, the glide is as far on a slow display as on the usual one
    expect(after(4, 0.5).distanceTo(after(30, 0.5))).toBeLessThan(0.02);
    // (counted in frames, as three.js does, the slow display would still be far from there)
    expect(after(4, 0.5, null).distanceTo(after(30, 0.5, null))).toBeGreaterThan(1);
  });

  it('keep the damping of three.js while no time is given for the frame', () => {
    const { controls } = view();
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.glide = 0.1;
    controls.update();
    expect(controls.dampingFactor).toBe(0.1);
    controls.update(0.2);
    expect(controls.dampingFactor).toBeGreaterThan(0.4);
  });
});
