// The appliances drawn in the house: a 3D printer, a washing machine, a dishwasher (appliances.js says what they
// are doing). Each one is a small model standing on the floor, dark when off, lit when on, moving while it works —
// the print head crossing its gantry, the drum turning behind its glass — and red with a warning sign when it is
// in trouble. The printer also grows the piece it is printing, read from the picture of the slicer.
import * as THREE from 'three';

import { KIND_SIZE, standsAt } from '../appliances.js';

const BODY = { printer3d: '#2b2f36', washer: '#e8ebee', dishwasher: '#b9c0c7', dryer: '#f1f3f5', oven: '#2a2d31' };
const PANEL = '#1b1e23';
const METAL = '#9aa3ad';
const PIECE_COLOR = '#49a0e0';
const DONE_COLOR = '#43d17a';
const PIECE_H = 0.12; // how tall a piece is drawn when the print is done (m)
const WARN_HZ = 1.6;
const HEAD_HZ = 0.55;
const DRUM_TURN = 2.4; // radians a second, drum of a washing machine at work
const DRYER_TURN = 1.3; // the drum of a dryer turns slower, one way then the other
/** The halo on the floor around a machine at work (it shows from across the house), and once its job is done. */
const HALO_RUN = '#4fc3f7';
const HALO_DONE = '#43d17a';
const HALO_HZ = 0.8;
const OVEN_GLOW = '#ff8a2a';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const mat = (color, over = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, ...over });

/** A flat sign with a warning triangle, drawn once and shared. */
let warnTexture = null;
function warnSprite() {
  if (!warnTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#e53935';
    g.beginPath();
    g.moveTo(32, 6);
    g.lineTo(60, 56);
    g.lineTo(4, 56);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.fillText('!', 32, 51);
    warnTexture = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: warnTexture, transparent: true, depthTest: false }));
  s.scale.set(0.18, 0.18, 0.18);
  s.visible = false;
  return s;
}

/** The frame of a 3D printer, with the plate, the gantry that climbs and the head that crosses it. */
function printer(size, pick) {
  const [w, h, d] = size;
  const g = new THREE.Group();
  const bodyMat = mat(BODY.printer3d, { roughness: 0.5 });
  const metalMat = mat(METAL, { metalness: 0.7, roughness: 0.35 });
  const base = new THREE.Mesh(box(w, 0.07, d), bodyMat);
  base.position.y = 0.035;
  base.castShadow = true;
  base.userData = pick;
  g.add(base);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(box(0.03, h - 0.07, 0.03), metalMat);
      post.position.set((sx * (w - 0.04)) / 2, (h + 0.07) / 2 - 0.07, (sz * (d - 0.04)) / 2);
      g.add(post);
    }
  const top = new THREE.Mesh(box(w, 0.03, 0.04), metalMat);
  top.position.y = h - 0.015;
  g.add(top);
  const bed = new THREE.Mesh(box(w * 0.66, 0.012, d * 0.66), mat('#3d4450', { roughness: 0.8 }));
  bed.position.y = 0.09;
  bed.receiveShadow = true;
  bed.userData = pick;
  g.add(bed);
  const gantry = new THREE.Mesh(box(w, 0.025, 0.05), metalMat);
  gantry.position.y = 0.14;
  g.add(gantry);
  const head = new THREE.Mesh(box(0.05, 0.07, 0.05), mat('#20242a', { roughness: 0.4 }));
  head.position.set(0, 0.11, 0);
  gantry.add(head);
  const led = new THREE.Mesh(box(0.05, 0.008, 0.006), mat('#101317', { emissive: '#7fd1ff', emissiveIntensity: 0 }));
  led.position.set(-w / 2 + 0.06, 0.055, d / 2 + 0.001);
  g.add(led);
  return { group: g, bed, gantry, head, led, bodyMat, lit: [led.material], plateY: 0.096 };
}

