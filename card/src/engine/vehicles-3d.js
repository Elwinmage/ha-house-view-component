// The vehicles drawn at the house (vehicles.js says what they are doing). Each one is a small car built from the
// numbers of its silhouette — a body with its wheel arches, the windows, the roof, four wheels and the lamps — in
// the colour of its paint. Away, it leaves its outline on the ground; in trouble it flashes red under a warning
// sign; and a blinking orange sign says its tank, or its battery, is running low.
import * as THREE from 'three';

import { sideProfile, vehicleModel } from '../vehicles.js';

const GLASS = '#1c242c';
const TYRE = '#15171a';
const RIM = '#b9bec5';
const TRIM = '#1f2328';
const SEAT = '#4a3b30';
const FABRIC = '#1c1c1f';
const GHOST = '#f2f6fb';
const SHELL = '#7d90aa';
const ALERT = '#e53935';
const LOW = '#fb8c00';
const WARN_HZ = 1.6;
const LOW_HZ = 1.1;
/** Size of a sign over a car (m): seen from across the garden. */
const SIGN = 0.62;
/** Share of the width of the body its cabin takes: the windows lean in. */
const CABIN = 0.8;

const mat = (color, over = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...over });

/** The side of a part, pushed across the car: `width` wide, centred, its edges rounded by `bevel`. */
function across(shape, width, bevel = 0) {
  const depth = Math.max(width - 2 * bevel, 0.01);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 10,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.7,
    bevelOffset: -bevel * 0.7, // the outline keeps the size the silhouette gives it
    bevelSegments: 2,
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}

const polygon = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** The lower body seen from the side: the outline of the silhouette, its two wheel arches cut into the floor. */
export function bodyShape(p) {
  const [start, nose, ...rest] = p.body;
  const shape = new THREE.Shape();
  shape.moveTo(start[0], start[1]);
  const drop = p.radius - p.floor; // how far the hubs stand over the floor
  const lean = Math.asin(Math.min(1, Math.max(0, drop / p.arch)));
  const half = p.arch * Math.cos(lean);
  for (const axle of p.axles) {
    shape.lineTo(axle - half, p.floor);
    shape.absarc(axle, p.radius, p.arch, Math.PI + lean, -lean, true);
  }
  shape.lineTo(nose[0], nose[1]);
  for (const [x, y] of rest) shape.lineTo(x, y);
  shape.closePath();
  return shape;
}

/** What a sign shows, painted once and shared: a red triangle, an orange pump, an orange battery. */
const signs = new Map();
function signMaterial(kind) {
  if (!signs.has(kind)) {
    let map = null;
    // (no canvas outside a browser: the sign is then a plain square of its colour)
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      const g = c.getContext('2d');
      if (kind === 'warn') {
        g.fillStyle = ALERT;
        g.beginPath();
        g.moveTo(48, 8);
        g.lineTo(90, 84);
        g.lineTo(6, 84);
        g.closePath();
        g.fill();
        g.fillStyle = '#fff';
        g.font = 'bold 50px sans-serif';
        g.textAlign = 'center';
        g.fillText('!', 48, 76);
      } else {
        g.fillStyle = LOW;
        g.beginPath();
        g.arc(48, 48, 44, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.strokeStyle = '#fff';
        g.lineWidth = 6;
        g.lineCap = 'round';
        if (kind === 'battery') {
          // a battery lying down, one bar left
          g.strokeRect(22, 34, 46, 28);
          g.fillRect(70, 42, 7, 12);
          g.fillRect(28, 40, 9, 16);
        } else {
          // a pump: its body, its window, its hose
          g.fillRect(26, 24, 28, 50);
          g.fillRect(22, 72, 36, 6);
          g.fillStyle = LOW;
          g.fillRect(31, 30, 18, 14);
          g.beginPath();
          g.moveTo(54, 44);
          g.lineTo(64, 44);
          g.lineTo(70, 52);
          g.lineTo(70, 68);
          g.stroke();
        }
      }
      map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
    }
    signs.set(kind, { map, color: map ? '#ffffff' : kind === 'warn' ? ALERT : LOW });
  }
  const { map, color } = signs.get(kind);
  return new THREE.SpriteMaterial({ map, color, transparent: true, depthTest: false });
}

function sign(kind) {
  const s = new THREE.Sprite(signMaterial(kind));
  s.scale.set(SIGN, SIGN, SIGN);
  s.visible = false;
  s.renderOrder = 10;
  s.userData.kind = kind;
  return s;
}

/** How wide the dashes of an outline are drawn (m), and the darker edge laid under them. */
const DASH = 0.07;
const EDGE = 0.13;

