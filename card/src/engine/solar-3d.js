// Solar panels drawn on the roofs: one group per field (solar.js), laid in the plane of its roof face. A panel is a
// frame and a face; the face takes the colour of what its microinverter gives, catches the sun as a glint when the
// eye is on the reflected ray, and flashes red when the panel has fallen behind its neighbours.
import * as THREE from 'three';

import { PANEL_LIFT, PANEL_T, fieldBasis, panelColour, panelKey, panelModel, panelOffsets, panelSize, placed } from '../solar.js';

const FRAME_COLOR = '#9aa3ad';
const INSET = 0.025; // the face is set this far inside the frame, all around (m)
const GLINT_POWER = 36; // how narrow the reflection is: a mirror would be narrower still
const GLINT_MAX = 0.85;
const FAULT_HZ = 1.6; // how fast a panel at fault flashes

const _eye = new THREE.Vector3();
const _view = new THREE.Vector3();
const _half = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Vector3();

const frameGeom = new THREE.BoxGeometry(1, PANEL_T, 1);
const faceGeom = new THREE.BoxGeometry(1, PANEL_T * 0.7, 1);
const frameMat = new THREE.MeshStandardMaterial({ color: FRAME_COLOR, roughness: 0.5, metalness: 0.6 });

/**
 * The panels of every field. Returns { group, count, items, pickables, setState, tick, dispose }:
 *  - `items`: [{ id, field, basis, panels: [{ r, c, key, mesh, mat }] }]
 *  - `pickables`: the faces, each carrying { field, r, c } in its userData (a tap opens the panel)
 */
export function buildSolar(fields) {
  const group = new THREE.Group();
  group.name = 'solar';
  const items = [];
  const pickables = [];
  for (const f of fields) {
    if (!placed(f) || f.hidden) continue;
    const basis = fieldBasis(f.anchor.n, f.rot);
    const model = panelModel(f.model);
    const [w, h] = panelSize(f);
    // an all-black module carries its own colours (the catalog gives them); the others keep the ones of the view
    const edge = model.frame ? new THREE.MeshStandardMaterial({ color: model.frame, roughness: 0.5, metalness: 0.6 }) : frameMat;
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...basis.u),
      new THREE.Vector3(...basis.n),
      new THREE.Vector3(...basis.v),
    );
    const fieldGroup = new THREE.Group();
    fieldGroup.quaternion.setFromRotationMatrix(m);
    fieldGroup.position.set(...f.anchor.p);
    fieldGroup.translateY(PANEL_LIFT + PANEL_T / 2); // off the roof, so that it does not show through a panel
    const panels = [];
    for (const off of panelOffsets(f)) {
      const panel = new THREE.Group();
      panel.position.set(off.du, 0, off.dv);
      const frame = new THREE.Mesh(frameGeom, edge);
      frame.scale.set(w, 1, h);
      frame.castShadow = true;
      panel.add(frame);
      const faceMat = new THREE.MeshStandardMaterial({ color: panelColour(0, model.face), roughness: 0.22, metalness: 0.45 });
      const face = new THREE.Mesh(faceGeom, faceMat);
      face.scale.set(Math.max(0.05, w - 2 * INSET), 1, Math.max(0.05, h - 2 * INSET));
      face.position.y = PANEL_T * 0.2;
      face.userData = { field: f.id, r: off.r, c: off.c };
      panel.add(face);
      fieldGroup.add(panel);
      pickables.push(face);
      panels.push({ r: off.r, c: off.c, key: panelKey(f.id, off.r, off.c), mesh: face, mat: faceMat, fault: false, ratio: 0, face: model.face });
    }
    group.add(fieldGroup);
    items.push({ id: f.id, field: f, basis, panels });
  }
  const api = {
    group,
    items,
    pickables,
    get count() {
      return pickables.length;
    },

    /** What every panel gives: { 'fieldId:r,c': { ratio, fault } } (fieldState of solar.js). */
    setState(map) {
      const states = map || {};
      for (const it of items)
        for (const p of it.panels) {
          const st = states[p.key] || {};
          const ratio = Number.isFinite(st.ratio) ? st.ratio : 0;
          if (ratio !== p.ratio) {
            p.ratio = ratio;
            p.mat.color.set(panelColour(ratio, p.face));
          }
          p.fault = !!st.fault;
        }
    },

    /**
     * The glint of the sun on the panels, and the flash of a panel at fault. The reflection is worked out once per
     * field (its panels share a plane): the eye on the reflected ray of the sun lights the whole field.
     */
    tick(time, sunDir, camera) {
      const eye = camera.getWorldPosition(_eye);
      for (const it of items) {
        const n = _n.set(...it.basis.n);
        const view = _view.copy(eye).sub(_c.set(...it.field.anchor.p)).normalize();
        const half = _half.copy(sunDir).add(view).normalize();
        const up = Math.max(0, sunDir.y); // nothing to reflect once the sun is down
        const glint = GLINT_MAX * up * Math.pow(Math.max(0, half.dot(n)), GLINT_POWER);
        const flash = 0.5 + 0.5 * Math.sin(time * FAULT_HZ * Math.PI * 2);
        for (const p of it.panels) {
          if (p.fault) {
            p.mat.emissive.setRGB(0.55 + 0.45 * flash, 0.04, 0.04);
            p.mat.emissiveIntensity = 1;
          } else {
            p.mat.emissive.setRGB(1, 0.96, 0.86);
            p.mat.emissiveIntensity = glint;
          }
        }
      }
    },

    dispose() {
      for (const it of items) {
        for (const p of it.panels) p.mat.dispose();
        const edge = it.panels.length && it.panels[0].mesh.parent.children[0].material;
        if (edge && edge !== frameMat) edge.dispose();
      }
      group.clear();
    },
  };
  return api;
}
