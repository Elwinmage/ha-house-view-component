// The decorations of the feasts, drawn on the home as it is: string lights along the edges of the roofs, the fences
// and the conifers, a tree, a wreath and a snowman at Christmas; pumpkins, webs, mist, bats and a ghost at Halloween;
// rabbits and eggs at Easter. Where each thing goes is worked out from the plan (festive-layout.js), unless the user
// put it somewhere. Kept light: every kind of thing is one or two draw calls, lights are only drawn as light (none is
// added to the scene, which would rebuild the shader of every material).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { SPECIES } from './catalog.js';
import { houseFootprint, houseOutline } from './footprint.js';
import { inPoly } from './terrain-edit.js';
import { rgbOf } from './fireworks.js';
import { normalizeFence } from '../fences.js';
import { LIGHT_COLORS, LIGHT_MODES, seeded } from '../festive.js';
import { Warren } from '../festive-bunnies.js';
import { bulbsAlong, chainEdges, frontDoor, gardenGrid, hidingPlaces, roofEdges, spotBeside, swags } from '../festive-layout.js';

const BULB_STEP = 0.32; // metres between two bulbs
const MOST_BULBS = { roof: 900, fence: 900, tree: 160 };
const CONIFERS = 4; // conifers of the garden that wear lights, the nearest to the house
const PUMPKINS = 5;
const GHOST_EVERY = [14, 40]; // seconds between two appearances of the ghost
const GHOST_FOR = 6;
const BATS = 11;
const SCARY = 0.35; // how dark it is (0..1) before the creatures of the night come out
export const EGG_COLORS = ['#ff6f91', '#ffb03b', '#7ed957', '#4db8ff', '#b388ff', '#ffd93b', '#8a5130', '#ff7f50'];
const FURS = ['#f3eee6', '#b98d62', '#8f8a86', '#d9b48a', '#fffdf8', '#6d5442', '#c7c2bc', '#a97c50'];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- solids of several colours, drawn in one call

/** A geometry in one colour, ready to be merged with others: `m` moves it (a function of the geometry). */
function part(geo, color, place = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (place) place(g);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const at = (x, y, z) => (g) => g.translate(x, y, z);
const scaled = (sx, sy, sz, x = 0, y = 0, z = 0) => (g) => g.scale(sx, sy, sz).translate(x, y, z);

const paint = (opts = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...opts });

