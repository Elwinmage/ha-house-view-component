// What is followed in the home, marked where it is: the objects people carry (presence.js: a phone, keys, a watch,
// a tag…) in the room they are in, and the pets (pets.js) where a camera last saw them. A small glowing object
// floats over a halo on the floor, with a thin beam of light between them, so that it is found at a glance; no
// figure is drawn for anybody.
import * as THREE from 'three';

const FLOAT = 1.1; // how high the object floats over the floor (m)
const SCALE = 2.4; // the objects are drawn bigger than life: a phone must be seen from across the house
const BOB_HZ = 0.35;

/** The shape of a kind of object, small enough not to hide the room. */
function shapeOf(kind, mat) {
  const g = new THREE.Group();
  const add = (geo, y = 0, x = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, 0);
    m.rotation.x = rx;
    g.add(m);
  };
  switch (kind) {
    case 'keys':
      add(new THREE.TorusGeometry(0.07, 0.014, 8, 24), 0.08);
      add(new THREE.BoxGeometry(0.03, 0.16, 0.012), -0.04, 0.02);
      break;
    case 'watch':
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 24), 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.06, 0.26, 0.012), 0);
      break;
    case 'tag':
      add(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 28), 0, 0, Math.PI / 2);
      break;
    case 'wallet':
      add(new THREE.BoxGeometry(0.2, 0.14, 0.035));
      break;
    case 'bag':
      add(new THREE.BoxGeometry(0.24, 0.26, 0.12));
      add(new THREE.TorusGeometry(0.07, 0.012, 6, 18, Math.PI), 0.13);
      break;
    case 'radar':
      // a point a radar follows: a small ball, nobody's figure
      add(new THREE.SphereGeometry(0.09, 16, 12));
      break;
    case 'cat':
    case 'dog':
    case 'animal':
    case 'detect':
      // a pin of a map: where it was seen
      add(new THREE.SphereGeometry(0.11, 20, 14), 0.12);
      add(new THREE.ConeGeometry(0.075, 0.18, 18), -0.02, 0, Math.PI);
      break;
    default:
      // a phone, standing
      add(new THREE.BoxGeometry(0.12, 0.22, 0.02));
  }
  return g;
}

/** One marker: the object, the beam and the halo on the floor, in a colour. */
function marker(kind, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.35, transparent: true, opacity: 0.95 });
  const obj = shapeOf(kind, mat);
  obj.scale.setScalar(SCALE);
  obj.position.y = FLOAT;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, FLOAT - 0.3, 6),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  beam.position.y = (FLOAT - 0.3) / 2;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.25, 0.5, 40),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.015;
  g.add(obj, beam, halo);
  return { g, mat, halo, obj, top: FLOAT + 0.55 };
}

/**
 * The markers. `list`: [{ id, kind, color, pos: [x, y, z], level }]. Returns { group, items, count, tick, labelAt,
 * dispose }: `labelAt(id)` is where the name of a marker is written (over its object), in the frame of the plan.
 */
export function buildPeople(list) {
  const group = new THREE.Group();
  group.name = 'people';
  const items = [];
  for (const p of list || []) {
    if (!p || !Array.isArray(p.pos)) continue;
    const f = marker(p.kind || 'phone', p.color || '#4fc3f7');
    f.g.position.set(...p.pos);
    group.add(f.g);
    // the trail of an object Frigate follows: its last steps on the ground, the older ones fainter
    if (Array.isArray(p.trail) && p.trail.length > 1) {
      const n = p.trail.length;
      p.trail.slice(0, -1).forEach((at, i) => {
        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.12, 16),
          new THREE.MeshBasicMaterial({
            color: p.color || '#ffd54f',
            transparent: true,
            opacity: 0.15 + (0.55 * (i + 1)) / n,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(at[0] - p.pos[0], at[1] - p.pos[1] + 0.02, at[2] - p.pos[2]);
        f.g.add(dot);
      });
    }
    // a place found by Bluetooth: the patch where it may be, as wide as the scanners disagree
    if (Number.isFinite(p.radius) && p.radius > 0) {
      const patch = new THREE.Mesh(
        new THREE.CircleGeometry(p.radius, 48),
        new THREE.MeshBasicMaterial({ color: p.color || '#64b5f6', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
      );
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.025;
      f.g.add(patch);
    }
    items.push({ id: p.id, level: p.level || null, group: f.g, phase: items.length * 1.7, ...f });
  }
  return {
    group,
    items,
    get count() {
      return items.length;
    },
    tick(time) {
      for (const it of items) {
        const b = 0.5 + 0.5 * Math.sin((time * BOB_HZ + it.phase) * Math.PI * 2);
        it.obj.position.y = FLOAT + 0.08 * b;
        it.obj.rotation.y = time * 0.6 + it.phase;
        it.mat.emissiveIntensity = 0.5 + 0.35 * b;
        it.halo.material.opacity = 0.2 + 0.25 * b;
        it.halo.scale.setScalar(1 + 0.15 * b);
      }
    },
    labelAt(id) {
      const it = items.find((x) => x.id === id);
      if (!it) return null;
      const p = it.group.position;
      return [p.x, p.y + it.top, p.z];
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
