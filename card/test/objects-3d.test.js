// The placed objects as they are drawn: at their place and size, standing on their floor or on the ground, lit by
// their entity.
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { boxUV, buildPlacedObjects, lookSurface, objectMeshes, standY } from '../src/engine/objects-3d.js';
import { setMaterialCatalog } from '../src/materials.js';
import { normalizePlaced } from '../src/objects.js';

const chair = {
  name: { en: 'Chair' },
  category: 'seating',
  parts: [
    { shape: 'box', width: 0.4, height: 0.45, depth: 0.4, color: '#8a6a45' },
    { shape: 'cylinder', width: 0.1, height: 0.5, depth: 0.1, elevation: 0.45, color: '#b8915f', tint: true },
  ],
};
const catalog = { chair };
const box = (o) => new THREE.Box3().setFromObject(o);
const obj = (over = {}) => normalizePlaced({ id: 'c1', object: 'chair', at: [2, -1], ...over });

describe('buildPlacedObjects', () => {
  it('draws an object at its place and size, turned', () => {
    const built = buildPlacedObjects(
      [obj({ rot: 90 }), obj({ id: 'away' }), obj({ id: 'hid', hidden: true }), obj({ id: 'n', at: null })],
      catalog,
    );
    expect(built.count).toBe(2);
    const b = box(built.items[0].group);
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(b.max.y).toBeCloseTo(0.95, 5);
    // turned a quarter: still 0.4 wide both ways (the footprint is square), centred on its place
    expect((b.min.x + b.max.x) / 2).toBeCloseTo(2, 5);
    expect((b.min.z + b.max.z) / 2).toBeCloseTo(-1, 5);
    expect(built.items[0].group.rotation.y).toBeCloseTo(Math.PI / 2, 6);
    expect(built.pickables[0].userData).toEqual({ object: 'c1' });
    built.dispose();
    expect(built.group.children).toHaveLength(0);
  });

  it('stretches an object to its own size, and stands it on its floor or on the ground', () => {
    const ground = (x, z) => x + z; // 1 under (2, -1)
    const built = buildPlacedObjects(
      [obj({ size: [0.8, 1.9, 0.8] }), obj({ id: 'up', level: 'l1', base: 3 }), obj({ id: 'gone', object: 'nothing', size: [1, 2, 1] })],
      catalog,
      ground,
    );
    let b = box(built.items[0].group);
    expect(b.max.y - b.min.y).toBeCloseTo(1.9, 5);
    expect(b.max.x - b.min.x).toBeCloseTo(0.8, 5);
    expect(b.min.y).toBeCloseTo(1, 5);
    expect(box(built.items[1].group).min.y).toBeCloseTo(3, 5);
    // an entry no longer in the catalog: a grey box of its size
    b = box(built.items[2].group);
    expect(built.items[2].missing).toBe(true);
    expect(b.max.y - b.min.y).toBeCloseTo(2, 5);
    expect(standY(obj({ level: 'l1', base: 2 }), ground)).toBe(2);
    expect(standY(obj({ base: 0.5 }))).toBe(0.5);
    expect(standY(obj({}), ground)).toBe(1);
  });

  it('moves an object without building it again, and lights it', () => {
    const built = buildPlacedObjects([obj(), obj({ id: 'c2', color: '#ff0000' })], catalog);
    expect(built.place('c1', obj({ at: [5, 6], rot: 180 }))).toBe(true);
    expect(built.items[0].group.position.x).toBe(5);
    expect(built.items[0].group.rotation.y).toBeCloseTo(Math.PI, 6);
    expect(built.place('nope', obj())).toBe(false);
    expect(built.place('c1', obj({ at: null }))).toBe(false);
    built.setState({ c1: { on: true, glow: '#00ff00' } });
    const m = built.items[0].meshes[0].material;
    expect(m.emissive.getHexString()).toBe('00ff00');
    expect(m.emissiveIntensity).toBeGreaterThan(0);
    expect(built.items[1].meshes[0].material.emissiveIntensity).toBe(0);
    built.setState(null);
    expect(m.emissiveIntensity).toBe(0);
    // the colour chosen goes to the parts marked `tint`: the cylinder is red, in a mesh of its own
    const colors = built.items[1].meshes.map((x) => x.material.color.getHexString());
    expect(colors).toContain('ff0000');
    expect(built.items[1].meshes).toHaveLength(2);
    expect(buildPlacedObjects(null).count).toBe(0);
  });
});