function solid(parts, opts) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), paint(opts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A star of five points, `r` metres across, standing. */
function starGeometry(r, depth = 0.05) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.42 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

// ---------------------------------------------------------------- lights drawn as points

const BULB_VERT = /* glsl */ `
attribute vec3 aColor;
attribute vec3 aBulb; // its phase, its place along its string (m), its size (m)
uniform float uTime;
uniform float uOn;
uniform float uPx; // pixels per metre
uniform int uMode;
varying vec4 vColor;
varying float vCore;
varying float vBulb;
void main() {
  float b = 1.0;
  if (uMode == 0) b = 0.74 + 0.26 * sin(uTime * (1.1 + fract(aBulb.x * 7.31)) + aBulb.x * 40.0);
  else if (uMode == 1) b = 0.38 + 0.62 * smoothstep(-0.2, 1.0, sin(aBulb.y * 1.15 - uTime * 1.9));
  vColor = vec4(aColor, b * uOn);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  // (a little nearer to the eye: the slope a bulb hangs from, the ground under a glow do not cut its halo in two)
  p.z += 0.4 + step(1.0, aBulb.z) * aBulb.z;
  vBulb = 1.0 - step(1.0, aBulb.z); // a large one is a glow alone, without a bulb in its middle
  gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(aBulb.z * uPx, 9.0, 300.0);
  vCore = uOn;
}
`;
const BULB_FRAG = /* glsl */ `
varying vec4 vColor;
varying float vCore;
varying float vBulb;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.3, 0.16, d) * vBulb;
  float halo = pow(max(0.0, 1.0 - d), 1.9) * 0.75;
  // lit: a bright heart in a halo of light; off: a small bulb of dull glass
  vec3 lit = (mix(vColor.rgb, vec3(1.0), 0.45) * core + vColor.rgb * halo) * vColor.a;
  vec3 off = vColor.rgb * 0.45 * core * (1.0 - vCore);
  float a = core * mix(0.9, 0.8, vCore);
  if (a + halo * vColor.a < 0.004) discard;
  gl_FragColor = vec4(lit + off, a);
}
`;

/** Points of light: `list` = [{ p, color, phase, run, size }]. `mode`: index in LIGHT_MODES. */
function lightPoints(list, mode) {
  const n = list.length;
  const geo = new THREE.BufferGeometry();
  const P = new Float32Array(n * 3);
  const C = new Float32Array(n * 3);
  const B = new Float32Array(n * 3);
  list.forEach((b, i) => {
    P.set(b.p, i * 3);
    C.set(rgbOf(b.color), i * 3);
    B.set([b.phase, b.run, b.size], i * 3);
  });
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(C, 3));
  geo.setAttribute('aBulb', new THREE.BufferAttribute(B, 3));
  const mat = new THREE.ShaderMaterial({
    vertexShader: BULB_VERT,
    fragmentShader: BULB_FRAG,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uPx: { value: 30 }, uMode: { value: mode } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    toneMapped: false,
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = 20;
  return points;
}

/** Bulbs of a string, in the colours of `palette`, one after the other. */
const strung = (bulbs, palette, rand, size = 0.62) =>
  bulbs.map((b, i) => ({ p: b.p, color: palette[i % palette.length], phase: rand(), run: b.run + (b.line || 0) * 3, size }));

// ---------------------------------------------------------------- the home, as the decorations see it

/** The outer doors and windows: [{ type, key, room, level, width, height, base, center, out, rotY, thickness }]. */
function outerOpenings(w) {
  const out = [];
  for (const [key, it] of w.openings.items) {
    const m = it.meta;
    if (!m.exterior || !['door', 'patio', 'window', 'garage'].includes(m.type)) continue;
    // (the local z of an opening is across its wall: `side` tells which way it points)
    const o = [Math.sin(m.rotY) * m.side, Math.cos(m.rotY) * m.side];
    // (a wall drawn as an outer one may still have a room on its other side: a garage against the house)
    const rooms = (w.levelsById[m.level] || { rooms: [] }).rooms;
    const far = m.thickness / 2 + 0.45;
    if (rooms.some((r) => inPoly(r.poly, m.center[0] + o[0] * far, m.center[2] + o[1] * far))) continue;
    out.push({ ...m, key, out: o, base: m.center[1] - m.height / 2, annex: rooms.length < 2 });
  }
  return out;
}

/** What the garden holds that nothing may be put on: tests of the plan, and the ground one walks on. */
function surroundings(w, edits, eye) {
  const house = houseFootprint(w.sd.levels);
  const { deck, pool } = w.sd.site;
  const groundAt = (x, z) => {
    const y = (w.walkAt || w.groundAt)(x, z);
    if (!deck) return y;
    const [x0, z0, x1, z1] = deck.rect;
    return x >= x0 && x <= x1 && z >= z0 && z <= z1 ? y + 0.1 : y;
  };
  // round things: trees, cars, placed objects, the things of the plan standing outside
  const round = [];
  w.veg.group.children.forEach((g, i) => {
    const low = (SPECIES[w.trees[i].species] || {}).height < 1.6;
    round.push([g.position.x, g.position.z, low ? 0.7 : 0.35]);
  });
  for (const it of w.vehicles.items) if (Array.isArray(it.v.at) && !it.v.level) round.push([it.v.at[0], it.v.at[1], 2.6]);
  for (const it of w.objects.items) if (!it.o.level) round.push([it.o.at[0], it.o.at[1], 0.8]);
  for (const it of w.sd.outdoor || []) {
    const e = w.outdoor.find((x) => x.id === it.id) || { dx: 0, dz: 0 };
    if (!e.hidden) round.push([it.at[0] + e.dx, it.at[1] + e.dz, Math.hypot(it.size[0], it.size[2]) / 2]);
  }
  const drives = w.paths ? edits.paths || [] : [];
  const lines = drives.map((p) => ({ w: (Number(p.w) || 1.2) / 2, pts: p.pts.map(([x, z]) => w.anchor(p)(x, z)) }));
  const nearLine = (x, z, more) =>
    lines.some(({ w: half, pts }) =>
      pts.slice(1).some((b, i) => {
        const a = pts[i];
        const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1;
        const u = clamp01(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l2);
        return Math.hypot(x - a[0] - (b[0] - a[0]) * u, z - a[1] - (b[1] - a[1]) * u) < half + more;
      }),
    );
  const indoors = (x, z) => !!house && house.floorAt(x, z) !== null;
  const wet = (x, z) =>
    w.pools.items.some((p) => inPoly(p.poly, x, z)) ||
    (!!pool && x > pool.x0 - 0.5 && x < pool.x1 + 0.5 && z > pool.z0 - 0.5 && z < pool.z1 + 0.5) ||
    (!!w.sea && w.groundAt(x, z) < w.terrain.seaY + 0.1);
  const NEAR = [
    [0, 0],
    [0.4, 0],
    [-0.4, 0],
    [0, 0.4],
    [0, -0.4],
  ];
  /** Dry open ground, clear of the walls: a rabbit may be there. */
  const open = (x, z) =>
    NEAR.every(([dx, dz]) => !indoors(x + dx, z + dz) && !wet(x + dx, z + dz)) &&
    !round.some(([a, b, r]) => Math.hypot(x - a, z - b) < Math.min(r, 2));
  /** And clear of what stands or passes there: something may be put down. */
  const free = (x, z) =>
    !indoors(x, z) && !wet(x, z) && !nearLine(x, z, 0.1) && !round.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.2);
  const doors = outerOpenings(w);
  const nameOf = (id) => (w.sd.levels.flatMap((l) => l.rooms).find((r) => r.id === id) || {}).name || '';
  const front = frontDoor(
    doors.filter((d) => (d.type === 'door' || d.type === 'patio') && !indoors(d.center[0] + d.out[0], d.center[2] + d.out[1])),
    groundAt,
    nameOf,
    eye,
  );
  // the sides of the fences, on the plan: { a, b, h }
  const sides = [];
  for (const raw of edits.fences || []) {
    if (raw.hidden) continue;
    const f = normalizeFence(raw);
    const toPlan = w.anchor(raw);
    const P = f.pts.map(([x, z]) => toPlan(x, z));
    f.segs.forEach((sg, i) => {
      if (sg.s !== 'none') sides.push({ a: P[i], b: P[(i + 1) % P.length], h: sg.h });
    });
  }
  return { house, groundAt, open, free, doors, front, sides, indoors };
}

/** Is a gate, or its opening, at this point of a fence? (No string of lights hangs across a drive.) */
function gateAt(w, edits, x, z) {
  return (edits.gates || []).some((g) => {
    const [gx, gz] = w.anchor(g)(g.at[0], g.at[1]);
    return Math.hypot(gx - x, gz - z) < (Number(g.w) || 3) / 2 + 0.15;
  });
}

/** The triangles of the roofs of the view, in the frame of the world. */
function roofTriangles(w) {
  const out = [];
  if (!w.roof) return out;
  w.root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  w.roof.traverse((m) => {
    if (!m.isMesh || /sides/.test(m.name)) return;
    const g = m.geometry;
    const pos = g.attributes.position;
    const n = g.index ? g.index.count : pos.count;
    const P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i).applyMatrix4(m.matrixWorld);
      P.set([v.x, v.y, v.z], i * 3);
    }
    out.push(P);
  });
  return out;
}

const spotOf = (w, s) => (s ? w.anchor(s)(s.at[0], s.at[1]) : null);

// ---------------------------------------------------------------- Christmas

