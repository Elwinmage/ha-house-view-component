// Pools, spas and ponds drawn in the editor: basin dug in the ground (vertical walls and flat bottom for a pool,
// sloping bottom for a pond) or standing over it on its shell (a spa), coping or pebble ring, moving water, the
// cleaning robot wandering on the bottom, the lamps of the water, the roller cover sliding over the pool, the
// bubble or winter sheet laid over it, the aerators bubbling in it and the ice that closes over it in a long frost.
import * as THREE from 'three';
import {
  polygonArea,
  centroidOf,
  robotStep,
  inPolygon,
  sideFrame,
  sideExtent,
  sidePoint,
  standsUp,
  shellOf,
  fallsOf,
  aeratorsOf,
  freezes,
  sheetColor,
} from '../pools.js';
import { buildPondFish } from './fish-3d.js';

const BLACK = new THREE.Color('#000000');
const COVER_SPEED = 0.3; // travel of the cover over the water, in metres per second
const ROLLER_R = 0.17; // radius of the roller the cover winds on
const BUBBLES = 28; // bubbles on their way up over one aerator
const BUBBLE_SPEED = 0.35; // how fast they rise, in metres per second
const SHEET_SPEED = 1; // how fast a laid sheet shows or goes, per second
const ICE_SPEED = 0.5; // how fast the ice shows or goes when its level is changed at once (a slider), per second
/** Level of the ice (0..1, see iceLevel in frost.js) from which the water is taken: nothing moves on it any more. */
export const FROZEN = 0.6;
const smooth01 = (v) => {
  const t = Math.min(Math.max(v, 0), 1);
  return t * t * (3 - 2 * t);
};

let waterNormals = null;
/** Small tiling normal map of ripples (shared; none outside a browser). */
function rippleTexture() {
  if (waterNormals !== null || typeof document === 'undefined') return waterNormals;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const h = (x, y) =>
    Math.sin(((x + y * 0.3) / N) * Math.PI * 6) * 0.5 +
    Math.sin(((y - x * 0.4) / N) * Math.PI * 10) * 0.3 +
    Math.sin(((x * 0.7 + y) / N) * Math.PI * 14) * 0.2;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const k = (y * N + x) * 4;
      img.data[k] = 128 + dx * 60;
      img.data[k + 1] = 128 + dy * 60;
      img.data[k + 2] = 255;
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  waterNormals = new THREE.CanvasTexture(c);
  waterNormals.wrapS = waterNormals.wrapT = THREE.RepeatWrapping;
  return waterNormals;
}

/** Flat shape of a polygon [[x, z]] lying at height y (ShapeGeometry is in x / -z, then laid down). */
function flatShape(poly, y, holes = []) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  return geo;
}

/** Outline pushed outward by `w` (mitred corners, limited on sharp ones). */
export function offsetOutline(poly, w) {
  const s = polygonArea(poly) > 0 ? 1 : -1;
  const n = poly.length;
  const normal = (a, b) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    return [(s * dz) / L, (-s * dx) / L];
  };
  return poly.map((p, i) => {
    const n1 = normal(poly[(i - 1 + n) % n], p);
    const n2 = normal(p, poly[(i + 1) % n]);
    let mx = n1[0] + n2[0];
    let mz = n1[1] + n2[1];
    const L = Math.hypot(mx, mz) || 1;
    mx /= L;
    mz /= L;
    const k = Math.min(w / Math.max(mx * n1[0] + mz * n1[1], 0.3), w * 3);
    return [p[0] + mx * k, p[1] + mz * k];
  });
}

/** Points every `step` metres along a closed outline. */
function resample(poly, step) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

const shade = (hex, k) => new THREE.Color(hex).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k));

/** Vertical walls of a pool, from the rim down to the bottom. */
function poolWalls(poly, top, bottom) {
  const pos = [];
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    pos.push(ax, top, az, bx, top, bz, bx, bottom, bz, ax, top, az, bx, bottom, bz, ax, bottom, az);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Sloping bottom of a pond: rings from the bank to the middle, deepest in the middle. */
function pondBasin(poly, rim, depth) {
  const P = resample(poly, 0.35);
  const [cx, cz] = centroidOf(poly);
  const R = 6;
  const pos = [];
  for (let r = 0; r <= R; r++) {
    const f = r / R;
    const y = rim - 0.05 - depth * Math.min(1, Math.sin((Math.min(1, f * 1.6) * Math.PI) / 2));
    for (const [x, z] of P) pos.push(cx + (x - cx) * (1 - f * 0.97), y, cz + (z - cz) * (1 - f * 0.97));
  }
  const n = P.length;
  const idx = [];
  for (let r = 0; r < R; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const slatTextures = new Map();
/** Tiling canvas of the slats of a cover, one per colour (shared; cloned by each cover for its own repeat). */
function slatTexture(color) {
  if (typeof document === 'undefined') return null;
  if (!slatTextures.has(color)) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 16;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, 4, 16);
    g.fillStyle = shade(color, -0.4).getStyle(); // the groove between two slats
    g.fillRect(0, 14, 4, 2);
    g.fillStyle = shade(color, 0.25).getStyle(); // light caught by the top of a slat
    g.fillRect(0, 1, 4, 3);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    slatTextures.set(color, tex);
  }
  return slatTextures.get(color);
}

/**
 * Lamps of the water: a projector sunk in the wall of a side of the outline, looking at the water, with a halo
 * around it. `list` = the lamps of the pool (see newLamp in pools.js).
 */
function buildLamps(list, poly, rim, depth) {
  const out = [];
  for (const cfg of list) {
    const inward = 0.04;
    const [x, z, f] = sidePoint(poly, cfg.side || 0, cfg.t ?? 0.5, inward);
    const under = Math.min(Math.max(cfg.depth ?? 0.6, 0.1), Math.max(depth - 0.15, 0.15));
    const color = cfg.color || '#49e0ff';
    const g = new THREE.Group();
    g.position.set(x, rim - under, z);
    g.rotation.y = Math.atan2(f.nx, f.nz); // the lens looks at the water
    const lensMat = new THREE.MeshStandardMaterial({ color: '#eef4f7', roughness: 0.25, emissive: BLACK.clone() });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), lensMat);
    const rim2 = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.16, 20),
      new THREE.MeshStandardMaterial({ color: '#cfd6da', roughness: 0.5 }),
    );
    rim2.position.z = -0.005;
    const haloMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), haloMat);
    halo.position.z = 0.08;
    halo.renderOrder = 6;
    halo.visible = false;
    // a lens is small to aim at: an invisible disc around it takes the clicks
    const pick = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    pick.position.z = 0.02;
    g.add(rim2, lens, halo, pick);
    out.push({ cfg, group: g, lensMat, haloMat, color, pick });
  }
  return out;
}

