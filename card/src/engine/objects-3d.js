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
import { ScreenPainter } from '../screen-art.js';
import { surfaceTexture } from '../surface-art.js';
import { recolorSurface, tileOf } from '../surface-lib.js';

/** Glow of a lit object. */
const GLOW = 0.55;
/** How far a door opens (radians), by its hinge, and how fast it moves (radians a second). */
const DOOR_OPEN = { left: 1.75, right: 1.75, lid: 1.2, down: 1.45 };
const DOOR_SPEED = 2.6;
/** A fridge in alarm: the red it flashes, and how fast. */
const ALARM_RED = '#ff2a1f';
const ALARM_HZ = 1.4;
/** An object whose entry left the catalog: a box of its size, in this grey. */
const MISSING = '#9e9e9e';
/** Roughness of a part in a plain colour. */
const PLAIN_ROUGHNESS = 0.8;
/** A power light on standby, and the glow of a screen when no picture can be painted (outside a browser). */
const STANDBY = '#ff2a2a';
const BLANK_SCREEN = '#4a6a9a';
/** Pictures of a screen painted per second, and how often the light it throws follows its colours (s). */
const SCREEN_FPS = 12;
const LIGHT_EVERY = 0.4;
/** Reach of the light thrown in the room by a screen and by a lamp (m), and how far in front of a screen it stands. */
const SCREEN_REACH = 3.2;
const LAMP_REACH = 4.5;
const SCREEN_AHEAD = 0.5;
/** How bright the light of a screen is, by what it does. */
const SCREEN_LIGHT = { on: 0.35, playing: 0.7, paused: 0.25 };

/**
 * Height an object stands at: the floor it was put on, the top of the object it stands on, or the ground under it
 * outside; raised by its own `lift`.
 */
export const standY = (o, groundAt = null) => (o.level || o.on || !groundAt ? o.base || 0 : groundAt(o.at[0], o.at[1])) + (o.lift || 0);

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

/** A screen switched off: dark and glossy. */
const screenMaterial = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.2 });

/** Centre of a mesh in the frame of its object. */
function centreOf(mesh) {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
}

/** Where the light of an object stands in its own frame: in front of its screen, else at its lamp; null when it has none. */
export function lightAnchor(meshes) {
  const screen = meshes.find((m) => m.userData.role === 'screen');
  if (screen) return centreOf(screen).add(new THREE.Vector3(0, 0, SCREEN_AHEAD));
  const lamp = meshes.find((m) => m.userData.role === 'lamp');
  return lamp ? centreOf(lamp) : null;
}

/** A mesh lit (or not) in a colour, at a strength. */
function lightUp(mesh, color, intensity) {
  mesh.material.emissive.set(color || '#000000');
  mesh.material.emissiveIntensity = color ? intensity : 0;
}

/** The screen of an object: switched off, or showing the picture of its painter (a plain glow outside a browser). */
function showScreen(mesh, painter) {
  const m = mesh.material;
  const map = painter ? painter.texture : null;
  if (m.emissiveMap !== map) {
    m.emissiveMap = map;
    m.needsUpdate = true;
  }
  if (painter) {
    m.color.set(map ? '#000000' : mesh.userData.color);
    lightUp(mesh, map ? '#ffffff' : BLANK_SCREEN, 1);
  } else {
    m.color.set(mesh.userData.color);
    lightUp(mesh, null, 0);
  }
}

/**
 * The meshes of a placed object, in its own frame (on the ground, centred, front toward +z): its parts grouped by
 * what they are drawn with, one mesh per group.
 */
/**
 * The doors of an object (its parts with `door`: the side of their hinge), as meshes turning about their hinge:
 * every part of a same side turns about the edge of all of them (a door and its handle together), one mesh per
 * look; the geometry is moved so that the hinge is at its origin, the mesh put back at the hinge.
 */
function doorMeshes(o, parts, fit) {
  const bySide = new Map();
  for (const part of parts) {
    if (!bySide.has(part.door)) bySide.set(part.door, []);
    bySide.get(part.door).push({ part, geo: partGeometry(part, fit) });
  }
  const meshes = [];
  for (const [side, list] of bySide) {
    const box = new THREE.Box3();
    for (const { geo } of list) {
      geo.computeBoundingBox();
      box.union(geo.boundingBox);
    }
    const hinge = {
      left: [box.min.x, 0, box.max.z],
      right: [box.max.x, 0, box.max.z],
      lid: [0, box.max.y, box.min.z],
      down: [0, box.min.y, box.max.z],
    }[side];
    const looks = new Map();
    for (const { part, geo } of list) {
      const look = partLook(o, part);
      const key = `${look.color}|${look.material}|${look.recolored}`;
      if (!looks.has(key)) looks.set(key, { look, geos: [] });
      geo.translate(-hinge[0], -hinge[1], -hinge[2]);
      looks.get(key).geos.push(geo.index ? geo.toNonIndexed() : geo);
    }
    for (const { look, geos } of looks.values()) {
      const S = lookSurface(look);
      const merged = mergeGeometries(geos.map((g) => (S ? boxUV(g, tileOf(S)) : g)));
      const mesh = new THREE.Mesh(merged, lookMaterial(look));
      mesh.position.set(...hinge);
      mesh.userData = { role: 'door', hinge: side, color: look.color };
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      meshes.push(mesh);
    }
  }
  return meshes;
}