/** A Christmas tree 2.7 m tall, with its baubles and presents (its lights are strung apart). */
function christmasTree() {
  const green = ['#1f5b34', '#25683c', '#2b7444'];
  const parts = [
    part(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 8), '#5a4030', at(0, 0.25, 0)),
    part(new THREE.CylinderGeometry(0.3, 0.22, 0.32, 12), '#8e2f2a', at(0, 0.16, 0)),
  ];
  const tiers = [
    [0.95, 1.0, 0.36],
    [0.76, 0.95, 0.92],
    [0.55, 0.85, 1.45],
    [0.34, 0.7, 1.95],
  ];
  tiers.forEach(([r, h, y], i) => parts.push(part(new THREE.ConeGeometry(r, h, 11), green[i % 3], (g) => g.rotateY(i * 0.7).translate(0, y + h / 2, 0))));
  const balls = ['#d8332d', '#e0b13a', '#d9dde3', '#2f6fd0'];
  for (let i = 0; i < 30; i++) {
    const k = i / 30;
    const y = 0.5 + 1.9 * k;
    const r = 0.9 * (1 - k) + 0.08;
    const a = i * 2.399963;
    parts.push(part(new THREE.SphereGeometry(0.055, 7, 5), balls[i % 4], at(Math.cos(a) * r, y, Math.sin(a) * r)));
  }
  // the presents at its foot: a box, its ribbon
  [
    [0.75, 0.55, 0.36, 0.26, 0.3, '#c62828', '#f5d76e'],
    [-0.7, 0.62, 0.3, 0.34, 0.3, '#2e7d32', '#ffffff'],
    [0.1, 0.95, 0.42, 0.18, 0.3, '#1f5fa8', '#ffffff'],
    [-0.35, -0.85, 0.32, 0.24, 0.32, '#f2f2f2', '#c62828'],
  ].forEach(([x, z, sx, sy, sz, box, ribbon], i) => {
    const place = (g) => g.rotateY(i * 0.8 + 0.2).translate(x, sy / 2, z);
    parts.push(part(new THREE.BoxGeometry(sx, sy, sz), box, place));
    parts.push(part(new THREE.BoxGeometry(sx * 1.02, sy * 1.03, 0.05), ribbon, place));
    parts.push(part(new THREE.BoxGeometry(0.05, sy * 1.03, sz * 1.02), ribbon, place));
  });
  return parts;
}
const TREE_TOP = 2.68;

/** Bulbs wound around a cone: a string of lights on a conifer. */
function spiral(base, height, radius, foot, turns, count) {
  return Array.from({ length: count }, (_, i) => {
    const k = Math.sqrt((i + 0.5) / count); // (more of them where the tree is wide)
    const u = 1 - k;
    const a = u * turns * Math.PI * 2;
    const r = radius * k * 1.03 + 0.03;
    return { p: [base[0] + Math.cos(a) * r, base[1] + foot + (height - foot) * u, base[2] + Math.sin(a) * r], run: i * 0.3, line: 0 };
  });
}

function snowman() {
  const white = '#f7faff';
  return [
    part(new THREE.SphereGeometry(0.42, 16, 12), white, scaled(1, 0.9, 1, 0, 0.36, 0)),
    part(new THREE.SphereGeometry(0.3, 16, 12), white, at(0, 0.88, 0)),
    part(new THREE.SphereGeometry(0.21, 16, 12), white, at(0, 1.27, 0)),
    part(new THREE.ConeGeometry(0.035, 0.24, 8), '#f07c22', (g) => g.rotateX(Math.PI / 2).translate(0, 1.26, 0.31)),
    ...[-0.075, 0.075].map((x) => part(new THREE.SphereGeometry(0.024, 6, 5), '#1b1b1b', at(x, 1.34, 0.19))),
    ...[0.78, 0.9, 1.02].map((y) => part(new THREE.SphereGeometry(0.026, 6, 5), '#1b1b1b', at(0, y, 0.3 - Math.abs(y - 0.9) * 0.25))),
    part(new THREE.TorusGeometry(0.18, 0.05, 7, 18), '#c62828', (g) => g.rotateX(Math.PI / 2).translate(0, 1.1, 0)),
    part(new THREE.BoxGeometry(0.09, 0.32, 0.04), '#c62828', (g) => g.rotateZ(0.15).translate(0.13, 0.95, 0.27)),
    part(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 16), '#20242c', at(0, 1.43, 0)),
    part(new THREE.CylinderGeometry(0.16, 0.17, 0.24, 16), '#20242c', at(0, 1.56, 0)),
    ...[-1, 1].map((s) =>
      part(new THREE.CylinderGeometry(0.014, 0.02, 0.55, 5), '#5a4030', (g) => g.rotateZ(-s * 1.05).translate(s * 0.47, 1.05, 0)),
    ),
  ];
}

/** A wreath for a door, in its plane, 56 cm across, its front toward +z. */
function wreath(rand) {
  const parts = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = 0.21 + (rand() - 0.5) * 0.03;
    const green = ['#1f5b34', '#2b7444', '#357f4c'][i % 3];
    parts.push(part(new THREE.IcosahedronGeometry(0.062, 0), green, at(Math.cos(a) * r, Math.sin(a) * r, 0.04)));
    if (i % 4 === 0) parts.push(part(new THREE.SphereGeometry(0.02, 6, 4), '#d8332d', at(Math.cos(a) * r, Math.sin(a) * r, 0.1)));
  }
  for (const s of [-1, 1])
    parts.push(part(new THREE.ConeGeometry(0.055, 0.14, 5), '#c62828', (g) => g.rotateZ((s * Math.PI) / 2).translate(s * 0.07, -0.2, 0.1)));
  return parts;
}