let fallStreaks = null;
/** Streaks of falling water (shared; none outside a browser): white on black, used as the shape of the sheet. */
function fallTexture() {
  if (fallStreaks !== null || typeof document === 'undefined') return fallStreaks;
  const W = 64;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#6f7d84';
  g.fillRect(0, 0, W, H);
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const len = H * (0.1 + rand() * 0.5);
    const w = 0.5 + rand() * 2.2;
    const light = Math.round(180 + rand() * 75);
    g.fillStyle = `rgb(${light},${light},${light})`;
    g.fillRect(x, y, w, len);
    if (y + len > H) g.fillRect(x, y + len - H, w, len); // the streaks wrap, so the sheet never shows a seam
  }
  fallStreaks = new THREE.CanvasTexture(c);
  fallStreaks.wrapS = fallStreaks.wrapT = THREE.RepeatWrapping;
  return fallStreaks;
}

/**
 * Waterfalls: a sheet of water pouring into the basin from a lip over one of its sides, and the foam where it
 * lands. `list` = the waterfalls of the basin (see newFall in pools.js), `surface` = level of the water.
 */
function buildFalls(list, poly, rim, surface, shell) {
  const out = [];
  for (const cfg of list) {
    const [x, z, f] = sidePoint(poly, cfg.side, cfg.t, 0.03);
    const g = new THREE.Group();
    g.name = 'pool-fall';
    g.position.set(x, rim, z);
    g.rotation.y = Math.atan2(f.nx, f.nz); // local +z goes toward the water, +x runs along the side
    // the lip it pours from, held over the side
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.length + 0.14, 0.07, 0.26),
      new THREE.MeshStandardMaterial({ color: shade(shell, 0.05), roughness: 0.8 }),
    );
    lip.position.set(0, cfg.height, 0.1);
    lip.castShadow = true;
    // the sheet, from under the lip down into the water
    const top = cfg.height - 0.035;
    const drop = Math.max(top - (surface - rim), 0.12);
    const map = fallTexture();
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.length, drop),
      new THREE.MeshStandardMaterial({
        color: cfg.color,
        map: map ? map.clone() : null,
        transparent: true,
        opacity: 0.82,
        roughness: 0.12,
        metalness: 0.1,
        emissive: new THREE.Color(cfg.color),
        emissiveIntensity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    if (sheet.material.map) {
      sheet.material.map.repeat.set(1, Math.max(1, drop / 0.9));
      sheet.material.map.needsUpdate = true;
    }
    sheet.position.set(0, top - drop / 2, 0.2);
    sheet.renderOrder = 5;
    // foam where it lands, lying on the water
    const foam = new THREE.Mesh(
      new THREE.CircleGeometry(Math.max(cfg.length, 0.3) * 0.55, 20),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
    );
    foam.geometry.scale(1, 0.55, 1); // an ellipse, wider along the side than it reaches into the water
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, surface - rim + 0.01, 0.28);
    foam.renderOrder = 6;
    g.add(lip, sheet, foam);
    out.push({ cfg, group: g, sheet, foam, on: true });
  }
  return out;
}

/**
 * Roller cover of a pool: a sheet of slats growing over the water from one side of the outline, and the roller it
 * winds on (on the deck at the end of the pool, or sunk in the water). `cfg`: see newCover in pools.js.
 */