/** A washing machine (or a dryer): the door, the glass and the drum turning behind it. */
function washer(size, pick, kind = 'washer') {
  const [w, h, d] = size;
  const g = new THREE.Group();
  const bodyMat = mat(BODY[kind] || BODY.washer, { roughness: 0.45 });
  const body = new THREE.Mesh(box(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.userData = pick;
  g.add(body);
  const panel = new THREE.Mesh(box(w * 0.98, h * 0.16, 0.01), mat(PANEL, { roughness: 0.4 }));
  panel.position.set(0, h * 0.87, d / 2 + 0.006);
  g.add(panel);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.3, 0.025, 10, 28), mat(METAL, { metalness: 0.6 }));
  ring.position.set(0, h * 0.45, d / 2 + 0.01);
  g.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(w * 0.29, 28), mat('#20343f', { transparent: true, opacity: 0.45, roughness: 0.1 }));
  glass.position.set(0, h * 0.45, d / 2 + 0.012);
  glass.userData = pick;
  g.add(glass);
  // the drum, seen through the glass: a short cylinder lying on its side, with paddles that show it turning
  const drum = new THREE.Group();
  drum.position.set(0, h * 0.45, d / 2 - 0.08);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.27, w * 0.27, 0.16, 24, 1, true), mat('#8d969e', { metalness: 0.5, side: THREE.DoubleSide }));
  wall.rotation.x = Math.PI / 2;
  drum.add(wall);
  for (let i = 0; i < 3; i++) {
    const paddle = new THREE.Mesh(box(0.03, w * 0.2, 0.14), mat('#cfd6dc'));
    paddle.position.set(Math.cos((i * 2 * Math.PI) / 3) * w * 0.18, Math.sin((i * 2 * Math.PI) / 3) * w * 0.18, 0);
    paddle.rotation.z = (i * 2 * Math.PI) / 3;
    drum.add(paddle);
  }
  g.add(drum);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.012, 12), mat('#101317', { emissive: '#7fd1ff', emissiveIntensity: 0 }));
  led.position.set(w * 0.36, h * 0.87, d / 2 + 0.013);
  g.add(led);
  return { group: g, drum, led, bodyMat, lit: [led.material], plateY: null };
}

/** A dishwasher: a front, a panel and the little light that says it is running. */
function dishwasher(size, pick) {
  const [w, h, d] = size;
  const g = new THREE.Group();
  const bodyMat = mat(BODY.dishwasher, { roughness: 0.35, metalness: 0.4 });
  const body = new THREE.Mesh(box(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.userData = pick;
  g.add(body);
  const door = new THREE.Mesh(box(w * 0.94, h * 0.74, 0.012), mat('#cdd4da', { metalness: 0.5, roughness: 0.3 }));
  door.position.set(0, h * 0.42, d / 2 + 0.007);
  door.userData = pick;
  g.add(door);
  const panel = new THREE.Mesh(box(w * 0.94, h * 0.1, 0.012), mat(PANEL, { roughness: 0.4 }));
  panel.position.set(0, h * 0.9, d / 2 + 0.008);
  g.add(panel);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.01, 12), mat('#101317', { emissive: '#7fd1ff', emissiveIntensity: 0 }));
  led.position.set(w * 0.3, h * 0.9, d / 2 + 0.015);
  g.add(led);
  return { group: g, led, bodyMat, lit: [led.material], plateY: null };
}

/** A tumble dryer: a washing machine whose drum turns slower, one way then the other. */
const dryer = (size, pick) => ({ ...washer(size, pick, 'dryer'), swing: true });

/** An oven: a dark front, a window that glows orange while it heats, a panel with its little light. */
function oven(size, pick) {
  const [w, h, d] = size;
  const g = new THREE.Group();
  const bodyMat = mat(BODY.oven, { roughness: 0.4, metalness: 0.3 });
  const body = new THREE.Mesh(box(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.userData = pick;
  g.add(body);
  const pane = new THREE.Mesh(
    box(w * 0.7, h * 0.42, 0.01),
    mat('#15171a', { roughness: 0.1, emissive: OVEN_GLOW, emissiveIntensity: 0 }),
  );
  pane.position.set(0, h * 0.4, d / 2 + 0.006);
  pane.userData = pick;
  g.add(pane);
  const handle = new THREE.Mesh(box(w * 0.7, 0.02, 0.03), mat(METAL, { metalness: 0.7, roughness: 0.3 }));
  handle.position.set(0, h * 0.7, d / 2 + 0.03);
  g.add(handle);
  const panel = new THREE.Mesh(box(w * 0.96, h * 0.14, 0.01), mat(PANEL, { roughness: 0.4 }));
  panel.position.set(0, h * 0.9, d / 2 + 0.006);
  g.add(panel);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.01, 12), mat('#101317', { emissive: '#ff7043', emissiveIntensity: 0 }));
  led.position.set(w * 0.35, h * 0.9, d / 2 + 0.013);
  g.add(led);
  return { group: g, led, bodyMat, lit: [led.material], plateY: null, oven: pane.material };
}