function buildChristmas(w, edits, cfg, env, rand) {
  const palette = LIGHT_COLORS[cfg.colors];
  const mode = LIGHT_MODES.indexOf(cfg.mode);
  const group = new THREE.Group();
  const onRoof = new THREE.Group();
  const strings = [];
  const add = (list, parent) => {
    if (!list.length) return;
    const p = lightPoints(list, mode);
    strings.push(p);
    parent.add(p);
  };
  if (cfg.roof) {
    const lines = chainEdges(roofEdges(roofTriangles(w))).filter((l) => l.length > 0);
    const bulbs = bulbsAlong(lines, BULB_STEP, MOST_BULBS.roof);
    for (const b of bulbs) b.p = [b.p[0] + b.out[0] * 0.07, b.p[1] - 0.05, b.p[2] + b.out[1] * 0.07];
    add(strung(bulbs, palette, rand), onRoof);
  }
  const ground = [];
  if (cfg.fence) {
    const lines = env.sides
      .map(({ a, b, h }) =>
        swags(a, b, (x, z) => w.groundAt(x, z) + h + 0.02).filter((e) => !gateAt(w, edits, (e.a[0] + e.b[0]) / 2, (e.a[2] + e.b[2]) / 2)),
      )
      .filter((l) => l.length);
    ground.push(...strung(bulbsAlong(lines, BULB_STEP * 1.4, MOST_BULBS.fence), palette, rand, 0.52));
  }
  const conifer = (t) => {
    const sp = SPECIES[t.species];
    return !!sp && (sp.kind === 'conifer' || (sp.kind === 'catalog' && sp.tree.shape === 'conical'));
  };
  if (cfg.trees) {
    const { center } = w.sd.site;
    w.veg.group.children
      .map((g, i) => ({ g, t: w.trees[i] }))
      .filter(({ t }) => conifer(t))
      .sort((a, b) => Math.hypot(a.g.position.x - center[0], a.g.position.z - center[2]) - Math.hypot(b.g.position.x - center[0], b.g.position.z - center[2]))
      .slice(0, CONIFERS)
      .forEach(({ g, t }) => {
        const sp = SPECIES[t.species];
        const s = g.scale.x;
        const h = sp.height * s;
        const R = (sp.kind === 'catalog' ? sp.tree.crown_radius : sp.crown) * s;
        const n = Math.min(MOST_BULBS.tree, Math.round(h * 20));
        ground.push(...strung(spiral(g.position.toArray(), h, R, h * 0.16, 7, n), palette, rand, 0.62));
      });
  }
  if (cfg.tree) {
    const spot = spotOf(w, cfg.tree_at) || (env.front && spotBeside(env.front, 1, env.free, { side: 1, from: 1.8 }));
    if (spot) {
      const y = env.groundAt(...spot);
      const tree = solid(christmasTree());
      tree.position.set(spot[0], y, spot[1]);
      tree.name = 'christmas-tree';
      group.add(tree);
      const star = new THREE.Mesh(starGeometry(0.17), new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false }));
      star.position.set(spot[0], y + TREE_TOP + 0.12, spot[1]);
      star.userData.star = true;
      group.add(star);
      ground.push(...strung(spiral([spot[0], y, spot[1]], 2.6, 0.93, 0.42, 6, 110), palette, rand, 0.42));
      ground.push({ p: [spot[0], y + TREE_TOP + 0.12, spot[1]], color: '#ffd98a', phase: 0.3, run: 0, size: 1.1 });
      env.taken = [...spot, 1.3];
    }
  }
  add(ground, group);
  const wreaths = [];
  if (cfg.wreath) {
    const geo = mergeGeometries(wreath(rand));
    const mat = paint();
    for (const d of env.doors) {
      if (d.type !== 'door') continue;
      const m = new THREE.Mesh(geo, mat);
      const off = d.thickness / 2 + 0.03;
      m.position.set(d.center[0] + d.out[0] * off, d.base + Math.min(1.55, d.height * 0.74), d.center[2] + d.out[1] * off);
      m.rotation.y = Math.atan2(d.out[0], d.out[1]);
      (w.levelGroups[d.level] || group).add(m); // (it goes with its level when that one is hidden)
      wreaths.push({ mesh: m, key: d.key });
    }
  }
  let man = null;
  if (cfg.snowman) {
    const door = env.front;
    const away = (x, z) => env.free(x, z) && (!env.taken || Math.hypot(x - env.taken[0], z - env.taken[1]) > env.taken[2] + 0.6);
    const spot = spotOf(w, cfg.snowman_at) || (door && spotBeside(door, 0.6, away, { side: -1, from: 3 }));
    if (spot) {
      man = solid(snowman(), { roughness: 0.95 });
      man.position.set(spot[0], env.groundAt(...spot), spot[1]);
      if (door) man.rotation.y = Math.atan2(door.out[0], door.out[1]);
      man.name = 'snowman';
      man.visible = false;
      group.add(man);
    }
  }
  let lit = 0;
  let there = 0;
  return {
    group,
    onRoof,
    extra: wreaths.map((x) => x.mesh),
    tick(t, dt, ctx) {
      // the strings: with their entity when they follow one, else from dusk
      const want = ctx.lights === null ? smooth(0.12, 0.45, ctx.night) : ctx.lights ? 1 : 0;
      lit += (want - lit) * Math.min(1, dt * 3);
      for (const p of strings) {
        const u = p.material.uniforms;
        u.uTime.value = t;
        u.uOn.value = lit < 0.004 ? 0 : lit;
        u.uPx.value = ctx.px;
        u.uMode.value = ctx.paused ? LIGHT_MODES.indexOf('steady') : mode;
      }
      for (const { mesh, key } of wreaths) {
        const it = w.openings.items.get(key);
        mesh.visible = !(it && it.open > 0.02); // (a door that opens takes it out of sight)
      }
      if (man) {
        // made of the snow there is: it comes with it (or with a hard frost), and goes when it melts
        const snow = ctx.snowCover > 0.25 || ctx.temp <= -1 ? 1 : 0;
        there += Math.sign(snow - there) * Math.min(Math.abs(snow - there), dt * 0.7);
        man.visible = there > 0.02;
        const k = smooth(0, 1, there);
        man.scale.set(1.2 - 0.2 * k, k, 1.2 - 0.2 * k).multiplyScalar(1.15);
      }
    },
  };
}

// ---------------------------------------------------------------- Halloween

const R0 = 0.26; // half the width of a pumpkin
/** How far the skin of a pumpkin is from its middle in a direction, ribs included. */
const rib = (a) => 1 - 0.075 * Math.abs(Math.sin(a * 5));

function pumpkin() {
  const body = new THREE.SphereGeometry(R0, 30, 14);
  const P = body.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)];
    const k = rib(Math.atan2(x, z));
    P.setXYZ(i, x * k, y * 0.8 - (Math.hypot(x, z) < R0 * 0.35 ? Math.sign(y) * 0.03 : 0), z * k);
  }
  body.computeVertexNormals();
  return [
    part(body, '#e8761c', at(0, R0 * 0.8, 0)),
    part(new THREE.CylinderGeometry(0.02, 0.035, 0.12, 6), '#5d6b2c', (g) => g.rotateZ(0.25).translate(-0.012, R0 * 1.68, 0)),
  ];
}

/** The face cut in a pumpkin, laid over its skin toward +z: two eyes, a nose, a grin with teeth. */
function pumpkinFace() {
  const poly = (pts) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
  const grin = [];
  const N = 8;
  for (let i = 0; i <= N; i++) grin.push([-0.15 + (0.3 * i) / N, -0.02 - 0.055 * Math.sin((Math.PI * i) / N) + (i % 2 ? 0.022 : 0)]);
  for (let i = N; i >= 0; i--) grin.push([-0.15 + (0.3 * i) / N, -0.03 - 0.115 * Math.sin((Math.PI * i) / N) + (i % 2 ? 0.02 : 0)]);
  const shapes = [
    poly([
      [-0.13, 0.05],
      [-0.04, 0.055],
      [-0.08, 0.125],
    ]),
    poly([
      [0.13, 0.05],
      [0.04, 0.055],
      [0.08, 0.125],
    ]),
    poly([
      [-0.022, 0.012],
      [0.022, 0.012],
      [0, 0.048],
    ]),
    poly(grin),
  ];
  const g = mergeGeometries(shapes.map((s) => (s.index ? s.toNonIndexed() : s)));
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const [x, y] = [P.getX(i), P.getY(i)];
    // on the skin at that height: the ball of the pumpkin, flattened
    const r = Math.sqrt(Math.max(0.001, R0 * R0 - (y / 0.8) ** 2));
    P.setXYZ(i, x, y + R0 * 0.8, Math.sqrt(Math.max(0.0004, r * r - x * x)) + 0.012);
  }
  return g;
}