describe('the materials of a placed object', () => {
  afterEach(() => setMaterialCatalog({}));
  const oak = { name: { en: 'Oak' }, category: 'wood', surface: { color: '#c9a46c', roughness: 0.6, tile: 0.5 } };
  const steel = { name: { en: 'Steel' }, category: 'metal', metalness: 0.9, surface: { color: '#b4b9be' } };

  it('draws the parts of one colour with the material chosen for them, recoloured when asked', () => {
    setMaterialCatalog({ oak, steel });
    const o = normalizePlaced({
      id: 'a',
      object: 'chair',
      at: [0, 0],
      looks: { '#8a6a45': { material: 'oak' }, '#b8915f': { material: 'steel', color: '#ff0000' } },
    });
    const meshes = objectMeshes(chair, o, [0.4, 0.95, 0.4]);
    expect(meshes).toHaveLength(2);
    const [wood, metal] = meshes;
    // no canvas in the tests: the plain colour of the surface stands for its texture
    expect(wood.material.color.getHexString()).toBe('c9a46c');
    expect(wood.material.roughness).toBe(0.6);
    expect(metal.material.metalness).toBe(0.9);
    expect(metal.material.color.getHexString()).toBe('ff0000');
    expect(wood.geometry.attributes.uv).toBeDefined();
    // an unknown material: the plain colour
    const lost = normalizePlaced({ id: 'b', object: 'chair', at: [0, 0], looks: { '#8a6a45': { material: 'gone' } } });
    expect(objectMeshes(chair, lost, [0.4, 0.95, 0.4])[0].material.color.getHexString()).toBe('8a6a45');
    expect(lookSurface({ material: 'gone' })).toBeNull();
    expect(lookSurface({ material: 'oak', color: '#000000', recolored: true }).color).toBe('#000000');
    expect(lookSurface({ material: 'oak', color: '#000000', recolored: false })).toBe(oak.surface);
  });

  it('lays a texture at its real scale on each face', () => {
    const g = boxUV(new THREE.BoxGeometry(1, 2, 0.5).toNonIndexed(), 0.5);
    const uv = g.attributes.uv;
    const nor = g.attributes.normal;
    const pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const up = Math.abs(nor.getY(i)) > 0.5;
      const side = Math.abs(nor.getX(i)) > 0.5;
      const want = up ? [pos.getX(i), pos.getZ(i)] : side ? [pos.getZ(i), pos.getY(i)] : [pos.getX(i), pos.getY(i)];
      expect(uv.getX(i)).toBeCloseTo(want[0] / 0.5, 6);
      expect(uv.getY(i)).toBeCloseTo(want[1] / 0.5, 6);
    }
  });
});