/** The turn of a door opened by `k` (0 shut, 1 wide open), about the axis of its hinge. */
function setDoor(mesh, k) {
  const side = mesh.userData.hinge;
  const a = (DOOR_OPEN[side] || DOOR_OPEN.left) * k;
  mesh.rotation.set(0, 0, 0);
  if (side === 'right') mesh.rotation.y = a;
  else if (side === 'lid') mesh.rotation.x = -a;
  else if (side === 'down') mesh.rotation.x = a;
  else mesh.rotation.y = -a;
}

export function objectMeshes(entry, o, size) {
  const fit = new THREE.Matrix4().makeScale(...fitScale(entry.parts, size));
  const groups = new Map();
  const doorParts = [];
  for (const part of entry.parts) {
    if (['left', 'right', 'lid', 'down'].includes(part.door)) {
      doorParts.push(part);
      continue;
    }
    const look = partLook(o, part);
    // (a part that lights up is a mesh of its own: its material changes with its entity)
    const role = ['screen', 'led', 'lamp'].includes(part.glow) ? part.glow : '';
    const key = `${look.color}|${look.material}|${look.recolored}|${role}`;
    if (!groups.has(key)) groups.set(key, { look, role, geos: [] });
    const g = partGeometry(part, fit);
    groups.get(key).geos.push(g.index ? g.toNonIndexed() : g);
  }
  const meshes = [];
  for (const { look, role, geos } of groups.values()) {
    // (a screen keeps the coordinates of its box: its front face shows the whole picture)
    const S = role === 'screen' ? null : lookSurface(look);
    const merged = mergeGeometries(geos.map((g) => (S ? boxUV(g, tileOf(S)) : g)));
    const mesh = new THREE.Mesh(merged, role === 'screen' ? screenMaterial(look.color) : lookMaterial(look));
    if (role) mesh.userData = { role, color: look.color };
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return [...meshes, ...doorMeshes(o, doorParts, fit)];
}

/**
 * The placed objects. `list`: normalized objects (objects.js); `catalog`: the objects of the catalog by id;
 * `groundAt(x, z)`: height of the ground under an object put outside. Returns { group, items, pickables, count,
 * place, setState, dispose }:
 *  - `place(id, o)`: an object moved while it is dragged, without building anything again
 *  - `setState`: { id: { on, mode, glow, lamp, screen, light } } (objectStates of objects.js)
 *  - `tick(time)`: the screens and the power lights moving; `lights()`: the light thrown in the rooms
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
      mesh.userData = { ...mesh.userData, object: o.id };
      g.add(mesh);
      pickables.push(mesh);
    }
    g.position.set(o.at[0], standY(o, groundAt), o.at[1]);
    g.rotation.y = (o.rot * Math.PI) / 180;
    group.add(g);
    const role = (r) => meshes.filter((m) => m.userData.role === r);
    items.push({
      id: o.id,
      o,
      group: g,
      meshes,
      missing: !entry,
      festive: (entry && entry.festive) || '', // only up while that feast is (festive.js)
      screens: role('screen'),
      leds: role('led'),
      lamps: role('lamp'),
      doors: role('door'),
      door: 0, // how open its doors are drawn (0..1)
      height: size[1],
      anchor: lightAnchor(meshes),
      st: {},
      painter: null,
      lightAt: -Infinity,
      lightColor: null,
      lightLevel: 0,
    });
  }
  /** Is the screen of an item showing something? */
  const showing = (it) => it.screens.length > 0 && !!it.st.screen && ['on', 'playing', 'paused'].includes(it.st.mode);
  /** Is a door of an item still moving toward where its state wants it? */
  const swinging = (it) => it.doors.length > 0 && Math.abs((it.st.open ? 1 : 0) - it.door) > 1e-3;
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
        it.st = st;
        const parts = new Set([...it.screens, ...it.leds, ...it.lamps]);
        // an object without parts that light up glows all over, as the first versions did
        for (const mesh of it.meshes) if (!parts.has(mesh)) lightUp(mesh, st.glow, GLOW);
        for (const mesh of it.lamps) lightUp(mesh, st.lamp, 0.9);
        for (const mesh of it.leds) {
          if (st.mode === 'standby') lightUp(mesh, STANDBY, 1.2);
          else lightUp(mesh, st.on ? mesh.userData.color : null, 1.6);
        }
        if (showing(it)) {
          it.painter ||= new ScreenPainter();
          for (const mesh of it.screens) showScreen(mesh, it.painter);
          it.drawnAt = -Infinity; // painted at the next tick
        } else for (const mesh of it.screens) showScreen(mesh, null);
        // the light in the room at once (off with its entity); a screen's follows its colours at the next ticks
        it.lightAt = -Infinity;
        const screen = showing(it);
        it.lightColor = screen ? (it.painter ? it.painter.mean : BLANK_SCREEN) : st.lamp || null;
        it.lightLevel = !st.light ? 0 : screen ? SCREEN_LIGHT[st.mode] || 0 : st.lamp ? 1 : 0;
      }
    },

    /** Is anything moving: a screen showing, a power light on standby, a lamp throwing light, a door, an alarm? */
    get animated() {
      return items.some((it) => showing(it) || it.st.mode === 'standby' || (it.st.light && it.st.lamp) || it.st.alarm || swinging(it));
    },

    /** Where the pin of an object in alarm stands (just over it), in the frame of the plan; null for an unknown id. */
    pinAt(id) {
      const it = items.find((x) => x.id === id);
      if (!it) return null;
      const p = it.group.position;
      return [p.x, p.y + it.height + 0.25, p.z];
    },

    /**
     * One frame: the screens painted again, the power lights on standby breathing, the light thrown in the room
     * following the colours of the screens. True when that light changed (the rooms are lit again).
     */
    tick(time, dt = 1 / 30) {
      let changed = false;
      for (const it of items) {
        const st = it.st;
        if (swinging(it)) {
          const to = st.open ? 1 : 0;
          const step = (DOOR_SPEED / (DOOR_OPEN.left || 1)) * Math.min(dt, 0.1);
          it.door = to > it.door ? Math.min(to, it.door + step) : Math.max(to, it.door - step);
          for (const mesh of it.doors) setDoor(mesh, it.door);
        }
        if (st.alarm) {
          // a fridge in alarm flashes red all over
          const k = Math.sin(time * ALARM_HZ * Math.PI * 2) > 0 ? 0.9 : 0.15;
          for (const mesh of it.meshes) if (!it.screens.includes(mesh)) lightUp(mesh, ALARM_RED, k);
          it.alarmLit = true;
        } else if (it.alarmLit) {
          it.alarmLit = false;
          for (const mesh of it.meshes) if (!it.screens.includes(mesh) && !it.leds.includes(mesh) && !it.lamps.includes(mesh)) lightUp(mesh, st.glow, GLOW);
        }
        if (st.mode === 'standby') for (const mesh of it.leds) mesh.material.emissiveIntensity = 0.35 + 0.85 * (0.5 + 0.5 * Math.sin(time * 2));
        if (showing(it) && it.painter && time - (it.drawnAt ?? -Infinity) >= 1 / SCREEN_FPS) {
          it.painter.draw(time, { ...st.screen, mode: st.mode });
          it.drawnAt = time;
        }
        if (!st.light || time - it.lightAt < LIGHT_EVERY) continue;
        it.lightAt = time;
        if (showing(it)) {
          const flicker = st.mode === 'playing' ? 0.8 + 0.2 * Math.sin(time * 9.1) * Math.sin(time * 3.7) : 1;
          it.lightColor = it.painter ? it.painter.sample() : BLANK_SCREEN;
          it.lightLevel = (SCREEN_LIGHT[st.mode] || 0) * flicker;
        } else it.lightLevel = st.lamp ? 1 : 0;
        changed = true;
      }
      return changed;
    },

    /**
     * The light the objects throw in their room, as the light volumes take it (lighting.js): { on, room, pos, color,
     * brightness, radius }, in the frame of the plan. An object outside lights the garden.
     */
    lights() {
      const out = [];
      for (const it of items) {
        if (!it.st.light || !it.anchor || !it.lightLevel || !it.lightColor) continue;
        const p = it.anchor.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), it.group.rotation.y).add(it.group.position);
        out.push({
          id: `object:${it.id}`,
          kind: 'object',
          on: true,
          room: it.o.room || 'outdoor',
          pos: [p.x, p.y, p.z],
          color: it.lightColor,
          brightness: it.lightLevel,
          radius: it.screens.length ? SCREEN_REACH : LAMP_REACH,
        });
      }
      return out;
    },

    dispose() {
      for (const it of items) if (it.painter) it.painter.dispose();
      // (the textures are shared between the objects of a material: surface-art.js keeps them)
      group.traverse((x) => {
        if (x.geometry) x.geometry.dispose();
        if (x.material) x.material.dispose();
      });
      group.clear();
    },
  };
}