/** A web in the corner of an opening: spokes and the threads between them, as segments. `s`: which side (1, -1). */
function webLines(size, s) {
  const out = [];
  const spokes = 5;
  const end = (i, k) => {
    const a = (i / (spokes - 1)) * (Math.PI / 2);
    const r = size * k * (i % 2 ? 0.86 : 1);
    return [-s * Math.cos(a) * r, -Math.sin(a) * r, 0];
  };
  for (let i = 0; i < spokes; i++) out.push([0, 0, 0], end(i, 1));
  for (const k of [0.25, 0.42, 0.6, 0.78, 0.95])
    for (let i = 0; i < spokes - 1; i++) {
      const [a, b] = [end(i, k), end(i + 1, k)];
      const m = [((a[0] + b[0]) / 2) * 0.9, ((a[1] + b[1]) / 2) * 0.9, 0]; // (the thread sags toward the corner)
      out.push(a, m, m, b);
    }
  return out;
}

const MIST_VERT = /* glsl */ `
varying vec2 vUv;
varying float vK;
void main() {
  vUv = uv * 2.0 - 1.0;
  vK = instanceMatrix[1][1];
  vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * p;
}
`;
const MIST_FRAG = /* glsl */ `
uniform float uA;
varying vec2 vUv;
varying float vK;
void main() {
  float a = smoothstep(1.0, 0.0, length(vUv)) * uA * vK;
  gl_FragColor = vec4(vec3(0.62, 0.66, 0.78), a);
}
`;

function ghostGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.24, -0.4);
  s.lineTo(-0.24, 0.12);
  s.absarc(0, 0.12, 0.24, Math.PI, 0, true);
  s.lineTo(0.24, -0.4);
  s.lineTo(0.16, -0.31);
  s.lineTo(0.08, -0.42);
  s.lineTo(0, -0.31);
  s.lineTo(-0.08, -0.42);
  s.lineTo(-0.16, -0.31);
  for (const [x, y, rx, ry] of [
    [-0.09, 0.15, 0.036, 0.055],
    [0.09, 0.15, 0.036, 0.055],
    [0, 0, 0.034, 0.055],
  ]) {
    const h = new THREE.Path();
    h.absellipse(x, y, rx, ry, 0, Math.PI * 2, false, 0);
    s.holes.push(h);
  }
  return new THREE.ShapeGeometry(s, 10);
}

