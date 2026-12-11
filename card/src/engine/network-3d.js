// The network of the home drawn over the plan (network.js): the links of the Zigbee mesh as lines from device to
// device in the colour of their quality, and a mark over each device — red and pulsing for one that is offline, in
// the colour of its link quality for the others.
import * as THREE from 'three';

const UP = 0.35; // the lines run a little over the devices, so that they are not lost in the furniture

/** `spec`: { links: [{ a, b, color }], marks: [{ pos, color, pulse }] }. Returns { group, count, tick, dispose }. */
export function buildNetwork(spec) {
  const group = new THREE.Group();
  group.name = 'network';
  const pulsing = [];
  for (const l of (spec && spec.links) || []) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(l.a[0], l.a[1] + UP, l.a[2]),
      new THREE.Vector3(l.b[0], l.b[1] + UP, l.b[2]),
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: l.color, transparent: true, opacity: 0.85, depthTest: false }));
    line.renderOrder = 20;
    group.add(line);
  }
  for (const m of (spec && spec.marks) || []) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(m.pulse ? 0.16 : 0.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.9, depthTest: false }),
    );
    ball.renderOrder = 21;
    ball.position.set(m.pos[0], m.pos[1] + UP, m.pos[2]);
    group.add(ball);
    if (m.pulse) pulsing.push(ball);
  }
  return {
    group,
    get count() {
      return group.children.length;
    },
    get animated() {
      return pulsing.length > 0;
    },
    tick(time) {
      const k = 1 + 0.35 * Math.sin(time * Math.PI * 2);
      for (const b of pulsing) b.scale.setScalar(k);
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
