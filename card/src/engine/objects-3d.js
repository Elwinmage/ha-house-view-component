// The objects of the house catalog placed by hand (objects.js): each one drawn from its parts, at its size, each of
// its materials in the colour or the material of the catalog the user chose for it (materials.js), standing on the
// floor it was put on or on the ground outside. One linked to an entity lights up in the colour of its light while
// that entity is on (a lamp lit, a television playing).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { partGeometry } from './catalog.js';
import { fitScale } from '../catalog-lib.js';
import { materialKind, metalnessOf, roughnessOf } from '../materials.js';
import { partLook, sizeOf } from '../objects.js';
import { surfaceTexture } from '../surface-art.js';
import { recolorSurface, tileOf } from '../surface-lib.js';

/** Glow of a lit object. */
const GLOW = 0.55;
/** An object whose entry left the catalog: a box of its size, in this grey. */
const MISSING = '#9e9e9e';
/** Roughness of a part in a plain colour. */
const PLAIN_ROUGHNESS = 0.8;

/** Height an object stands at: the floor it was put on, or the ground under it outside. */
export const standY = (o, groundAt = null) => (o.level || !groundAt ? o.base || 0 : groundAt(o.at[0], o.at[1]));

/**
 * Texture coordinates of a geometry at the real scale of a material (`tile` metres a repeat), projected on each
 * face along the axis it looks to: a box shows the texture square on each of its sides. In place.
 */
export function boxUV(geo, tile) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [ax, ay, az] = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** The surface a material is painted with on a part: its own, or recoloured in the colour the user chose. */
export function lookSurface(look) {
  const kind = materialKind(look.material);
  if (!kind) return null;
  return look.recolored ? recolorSurface(kind.surface, look.color) : kind.surface;
}

/** The material of a group of parts drawn alike: a plain colour, or a material of the catalog. */
function lookMaterial(look) {
  const kind = materialKind(look.material);
  const S = kind && lookSurface(look);
  if (!S) return new THREE.MeshStandardMaterial({ color: look.color, roughness: PLAIN_ROUGHNESS, side: THREE.DoubleSide });
  const map = surfaceTexture(S, look.material); // (null outside a browser: the plain colour of the surface)
  return new THREE.MeshStandardMaterial({
    color: map ? '#ffffff' : S.color,
    map,
    roughness: roughnessOf(kind),
    metalness: metalnessOf(kind),
    side: THREE.DoubleSide,
  });
}

/**
 * The meshes of a placed object, in its own frame (on the ground, centred, front toward +z): its parts grouped by
 * what they are drawn with, one mesh per group.
 */
export function objectMeshes(entry, o, size) {
  const fit = new THREE.Matrix4().makeScale(...fitScale(entry.parts, size));
  const groups = new Map();
  for (const part of entry.parts) {
    const look = partLook(o, part);
    const key = `${look.color}|${look.material}|${look.recolored}`;
    if (!groups.has(key)) groups.set(key, { look, geos: [] });
    const g = partGeometry(part, fit);
    groups.get(key).geos.push(g.index ? g.toNonIndexed() : g);
  }
  const meshes = [];
  for (const { look, geos } of groups.values()) {
    const S = lookSurface(look);
    const merged = mergeGeometries(geos.map((g) => (S ? boxUV(g, tileOf(S)) : g)));
    const mesh = new THREE.Mesh(merged, lookMaterial(look));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

/**
 * The placed objects. `list`: normalized objects (objects.js); `catalog`: the objects of the catalog by id;
 * `groundAt(x, z)`: height of the ground under an object put outside. Returns { group, items, pickables, count,
 * place, setState, dispose }:
 *  - `place(id, o)`: an object moved while it is dragged, without building anything again
 *  - `setState`: { id: { on, glow } } (objectStates of objects.js)
 */
export function buildPlacedObjects(list, catalog = {}, groundAt = null) {
  const group = new THREE.Group();
  group.name = 'placed-objects';
  const items = [];
  const pickables = [];
  for (const o of list || []) {
    if (!Array.isArray(o.at) || o.hidden) continue;
    const entry = catalog[o.object];
    const size = sizeOf(o, catalog);
    let meshes;
    if (entry) meshes = objectMeshes(entry, o, size);
    else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color: MISSING, roughness: 0.9 }));
      box.position.y = size[1] / 2;
      meshes = [box];
    }
    const g = new THREE.Group();
    for (const mesh of meshes) {
      mesh.userData = { object: o.id };
      g.add(mesh);
      pickables.push(mesh);
    }
    g.position.set(o.at[0], standY(o, groundAt), o.at[1]);
    g.rotation.y = (o.rot * Math.PI) / 180;
    group.add(g);
    items.push({ id: o.id, o, group: g, meshes, missing: !entry });
  }
  return {
    group,
    items,
    pickables,
    get count() {
      return items.length;
    },

    place(id, o) {
      const it = items.find((x) => x.id === id);
      if (!it || !Array.isArray(o.at)) return false;
      it.o = o;
      it.group.position.set(o.at[0], standY(o, groundAt), o.at[1]);
      it.group.rotation.y = (o.rot * Math.PI) / 180;
      return true;
    },

    setState(map) {
      for (const it of items) {
        const st = (map || {})[it.id] || {};
        for (const mesh of it.meshes) {
          const m = mesh.material;
          m.emissive.set(st.glow || '#000000');
          m.emissiveIntensity = st.glow ? GLOW : 0;
        }
      }
    },

    dispose() {
      // (the textures are shared between the objects of a material: surface-art.js keeps them)
      group.traverse((x) => {
        if (x.geometry) x.geometry.dispose();
        if (x.material) x.material.dispose();
      });
      group.clear();
    },
  };
}