function buildHalloween(w, edits, cfg, env, rand, lite) {
  const group = new THREE.Group();
  const extra = [];
  const place = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  let faces = null;
  let glows = null;
  if (cfg.pumpkins && env.front) {
    const spots = [];
    const clear = (x, z) => env.free(x, z) && !spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 0.75);
    for (let i = 0; i < PUMPKINS; i++) {
      const s = spotBeside(env.front, 0.3, clear, { side: i % 2 ? -1 : 1, from: 0.75 });
      if (s) spots.push(s);
    }
    if (spots.length) {
      const body = new THREE.InstancedMesh(mergeGeometries(pumpkin()), paint({ roughness: 0.7 }), spots.length);
      faces = new THREE.InstancedMesh(
        pumpkinFace(),
        new THREE.MeshBasicMaterial({ color: '#2a1206', side: THREE.DoubleSide, toneMapped: false }),
        spots.length,
      );
      const facing = Math.atan2(env.front.out[0], env.front.out[1]);
      const lights = [];
      spots.forEach(([x, z], i) => {
        const y = env.groundAt(x, z);
        const s = [1.45, 1.1, 0.9, 1.25, 0.8][i % 5];
        const a = facing + (rand() - 0.5) * 0.7;
        place.compose(new THREE.Vector3(x, y, z), quat.setFromAxisAngle(UP, a), new THREE.Vector3(s, s, s));
        body.setMatrixAt(i, place);
        faces.setMatrixAt(i, place);
        lights.push({ p: [x + Math.sin(a) * 0.35 * s, y + 0.25 * s, z + Math.cos(a) * 0.35 * s], color: '#ff8a1e', phase: rand(), run: 0, size: 1.7 * s });
      });
      body.castShadow = true;
      body.receiveShadow = true;
      body.name = 'pumpkins';
      glows = lightPoints(lights, 0);
      group.add(body, faces, glows);
    }
  }
  if (cfg.webs) {
    const byLevel = new Map();
    const v = new THREE.Vector3();
    for (const d of env.doors) {
      const size = Math.min(0.7, d.width * 0.45, d.height * 0.45);
      const off = d.thickness / 2 + 0.035;
      const m = new THREE.Matrix4().makeRotationY(Math.atan2(d.out[0], d.out[1])).setPosition(d.center[0] + d.out[0] * off, d.base + d.height, d.center[2] + d.out[1] * off); // prettier-ignore
      const s = rand() < 0.5 ? 1 : -1;
      if (!byLevel.has(d.level)) byLevel.set(d.level, []);
      const P = byLevel.get(d.level);
      for (const [x, y] of webLines(size, s)) {
        v.set(x + (s * d.width) / 2, y, 0).applyMatrix4(m);
        P.push(v.x, v.y, v.z);
      }
    }
    for (const [level, P] of byLevel) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const webs = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#e9edf5', transparent: true, opacity: 0.8 }));
      (w.levelGroups[level] || group).add(webs);
      extra.push(webs);
    }
  }
  let mist = null;
  const puffs = [];
  if (cfg.mist) {
    const b = w.sd.bbox;
    const n = lite ? 10 : 22;
    for (let i = 0; i < n * 3 && puffs.length < n; i++) {
      const x = b.x0 - 9 + rand() * (b.x1 - b.x0 + 18);
      const z = b.z0 - 9 + rand() * (b.z1 - b.z0 + 18);
      if (!env.indoors(x, z)) puffs.push({ x, z, r: 2.6 + rand() * 2.6, a: rand() * 6.3, k: 0.6 + rand() * 0.4 });
    }
    if (puffs.length) {
      const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
      const mat = new THREE.ShaderMaterial({
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        uniforms: { uA: { value: 0 } },
        transparent: true,
        depthWrite: false,
      });
      mist = new THREE.InstancedMesh(g, mat, puffs.length);
      mist.frustumCulled = false;
      mist.renderOrder = 18;
      group.add(mist);
    }
  }
  // the bats: their wings are moved here, they are a dozen
  let bats = null;
  const flock = [];
  if (cfg.bats) {
    const n = lite ? 6 : BATS;
    for (let i = 0; i < n; i++)
      flock.push({ a: rand() * 6.3, r: 0.5 + rand() * 0.6, y: rand() * 2.6, s: 0.55 + rand() * 0.4, k: rand() * 6.3, way: rand() < 0.7 ? 1 : -1 });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6 * 9), 3).setUsage(THREE.DynamicDrawUsage));
    bats = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#07050b', side: THREE.DoubleSide }));
    bats.frustumCulled = false;
    bats.visible = false;
    group.add(bats);
  }
  const { bbox } = w.sd;
  const mid = [(bbox.x0 + bbox.x1) / 2, (bbox.z0 + bbox.z1) / 2];
  const span = Math.max(bbox.x1 - bbox.x0, bbox.z1 - bbox.z0) / 2;
  let top = 0;
  for (const lv of w.sd.levels) top = Math.max(top, lv.elevation + lv.height);
  const moveBats = (t) => {
    const P = bats.geometry.attributes.position;
    flock.forEach((b, i) => {
      const a = b.a + (t * b.way * 0.55) / b.r;
      const R = (span + 1.5) * b.r + 0.8 * Math.sin(t * 0.7 + b.k);
      const x = mid[0] + Math.cos(a) * R;
      const z = mid[1] + Math.sin(a) * R;
      const y = top + 2 + b.y + 0.5 * Math.sin(t * 1.3 + b.k);
      const h = Math.atan2(-Math.sin(a) * b.way, Math.cos(a) * b.way); // the way it flies
      const flap = 0.75 * Math.sin(t * 13 + b.k);
      const [c, s] = [Math.cos(h), Math.sin(h)];
      // (forward f, sideways r, up u) -> world
      const v = (f, r, u) => [x + (c * r + s * f) * b.s, y + u * b.s, z + (-s * r + c * f) * b.s];
      const tris = [];
      for (const w1 of [-1, 1]) {
        const tip = [0.05, w1 * 0.62, Math.sin(flap) * 0.42];
        const knee = [0.12, w1 * 0.3, Math.sin(flap) * 0.24 + 0.05];
        tris.push(v(0.12, 0, 0), v(...knee), v(-0.13, 0, 0));
        tris.push(v(...knee), v(...tip), v(-0.16, w1 * 0.33, Math.sin(flap) * 0.2));
      }
      tris.push(v(0.2, 0, 0.02), v(-0.2, 0.05, 0), v(-0.2, -0.05, 0));
      tris.push(v(0.2, 0, 0.02), v(0.1, 0.06, 0.1), v(0.1, -0.06, 0.1));
      tris.forEach((q, k) => P.setXYZ(i * 18 + k, ...q));
    });
    P.needsUpdate = true;
  };
  // the ghost: now and then, at a window the camera sees
  const windows = env.doors.filter((d) => d.type === 'window' && d.height > 0.7);
  let ghost = null;
  let haunt = { at: 6 + rand() * 8, end: 0, level: null };
  if (cfg.ghost && windows.length) {
    ghost = new THREE.Mesh(
      ghostGeometry(),
      new THREE.MeshBasicMaterial({ color: '#dfe9ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
    );
    ghost.renderOrder = 19;
    ghost.visible = false;
    group.add(ghost);
  }
  const spook = (t, ctx) => {
    if (t > haunt.at && t > haunt.end && ctx.dark > SCARY && !ctx.paused) {
      const seen = windows.filter((d) => ctx.shown(d.level) && d.out[0] * ctx.eye.x + d.out[1] * ctx.eye.z > 0.25);
      const d = seen[Math.floor(rand() * seen.length)];
      haunt = { at: t + GHOST_FOR + GHOST_EVERY[0] + rand() * (GHOST_EVERY[1] - GHOST_EVERY[0]), end: d ? t + GHOST_FOR : 0, d };
      if (d) {
        const s = Math.min(d.height / 0.9, d.width / 0.55, 1.5);
        ghost.scale.setScalar(s);
        ghost.rotation.y = Math.atan2(d.out[0], d.out[1]);
      }
    }
    const left = haunt.end - t;
    const { d } = haunt;
    ghost.visible = !!d && left > 0 && ctx.shown(d.level);
    if (!ghost.visible) return;
    ghost.material.opacity = 0.85 * smooth(0, 1.4, left) * smooth(0, 1.4, GHOST_FOR - left) * ctx.dark;
    const slide = Math.sin(t * 0.9) * Math.max(0, d.width / 2 - 0.27 * ghost.scale.x);
    const off = d.thickness / 2 + 0.2; // (in front of a shutter that is down: it goes through)
    ghost.position.set(
      d.center[0] + d.out[0] * off + d.out[1] * slide,
      d.base + d.height * 0.5 + 0.05 * Math.sin(t * 2.2),
      d.center[2] + d.out[1] * off - d.out[0] * slide,
    );
  };
  const lit = new THREE.Color('#ffb43a');
  const cold = new THREE.Color('#2a1206');
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const still = new THREE.Quaternion();
  return {
    group,
    onRoof: null,
    extra,
    tick(t, dt, ctx) {
      const on = smooth(0.1, 0.4, ctx.night);
      if (faces) {
        // a candle: never quite still
        const flame = ctx.paused ? 0.85 : 0.82 + 0.1 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) + 0.08 * Math.sin(t * 17);
        faces.material.color.copy(cold).lerp(lit, on * flame);
        const u = glows.material.uniforms;
        u.uOn.value = on * flame * 0.75;
        u.uTime.value = t;
        u.uPx.value = ctx.px;
        glows.visible = on > 0.01;
      }
      const dark = smooth(0.15, 0.6, ctx.night);
      if (mist) {
        mist.visible = dark > 0.02;
        mist.material.uniforms.uA.value = 0.3 * dark;
        if (mist.visible && !ctx.paused) {
          puffs.forEach((p, i) => {
            const x = p.x + 1.8 * Math.sin(t * 0.09 + p.a);
            const z = p.z + 1.8 * Math.cos(t * 0.07 + p.a);
            const k = p.k * (0.75 + 0.25 * Math.sin(t * 0.23 + p.a));
            // (its strength travels in the vertical scale, which a flat puff has no use for)
            place.compose(V.set(x, Math.max(w.groundAt(x, z), w.groundAt(p.x, p.z)) + 0.35, z), still, S.set(p.r, k, p.r));
            mist.setMatrixAt(i, place);
          });
          mist.instanceMatrix.needsUpdate = true;
        }
      }
      ctx.dark = dark;
      if (bats) {
        bats.visible = dark > SCARY && !ctx.paused;
        if (bats.visible) moveBats(t);
      }
      if (ghost) spook(t, ctx);
    },
  };
}

