// The cars as they are drawn: built from their silhouette, parked where the user put them, and what they show
// when they are away, in trouble or short of fuel.
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';

import { buildVehicles, bodyShape, parkedY } from '../src/engine/vehicles-3d.js';
import { VEHICLES, normalizeVehicle, setVehicleCatalog, sideProfile, vehicleModel } from '../src/vehicles.js';

const car = (over = {}) => normalizeVehicle({ id: 'x3', model: 'suv', at: [4, -2], rot: 90, ...over });
const box = (o) => new THREE.Box3().setFromObject(o);

beforeEach(() => setVehicleCatalog({}));

describe('bodyShape', () => {
  it('cuts the two wheel arches into the floor of every silhouette', () => {
    for (const m of VEHICLES) {
      const p = sideProfile(m);
      const pts = bodyShape(p).getPoints(12);
      const xs = pts.map((q) => q.x);
      const ys = pts.map((q) => q.y);
      expect(Math.min(...xs)).toBeCloseTo(-m.length / 2, 5);
      expect(Math.max(...xs)).toBeCloseTo(m.length / 2, 5);
      expect(Math.min(...ys)).toBeCloseTo(p.floor, 5);
      expect(Math.max(...ys)).toBeCloseTo(p.belt, 5);
      // over each hub the body stops at the top of its arch
      for (const axle of p.axles) {
        const over = pts.filter((q) => Math.abs(q.x - axle) < 0.03 && q.y < p.belt - 0.01);
        expect(over.length).toBeGreaterThan(0);
        for (const q of over) expect(q.y).toBeCloseTo(p.radius + p.arch, 1);
      }
      expect(pts.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))).toBe(true);
    }
  });
});