function buildCover(poly, cfg, rim) {
  const f = sideFrame(poly, cfg.side || 0);
  const e = sideExtent(poly, f);
  const width = Math.max(e.u1 - e.u0, 0.5);
  const reach = Math.max(e.v1, 0.5);
  const color = cfg.color || '#dfe4e8';
  const mid = e.u0 + width / 2;
  const g = new THREE.Group();
  g.name = 'pool-cover';
  g.position.set(f.x + f.ux * mid, rim, f.z + f.uz * mid);
  g.rotation.y = Math.atan2(f.nx, f.nz); // local +z goes toward the water, +x runs along the side
  // the sheet: a plane lying flat, growing from the side (local z from 0 to `reach`), just over the water
  const geo = new THREE.PlaneGeometry(width, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0.5);
  const tex = slatTexture(color);
  const map = tex ? tex.clone() : null;
  if (map) map.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : color, map, roughness: 0.65, side: THREE.DoubleSide });
  const deck = new THREE.Mesh(geo, mat);
  deck.position.y = -0.06;
  deck.castShadow = true;
  deck.renderOrder = 6;
  g.add(deck);
  // the roller, with the wound edge of the sheet on it: turning while the cover travels
  const spin = new THREE.Group();
  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(ROLLER_R, ROLLER_R, width * 0.98, 16),
    new THREE.MeshStandardMaterial({ color: shade(color, -0.1), roughness: 0.6 }),
  );
  const seam = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, width * 0.98, 0.07),
    new THREE.MeshStandardMaterial({ color: shade(color, -0.45), roughness: 0.8 }),
  );
  seam.position.z = ROLLER_R;
  spin.add(cyl, seam);
  const pivot = new THREE.Group();
  pivot.rotation.z = Math.PI / 2; // the axis of the roller runs along the side
  pivot.add(spin);
  const sunk = cfg.roller === 'water';
  pivot.position.set(0, sunk ? -0.32 : ROLLER_R + 0.06, sunk ? 0.45 : -0.38);
  pivot.castShadow = true;
  g.add(pivot);
  return { cfg, group: g, deck, mat, spin, roller: cyl, reach, cur: 0, to: 0 };
}

const sheetTextures = new Map();
/**
 * Tiling picture of a laid sheet, one per kind and colour (shared; none outside a browser). The outline is in
 * metres, so one tile covers one metre. A bubble cover: rows of round bubbles, each lit on one side, and the seams
 * of the strips it is welded from. A winter cover: a woven fabric with its straps. A shutter, laid flat (a basin
 * linked to a camera that saw one, with no roller drawn): its slats.
 */
