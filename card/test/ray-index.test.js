import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { BACK, BOTH, FRONT, anyHit, rayIndex } from '../src/engine/ray-index.js';

/** A random number of a sequence that is the same at every run. */
function random(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Walls of a level, as geometry.js makes them: boxes of every size, merged into one geometry (with an index). */
function walls(rnd, n = 40) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.BoxGeometry(0.5 + rnd() * 6, 2.5, 0.2);
    g.rotateY(rnd() * Math.PI);
    g.translate(rnd() * 20 - 10, 1.25, rnd() * 20 - 10);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

const indexOf = (mesh) => {
  mesh.updateMatrixWorld(true);
  const g = mesh.geometry;
  return rayIndex(g.attributes.position.array, g.index ? g.index.array : null, mesh.matrixWorld.elements);
};

/** What three.js answers: something of `mesh` on the ray closer than `far`. */
function threeSays(mesh, o, d, far) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d), 0, Infinity);
  return ray.intersectObject(mesh, false).some((h) => h.distance < far);
}

describe('a ray against the triangles of a mesh', () => {
  it('says what three.js says, for rays of every kind, through a mesh moved, turned and scaled', () => {
    const rnd = random();
    for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) {
      const mesh = new THREE.Mesh(walls(rnd), new THREE.MeshBasicMaterial({ side }));
      mesh.position.set(3, -1, 2);
      mesh.rotation.set(0.1, 0.7, -0.05);
      mesh.scale.set(1.2, 0.9, 1.1);
      const ix = indexOf(mesh);
      const our = side === THREE.FrontSide ? FRONT : side === THREE.BackSide ? BACK : BOTH;
      let hits = 0;
      for (let i = 0; i < 600; i++) {
        const o = [rnd() * 60 - 30, 5 + rnd() * 40, rnd() * 60 - 30];
        const to = [rnd() * 24 - 12, rnd() * 3, rnd() * 24 - 12];
        const len = Math.hypot(to[0] - o[0], to[1] - o[1], to[2] - o[2]);
        const d = [(to[0] - o[0]) / len, (to[1] - o[1]) / len, (to[2] - o[2]) / len];
        const far = len * (0.3 + rnd());
        const ours = anyHit(ix, o, d, far, our);
        expect(ours).toBe(threeSays(mesh, o, d, far));
        if (ours) hits++;
      }
      expect(hits).toBeGreaterThan(20); // (rays that hit, and rays that miss, both tried)
      expect(hits).toBeLessThan(540);
    }
  });

  it('reads a geometry without index, and only the triangles of its draw range', () => {
    const plane = new THREE.PlaneGeometry(2, 2).toNonIndexed(); // (two triangles, facing +z)
    const m = new THREE.Matrix4().elements;
    const all = rayIndex(plane.attributes.position.array, null, m);
    expect(all.n).toBe(2);
    expect(anyHit(all, [0.5, 0.5, 5], [0, 0, -1], 10)).toBe(true);
    expect(anyHit(all, [-0.5, -0.5, 5], [0, 0, -1], 10)).toBe(true);
    expect(anyHit(all, [0.5, 0.5, 5], [0, 0, -1], 4.9)).toBe(false); // (beyond `far`)
    expect(anyHit(all, [0.5, 0.5, -5], [0, 0, 1], 10)).toBe(false); // (its back)
    expect(anyHit(all, [0.5, 0.5, -5], [0, 0, 1], 10, BACK)).toBe(true);
    expect(anyHit(all, [3, 0.5, 5], [0, 0, -1], 10, BOTH)).toBe(false); // (beside it)
    expect(anyHit(all, [0.5, 0.5, 5], [1, 0, 0], 10, BOTH)).toBe(false); // (along it)
    const first = rayIndex(plane.attributes.position.array, null, m, 0, 1);
    const second = rayIndex(plane.attributes.position.array, null, m, 1, 1);
    // (a point off both diagonals of the square is in one of its triangles only)
    for (const [x, y] of [
      [0.6, -0.2],
      [-0.6, 0.2],
    ])
      expect(anyHit(first, [x, y, 5], [0, 0, -1], 10)).not.toBe(anyHit(second, [x, y, 5], [0, 0, -1], 10));
    expect(rayIndex(plane.attributes.position.array, null, m, 5, 3).n).toBe(0);
  });

  it('crosses only the blocks on the way: a ray just over the walls, through their bounding sphere, is cheap', () => {
    const rnd = random(3);
    const mesh = new THREE.Mesh(walls(rnd, 400), new THREE.MeshBasicMaterial());
    const ix = indexOf(mesh);
    expect(ix.n).toBe(400 * 12);
    const t0 = performance.now();
    for (let i = 0; i < 2000; i++) expect(anyHit(ix, [-50, 2.6, i * 0.001], [1, 0, 0], 200)).toBe(false);
    const ours = performance.now() - t0;
    const ray = new THREE.Raycaster(new THREE.Vector3(-50, 2.6, 0), new THREE.Vector3(1, 0, 0));
    const t1 = performance.now();
    for (let i = 0; i < 2000; i++) ray.intersectObject(mesh, false);
    expect(ours * 3).toBeLessThan(performance.now() - t1);
  });
});