/** A band of dashes laid flat along a closed line of points [[x, z], ...], `width` wide. */
function dashes(points, width, y) {
  const at = [];
  let run = 0;
  for (let k = 0; k < points.length - 1; k++) {
    const [x0, z0] = points[k];
    const [x1, z1] = points[k + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    // a dash, then a gap half as long, counted along the line
    const on = (run + len / 2) % 0.42 < 0.28;
    run += len;
    if (!on || len < 1e-6) continue;
    const nx = (-(z1 - z0) / len) * (width / 2);
    const nz = ((x1 - x0) / len) * (width / 2);
    at.push(x0 - nx, y, z0 - nz, x0 + nx, y, z0 + nz, x1 + nx, y, z1 + nz);
    at.push(x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return geom;
}

/**
 * The outline a car leaves on the ground while it is away: its footprint, corners rounded, drawn in light dashes
 * over a darker edge — so that it reads on a pale floor as well as on grass at night. Returns { line, edge }.
 */
function footprint(length, width) {
  const r = Math.min(0.35, width / 3);
  const hx = length / 2 - DASH / 2;
  const hz = width / 2 - DASH / 2;
  const pts = [];
  const STEP = 0.05;
  const side = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / STEP));
    for (let k = 0; k < n; k++) pts.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  };
  const corner = (cx, cz, from) => {
    for (let k = 0; k < 8; k++) {
      const a = from + (k / 8) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  corner(hx - r, hz - r, 0);
  side(hx - r, hz, -hx + r, hz);
  corner(-hx + r, hz - r, Math.PI / 2);
  side(-hx, hz - r, -hx, -hz + r);
  corner(-hx + r, -hz + r, Math.PI);
  side(-hx + r, -hz, hx - r, -hz);
  corner(hx - r, -hz + r, (3 * Math.PI) / 2);
  side(hx, -hz + r, hx, hz - r);
  pts.push(pts[0]);
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const edge = new THREE.Mesh(dashes(pts, EDGE, 0.03), flat('#10151c', 0.5));
  const line = new THREE.Mesh(dashes(pts, DASH, 0.04), flat(GHOST, 0.95));
  line.renderOrder = 1;
  return { line, edge };
}

/**
 * One car from its silhouette: { group, solid, ghost, paint, parts… }. The nose points to +x, the wheels stand on
 * y = 0. `pick` is what a click on it gives back.
 */
function car(model, color, pick) {
  const p = sideProfile(model);
  const W = model.width;
  const L = model.length;
  const side = p.belt - p.floor;
  const group = new THREE.Group();
  const solid = new THREE.Group();
  const ghost = new THREE.Group();
  group.add(solid, ghost);

  // (nothing is reflected in the view: a paint of metal would turn black in the shade of a garage)
  const paint = mat(color, { roughness: 0.42, metalness: 0.15, emissive: '#000000' });
  const glass = mat(GLASS, { roughness: 0.15, metalness: 0.5 });
  const trim = mat(TRIM, { roughness: 0.7 });
  const fabric = mat(model.top || FABRIC, { roughness: 0.95, metalness: 0 });
  // (a shade between light and dark: it shows on a pale floor and on a lawn at night alike)
  const shellMat = new THREE.MeshBasicMaterial({ color: SHELL, transparent: true, opacity: 0.3, depthWrite: false });

  const bodyGeom = across(bodyShape(p), W, 0.05);
  const body = new THREE.Mesh(bodyGeom, paint);
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = pick;
  solid.add(body);

  // the wheels, and the black of their arches
  const tyre = mat(TYRE, { roughness: 0.9 });
  const rim = mat(RIM, { roughness: 0.4, metalness: 0.6 });
  const tread = Math.min(0.26, W * 0.13);
  const wheelGeom = new THREE.CylinderGeometry(p.radius, p.radius, tread, 20).rotateX(Math.PI / 2);
  const rimGeom = new THREE.CylinderGeometry(p.radius * 0.6, p.radius * 0.6, tread + 0.014, 14).rotateX(Math.PI / 2);
  for (const axle of p.axles)
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeom, tyre);
      wheel.position.set(axle, p.radius, sz * (W / 2 - tread / 2 - 0.004));
      wheel.castShadow = true;
      const hub = new THREE.Mesh(rimGeom, rim);
      hub.position.copy(wheel.position);
      solid.add(wheel, hub);
    }
  // (the arches are cut through the body from side to side: this fills them behind the wheels)
  const well = p.radius + p.arch - 0.02 - p.floor;
  const under = new THREE.Mesh(new THREE.BoxGeometry(model.wheelbase + p.arch * 2, well, W - tread * 2 - 0.06), trim);
  under.position.y = p.floor + well / 2;
  solid.add(under);

  // the lamps: white in front, red behind
  const front = mat('#f4f1e6', { roughness: 0.3, emissive: '#fff3cf', emissiveIntensity: 0 });
  const back = mat('#7a0d12', { roughness: 0.4, emissive: '#ff1a1a', emissiveIntensity: 0.25 });
  for (const sz of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, side * 0.14, W * 0.22), front);
    head.position.set(p.x.front - 0.02 * L - 0.02, p.floor + 0.68 * side, sz * W * 0.31);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, side * 0.13, W * 0.2), back);
    tail.position.set(p.x.rear + 0.01 * L + 0.02, p.floor + 0.76 * side, sz * W * 0.33);
    solid.add(head, tail);
  }

  const cabinW = W * CABIN;
  const closed = new THREE.Group(); // what a roof up shows
  const open = new THREE.Group(); // what a roof down shows
  solid.add(closed, open);
  let cabinGeom = null;
  const { deck, screen, roofFront, roofRear } = p.x;
  // the pillars of the windscreen stand whatever the roof does
  const pillar = (points, group_) => {
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(across(polygon(points), 0.05), model.roof === 'hard' ? paint : trim);
      m.position.z = sz * (cabinW / 2 - 0.015);
      group_.add(m);
    }
  };
  const screenTop = model.roof === 'none' ? p.top : p.top - 0.02;
  const reach = model.roof === 'none' ? roofFront + (screen - roofFront) * 0.15 : roofFront;
  pillar(
    [
      [screen + 0.02, p.belt],
      [reach + 0.02, screenTop],
      [reach - 0.05, screenTop],
      [screen - 0.07, p.belt],
    ],
    solid,
  );
  if (p.cabin.length) {
    cabinGeom = across(polygon(p.cabin), cabinW, 0.04);
    const windows = new THREE.Mesh(cabinGeom, glass);
    windows.castShadow = true;
    windows.userData = pick;
    closed.add(windows);
    const span = screen - deck;
    const mid = deck + span * 0.46;
    pillar(
      [
        [mid - 0.04, p.belt],
        [mid + 0.04, p.belt],
        [mid + 0.04, p.top],
        [mid - 0.04, p.top],
      ],
      closed,
    );
    if (model.roof === 'soft') {
      // a folding top: its fabric covers the roof and comes down wide behind the doors
      const top = new THREE.Mesh(
        across(
          polygon([
            [deck, p.belt],
            [roofRear, p.top + 0.012],
            [roofFront, p.top + 0.012],
            [roofFront + 0.02, p.top - 0.05],
            [roofRear + 0.05, p.top - 0.05],
            [deck + Math.min(0.3, span * 0.14), p.belt],
          ]),
          cabinW + 0.03,
          0.02,
        ),
        fabric,
      );
      top.castShadow = true;
      closed.add(top);
    } else {
      const roof = new THREE.Mesh(
        across(
          polygon([
            [roofRear - 0.02, p.top - 0.04],
            [roofFront + 0.02, p.top - 0.04],
            [roofFront, p.top + 0.012],
            [roofRear, p.top + 0.012],
          ]),
          cabinW + 0.02,
          0.015,
        ),
        paint,
      );
      roof.castShadow = true;
      closed.add(roof);
      pillar(
        [
          [deck - 0.02, p.belt],
          [deck + 0.08, p.belt],
          [roofRear + 0.06, p.top],
          [roofRear - 0.02, p.top],
        ],
        closed,
      );
    }
  }
  if (model.roof !== 'hard') {
    // the roof down: the windscreen alone, the seats in their tub, and the top folded behind them
    const span = screen - deck;
    const pane = new THREE.Mesh(
      across(
        polygon([
          [screen, p.belt],
          [reach, screenTop - 0.02],
          [reach - 0.04, screenTop - 0.02],
          [screen - 0.06, p.belt],
        ]),
        cabinW - 0.06,
      ),
      glass,
    );
    const tub = new THREE.Mesh(new THREE.BoxGeometry(span - 0.16, 0.12, cabinW - 0.12), trim);
    tub.position.set(deck + span / 2 - 0.03, p.belt - 0.05, 0);
    open.add(pane, tub);
    const leather = mat(SEAT, { roughness: 0.8 });
    for (const sz of [-1, 1]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, cabinW * 0.36), leather);
      seat.position.set(screen - span * 0.44, p.belt + 0.02, sz * cabinW * 0.23);
      open.add(seat);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, cabinW * 0.78), leather);
    bench.position.set(deck + span * 0.2, p.belt, 0);
    open.add(bench);
    if (model.roof === 'soft') {
      const folded = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.34, span * 0.14), 0.09, cabinW), fabric);
      folded.position.set(deck + 0.1, p.belt + 0.035, 0);
      open.add(folded);
    }
  }
  open.visible = model.roof === 'none';

  // away: the outline of the car on the ground, and its shape barely there
  const { line: outline, edge } = footprint(L, W);
  const shell = new THREE.Mesh(bodyGeom, shellMat);
  shell.userData = pick;
  ghost.add(edge, outline, shell);
  if (cabinGeom) ghost.add(new THREE.Mesh(cabinGeom, shellMat));
  ghost.visible = false;

  const warn = sign('warn');
  const low = sign('fuel');
  group.add(warn, low);
  return { group, solid, ghost, closed, open, paint, front, back, outline, shellMat, body, shell, warn, low, height: model.height };
}