function sheetTexture(kind, color) {
  if (typeof document === 'undefined') return null;
  const key = `${kind}${color}`;
  if (!sheetTextures.has(key)) {
    const N = 128;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = color;
    g.fillRect(0, 0, N, N);
    if (kind === 'shutter') {
      // slats of about 12 cm, each with the light caught by its top and the groove to the next one
      for (let y = 0; y < N; y += N / 8) {
        g.fillStyle = shade(color, 0.25).getStyle();
        g.fillRect(0, y + 1, N, 3);
        g.fillStyle = shade(color, -0.4).getStyle();
        g.fillRect(0, y + N / 8 - 2, N, 2);
      }
    } else if (kind === 'winter') {
      g.fillStyle = shade(color, -0.12).getStyle();
      for (let i = 0; i < N; i += 4) g.fillRect(0, i, N, 2); // the weave
      g.fillStyle = shade(color, -0.35).getStyle();
      g.fillRect(0, N / 2 - 4, N, 8); // a strap across the pool
    } else {
      const step = N / 10;
      for (let r = 0; r < 10; r++)
        for (let k = 0; k < 10; k++) {
          const x = (k + (r % 2) * 0.5) * step;
          const y = (r + 0.5) * step;
          g.fillStyle = shade(color, -0.25).getStyle();
          g.beginPath();
          g.arc(x, y, step * 0.36, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = shade(color, 0.35).getStyle();
          g.beginPath();
          g.arc(x - step * 0.1, y - step * 0.1, step * 0.14, 0, Math.PI * 2);
          g.fill();
        }
      g.fillStyle = shade(color, -0.45).getStyle();
      g.fillRect(0, 0, N, 2); // seam between two strips
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    sheetTextures.set(key, tex);
  }
  return sheetTextures.get(key);
}

/**
 * Sheet laid over the water by hand — a bubble or winter cover: no roller, it is put on or taken off, so it fades
 * in and out over the whole basin. Basin `p` (its `sheet`: see newSheet in pools.js). A basin linked to a pool_cover
 * device has one even with no sheet set up: it is drawn as the kind of cover the camera sees (styleSheet).
 */
function buildSheet(p, surface, islands) {
  const cfg = p.sheet || {};
  const mat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const mesh = new THREE.Mesh(flatShape(p.poly, surface + 0.02, islands), mat);
  mesh.renderOrder = 6;
  mesh.name = 'pool-sheet';
  mesh.visible = false;
  mesh.receiveShadow = true;
  const S = { cfg, pool: p, mesh, mat, cur: 0, to: 0, kind: null };
  styleSheet(S, cfg.kind === 'winter' ? 'winter' : 'bubble');
  return S;
}

/** Draw the laid sheet `S` as a cover of `kind` ('bubble', 'winter' or 'shutter'), in the colour of that kind. */
function styleSheet(S, kind) {
  if (S.kind === kind) return;
  S.kind = kind;
  const color = sheetColor(S.pool, kind);
  const map = sheetTexture(kind, color);
  const had = !!S.mat.map;
  S.mat.map = map;
  S.mat.color.set(map ? '#ffffff' : color);
  S.mat.roughness = kind === 'winter' ? 0.9 : kind === 'shutter' ? 0.5 : 0.35;
  S.mat.metalness = kind === 'bubble' ? 0.05 : 0;
  if (had !== !!map) S.mat.needsUpdate = true;
}

/** A laid sheet shown at `cur` (0..1). */
function applySheet(S) {
  S.mat.opacity = 0.97 * S.cur;
  S.mesh.visible = S.cur > 0.01;
}

let frost = null;
/**
 * Tiling picture of a sheet of ice (shared; none outside a browser): frosted blotches and a few cracks, each drawn
 * again across the edges so that two tiles join up.
 */
function iceTexture() {
  if (frost !== null || typeof document === 'undefined') return frost;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#dcebf3';
  g.fillRect(0, 0, N, N);
  let seed = 4711;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const tiled = (draw) => {
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) draw(dx, dy);
  };
  for (let i = 0; i < 46; i++) {
    const x = rand() * N;
    const y = rand() * N;
    const r = 14 + rand() * 46;
    const a = 0.18 + rand() * 0.3;
    tiled((dx, dy) => {
      const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      grad.addColorStop(0, `rgba(255,255,255,${a})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    });
  }
  for (let i = 0; i < 9; i++) {
    // a crack: a broken line wandering off in one direction
    const pts = [[rand() * N, rand() * N]];
    let dir = rand() * Math.PI * 2;
    const n = 4 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      dir += (rand() - 0.5) * 1.1;
      const len = 12 + rand() * 30;
      const [px, py] = pts[pts.length - 1];
      pts.push([px + Math.cos(dir) * len, py + Math.sin(dir) * len]);
    }
    g.lineWidth = 0.8 + rand() * 0.9;
    g.strokeStyle = `rgba(118,150,172,${0.35 + rand() * 0.3})`;
    tiled((dx, dy) => {
      g.beginPath();
      pts.forEach(([px, py], k) => g[k ? 'lineTo' : 'moveTo'](px + dx, py + dy));
      g.stroke();
    });
  }
  frost = new THREE.CanvasTexture(c);
  frost.wrapS = frost.wrapT = THREE.RepeatWrapping;
  frost.colorSpace = THREE.SRGBColorSpace;
  frost.repeat.set(0.3, 0.3); // the outline is in metres: one tile every 3.3 m
  return frost;
}

let boil = null;
/** Foam of the water boiling over an aerator (shared; none outside a browser): white speckles, fading to the rim. */
function foamTexture() {
  if (boil !== null || typeof document === 'undefined') return boil;
  const N = 96;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, N, N);
  let seed = 977;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * N * 0.42;
    g.fillStyle = `rgba(255,255,255,${0.5 + rand() * 0.5})`;
    g.beginPath();
    g.arc(N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, 0.8 + rand() * 2.4, 0, Math.PI * 2);
    g.fill();
  }
  boil = new THREE.CanvasTexture(c);
  return boil;
}

/** A flat disc or ring lying on the water, `lift` over its level, drawn after it. */
function onWater(geometry, material, lift, order) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = lift;
  mesh.renderOrder = order;
  return mesh;
}

/**
 * Aerators: an air stone lying on the bottom, the bubbles rising from it and the water they make boil at the
 * surface while it runs. `list` = the aerators of the basin, their point `at` in the plan frame (see newAerator
 * in pools.js); the ones out of the water are left out. `floorAt(x, z)`: height of the bottom, `surface`: level of
 * the water, `water`: its colour.
 */
function buildAerators(list, poly, islands, floorAt, surface, water) {
  const out = [];
  let seed = 31;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (const cfg of list) {
    if (!cfg.at || !inPolygon(poly, cfg.at[0], cfg.at[1]) || islands.some((i) => inPolygon(i, cfg.at[0], cfg.at[1]))) continue;
    const [x, z] = cfg.at;
    const r = cfg.size / 2;
    const rise = Math.max(surface - floorAt(x, z), 0.15);
    const g = new THREE.Group();
    g.name = 'pool-aerator';
    g.position.set(x, surface, z);
    const flat = (color, opacity, map = null) =>
      new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#3a4046', roughness: 0.9 }),
    );
    stone.position.y = 0.03 - rise;
    // where it bubbles: a thin ring that stays on the water while the aerator rests, so that it is found and clicked
    const mark = onWater(new THREE.RingGeometry(r * 0.9, r, 36), flat('#ffffff', 0.22), 0.02, 9);
    // the hole its bubbles keep open in the ice
    const hole = onWater(
      new THREE.CircleGeometry(r * 1.2, 28),
      new THREE.MeshStandardMaterial({ color: water, roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0, depthWrite: false }),
      0.016,
      8,
    );
    hole.visible = false;
    // the boil: the foam the bubbles raise where they break the surface, and the ripples leaving it
    const foam = onWater(new THREE.CircleGeometry(r * 0.85, 24), flat('#ffffff', 0, foamTexture()), 0.024, 9);
    const ripples = [0, 1, 2].map(() => onWater(new THREE.RingGeometry(0.93, 1, 40), flat('#ffffff', 0), 0.022, 9));
    const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), flat('#eaf6ff', 0.7), BUBBLES);
    bubbles.renderOrder = 9;
    bubbles.frustumCulled = false; // they move every frame: not worth a bounding sphere each time
    // each bubble: where in its climb it starts, the way it leans, how far from the axis it ends, its size and speed
    const seeds = Array.from({ length: BUBBLES }, () => ({
      phase: rand(),
      angle: rand() * Math.PI * 2,
      reach: Math.sqrt(rand()),
      size: 0.012 + rand() * 0.02,
      speed: BUBBLE_SPEED * (0.75 + rand() * 0.5),
    }));
    // the zone is easier to aim at than the bubbles: an invisible disc over it takes the clicks
    const pick = onWater(new THREE.CircleGeometry(Math.max(r * 1.2, 0.4), 16), flat('#ffffff', 0), 0.03, 9);
    g.add(stone, mark, hole, foam, ...ripples, bubbles, pick);
    const A = { cfg, group: g, stone, mark, hole, foam, ripples, bubbles, pick, seeds, rise, r, on: false, level: 0 };
    applyAerator(A, 0, 0);
    out.push(A);
  }
  return out;
}

const bubbleAt = new THREE.Object3D();
/**
 * One aerator at time `t`, bubbling at `A.level` (0: at rest .. 1: in full swing): the bubbles climb from the stone
 * and spread on their way up, the foam breathes and the ripples run off. `ice` (0..1): how much ice lies around the
 * hole it keeps open.
 */
function applyAerator(A, t, ice) {
  const k = A.level;
  const live = k > 0.01;
  A.bubbles.visible = live;
  A.foam.visible = live;
  for (const ring of A.ripples) ring.visible = live;
  A.hole.material.opacity = 0.95 * ice * k;
  A.hole.visible = A.hole.material.opacity > 0.01;
  if (!live) return;
  A.seeds.forEach((b, i) => {
    const u = (((t * b.speed) / A.rise + b.phase) % 1 + 1) % 1; // 0: leaving the stone .. 1: breaking the surface
    const d = A.r * 0.75 * b.reach * (0.12 + 0.88 * u);
    const sway = Math.sin(t * 3 + b.phase * 40) * 0.015 * u;
    bubbleAt.position.set(Math.cos(b.angle) * d + sway, (u - 1) * A.rise, Math.sin(b.angle) * d);
    bubbleAt.scale.setScalar(b.size * (0.55 + 0.75 * u) * k);
    bubbleAt.updateMatrix();
    A.bubbles.setMatrixAt(i, bubbleAt.matrix);
  });
  A.bubbles.instanceMatrix.needsUpdate = true;
  A.foam.material.opacity = (0.5 + 0.1 * Math.sin(t * 6.3 + A.r * 9)) * k;
  A.foam.rotation.z = t * 0.7;
  A.foam.scale.setScalar(1 + 0.06 * Math.sin(t * 4.1 + A.r * 5));
  A.ripples.forEach((ring, i) => {
    const u = (t * 0.55 + i / A.ripples.length) % 1;
    ring.scale.setScalar(A.r * (0.5 + 1.1 * u));
    ring.material.opacity = 0.45 * (1 - u) * k;
  });
}

/** The ice of a basin at its level `I.cur` (0..1): nothing under a quarter, then a sheet that closes and whitens. */
function applyIce(it) {
  const I = it.ice;
  const shown = smooth01((I.cur - 0.25) / 0.75);
  I.mat.opacity = 0.93 * shown;
  I.mesh.visible = shown > 0.01;
}

/** The sheet of a cover over `cur` (0..1) of the pool: its length, the size of its slats and whether it shows. */
function applyCover(C) {
  const len = Math.max(C.cur * C.reach, 0.001);
  C.deck.scale.z = len;
  C.deck.visible = C.cur > 0.004;
  if (C.mat.map) C.mat.map.repeat.set(1, Math.max(1, len / 0.09));
}

/** Lamps and water of a pool lit by `s` = { on, color, level, lamps } (see poolLight in pools.js). */
function applyPoolLight(it, s, glow) {
  const on = !!(s && s.on);
  const k = on ? Math.min(s.level, 1) * (0.3 + 0.7 * glow) : 0;
  it.lit = on;
  it.wm.emissive.copy(on ? new THREE.Color(s.color).multiplyScalar(0.45 * k) : BLACK);
  it.wm.emissiveIntensity = 1;
  if (it.linerMat) it.linerMat.emissive.copy(on ? new THREE.Color(s.color).multiplyScalar(0.3 * k) : BLACK);
  for (const lamp of it.lamps) {
    const st = (s && s.lamps && s.lamps[lamp.cfg.id]) || { on: false };
    lamp.lensMat.emissive.copy(st.on ? new THREE.Color(st.color || lamp.color) : BLACK);
    lamp.lensMat.emissiveIntensity = st.on ? 0.8 + (st.level || 0) : 0;
    lamp.haloMat.color.set(st.color || lamp.color);
    lamp.haloMat.opacity = st.on ? Math.min(0.5, 0.18 + 0.28 * (st.level || 0)) * (0.45 + 0.55 * glow) : 0;
    lamp.haloMat.visible = !!st.on;
  }
}

/** Cleaning robot: white body, coloured top, dark tracks. Front is +x. */
function buildCleaner(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.38), new THREE.MeshStandardMaterial({ color: '#eeeeee', roughness: 0.5 }));
  body.position.y = 0.12;
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.05, 0.3),
    new THREE.MeshStandardMaterial({ color: shade(color, -0.35), roughness: 0.5 }),
  );
  top.position.y = 0.245;
  const trackMat = new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.9 });
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.06), trackMat);
    t.position.set(0, 0.04, s * 0.2);
    g.add(t);
  }
  g.add(body, top);
  return g;
}

/**
 * Meshes of the pools: `list` = [{ id, kind, poly (plan frame), rim (ground height), depth, color }].
 * Returns { group, items, setRobots(map id -> on), tick(dt, t) }.
 */
export function buildPools(list) {
  const group = new THREE.Group();
  group.name = 'pools';
  const items = [];
  const tex = rippleTexture();
  for (const p of list) {
    const pond = p.kind === 'pond';
    const depth = Math.max(0.2, Math.min(p.depth || 1.5, 6));
    // a basin standing over the ground (a spa, an above-ground pool): the ground is cut under it as for any
    // basin, but its rim is raised and the shell that holds the water is seen all around, down to the ground
    const up = standsUp(p);
    const rim = p.rim + up;
    const bottom = rim - depth;
    const color = p.color || (pond ? '#3d6b4a' : '#2a9fd6');
    const g = new THREE.Group();
    g.name = `pool-${p.id}`;
    g.userData.pool = p.id;
    // basin
    const liner = new THREE.MeshStandardMaterial({
      color: pond ? shade('#5a4a35', 0) : shade(color, 0.55),
      roughness: pond ? 1 : 0.6,
      side: THREE.DoubleSide,
    });
    if (pond) g.add(new THREE.Mesh(pondBasin(p.poly, rim, depth), liner));
    else {
      g.add(new THREE.Mesh(poolWalls(p.poly, rim, bottom), liner));
      g.add(new THREE.Mesh(flatShape(p.poly, bottom), liner));
    }
    // coping (pool) or pebble ring (pond), covering the cut edge of the ground
    const edge = offsetOutline(p.poly, pond ? 0.45 : 0.32);
    // shell of a basin that stands over the ground: it rises right under the coping, which would otherwise hang
    // in the air, and is sunk a little in the ground so that no gap shows where the ground was cut. Outside it
    // wears its own colour, the water and the liner keeping the one of the basin.
    const shell = shellOf(p);
    if (up > 0.01)
      g.add(
        new THREE.Mesh(
          poolWalls(edge, rim + 0.015, p.rim - 0.15),
          new THREE.MeshStandardMaterial({ color: shell, roughness: 0.85, side: THREE.DoubleSide }),
        ),
      );
    const band = new THREE.Mesh(
      flatShape(edge, rim + 0.015, [p.poly]),
      new THREE.MeshStandardMaterial({
        // the coping is the top of the shell when there is one, and the edge of the ground otherwise
        color: up > 0.01 ? shell : pond ? '#7a7264' : '#ddd6c6',
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    band.receiveShadow = true;
    g.add(band);
    // islands (outlines in the plan frame): banks down to the bottom, a pebble ring in the water, and their ground
    // when there is no terrain (with a terrain, the ground of the island is part of it)
    const islands = (p.islands || []).filter((i) => i.length >= 3);
    for (const isl of islands) {
      g.add(new THREE.Mesh(poolWalls(isl, rim + 0.02, bottom), liner));
      const ring = new THREE.Mesh(
        flatShape(offsetOutline(isl, 0.3), rim - 0.03, [isl]),
        new THREE.MeshStandardMaterial({ color: '#7a7264', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }),
      );
      ring.renderOrder = 5;
      g.add(ring);
      if (p.flat) g.add(new THREE.Mesh(flatShape(isl, rim + 0.02), new THREE.MeshStandardMaterial({ color: '#6aa84f', roughness: 1 })));
    }
    // water
    const wm = new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: pond ? 0.85 : 0.68,
      roughness: 0.08,
      metalness: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    if (tex) {
      wm.normalMap = tex.clone();
      wm.normalMap.repeat.set(0.45, 0.45);
      wm.normalScale.set(0.6, 0.6);
    }
    const surface = rim - (pond ? 0.08 : 0.12);
    const water = new THREE.Mesh(flatShape(p.poly, surface, islands), wm);
    water.renderOrder = 4;
    water.name = 'water';
    g.add(water);
    // the ice that closes over the water in a long frost (never over a spa, which is kept warm): drawn over the
    // fish, which are then seen dimly through it
    let ice = null;
    if (freezes(p)) {
      const map = iceTexture();
      const mat = new THREE.MeshStandardMaterial({
        color: map ? '#ffffff' : '#dcebf3',
        map,
        roughness: 0.38,
        metalness: 0.05,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(flatShape(p.poly, surface + 0.012, islands), mat);
      mesh.renderOrder = 7;
      mesh.name = 'ice';
      mesh.visible = false;
      mesh.receiveShadow = true;
      g.add(mesh);
      ice = { mesh, mat, cur: 0, to: 0 };
    }
    // cleaning robot, parked near the first corner until it runs
    let robot = null;
    if (p.robot) {
      const [cx, cz] = centroidOf(p.poly);
      const [x0, z0] = p.poly[0];
      const park = { x: x0 + (cx - x0) * 0.15, z: z0 + (cz - z0) * 0.15, h: Math.atan2(cz - z0, cx - x0) };
      const r = buildCleaner(color);
      r.position.set(park.x, bottom + (pond ? 0.05 : 0), park.z);
      g.add(r);
      robot = { g: r, s: { ...park }, on: false, poly: p.poly, floor: bottom };
    }
    // lamps of the water: their colour tints the water and the basin (see applyPoolLight). A lamp with no entity
    // yet is drawn all the same, unlit: it is placed in the editor before it is linked.
    const lamps = buildLamps((p.lights || []).filter(Boolean), p.poly, rim, depth);
    for (const l of lamps) g.add(l.group);
    // waterfalls: drawn as soon as there is one, pouring until an entity says otherwise
    const falls = buildFalls(fallsOf(p), p.poly, rim, surface, shell);
    for (const fall of falls) g.add(fall.group);
    // roller cover: drawn as soon as there is one, linked to an entity or not (it is placed before it is linked)
    const cover = p.cover ? buildCover(p.poly, p.cover, rim) : null;
    if (cover) {
      // the view toggles the cover when its sheet or its roller is clicked
      cover.deck.userData.pool = p.id;
      cover.roller.userData.pool = p.id;
      applyCover(cover);
      g.add(cover.group);
    }
    // sheet laid over the water (bubble or winter cover), shown when its entity says it is on, or when the camera
    // of a linked pool_cover device sees one
    const sheet = (p.sheet || p.detect) && !pond ? buildSheet(p, surface, islands) : null;
    if (sheet) g.add(sheet.mesh);
    group.add(g);
    items.push({
      id: p.id,
      g,
      water,
      wm,
      linerMat: liner,
      robot,
      lamps,
      falls,
      cover,
      sheet,
      ice,
      aerators: [],
      aeratorList: aeratorsOf(p),
      lit: false,
      pond,
      rim,
      surface,
      depth,
      poly: p.poly,
      islands,
      color,
      fishList: p.fishList || [],
    });
  }

  const pondFloor = (it, x, z) => {
    // the robot of a pond follows the sloping bottom (same profile as the basin)
    const [cx, cz] = centroidOf(it.poly);
    const P = it.poly;
    let far = 0;
    for (const q of P) far = Math.max(far, Math.hypot(q[0] - cx, q[1] - cz));
    const f = Math.min(1, Math.hypot(x - cx, z - cz) / (far || 1));
    const u = 1 - f;
    return it.rim - 0.05 - it.depth * Math.min(1, Math.sin((Math.min(1, u * 1.6) * Math.PI) / 2));
  };

  // fish of the ponds, swimming over the sloping bottom (a pool: over its flat bottom), and the aerators lying on it
  for (const it of items) {
    const floorAt = it.pond ? (x, z) => pondFloor(it, x, z) : () => it.rim - it.depth;
    it.aerators = buildAerators(it.aeratorList, it.poly, it.islands, floorAt, it.surface, it.color);
    for (const a of it.aerators) it.g.add(a.group);
    if (!it.fishList.length) continue;
    it.fish = buildPondFish(it.fishList, { poly: it.poly, islands: it.islands, rim: it.rim, depth: it.depth, color: it.color }, floorAt);
    it.g.add(it.fish.group);
  }

  let glow = 1;
  return {
    group,
    items,
    /**
     * Level of the water at a point of the plan, or null out of the water (on the ground, on an island): what
     * floats on a pond is put there.
     */
    surfaceAt(x, z) {
      const it = items.find((o) => inPolygon(o.poly, x, z) && !o.islands.some((i) => inPolygon(i, x, z)));
      return it ? it.surface : null;
    },
    /**
     * Aerators of each basin: `map` = { poolId: { aeratorId: bubbling } } (see aeratorRunning in pools.js). One
     * that is not named rests.
     */
    setAerators(map) {
      for (const it of items) for (const a of it.aerators) a.on = !!(map && map[it.id] && map[it.id][a.cfg.id]);
    },
    /** What a click can take hold of on an aerator: [{ pool, aerator, mesh }] (the zone it bubbles in). */
    aeratorMeshes() {
      const out = [];
      for (const it of items) for (const a of it.aerators) out.push({ pool: it.id, aerator: a.cfg.id, mesh: a.pick });
      return out;
    },
    /**
     * Ice on the basins that freeze: `level` from 0 (open water) to 1 (frozen over), see iceLevel in frost.js. It
     * shows and goes over a couple of seconds; with `snap` it is there at once (the world has just been built).
     */
    setIce(level, snap = false) {
      const to = Math.min(Math.max(Number(level) || 0, 0), 1);
      for (const it of items) {
        if (!it.ice) continue;
        it.ice.to = to;
        if (snap) {
          it.ice.cur = to;
          applyIce(it);
        }
      }
    },
    /** Is the water of a basin taken by the ice (nothing moves on it any more)? */
    frozen(id) {
      const it = items.find((o) => o.id === id);
      return !!(it && it.ice && it.ice.cur >= FROZEN);
    },
    setRobots(map) {
      for (const it of items) if (it.robot) it.robot.on = !!(map && map[it.id]);
    },
    /**
     * Lamps of each pool: `map` = { poolId: { on, color, level, lamps } } (see poolLight in pools.js). `g` (0..1)
     * is how much the night lets a light show, as for the lights of the house.
     */
    setLights(map, g = 1) {
      glow = g;
      for (const it of items) applyPoolLight(it, map && map[it.id], glow);
    },
    /**
     * Waterfalls of each pool: `map` = { poolId: { fallId: pouring } } (see fallRunning in pools.js). One that is
     * not named keeps pouring: a waterfall linked to nothing is only decoration.
     */
    setFalls(map) {
      for (const it of items)
        for (const fall of it.falls) {
          const state = map && map[it.id] ? map[it.id][fall.cfg.id] : undefined;
          fall.on = state === undefined ? true : !!state;
          fall.sheet.visible = fall.on;
          fall.foam.visible = fall.on;
        }
    },
    /**
     * Covers of each pool: `map` = { poolId: { closed, moving, sheet } } (see coverClosed in pools.js); `closed`
     * is the roller cover, `sheet` = { closed, kind } the sheet laid over the water (`kind`: the cover it is drawn
     * as, when a camera tells it; see detectCovers), each one optional. With `snap`, a
     * cover jumps to its place instead of travelling (when the world has just been built).
     */
    setCovers(map, snap = false) {
      for (const it of items) {
        const s = map && map[it.id];
        if (!s) continue;
        if (it.cover && s.closed !== undefined) {
          it.cover.to = s.closed;
          if (snap) {
            it.cover.cur = s.closed;
            applyCover(it.cover);
          }
        }
        if (it.sheet && s.sheet) {
          if (s.sheet.kind) styleSheet(it.sheet, s.sheet.kind);
          it.sheet.to = s.sheet.closed;
          if (snap) {
            it.sheet.cur = s.sheet.closed;
            applySheet(it.sheet);
          }
        }
      }
    },
    /** How much the sheet laid over a pool shows (0..1), or null when it has none. */
    sheetAt(id) {
      const it = items.find((o) => o.id === id);
      return it && it.sheet ? it.sheet.cur : null;
    },
    /** What a click can take hold of on a lamp: [{ pool, lamp, mesh }]. */
    lampMeshes() {
      const out = [];
      for (const it of items) for (const l of it.lamps) out.push({ pool: it.id, lamp: l.cfg.id, mesh: l.pick });
      return out;
    },
    /** How far the cover of a pool is drawn over the water (0..1), or null when it has none. */
    coverAt(id) {
      const it = items.find((o) => o.id === id);
      return it && it.cover ? it.cover.cur : null;
    },
    /**
     * What a click can toggle on a cover: [{ pool, mesh }] — its roller, always there, and its sheet while it shows
     * (rolled up, the sheet is not drawn, so only the roller answers).
     */
    coverMeshes() {
      const out = [];
      for (const it of items) {
        if (!it.cover) continue;
        out.push({ pool: it.id, mesh: it.cover.roller });
        if (it.cover.deck.visible) out.push({ pool: it.id, mesh: it.cover.deck });
      }
      return out;
    },
    /**
     * `activity`: how lively the fish are, from numb on the bottom to their cruising speed (see fishActivity in
     * fish.js; `true` stands for cold water). Under the ice nothing moves: the fish lie on the bottom, the water
     * and what falls into it stand still.
     */
    tick(dt, t, activity = 1) {
      for (const it of items) {
        const I = it.ice;
        if (I && I.cur !== I.to) {
          const d = I.to - I.cur;
          I.cur += Math.sign(d) * Math.min(Math.abs(d), ICE_SPEED * dt);
          applyIce(it);
        }
        const frozen = !!I && I.cur >= FROZEN;
        if (it.fish) it.fish.tick(dt, t, frozen ? 0 : activity);
        if (!frozen) {
          if (it.wm.normalMap) it.wm.normalMap.offset.set((t * 0.02) % 1, (t * 0.013) % 1);
          it.water.position.y = Math.sin(t * 0.9 + it.rim) * 0.006;
        }
        // an aerator starts and stops over a second; running under the ice, it keeps a hole open in it
        for (const a of it.aerators) {
          const to = a.on ? 1 : 0;
          if (a.level === to && !a.on) continue;
          a.level += Math.sign(to - a.level) * Math.min(Math.abs(to - a.level), dt);
          applyAerator(a, t, I ? smooth01((I.cur - 0.25) / 0.75) : 0);
        }
        // lit water: the glow breathes a little, as the ripples pass over the lamps
        if (it.lit) {
          it.wm.emissiveIntensity = 0.92 + 0.08 * Math.sin(t * 1.7 + it.rim);
          for (const l of it.lamps) l.group.scale.setScalar(1 + 0.03 * Math.sin(t * 2.3 + l.cfg.t));
        }
        // the water pours: the streaks run down the sheet and the foam breathes where it lands (taken by the
        // frost, the sheet hangs still over the ice)
        for (const fall of it.falls) {
          fall.foam.visible = fall.on && !frozen;
          if (!fall.on || frozen) continue;
          const map = fall.sheet.material.map;
          if (map) map.offset.y = -(t * 1.1) % 1;
          fall.foam.material.opacity = 0.22 + 0.12 * Math.sin(t * 3.1 + fall.cfg.t * 6);
        }
        // the cover travels toward its place, the roller turning with it
        const C = it.cover;
        if (C) {
          const d = C.to - C.cur;
          if (Math.abs(d) > 1e-3) {
            const step = Math.sign(d) * Math.min(Math.abs(d), (COVER_SPEED / C.reach) * dt);
            C.cur = Math.min(Math.max(C.cur + step, 0), 1);
            C.spin.rotation.y += (step * C.reach) / ROLLER_R;
            applyCover(C);
          }
        }
        // a laid sheet is put on or taken off: it fades in or out
        const S = it.sheet;
        if (S && S.cur !== S.to) {
          const d = S.to - S.cur;
          S.cur += Math.sign(d) * Math.min(Math.abs(d), SHEET_SPEED * dt);
          applySheet(S);
        }
        const R = it.robot;
        if (!R || !R.on) continue;
        const n = robotStep(R.poly, R.s, dt);
        R.s = n;
        R.g.position.x = n.x;
        R.g.position.z = n.z;
        if (it.pond && inPolygon(R.poly, n.x, n.z)) R.g.position.y = pondFloor(it, n.x, n.z);
        R.g.rotation.y = -n.h;
      }
    },
  };
}