// ---------------------------------------------------------------- Easter

/** A rabbit 45 cm long sitting on the ground, its nose toward +z, in greys the colour of its fur multiplies. */
function rabbit() {
  const fur = '#ffffff';
  const pale = '#ffffff';
  const parts = [
    part(new THREE.SphereGeometry(0.15, 12, 9), fur, (g) => g.scale(0.86, 0.95, 1.25).rotateX(-0.2).translate(0, 0.17, -0.05)),
    part(new THREE.SphereGeometry(0.1, 12, 9), fur, scaled(0.88, 0.95, 1.05, 0, 0.32, 0.14)),
    part(new THREE.SphereGeometry(0.055, 8, 6), pale, scaled(1, 0.8, 0.8, 0, 0.285, 0.225)),
    part(new THREE.SphereGeometry(0.06, 8, 6), pale, at(0, 0.2, -0.25)),
  ];
  for (const s of [-1, 1]) {
    parts.push(
      part(new THREE.SphereGeometry(0.05, 8, 7), fur, (g) => g.scale(0.7, 2.6, 0.42).rotateX(-0.25).rotateZ(-s * 0.16).translate(s * 0.045, 0.5, 0.08)),
      part(new THREE.SphereGeometry(0.036, 7, 6), '#e79aa4', (g) => g.scale(0.62, 2.5, 0.3).rotateX(-0.25).rotateZ(-s * 0.16).translate(s * 0.046, 0.5, 0.098)), // prettier-ignore
      part(new THREE.SphereGeometry(0.07, 8, 6), fur, scaled(0.6, 0.9, 1.25, s * 0.105, 0.09, -0.1)),
      part(new THREE.SphereGeometry(0.035, 7, 5), fur, scaled(0.9, 0.6, 1.8, s * 0.09, 0.025, 0.0)),
      part(new THREE.SphereGeometry(0.03, 7, 5), fur, scaled(0.9, 1.6, 1, s * 0.05, 0.06, 0.13)),
      part(new THREE.SphereGeometry(0.015, 6, 5), '#1b1512', at(s * 0.072, 0.345, 0.195)),
    );
  }
  parts.push(part(new THREE.SphereGeometry(0.014, 6, 5), '#c96a76', at(0, 0.305, 0.268)));
  return parts;
}