/** Height a parked car stands at: the floor it was put on, or the ground under it outside, and its own lift. */
export const parkedY = (v, groundAt = null) => (v.level || !groundAt ? v.base || 0 : groundAt(v.at[0], v.at[1])) + (v.lift || 0);

/**
 * The vehicles of the home. `list`: normalized vehicles (vehicles.js); `groundAt(x, z)`: height of the ground under
 * a car parked outside (one parked on a floor stands on that floor). Returns { group, items, pickables, count,
 * setState, tick, dispose }:
 *  - `setState`: { id: { away, problem, low, kind, lights, roofOpen, paint } } (vehicleState of vehicles.js, with the
 *    colour the car is drawn in)
 *  - `place(id, v)`: a car moved while it is dragged, without building anything again
 */
export function buildVehicles(list, groundAt = null) {
  const group = new THREE.Group();
  group.name = 'vehicles';
  const items = [];
  const pickables = [];
  for (const v of list || []) {
    if (!Array.isArray(v.at) || v.hidden) continue;
    const model = vehicleModel(v.model);
    const built = car(model, v.color || model.color, { vehicle: v.id });
    built.group.position.set(v.at[0], parkedY(v, groundAt), v.at[1]);
    built.group.rotation.y = ((v.rot || 0) * Math.PI) / 180;
    group.add(built.group);
    pickables.push(built.body, built.shell);
    items.push({ id: v.id, v, model, state: {}, ...built });
  }
  const api = {
    group,
    items,
    pickables,
    get count() {
      return items.length;
    },

    /** A car put somewhere else without building it again (it is being dragged): `v` as it now is. */
    place(id, v) {
      const it = items.find((x) => x.id === id);
      if (!it || !Array.isArray(v.at)) return false;
      it.v = v;
      it.group.position.set(v.at[0], parkedY(v, groundAt), v.at[1]);
      it.group.rotation.y = ((v.rot || 0) * Math.PI) / 180;
      return true;
    },

    setState(map) {
      for (const it of items) {
        const st = (map || {})[it.id] || {};
        it.state = st;
        const away = !!st.away;
        it.solid.visible = !away;
        it.ghost.visible = away;
        if (st.paint) it.paint.color.set(st.paint);
        // a soft top is drawn down when the car says so; a car without a roof has none to put up
        const down = it.model.roof === 'none' || (it.model.roof === 'soft' && !!st.roofOpen);
        it.closed.visible = !down;
        it.open.visible = down;
        it.front.emissiveIntensity = st.lights ? 1.6 : 0;
        it.back.emissiveIntensity = st.lights ? 1.1 : 0.25;
        it.paint.emissive.set(st.problem ? ALERT : '#000000');
        if (!st.problem) it.paint.emissiveIntensity = 0;
        it.outline.material.color.set(st.problem ? ALERT : GHOST);
        it.shellMat.color.set(st.problem ? ALERT : SHELL);
        const kind = st.kind === 'battery' ? 'battery' : 'fuel';
        if (st.low && it.low.userData.kind !== kind) {
          it.low.material.dispose();
          it.low.material = signMaterial(kind);
          it.low.userData.kind = kind;
        }
        it.warn.visible = !!st.problem;
        it.low.visible = !!st.low;
        // side by side when both are raised, each one over the middle of the car otherwise
        const both = it.warn.visible && it.low.visible;
        const y = (away ? 0.9 : it.height + 0.5) + SIGN / 2 - 0.1;
        it.warn.position.set(both ? -SIGN * 0.58 : 0, y, 0);
        it.low.position.set(both ? SIGN * 0.58 : 0, y, 0);
      }
    },

    tick(time) {
      for (const it of items) {
        const st = it.state || {};
        if (st.problem) {
          const flash = 0.5 + 0.5 * Math.sin(time * WARN_HZ * Math.PI * 2);
          it.paint.emissiveIntensity = 0.12 + 0.5 * flash;
          it.warn.material.opacity = 0.35 + 0.65 * flash;
          it.outline.material.opacity = 0.45 + 0.5 * flash;
        } else {
          it.outline.material.opacity = 0.95;
        }
        if (st.low) it.low.material.opacity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * LOW_HZ * Math.PI * 2));
      }
    },

    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      group.clear();
    },
  };
  return api;
}
