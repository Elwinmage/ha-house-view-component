import { describe, expect, it } from 'vitest';
import {
  TRAIL_MAX,
  TRAIL_MS,
  applyHomography,
  boxShares,
  footOf,
  frigateName,
  homography,
  sideOf,
  placeObjects,
  rayToGround,
  updateTrails,
} from '../src/frigate-pos.js';
import { buildPeople } from '../src/engine/people-3d.js';

// 4 marks of the picture of a camera, and the same 4 marks on the ground of the plan
const img = [
  [0.1, 0.9],
  [0.9, 0.9],
  [0.7, 0.4],
  [0.3, 0.4],
];
const plan = [
  [0, 0],
  [4, 0],
  [4, 10],
  [0, 10],
];

describe('objects of Frigate on the plan', () => {
  it('maps the picture to the ground through the 4 marks', () => {
    const H = homography(img, plan);
    expect(H).toHaveLength(8);
    for (let i = 0; i < 4; i++) {
      const [x, z] = applyHomography(H, ...img[i]);
      expect(x).toBeCloseTo(plan[i][0], 6);
      expect(z).toBeCloseTo(plan[i][1], 6);
    }
    // the middle of the picture lands between the marks
    const [x, z] = applyHomography(H, 0.5, 0.6);
    expect(x).toBeCloseTo(2, 6);
    expect(z).toBeGreaterThan(0);
    expect(z).toBeLessThan(10);
    // over the horizon: no point
    expect(applyHomography(H, 0.5, -0.3)).toBe(null);
    expect(sideOf(H, img[0])).toBe(1);
    // a horizon under the top of the picture (the sky at the top): the ground is on the other side
    const sky = homography(img, plan);
    sky.fill(0, 0, 6);
    sky[6] = 0;
    sky[7] = -2;
    expect(sideOf(sky, [0.5, 0.9])).toBe(-1);
    expect(applyHomography(sky, 0.5, 0.2, -1)).toBe(null);
    expect(applyHomography(sky, 0.5, 0.9, -1)).toEqual([-0, -0]);
    // not 4 marks, or 3 in a line
    expect(homography(img.slice(0, 3), plan.slice(0, 3))).toBe(null);
    expect(homography(null, plan)).toBe(null);
    expect(
      homography(
        [
          [0, 0],
          [0.5, 0.5],
          [1, 1],
          [0.2, 0.2],
        ],
        plan,
      ),
    ).toBe(null);
  });

  it('takes the foot of a box, in shares of the picture', () => {
    expect(footOf([0.2, 0.1, 0.4, 0.8])).toEqual([0.30000000000000004, 0.8]);
    expect(boxShares({ unit: 'share', box: [0, 0, 1, 1] })).toEqual([0, 0, 1, 1]);
    expect(boxShares({ unit: 'px', box: [64, 36, 128, 72] }, [1280, 720])).toEqual([0.05, 0.05, 0.1, 0.1]);
    expect(boxShares({ unit: 'px', box: [64, 36, 128, 72] })).toBe(null);
  });

  it('casts a ray to the ground without a calibration', () => {
    const rig = { pos: [0, 3, 0], yaw: 0, tilt: Math.PI / 4, hfov: 90, vfov: 50 };
    // the middle of the picture: as far ahead as the camera is high, at 45°
    expect(rayToGround(rig, 0.5, 0.5, 3)).toEqual([0, 3]);
    // to the right of the picture, the camera looking south (+z): to the west (-x)
    expect(rayToGround(rig, 0.9, 0.5, 3)[0]).toBeLessThan(0);
    // over the horizon, or too far
    expect(rayToGround({ ...rig, tilt: 0 }, 0.5, 0.2, 3)).toBe(null);
    expect(rayToGround({ ...rig, tilt: 0.03 }, 0.5, 0.5, 3)).toBe(null);
  });

  it('names a camera as Frigate does', () => {
    expect(frigateName({ frigateName: 'drive' })).toBe('drive');
    expect(frigateName({ frigate: 'camera.allee', entity: 'camera.allee_fluent' })).toBe('allee');
    expect(frigateName({ source: 'frigate', entity: 'camera.porch' })).toBe('porch');
    expect(frigateName({ entity: 'camera.garden' })).toBe('garden');
    expect(frigateName({})).toBe('');
  });

  it('places the objects of each camera', () => {
    const cams = [
      { id: 'c1', entity: 'camera.allee', calib: { img, plan, y: 0.2 } },
      { id: 'c2', entity: 'camera.porch' },
      { id: 'c3', entity: 'camera.porch' }, // the second of a name is not taken
      { id: 'c4', entity: 'camera.gate', frigateSize: [1000, 1000] },
    ];
    const rigs = [
      { id: 'c2', pos: [10, 3, 0], yaw: 0, tilt: Math.PI / 4, hfov: 90, vfov: 50, level: 'l0' },
      { id: 'c4', pos: [20, 3, 0], yaw: 0, tilt: Math.PI / 4, hfov: 90, vfov: 50 },
    ];
    const objects = [
      { id: 'a', camera: 'allee', label: 'person', unit: 'share', box: [0.45, 0.2, 0.55, 0.6] },
      { id: 'b', camera: 'porch', label: 'cat', unit: 'share', box: [0.45, 0.3, 0.55, 0.5] },
      { id: 'c', camera: 'gate', label: 'unicorn', unit: 'px', box: [450, 300, 550, 500] },
      { id: 'd', camera: 'nowhere', label: 'car', unit: 'share', box: [0, 0, 1, 1] },
      { id: 'e', camera: 'porch', label: 'car', unit: 'px', box: [0, 0, 1, 1] }, // pixels, no size
      { id: 'f', camera: 'allee', label: 'car', unit: 'share', box: [0.4, 0, 0.6, -0.3] }, // over the horizon
    ];
    const out = placeObjects(objects, cams, rigs, { c2: 3 });
    expect(out.map((o) => [o.id, o.cam, o.icon])).toEqual([
      ['fr:a', 'c1', 'mdi:walk'],
      ['fr:b', 'c2', 'mdi:cat'],
      ['fr:c', 'c4', 'mdi:shape'],
    ]);
    expect(out[0].pos[1]).toBe(0.2);
    expect(out[1].pos).toEqual([10, 0, 3]);
    expect(out[1].level).toBe('l0');
    // a calibrated camera without a height of its own nor a rig: the ground of the plan
    const lone = placeObjects([objects[0]], [{ id: 'c1', entity: 'camera.allee', calib: { img, plan } }], []);
    expect(lone[0].pos[1]).toBe(0);
    const withRig = placeObjects(
      [objects[0]],
      [{ id: 'c1', entity: 'camera.allee', calib: { img, plan } }],
      [{ id: 'c1', pos: [0, 5, 0] }],
    );
    expect(withRig[0].pos[1]).toBe(2.6);
    expect(placeObjects(null, null, null)).toEqual([]);
  });

  it('keeps the trail of each object', () => {
    let trails = updateTrails({}, [{ id: 'x', pos: [0, 0, 0] }], 0);
    trails = updateTrails(trails, [{ id: 'x', pos: [0.1, 0, 0] }], 1000); // too close: not a step
    expect(trails.x).toHaveLength(1);
    for (let i = 1; i <= TRAIL_MAX + 3; i++) trails = updateTrails(trails, [{ id: 'x', pos: [i, 0, 0] }], 1000 + i);
    expect(trails.x).toHaveLength(TRAIL_MAX);
    // gone for a minute: forgotten
    expect(updateTrails(trails, [], 2000 + TRAIL_MS)).toEqual({});
    expect(updateTrails(null, null, 0)).toEqual({});
    // drawn behind its marker
    const built = buildPeople([{ id: 'x', kind: 'detect', pos: [3, 0, 0], trail: trails.x.map((s) => s.pos) }]);
    expect(built.group.children[0].children.length).toBeGreaterThan(3);
    built.dispose();
  });
});