/** The halo laid on the floor around a machine: lit while it works, steady once its job is done. */
function halo(size) {
  const r = Math.max(size[0], size[2]) * 0.62;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.92, r * 1.45, 48),
    new THREE.MeshBasicMaterial({
      color: HALO_RUN,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  ring.renderOrder = 2;
  ring.visible = false;
  return ring;
}

const MODELS = { printer3d: printer, washer, dishwasher, dryer, oven };

/**
 * The appliances of the home. Returns { group, items, pickables, setState, setPiece, burst, tick, dispose }:
 *  - `setState`: { id: { on, running, done, problem, progress } } (applianceState of appliances.js)
 *  - `setPiece`: the outline of the piece of a printer, as silhouette() gives it (null takes the piece away)
 *  - `burst`: the user tapped a finished piece — it rises, turns once and goes
 */
export function buildAppliances(list) {
  const group = new THREE.Group();
  group.name = 'appliances';
  const items = [];
  const pickables = [];
  for (const app of list) {
    if (!Array.isArray(app.at) || app.hidden) continue;
    const size = KIND_SIZE[app.kind] || KIND_SIZE.printer3d;
    const pick = { appliance: app.id, part: 'body' };
    const built = (MODELS[app.kind] || printer)(size, pick);
    built.group.position.set(app.at[0], standsAt(app), app.at[1]);
    built.group.rotation.y = ((app.rot || 0) * Math.PI) / 180;
    const warn = warnSprite();
    warn.position.set(0, size[1] + 0.16, 0);
    built.group.add(warn);
    const ring = halo(size);
    built.group.add(ring);
    group.add(built.group);
    for (const mesh of built.group.children) if (mesh.userData && mesh.userData.appliance) pickables.push(mesh);
    const pieces = new THREE.Group();
    built.group.add(pieces);
    items.push({ id: app.id, kind: app.kind, app, size, warn, halo: ring, pieces, state: {}, burst: null, piece: null, ...built });
  }
  const api = {
    group,
    items,
    pickables,
    get count() {
      return items.length;
    },

    setState(map) {
      for (const it of items) {
        const st = (map || {})[it.id] || {};
        it.state = st;
        const lit = st.on && !st.problem;
        for (const m of it.lit) m.emissiveIntensity = lit ? (st.running ? 1 : 0.35) : 0;
        it.bodyMat.emissive.set(st.problem ? '#e53935' : '#000000');
        it.warn.visible = !!st.problem;
        it.halo.visible = !st.problem && !!(st.running || st.done);
        it.halo.material.color.set(st.done && !st.running ? HALO_DONE : HALO_RUN);
        if (it.oven) it.oven.emissiveIntensity = st.running ? 0.9 : 0;
        // the gantry of a printer climbs with the print
        if (it.gantry) it.gantry.position.y = 0.14 + Math.min(1, Math.max(0, st.progress ?? 0)) * (it.size[1] - 0.26);
        if (it.piece) {
          const grown = st.done ? 1 : Math.min(1, Math.max(0.02, st.progress ?? 0));
          it.piece.scale.y = grown;
          it.piece.material.color.set(st.done ? DONE_COLOR : PIECE_COLOR);
          it.piece.material.emissive.set(st.done ? DONE_COLOR : '#000000');
        }
      }
    },

    /** The piece of a printer, built from the outline of its picture; null takes it away. */
    setPiece(id, outline) {
      const it = items.find((x) => x.id === id);
      if (!it || !it.bed) return;
      if (it.piece) {
        it.pieces.remove(it.piece);
        it.piece.geometry.dispose();
        it.piece.material.dispose();
        it.piece = null;
        const at = pickables.indexOf(it.pieceMesh);
        if (at >= 0) pickables.splice(at, 1);
      }
      if (!outline || outline.length < 3) return;
      const bed = it.size[0] * 0.6;
      const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * bed, y * bed)));
      const geom = new THREE.ExtrudeGeometry(shape, { depth: PIECE_H, bevelEnabled: false, curveSegments: 4 });
      geom.rotateX(-Math.PI / 2); // the outline is drawn flat, the piece grows upwards
      const piece = new THREE.Mesh(geom, mat(PIECE_COLOR, { roughness: 0.45, emissiveIntensity: 0.9 }));
      piece.position.y = it.plateY;
      piece.castShadow = true;
      piece.userData = { appliance: it.id, part: 'piece' };
      it.pieces.add(piece);
      it.piece = piece;
      it.pieceMesh = piece;
      pickables.push(piece);
      api.setState({ [it.id]: it.state });
    },

    /** A tap on a finished piece: it rises in front of the eye, turns once and is gone. */
    burst(id) {
      const it = items.find((x) => x.id === id);
      if (it && it.piece && !it.burst) it.burst = { t: 0 };
    },

    tick(time, dt) {
      for (const it of items) {
        const st = it.state || {};
        if (st.problem) {
          const flash = 0.5 + 0.5 * Math.sin(time * WARN_HZ * Math.PI * 2);
          it.bodyMat.emissiveIntensity = 0.15 + 0.5 * flash;
          it.warn.material.opacity = 0.35 + 0.65 * flash;
        } else {
          it.bodyMat.emissiveIntensity = 0;
        }
        if (it.head && st.running) it.head.position.x = Math.sin(time * HEAD_HZ * Math.PI * 2) * (it.size[0] * 0.38);
        if (it.drum && st.running) {
          // a dryer turns one way for a while, then the other
          if (it.swing) it.drum.rotation.z += (Math.sin(time * 0.35) >= 0 ? 1 : -1) * DRYER_TURN * dt;
          else it.drum.rotation.z += DRUM_TURN * dt;
        }
        if (it.halo.visible) {
          const beat = 0.5 + 0.5 * Math.sin(time * HALO_HZ * Math.PI * 2);
          it.halo.material.opacity = st.running ? 0.18 + 0.32 * beat : 0.3;
          it.halo.scale.setScalar(st.running ? 1 + 0.08 * beat : 1);
        }
        if (it.oven && st.running) it.oven.emissiveIntensity = 0.7 + 0.25 * Math.sin(time * 1.7) * Math.sin(time * 4.3);
        if (it.piece && st.done) {
          // the piece that came out well: a slow sparkle
          it.piece.material.emissiveIntensity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.2));
        } else if (it.piece) {
          it.piece.material.emissiveIntensity = 0;
        }
        if (it.burst && it.piece) {
          it.burst.t += dt;
          const k = Math.min(1, it.burst.t / 2.4);
          const lift = 0.6 + 1.4 * k;
          it.piece.position.y = it.plateY + lift;
          it.piece.rotation.y = k * Math.PI * 2;
          const grow = 1 + 2.5 * Math.sin(Math.min(1, k * 1.2) * Math.PI * 0.5);
          it.piece.scale.set(grow, it.piece.scale.y, grow);
          it.piece.material.transparent = true;
          it.piece.material.opacity = k > 0.75 ? Math.max(0, 1 - (k - 0.75) / 0.25) : 1;
          if (k >= 1) {
            it.burst = null;
            api.setPiece(it.id, null);
          }
        }
      }
    },

    dispose() {
      for (const it of items) {
        it.bodyMat.dispose();
        for (const m of it.lit) m.dispose();
        it.halo.geometry.dispose();
        it.halo.material.dispose();
        if (it.oven) it.oven.dispose();
        if (it.piece) {
          it.piece.geometry.dispose();
          it.piece.material.dispose();
        }
      }
      group.clear();
    },
  };
  return api;
}