describe('buildVehicles', () => {
  it('builds every silhouette at its size, its wheels on the ground', () => {
    for (const m of VEHICLES) {
      const built = buildVehicles([car({ model: m.id, at: [0, 0], rot: 0 })]);
      expect(built.count).toBe(1);
      const it_ = built.items[0];
      const size = box(it_.solid).getSize(new THREE.Vector3());
      expect(size.x).toBeGreaterThan(m.length - 0.12);
      expect(size.x).toBeLessThan(m.length + 0.02);
      expect(size.z).toBeGreaterThan(m.width - 0.12);
      expect(size.z).toBeLessThan(m.width + 0.02);
      expect(box(it_.solid).min.y).toBeCloseTo(0, 2);
      // (a car without a roof stops at the top of its windscreen)
      expect(box(it_.solid).max.y).toBeLessThan(m.height + 0.03);
      expect(box(it_.solid).max.y).toBeGreaterThan(m.height - 0.12);
      built.dispose();
    }
  });

  it('parks a car where it was put, turned as asked, on its floor or on the ground', () => {
    const ground = (x, z) => 10 + x + z;
    const built = buildVehicles([car(), car({ id: 'cab', model: 'convertible', at: [1, 1], level: 'rdc', base: 0.3 })], ground);
    const [x3, cab] = built.items;
    expect(x3.group.position.toArray()).toEqual([4, 12, -2]);
    expect(x3.group.rotation.y).toBeCloseTo(Math.PI / 2);
    expect(cab.group.position.toArray()).toEqual([1, 0.3, 1]);
    // no ground to ask: the height it was parked at
    expect(buildVehicles([car({ base: 2 })]).items[0].group.position.y).toBe(2);
  });

  it('follows the pointer while it is dragged, without being built again', () => {
    const ground = (x, z) => 10 + x + z;
    const built = buildVehicles([car()], ground);
    const it_ = built.items[0];
    const mesh = it_.body;
    // out on the ground, then onto the floor of a room, turned and raised
    expect(built.place('x3', car({ at: [6, 1] }))).toBe(true);
    expect(it_.group.position.toArray()).toEqual([6, 17, 1]);
    expect(built.place('x3', car({ at: [2, 3], level: 'rdc', base: 0.2, lift: 0.1, rot: 180 }))).toBe(true);
    expect(it_.group.position.x).toBe(2);
    expect(it_.group.position.y).toBeCloseTo(0.3);
    expect(it_.group.position.z).toBe(3);
    expect(it_.group.rotation.y).toBeCloseTo(Math.PI);
    expect(it_.v.level).toBe('rdc');
    expect(it_.body).toBe(mesh);
    // a car that is not there, or one that lost its place
    expect(built.place('nope', car())).toBe(false);
    expect(built.place('x3', car({ at: null }))).toBe(false);
    // the height a car is parked at
    expect(parkedY(car({ base: 2 }))).toBe(2);
    expect(parkedY(car({ base: 2, lift: 0.5 }), ground)).toBe(12.5);
    expect(parkedY(car({ base: 2, level: 'rdc' }), ground)).toBe(2);
  });

  it('leaves out a car that has no place, or that is hidden', () => {
    const built = buildVehicles([car({ at: null }), car({ id: 'b', hidden: true }), car({ id: 'c' })]);
    expect(built.items.map((i) => i.id)).toEqual(['c']);
    expect(buildVehicles(null).count).toBe(0);
  });

  it('answers a click with the id of the car, at home and away', () => {
    const built = buildVehicles([car()]);
    expect(built.pickables).toHaveLength(2);
    for (const m of built.pickables) expect(m.userData.vehicle).toBe('x3');
  });

  it('draws the car in its colour, then in the paint it reports', () => {
    const built = buildVehicles([car({ color: '#112233' }), car({ id: 'b' })]);
    expect(built.items[0].paint.color.getHexString()).toBe('112233');
    expect(built.items[1].paint.color.getHexString()).toBe(vehicleModel('suv').color.slice(1));
    built.setState({ b: { paint: '#a01020' } });
    expect(built.items[1].paint.color.getHexString()).toBe('a01020');
  });

  it('gives way to an outline on the ground while the car is away', () => {
    const built = buildVehicles([car()]);
    const it_ = built.items[0];
    expect(it_.solid.visible).toBe(true);
    expect(it_.ghost.visible).toBe(false);
    built.setState({ x3: { away: true } });
    expect(it_.solid.visible).toBe(false);
    expect(it_.ghost.visible).toBe(true);
    // the outline is the footprint of the car, in dashes lying on the ground
    const size = box(it_.outline).getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(it_.model.length, 2);
    expect(size.z).toBeCloseTo(it_.model.width, 2);
    expect(size.y).toBeCloseTo(0, 5);
    const dashed = it_.outline.geometry.getAttribute('position').count / 6; // two triangles per piece of a dash
    expect(dashed).toBeGreaterThan(100);
    // a third of the way round is left open between the dashes
    const whole = (2 * (it_.model.length + it_.model.width)) / 0.05;
    expect(dashed).toBeLessThan(whole * 0.8);
    expect(dashed).toBeGreaterThan(whole * 0.5);
    built.setState({});
    expect(it_.solid.visible).toBe(true);
    expect(it_.ghost.visible).toBe(false);
  });

  it('flashes red under a warning sign when the car reports a problem', () => {
    const built = buildVehicles([car()]);
    const it_ = built.items[0];
    expect(it_.warn.visible).toBe(false);
    built.setState({ x3: { problem: true } });
    expect(it_.warn.visible).toBe(true);
    expect(it_.low.visible).toBe(false);
    expect(it_.warn.position.x).toBe(0);
    expect(it_.warn.position.y).toBeGreaterThan(it_.model.height);
    expect(it_.paint.emissive.getHexString()).toBe('e53935');
    const seen = new Set();
    for (let t = 0; t < 1; t += 0.05) {
      built.tick(t);
      seen.add(it_.paint.emissiveIntensity.toFixed(2));
      expect(it_.paint.emissiveIntensity).toBeGreaterThan(0.1);
      expect(it_.warn.material.opacity).toBeGreaterThan(0.3);
      expect(it_.warn.material.opacity).toBeLessThanOrEqual(1);
    }
    expect(seen.size).toBeGreaterThan(5);
    // the problem gone, the paint is itself again
    built.setState({ x3: {} });
    built.tick(0.2);
    expect(it_.warn.visible).toBe(false);
    expect(it_.paint.emissiveIntensity).toBe(0);
    expect(it_.paint.emissive.getHexString()).toBe('000000');
  });

  it('keeps the warning over the outline of a car that is away', () => {
    const built = buildVehicles([car()]);
    const it_ = built.items[0];
    built.setState({ x3: { away: true, problem: true } });
    expect(it_.warn.visible).toBe(true);
    expect(it_.warn.position.y).toBeLessThan(it_.model.height);
    expect(it_.outline.material.color.getHexString()).toBe('e53935');
    built.tick(0);
    const a = it_.outline.material.opacity;
    built.tick(0.15);
    expect(it_.outline.material.opacity).not.toBe(a);
    built.setState({ x3: { away: true } });
    built.tick(0.15);
    expect(it_.outline.material.opacity).toBe(0.95);
    expect(it_.outline.material.color.getHexString()).toBe('f2f6fb');
  });

  it('blinks an orange sign when the tank or the battery is low, beside the warning when both are raised', () => {
    const built = buildVehicles([car()]);
    const it_ = built.items[0];
    built.setState({ x3: { low: true, kind: 'fuel' } });
    expect(it_.low.visible).toBe(true);
    expect(it_.low.userData.kind).toBe('fuel');
    expect(it_.low.position.x).toBe(0);
    built.tick(0);
    const a = it_.low.material.opacity;
    built.tick(0.2);
    expect(it_.low.material.opacity).not.toBe(a);
    built.setState({ x3: { low: true, kind: 'battery', problem: true } });
    expect(it_.low.userData.kind).toBe('battery');
    expect(it_.warn.position.x).toBeLessThan(0);
    expect(it_.low.position.x).toBeGreaterThan(0);
    // the same kind again: the sign is kept
    const kept = it_.low.material;
    built.setState({ x3: { low: true, kind: 'battery' } });
    expect(it_.low.material).toBe(kept);
  });

  it('lights the lamps of a car whose lights are on', () => {
    const built = buildVehicles([car()]);
    const it_ = built.items[0];
    expect(it_.front.emissiveIntensity).toBe(0);
    built.setState({ x3: { lights: true } });
    expect(it_.front.emissiveIntensity).toBeGreaterThan(1);
    expect(it_.back.emissiveIntensity).toBeGreaterThan(1);
    built.setState({ x3: {} });
    expect(it_.front.emissiveIntensity).toBe(0);
    expect(it_.back.emissiveIntensity).toBe(0.25);
  });

  it('folds the top of a convertible when the car says it is open', () => {
    const built = buildVehicles([car({ id: 'cab', model: 'convertible' }), car()]);
    const [cab, x3] = built.items;
    expect(cab.closed.visible).toBe(true);
    expect(cab.open.visible).toBe(false);
    built.setState({ cab: { roofOpen: true }, x3: { roofOpen: true } });
    expect(cab.closed.visible).toBe(false);
    expect(cab.open.visible).toBe(true);
    expect(cab.open.children.length).toBeGreaterThan(3);
    // a hard roof stays where it is
    expect(x3.closed.visible).toBe(true);
    expect(x3.open.visible).toBe(false);
    built.setState({});
    expect(cab.closed.visible).toBe(true);
  });

  it('draws a car that has no roof open, whatever is said', () => {
    setVehicleCatalog({
      buggy: {
        name: { en: 'Buggy' },
        length: 3.4,
        width: 1.6,
        height: 1.3,
        wheelbase: 2.2,
        wheel: 0.66,
        hood: 0.3,
        windscreen: 0.12,
        rear_window: 0,
        deck: 0.2,
        belt: 0.6,
        roof: 'none',
      },
    });
    const built = buildVehicles([car({ model: 'buggy' })]);
    const it_ = built.items[0];
    expect(it_.open.visible).toBe(true);
    built.setState({ x3: { roofOpen: false } });
    expect(it_.open.visible).toBe(true);
    expect(it_.closed.visible).toBe(false);
    // (its dashes and their edge, and the shell of its body: no cabin to show)
    expect(it_.ghost.children).toHaveLength(3);
  });

  it('frees what it built', () => {
    const built = buildVehicles([car()]);
    let freed = 0;
    built.group.traverse((o) => {
      if (o.geometry) o.geometry.addEventListener('dispose', () => freed++);
    });
    built.dispose();
    expect(freed).toBeGreaterThan(10);
    expect(built.group.children).toHaveLength(0);
  });
});