describe('the parts of an object that light up', () => {
  const tv = {
    name: { en: 'TV' },
    parts: [
      { shape: 'box', width: 1, height: 0.6, depth: 0.05, color: '#111111' },
      { shape: 'box', width: 0.9, height: 0.5, depth: 0.01, z: 0.03, elevation: 0.05, color: '#1b2430', glow: 'screen' },
      { shape: 'box', width: 0.01, height: 0.01, depth: 0.01, z: 0.03, color: '#5aa9ff', glow: 'led' },
    ],
  };
  const lamp = {
    name: { en: 'Lamp' },
    parts: [{ shape: 'cylinder', width: 0.3, height: 0.2, depth: 0.3, elevation: 1, color: '#d9cbb2', glow: 'lamp' }],
  };
  const place = (id, object, over = {}) => normalizePlaced({ id, object, at: [2, 3], room: 'r1', rot: 90, ...over });

  it('light the screen, the power light and the shade with their entity', () => {
    const built = buildPlacedObjects([place('t', 'tv'), place('l', 'lamp', { room: null })], { tv, lamp });
    const [t, l] = built.items;
    expect(t.screens).toHaveLength(1);
    expect(t.leds).toHaveLength(1);
    expect(l.lamps).toHaveLength(1);
    expect(built.animated).toBe(false);
    // on standby: the power light red, breathing; the screen dark
    built.setState({ t: { on: false, mode: 'standby', glow: null, screen: { kind: 'tv' }, light: true } });
    expect(t.leds[0].material.emissive.getHexString()).toBe('ff2a2a');
    expect(t.screens[0].material.emissiveIntensity).toBe(0);
    expect(built.animated).toBe(true);
    built.tick(1);
    expect(t.leds[0].material.emissiveIntensity).toBeGreaterThan(0.3);
    expect(built.lights()).toEqual([]);
    // playing: the screen glows (no canvas here: a plain colour), the light it throws is in front of it
    built.setState({
      t: { on: true, mode: 'playing', glow: null, screen: { kind: 'tv', label: 'HDMI 1' }, light: true },
      l: { on: true, mode: 'on', glow: null, lamp: '#ff0000', light: true },
    });
    expect(t.screens[0].material.emissiveIntensity).toBe(1);
    expect(t.leds[0].material.emissive.getHexString()).toBe('5aa9ff');
    expect(l.lamps[0].material.emissive.getHexString()).toBe('ff0000');
    expect(built.tick(2)).toBe(true);
    expect(built.tick(2.1)).toBe(false); // the light follows the screen a few times a second
    const lights = built.lights();
    expect(lights.map((x) => [x.id, x.room])).toEqual([
      ['object:t', 'r1'],
      ['object:l', 'outdoor'],
    ]);
    // turned a quarter: the front of the screen (+z) looks toward +x
    expect(lights[0].pos[0]).toBeGreaterThan(2.4);
    expect(lights[0].pos[2]).toBeCloseTo(3, 1);
    expect(lights[1].color).toBe('#ff0000');
    // off: all dark, no light
    built.setState({ t: { on: false, mode: 'off', glow: null, screen: { kind: 'tv' }, light: true } });
    expect(t.screens[0].material.emissiveIntensity).toBe(0);
    expect(t.leds[0].material.emissiveIntensity).toBe(0);
    expect(built.lights()).toEqual([]);
    // a screen without its light thrown in the room
    built.setState({ t: { on: true, mode: 'on', glow: null, screen: { kind: 'tv' }, light: false } });
    expect(built.tick(5)).toBe(false);
    expect(built.lights()).toEqual([]);
    built.setState({ t: { on: true, mode: 'paused', glow: null, screen: { kind: 'tv' }, light: true } });
    built.tick(9);
    expect(built.lights()[0].brightness).toBeCloseTo(0.25, 6);
    built.dispose();
  });

  it('keep the light of a screen and of a lamp where they are', () => {
    const t = buildPlacedObjects([place('t', 'tv')], { tv }).items[0];
    expect(t.anchor.z).toBeGreaterThan(0.4);
    const l = buildPlacedObjects([place('l', 'lamp')], { lamp }).items[0];
    expect(l.anchor.y).toBeCloseTo(1.1, 5);
    expect(buildPlacedObjects([place('c', 'chair')], catalog).items[0].anchor).toBeNull();
  });
});

describe('an object on another', () => {
  it('stands on the top it was put on, even outside, raised by its lift', () => {
    const ground = () => 7;
    expect(standY(normalizePlaced({ at: [0, 0], base: 0.75, on: 'desk' }), ground)).toBe(0.75);
    expect(standY(normalizePlaced({ at: [0, 0], base: 0.75 }), ground)).toBe(7);
    expect(standY(normalizePlaced({ at: [0, 0], base: 0.75, level: 'l0', lift: 1.2 }), ground)).toBeCloseTo(1.95, 6);
  });
});