/** An egg 16 cm tall in foil, a paler band around it. */
function eggGeometry() {
  const g = new THREE.SphereGeometry(0.08, 14, 12).toNonIndexed();
  const P = g.attributes.position;
  const C = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) / 0.08;
    const k = y > 0 ? 1 - 0.2 * y * y : 1; // narrower at the top
    P.setXYZ(i, P.getX(i) * 0.82 * k, P.getY(i) * (y > 0 ? 1.18 : 0.92) + 0.074, P.getZ(i) * 0.82 * k);
  }
  for (let i = 0; i < P.count; i += 3) {
    const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3;
    const band = (y > 0.066 && y < 0.09) || (y > 0.112 && y < 0.124) || (y > 0.032 && y < 0.044);
    for (let k = 0; k < 3; k++) C.set(band ? [1.7, 1.65, 1.5] : [1, 1, 1], (i + k) * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.deleteAttribute('uv');
  return g;
}
const EGG_SCALE = 1.9; // (drawn large: an egg of its true size is a dot on the screen)
const BUNNY_SCALE = 1.45;

function buildEaster(w, edits, cfg, env, seed, memory) {
  const group = new THREE.Group();
  const rand = seeded(seed);
  const b = w.sd.bbox;
  const { plot } = w.sd.site;
  const M = 22; // metres of garden around the house they keep to: what the view shows
  const box = {
    x0: Math.max(b.x0 - M, plot.x0 - 6),
    z0: Math.max(b.z0 - M, plot.z0 - 6),
    x1: Math.min(b.x1 + M, plot.x1 + 6),
    z1: Math.min(b.z1 + M, plot.z1 + 6),
  };
  const garden = gardenGrid({ box, open: env.open, heightAt: w.groundAt, walls: env.sides.map(({ a, b: e }) => [...a, ...e]) });
  const points = garden.points;
  if (!points.length) return { group, onRoof: null, extra: [], tick() {}, eggs: null };
  // a burrow or two, away from the house, where the ground is clear
  const outline = env.house ? houseOutline(w.sd.levels) : null;
  const burrows = [];
  for (let i = 0; i < 300 && burrows.length < (cfg.bunnies > 3 ? 2 : 1); i++) {
    const p = points[Math.floor(rand() * points.length)];
    const d = outline ? Math.min(...outline.map(([x, z]) => Math.hypot(x - p[0], z - p[1]))) : 9;
    if (d < 4 || d > 15 || !env.free(...p) || !env.free(p[0] + 0.6, p[1]) || !env.free(p[0], p[1] + 0.6)) continue;
    if (burrows.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 8)) continue;
    burrows.push(p);
  }
  if (!burrows.length) burrows.push(points[Math.floor(rand() * points.length)]);
  // where one hides an egg: at the foot of a tree, by a flower bed, along a wall, a fence
  const wanted = [];
  w.veg.group.children.forEach((g) => {
    const a = rand() * 6.3;
    wanted.push([g.position.x + Math.cos(a) * 0.85, g.position.z + Math.sin(a) * 0.85]);
  });
  for (const bed of edits.beds || []) {
    const toPlan = w.anchor(bed);
    for (const [x, z] of bed.pts || []) wanted.push(toPlan(x, z));
  }
  for (const [x, z] of outline || []) wanted.push([x, z]);
  for (const { a, b: e } of env.sides) {
    const u = rand();
    wanted.push([a[0] + (e[0] - a[0]) * u, a[1] + (e[1] - a[1]) * u]);
  }
  const near = (p) => p[0] > b.x0 - 14 && p[0] < b.x1 + 14 && p[1] > b.z0 - 14 && p[1] < b.z1 + 14;
  const spots = hidingPlaces(garden, burrows[0], wanted.filter(near), cfg.eggs, rand);
  const warren = new Warren({ count: cfg.bunnies, burrows, spots, garden, rand: seeded(seed + 7), laid: memory.laid, gone: memory.gone });

  const mound = [];
  for (const [x, z] of burrows) {
    const y = w.groundAt(x, z);
    mound.push(part(new THREE.TorusGeometry(0.34, 0.13, 6, 14), '#7a5a3c', (g) => g.rotateX(Math.PI / 2).scale(1, 0.75, 1).translate(x, y + 0.03, z))); // prettier-ignore
    mound.push(part(new THREE.CircleGeometry(0.33, 14), '#1c130c', (g) => g.rotateX(-Math.PI / 2).translate(x, y + 0.045, z)));
  }
  const holes = solid(mound, { side: THREE.DoubleSide, roughness: 1 });
  holes.castShadow = false;
  holes.name = 'burrows';
  group.add(holes);

  const n = Math.max(1, warren.items.length);
  const bunnies = new THREE.InstancedMesh(mergeGeometries(rabbit()), paint({ roughness: 0.95 }), n);
  warren.items.forEach((_, i) => bunnies.setColorAt(i, new THREE.Color(FURS[(i + seed) % FURS.length])));
  bunnies.frustumCulled = false;
  bunnies.name = 'rabbits';
  // (they are always on the move: a soft dark patch under each rather than the shadow map drawn again for them)
  const shade = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.26, depthWrite: false }),
    n,
  );
  shade.frustumCulled = false;
  const count = Math.max(1, spots.length);
  const eggs = new THREE.InstancedMesh(eggGeometry(), paint({ roughness: 0.35, metalness: 0.15 }), count);
  const colors = spots.map((_, i) => EGG_COLORS[Math.floor(rand() * EGG_COLORS.length + i) % EGG_COLORS.length]);
  colors.forEach((c, i) => eggs.setColorAt(i, new THREE.Color(c)));
  eggs.frustumCulled = false;
  eggs.name = 'eggs';
  group.add(bunnies, shade, eggs);
  const lean = spots.map(() => [rand() * 6.3, 0.15 + rand() * 0.5]);

  const M4 = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  const S = new THREE.Vector3();
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  const put = (mesh, i, x, y, z, ry, rx, s) => {
    mesh.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0, 'YXZ')), S.setScalar(Math.max(s, 1e-4))));
  };
  const draw = () => {
    const held = new Map();
    warren.items.forEach((r, i) => {
      const y = w.groundAt(r.x, r.z);
      const s = BUNNY_SCALE * r.size;
      put(bunnies, i, r.x, y + r.up - 0.25 * (1 - r.size), r.z, r.heading, r.pitch, s);
      put(shade, i, r.x, y + 0.03, r.z, 0, 0, s * (1 - r.up));
      // the egg it carries: held before it
      if (r.egg >= 0) held.set(r.egg, [r.x + Math.sin(r.heading) * 0.42 * r.size, y + r.up + 0.16, r.z + Math.cos(r.heading) * 0.42 * r.size, r.size]); // prettier-ignore
    });
    spots.forEach(([x, z], i) => {
      if (memory.gone.has(i)) put(eggs, i, x, -50, z, 0, 0, 0);
      else if (held.has(i)) put(eggs, i, held.get(i)[0], held.get(i)[1], held.get(i)[2], 0, 0, EGG_SCALE * 0.8 * held.get(i)[3]);
      else if (memory.laid.has(i)) put(eggs, i, x, w.groundAt(x, z) + 0.02, z, lean[i][0], lean[i][1], EGG_SCALE);
      else put(eggs, i, x, -50, z, 0, 0, 0);
    });
    for (const m of [bunnies, shade, eggs]) m.instanceMatrix.needsUpdate = true;
  };
  draw();
  return {
    group,
    onRoof: null,
    extra: [],
    eggs: {
      count: spots.length,
      colorOf: (i) => colors[i],
      /** The eggs lying in the garden, to be found: [{ i, pos }]. */
      list: () => spots.map(([x, z], i) => ({ i, pos: [x, w.groundAt(x, z) + 0.15, z] })).filter(({ i }) => memory.laid.has(i) && !memory.gone.has(i)), // prettier-ignore
      draw,
    },
    warren,
    tick(t, dt, ctx) {
      warren.asleep = ctx.night > 0.75;
      if (!ctx.paused) warren.tick(dt);
      draw();
    },
  };
}

// ---------------------------------------------------------------- all of them

const BUILD = {
  christmas: (w, edits, s, env, o) => buildChristmas(w, edits, s.christmas, env, seeded(11)),
  halloween: (w, edits, s, env, o) => buildHalloween(w, edits, s.halloween, env, seeded(31), o.lite),
  easter: (w, edits, s, env, o) => buildEaster(w, edits, s.easter, env, o.seed, o.memory),
};

/**
 * The decorations of `feasts` (festive.js) on a world of the engine. opts: settings (normalizeFestive), seed (the
 * year: the eggs change places from one to the next), memory ({ laid, gone }: the eggs hidden and found, kept when
 * the view is built again), lite (low quality), eye ([x, z] from the
 * home toward the camera of its first view).
 * Returns { group, onRoof (what goes with the roof), tick(t, dt, ctx), eggs, dispose } — `ctx`: { night (0..1), px
 * (pixels a metre), snowCover, temp, paused, lights (null: from dusk; else on or off), eye (toward the camera),
 * shown(level) }.
 */
export function buildFestive(w, edits, feasts, { settings, seed = 1, memory = { laid: new Set(), gone: new Set() }, lite = false, eye = null }) {
  const group = new THREE.Group();
  group.name = 'festive';
  const onRoof = new THREE.Group();
  group.add(onRoof);
  const env = surroundings(w, edits, eye);
  const sets = feasts.filter((f) => BUILD[f]).map((f) => BUILD[f](w, edits, settings, env, { seed, memory, lite }));
  for (const s of sets) {
    group.add(s.group);
    if (s.onRoof) onRoof.add(s.onRoof);
  }
  const easter = sets.find((s) => s.eggs);
  return {
    group,
    onRoof,
    eggs: easter ? easter.eggs : null,
    tick(t, dt, ctx) {
      for (const s of sets) s.tick(t, dt, ctx);
    },
    dispose() {
      const free = (o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
        if (o.isInstancedMesh) o.dispose();
      };
      for (const s of sets)
        for (const o of s.extra) {
          o.removeFromParent();
          free(o);
        }
      group.traverse(free);
      group.removeFromParent();
    },
  };
}
