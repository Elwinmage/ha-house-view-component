// The cameras of the home drawn in the scene: the model of the catalog they are (a bullet, a dome, a doorbell…),
// turned the way they look, and their field of view laid in front of them — a pale cone that turns red, and
// breathes, while the camera sees something. A camera without a model of the catalog keeps its eye on the plan
// (its label) and only gets its cone.
import * as THREE from 'three';

import { objectMeshes } from './objects-3d.js';
import { entrySize } from '../objects.js';

const CONE_IDLE = '#7fd1ff';
const CONE_ALERT = '#ff2a1f';
const ALERT_HZ = 1.4;
/** How many segments the far end of a field of view is drawn with: enough for a wide lens to look round. */
const ARC = 18;
/** A field of view wider than this is drawn as a ring all around (a fisheye on a ceiling). */
const ROUND = 300;

/**
 * The field of view of a camera, in its own frame (looking toward +z, the eye at the origin): a fan of rays out to
 * `range`, `hfov` wide and `vfov` high, closed at its far end by a curved patch. Returns a BufferGeometry.
 */
export function coneGeometry(hfov, vfov, range) {
  const h = (Math.min(hfov, 359) * Math.PI) / 180;
  const v = (Math.min(vfov, 170) * Math.PI) / 180;
  const rows = 4;
  const pts = [];
  // the far patch: rows × ARC points on the sphere of radius `range`
  for (let r = 0; r <= rows; r++) {
    const pitch = -v / 2 + (v * r) / rows;
    for (let i = 0; i <= ARC; i++) {
      const yaw = -h / 2 + (h * i) / ARC;
      pts.push(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(range));
    }
  }
  const at = (r, i) => pts[r * (ARC + 1) + i];
  const tri = [];
  const push = (...vs) => vs.forEach((p) => tri.push(p.x, p.y, p.z));
  const o = new THREE.Vector3();
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < ARC; i++) {
      push(at(r, i), at(r + 1, i), at(r + 1, i + 1));
      push(at(r, i), at(r + 1, i + 1), at(r, i + 1));
    }
  // the four sides of the fan, from the eye
  for (let i = 0; i < ARC; i++) {
    push(o, at(0, i + 1), at(0, i));
    push(o, at(rows, i), at(rows, i + 1));
  }
  if (hfov < ROUND)
    for (let r = 0; r < rows; r++) {
      push(o, at(r, 0), at(r + 1, 0));
      push(o, at(r + 1, ARC), at(r, ARC));
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  geo.computeVertexNormals();
  return geo;
}

/** The edges of a field of view: the four rays of its corners and the rim of its far end. */
function coneEdges(hfov, vfov, range) {
  const h = (Math.min(hfov, 359) * Math.PI) / 180;
  const v = (Math.min(vfov, 170) * Math.PI) / 180;
  const dir = (yaw, pitch) => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(range);
  const seg = [];
  const o = new THREE.Vector3();
  const corners = hfov < ROUND ? [-h / 2, h / 2] : [];
  for (const yaw of corners) for (const pitch of [-v / 2, v / 2]) seg.push(o, dir(yaw, pitch));
  for (const pitch of [-v / 2, v / 2])
    for (let i = 0; i < ARC; i++) seg.push(dir(-h / 2 + (h * i) / ARC, pitch), dir(-h / 2 + (h * (i + 1)) / ARC, pitch));
  const geo = new THREE.BufferGeometry().setFromPoints(seg);
  return geo;
}

/**
 * The cameras of the home. `rigs`: [{ id, pos: [x, y, z], yaw, tilt (radians), hfov, vfov, range, entry (the object
 * of the catalog, or null), cone (draw the field of view), level }]. Returns { group, items, setAlerts, tick,
 * dispose }: `setAlerts({ id: true })` turns the field of view of the cameras that see something red.
 */
export function buildCameraRigs(rigs) {
  const group = new THREE.Group();
  group.name = 'camera-rigs';
  const items = [];
  for (const r of rigs || []) {
    if (!r || !Array.isArray(r.pos)) continue;
    const g = new THREE.Group();
    g.position.set(...r.pos);
    g.rotation.order = 'YXZ';
    g.rotation.y = r.yaw;
    const body = new THREE.Group();
    // the model of the catalog, its front toward +z: put so that its back is at the wall (its middle at the eye)
    if (r.entry && Array.isArray(r.entry.parts) && r.entry.parts.length) {
      const size = entrySize(r.entry) || [0.1, 0.1, 0.2];
      for (const mesh of objectMeshes(r.entry, { looks: {}, color: '' }, size)) {
        mesh.castShadow = false;
        body.add(mesh);
      }
      // a model sits on the ground in its frame: lift it so that its middle is at the eye, its back on the wall
      body.position.set(0, -size[1] / 2, size[2] / 2);
      if (r.entry.camera && r.entry.camera.mount === 'ceiling') body.position.y = -size[1];
    }
    g.add(body);
    const aim = new THREE.Group();
    aim.rotation.x = r.tilt; // positive: under the horizon
    g.add(aim);
    let fill = null;
    let edges = null;
    if (r.cone !== false) {
      fill = new THREE.Mesh(
        coneGeometry(r.hfov, r.vfov, r.range),
        new THREE.MeshBasicMaterial({
          color: CONE_IDLE,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      fill.renderOrder = 3;
      edges = new THREE.LineSegments(
        coneEdges(r.hfov, r.vfov, r.range),
        new THREE.LineBasicMaterial({ color: CONE_IDLE, transparent: true, opacity: 0.45, depthWrite: false }),
      );
      edges.renderOrder = 3;
      aim.add(fill, edges);
    }
    group.add(g);
    items.push({ id: r.id, level: r.level || null, roof: !!r.roof, group: g, body, fill, edges, alert: false });
  }
  return {
    group,
    items,
    get count() {
      return items.length;
    },
    get animated() {
      return items.some((it) => it.alert && it.fill);
    },

    setAlerts(map) {
      for (const it of items) {
        it.alert = !!(map && map[it.id]);
        if (!it.fill) continue;
        const c = it.alert ? CONE_ALERT : CONE_IDLE;
        it.fill.material.color.set(c);
        it.edges.material.color.set(c);
        it.fill.material.opacity = it.alert ? 0.22 : 0.1;
        it.edges.material.opacity = it.alert ? 0.85 : 0.45;
      }
    },

    tick(time) {
      for (const it of items) {
        if (!it.alert || !it.fill) continue;
        const beat = 0.5 + 0.5 * Math.sin(time * ALERT_HZ * Math.PI * 2);
        it.fill.material.opacity = 0.12 + 0.2 * beat;
        it.edges.material.opacity = 0.55 + 0.4 * beat;
      }
    },

    dispose() {
      group.traverse((x) => {
        if (x.geometry) x.geometry.dispose();
        if (x.material) x.material.dispose();
      });
      group.clear();
    },
  };
}
