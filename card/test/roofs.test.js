// Roofs read from the surface model: the slopes found, the roof they make, its mesh.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  ROOF_DY,
  ROOF_H,
  ROOF_H_DEFAULT,
  ROOF_PITCH,
  ROOF_SHAPES,
  SHAPE_PITCH,
  buildRoofs,
  buildingOutline,
  drawnEaves,
  drawnRoof,
  normalizeRoof,
  roofPitch,
  roofGroups,
  roofInfo,
  roofMesh,
  roofOutlines,
  roofParts,
  roofPlanes,
  roofSurface,
  squareOutline,
  topWalls,
  uncoveredRoof,
} from '../src/roofs.js';
import { inPolygon } from '../src/pools.js';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; // prettier-ignore
/**
 * A terrain of 40 m by 40 m at 0.5 m, flat at 100 m, with a surface model: `roof(x, z)` gives the altitude of a roof
 * (null: the ground). `noise` adds a few centimetres, the same at every run.
 */
function terrain(roof, { step = 0.5, noise = 0, soft = false } = {}) {
  const n = Math.round(40 / step) + 1;
  const o = [-10, -10];
  const z = [];
  const s = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = o[0] + i * step;
      const y = o[1] + j * step;
      const r = roof(x, y);
      // (soft: the cells of the very edge of a roof see a part of the ground, as a real model does)
      const edge = soft && r !== null && [[step, 0], [-step, 0], [0, step], [0, -step]].some(([a, b]) => roof(x + a, y + b) === null); // prettier-ignore
      z.push(100);
      s.push(r === null ? 100 : (edge ? (r + 100) / 2 : r) + noise * Math.sin(i * 12.9898 + j * 78.233) * Math.cos(i * 3.1 - j * 1.7));
    }
  }
  return { version: 1, origin: o, step, nx: n, nz: n, z, s, center: [6, 4] };
}
// a hipped roof over a rectangle: eaves at `eave`, the same slope on the four sides
const hip =
  (x0, z0, x1, z1, eave = 103, slope = 0.5) =>
  (x, z) =>
    x < x0 || x > x1 || z < z0 || z > z1 ? null : eave + slope * Math.min(x - x0, x1 - x, z - z0, z1 - z);
// a roof of two slopes, its ridge along x
const gable =
  (x0, z0, x1, z1, eave = 103, slope = 0.5) =>
  (x, z) =>
    x < x0 || x > x1 || z < z0 || z > z1 ? null : eave + slope * Math.min(z - z0, z1 - z);
const HIP = rect(0, 0, 12, 8);

const stats = (model, poly, truth, margin = 0.5) => {
  const at = roofSurface(model);
  let worst = 0;
  let n = 0;
  for (let x = Math.min(...poly.map((p) => p[0])); x <= Math.max(...poly.map((p) => p[0])); x += 0.37) {
    for (let z = Math.min(...poly.map((p) => p[1])); z <= Math.max(...poly.map((p) => p[1])); z += 0.41) {
      if (!inPolygon(poly, x, z) || truth(x, z) === null) continue;
      if ([[margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([a, b]) => !inPolygon(poly, x + a, z + b))) continue; // prettier-ignore
      worst = Math.max(worst, Math.abs(at(x, z).y - truth(x, z)));
      n++;
    }
  }
  return { worst, n };
};
const areaOf = (pos) => {
  let a = 0;
  for (let k = 0; k < pos.length; k += 9)
    a += Math.abs((pos[k + 3] - pos[k]) * (pos[k + 8] - pos[k + 2]) - (pos[k + 6] - pos[k]) * (pos[k + 5] - pos[k + 2])) / 2;
  return a;
};
const polyArea = (poly) =>
  Math.abs(poly.reduce((a, [x, z], i) => a + (x * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * z) / 2, 0));
/** The tallest triangle of a mesh: a roof torn over a step stands them on end. */
const tallest = (pos) => {
  let worst = 0;
  for (let k = 0; k < pos.length; k += 9)
    worst = Math.max(worst, Math.max(pos[k + 1], pos[k + 4], pos[k + 7]) - Math.min(pos[k + 1], pos[k + 4], pos[k + 7]));
  return worst;
};
const steps = (pos) => {
  const seen = new Map();
  let worst = 0;
  for (let k = 0; k < pos.length; k += 3) {
    const id = `${Math.round(pos[k] * 1e4)}:${Math.round(pos[k + 2] * 1e4)}`;
    if (seen.has(id)) worst = Math.max(worst, Math.abs(seen.get(id) - pos[k + 1]));
    else seen.set(id, pos[k + 1]);
  }
  return worst;
};

describe('a roof of the edits', () => {
  it('gets its defaults, its height correction kept within bounds', () => {
    expect(normalizeRoof(null)).toEqual({
      id: '',
      pts: [],
      frame: 'grid',
      at: null,
      dy: 0,
      c: '',
      open: false,
      shape: '',
      pitch: null,
      turn: 0,
      h: null,
      name: '',
      hidden: false,
    });
    // a drawn roof: its shape, its slope and the height of its eaves kept within bounds, its turns counted in quarters
    expect(normalizeRoof({ shape: 'gable', pitch: 99, turn: 5, h: 99 })).toMatchObject({
      shape: 'gable',
      pitch: ROOF_PITCH[1],
      turn: 1,
      h: ROOF_H[1],
    });
    expect(normalizeRoof({ shape: 'dome', pitch: -5, turn: -1, h: 0 })).toMatchObject({
      shape: '',
      pitch: ROOF_PITCH[0],
      turn: 3,
      h: ROOF_H[0],
    });
    expect(normalizeRoof({ shape: 'hip', pitch: 'steep', turn: 'x', h: null })).toMatchObject({
      shape: 'hip',
      pitch: null,
      turn: 0,
      h: null,
    });
    const r = normalizeRoof({ id: 'r1', pts: [[0, 0], [1, 'a'], [2, 2], null], frame: 'plan', dy: 9, c: '#AABBCC', name: 'Main', hidden: 1 }); // prettier-ignore
    expect(r).toMatchObject({ id: 'r1', frame: 'plan', dy: ROOF_DY[1], c: '#AABBCC', name: 'Main', hidden: true });
    expect(r.pts).toEqual([[0, 0], [2, 2]]); // prettier-ignore
    expect(normalizeRoof({ dy: -9, c: 'red', name: 3, pts: 'x' })).toMatchObject({ dy: ROOF_DY[0], c: '', name: '', pts: [] });
    expect(normalizeRoof({ open: 1 }).open).toBe(true);
  });
});

describe('the outline of the building of the map', () => {
  const t = { buildings: [{ poly: [...rect(0, 0, 10, 8), [0, 0]] }, { poly: rect(30, 30, 34, 34) }, { poly: [[0, 0]] }, null] };
  it('is the one standing at the point, else the nearest one, given open', () => {
    expect(buildingOutline(t, 5, 4)).toEqual(rect(0, 0, 10, 8));
    expect(buildingOutline(t, 36, 36)).toEqual(rect(30, 30, 34, 34)); // 5.7 m from its middle
    expect(buildingOutline(t, 60, 60)).toBeNull();
    expect(buildingOutline({}, 0, 0)).toBeNull();
    expect(buildingOutline(null, 0, 0)).toBeNull();
  });
});

describe('the slopes of a roof in the surface model', () => {
  it('finds the four slopes of a hipped roof and how they meet', () => {
    const model = roofPlanes(terrain(hip(0, 0, 12, 8)), HIP);
    expect(model.planes).toHaveLength(4);
    for (const p of model.planes) {
      expect(p.slope).toBeCloseTo(26.57, 1); // a slope of 1 in 2
      expect(p.rms).toBeLessThan(0.01);
    }
    for (let k = 0; k < 4; k++) for (let l = 0; l < 4; l++) if (k !== l) expect(model.rel(k, l)).not.toBe('max');
    // the two long slopes meet in the ridge, each one meets the two ends in a hip
    expect([1, 2, 3].filter((l) => model.rel(0, l) === 'min')).toHaveLength(3);
    expect(model.rel(0, 0)).toBe('step');
    const { worst, n } = stats(model, HIP, hip(0, 0, 12, 8));
    expect(n).toBeGreaterThan(300);
    expect(worst).toBeLessThan(0.01);
    // the roof goes on to the outline on the plane of each slope, and a little past it
    const at = roofSurface(model);
    expect(at(6, 0).y).toBeCloseTo(103, 2);
    expect(at(6, -0.4).y).toBeCloseTo(102.8, 2);
    expect(at(6, 4).y).toBeCloseTo(105, 2);
    expect(at(0, 4).y).toBeCloseTo(103, 2);
    // far from the window: the nearest cell of it
    expect(at(-50, -50)).toBeTruthy();
  });

  it('stands a model with noise and soft edges, at 0.5 m and at 1 m', () => {
    const noisy = roofPlanes(terrain(hip(0, 0, 12, 8), { noise: 0.03, soft: true }), HIP);
    expect(noisy.planes).toHaveLength(4);
    expect(stats(noisy, HIP, hip(0, 0, 12, 8)).worst).toBeLessThan(0.06);
    expect(roofSurface(noisy)(6, 0).y).toBeCloseTo(103, 1); // (not the half height the model shows on the edge)
    const coarse = roofPlanes(terrain(hip(0, 0, 12, 8), { step: 1 }), HIP);
    expect(coarse.planes).toHaveLength(4);
    expect(stats(coarse, HIP, hip(0, 0, 12, 8)).worst).toBeLessThan(0.02);
  });

  it('tells a valley from a ridge where two roofs cross', () => {
    // two roofs of two slopes at a right angle: the roof is the higher of the two where they cross
    // (the first one stops at the ridge of the second)
    const a = gable(0, 0, 11, 6, 103, 0.6);
    const b = (x, z) => (x < 8 || x > 14 || z < 0 || z > 12 ? null : 103 + 0.6 * Math.min(x - 8, 14 - x));
    const both = (x, z) => (a(x, z) === null ? b(x, z) : b(x, z) === null ? a(x, z) : Math.max(a(x, z), b(x, z)));
    const L = [[0, 0], [14, 0], [14, 12], [8, 12], [8, 6], [0, 6]]; // prettier-ignore
    const model = roofPlanes(terrain(both), L);
    expect(model.planes.length).toBe(4);
    const rels = [];
    for (let k = 0; k < 4; k++) for (let l = k + 1; l < 4; l++) rels.push(model.rel(k, l));
    expect(rels.filter((r) => r === 'max').length).toBeGreaterThanOrEqual(2); // the valleys
    expect(rels.filter((r) => r === 'min').length).toBeGreaterThanOrEqual(2); // the two ridges
    expect(stats(model, L, both).worst).toBeLessThan(0.03);
    const mesh = roofMesh(model, L);
    expect(areaOf(mesh.pos)).toBeCloseTo(120, 3);
    expect(steps(mesh.pos)).toBeLessThan(1e-6);
  });

  it('reads an L of two hipped roofs: a valley inside the corner, hips outside', () => {
    const a = hip(0, 0, 14, 6);
    const b = hip(8, 0, 14, 12);
    const both = (x, z) => (a(x, z) === null ? b(x, z) : b(x, z) === null ? a(x, z) : Math.max(a(x, z), b(x, z)));
    const L = [[0, 0], [14, 0], [14, 12], [8, 12], [8, 6], [0, 6]]; // prettier-ignore
    const model = roofPlanes(terrain(both), L);
    // the south and east slopes are shared by the two wings: six planes in all
    expect(model.planes).toHaveLength(6);
    const rels = [];
    for (let k = 0; k < 6; k++) for (let l = k + 1; l < 6; l++) rels.push(model.rel(k, l));
    expect(rels.filter((r) => r === 'max')).toHaveLength(1);
    expect(rels.filter((r) => r === 'min').length).toBeGreaterThanOrEqual(6);
    expect(stats(model, L, both).worst).toBeLessThan(0.03);
    const mesh = roofMesh(model, L);
    expect(areaOf(mesh.pos)).toBeCloseTo(120, 3);
    expect(steps(mesh.pos)).toBeLessThan(1e-6);
    expect(roofInfo(model, mesh)).toMatchObject({ planes: 6, rise: expect.closeTo(1.5, 1) });
  });

  it('keeps a step between two roofs at different heights', () => {
    // a flat roof 1.2 m under the eaves of the hipped one, against its long side
    const low = (x, z) => (x >= 2 && x <= 10 && z > 8 && z <= 12 ? 101.8 : null);
    const both = (x, z) => hip(0, 0, 12, 8)(x, z) ?? low(x, z);
    const outline = [[0, 0], [12, 0], [12, 8], [10, 8], [10, 12], [2, 12], [2, 8], [0, 8]]; // prettier-ignore
    const model = roofPlanes(terrain(both), outline);
    expect(model.planes).toHaveLength(5);
    const flat = model.planes.findIndex((p) => p.slope < 1);
    expect(flat).toBeGreaterThanOrEqual(0);
    for (let k = 0; k < 5; k++) if (k !== flat) expect(model.rel(k, flat)).toBe('step');
    const at = roofSurface(model);
    expect(at(6, 10).y).toBeCloseTo(101.8, 2);
    expect(at(6, 7).y).toBeCloseTo(103.5, 2);
    const mesh = roofMesh(model, outline);
    expect(areaOf(mesh.pos)).toBeCloseTo(128, 3);
    expect(steps(mesh.pos)).toBeLessThan(1e-6); // (the step is bridged by the triangles standing across it)
  });

  it('needs a surface model, an outline and a roof in it', () => {
    const t = terrain(hip(0, 0, 12, 8));
    expect(roofPlanes({ ...t, s: undefined }, HIP)).toBeNull();
    expect(roofPlanes(null, HIP)).toBeNull();
    expect(roofPlanes(t, [[0, 0], [1, 1]])).toBeNull(); // prettier-ignore
    expect(roofPlanes(t, rect(20, 20, 28, 28))).toBeNull(); // the bare ground
    expect(roofPlanes(t, rect(4, 3, 4.2, 3.2))).toBeNull(); // too small for a slope
  });
});

describe('the mesh of a roof', () => {
  it('covers the outline, cut on its sides and along the ridge', () => {
    const outline = rect(0.13, 0.21, 11.9, 7.83); // (not on the cells of the mesh)
    const model = roofPlanes(terrain(gable(0, 0, 12, 8)), outline);
    expect(model.planes).toHaveLength(2);
    const mesh = roofMesh(model, outline);
    expect(areaOf(mesh.pos)).toBeCloseTo((11.9 - 0.13) * (7.83 - 0.21), 4);
    expect(steps(mesh.pos)).toBeLessThan(1e-9);
    expect(mesh.slope).toHaveLength(mesh.pos.length / 9);
    let top = -Infinity;
    for (let k = 0; k < mesh.pos.length; k += 9) {
      const zs = [mesh.pos[k + 2], mesh.pos[k + 5], mesh.pos[k + 8]];
      // no triangle stands across the ridge (z = 4), and each one lies on the plane of its slope
      expect(Math.min(...zs) >= 4 - 1e-6 || Math.max(...zs) <= 4 + 1e-6).toBe(true);
      for (let c = 0; c < 3; c++) {
        expect(mesh.pos[k + c * 3 + 1]).toBeCloseTo(103 + 0.5 * Math.min(zs[c], 8 - zs[c]), 4);
        top = Math.max(top, mesh.pos[k + c * 3 + 1]);
      }
      // (its face looks up)
      const n =
        (mesh.pos[k + 5] - mesh.pos[k + 2]) * (mesh.pos[k + 6] - mesh.pos[k]) -
        (mesh.pos[k + 3] - mesh.pos[k]) * (mesh.pos[k + 8] - mesh.pos[k + 2]);
      expect(n).toBeGreaterThanOrEqual(0);
    }
    expect(top).toBeCloseTo(105, 3);
    // its edges: the whole outline, at the height of the roof there
    let run = 0;
    for (const [p, q] of mesh.edge) {
      run += Math.hypot(q[0] - p[0], q[2] - p[2]);
      for (const v of [p, q]) expect(v[1]).toBeCloseTo(103 + 0.5 * Math.min(v[2], 8 - v[2]), 4);
    }
    expect(run).toBeCloseTo(2 * (11.9 - 0.13 + 7.83 - 0.21), 4);
    expect(roofInfo(model, mesh)).toMatchObject({ planes: 2 });
    expect(roofInfo(model, mesh).slope).toBeCloseTo(26.57, 1);
    expect(roofInfo(model, mesh).rise).toBeCloseTo(105 - (103 + 0.5 * 0.17), 2);
    expect(roofInfo(null, null)).toBeNull();
    expect(roofInfo(model, { pos: [] })).toBeNull();
  });

  it('follows an outline with a re-entrant corner and sides at an angle', () => {
    const outline = [[1, 1], [11, 0.5], [11.5, 7], [7, 7.5], [6, 5], [1.5, 7.2]]; // prettier-ignore
    const model = roofPlanes(terrain(hip(0, 0, 12, 8)), outline);
    const mesh = roofMesh(model, outline, { cell: 0.2 });
    let a = 0;
    for (let i = 0; i < outline.length; i++)
      a += outline[i][0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * outline[i][1];
    expect(areaOf(mesh.pos)).toBeCloseTo(Math.abs(a / 2), 3);
    expect(steps(mesh.pos)).toBeLessThan(1e-6);
    let run = 0;
    for (const [p, q] of mesh.edge) run += Math.hypot(q[0] - p[0], q[2] - p[2]);
    let around = 0;
    for (let i = 0; i < outline.length; i++)
      around += Math.hypot(outline[(i + 1) % outline.length][0] - outline[i][0], outline[(i + 1) % outline.length][1] - outline[i][1]);
    expect(run).toBeCloseTo(around, 3);
    // the outline drawn the other way round gives the same roof
    expect(areaOf(roofMesh(model, [...outline].reverse(), { cell: 0.2 }).pos)).toBeCloseTo(Math.abs(a / 2), 3);
  });
});

describe('the roofs of the view', () => {
  const t = terrain(hip(0, 0, 12, 8));
  const opts = (more = {}) => ({
    toGrid: (r) => (r.frame === 'plan' ? (x, z) => [x - 100, z] : (x, z) => [x, z]),
    toPlan: (x, z) => [x + 100, z],
    altToY: (alt) => alt - 100,
    material: (r) => new THREE.MeshBasicMaterial({ color: r.c || '#b5563c' }),
    edgeMaterial: new THREE.MeshBasicMaterial(),
    ...more,
  });
  const box = (mesh) => new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position'));

  it('are set on the plan at the height of the model, their edges closed', () => {
    const { group, info } = buildRoofs([{ id: 'a', pts: HIP }], t, opts());
    expect(info).toEqual([{ planes: 4, slope: expect.closeTo(26.57, 1), rise: expect.closeTo(2, 2), eaves: 103, seat: null }]);
    expect(group.children.map((c) => c.name)).toEqual(['roof-read-a', 'roof-read-sides-a']);
    const top = box(group.children[0]);
    expect(top.min.x).toBeCloseTo(100, 4);
    expect(top.max.x).toBeCloseTo(112, 4);
    expect(top.min.y).toBeCloseTo(3, 2);
    expect(top.max.y).toBeCloseTo(5, 2);
    // without the walls of a plan under it: the height of a fascia
    const sides = box(group.children[1]);
    expect(sides.max.y).toBeCloseTo(3, 2);
    expect(sides.min.y).toBeCloseTo(2.88, 2);
  });

  it('close their sides down to the walls where they stand over nothing, unless they are left open', () => {
    // walls well inside the outline: the roof oversails them by about 3 m on every side
    const wall = (a, b, top = 2.6) => ({ a, b, thickness: 0.3, top, joinStart: true, joinEnd: true });
    const walls = [wall([103, 2], [109, 2]), wall([109, 2], [109, 6]), wall([109, 6], [103, 6]), wall([103, 6], [103, 2])];
    // the lowest point of the geometry at the very edge of the roof
    const atEdge = (g) => {
      const a = g.geometry.getAttribute('position').array;
      let lo = Infinity;
      for (let k = 0; k < a.length; k += 3) if (Math.abs(a[k] - 112) < 0.01) lo = Math.min(lo, a[k + 1]);
      return lo;
    };
    const { group } = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls }));
    expect(atEdge(group.children[1])).toBeCloseTo(2.6, 2); // down to the top of the walls
    const open = buildRoofs([{ id: 'a', pts: HIP, open: true }], t, opts({ walls }));
    expect(atEdge(open.group.children[1])).toBeCloseTo(2.88, 2); // a fascia only: a carport, the front of a porch
    // a wall that leaves the roof is cut at its edge, and not on the next step of 25 cm
    const half = buildRoofs(
      [{ id: 'a', pts: HIP, open: true }],
      t,
      opts({ walls: [{ ...wall([106.1, 4], [120, 4]), joinStart: false, joinEnd: false }] }),
    );
    const a = half.group.children[1].geometry.getAttribute('position').array;
    let far = -Infinity;
    for (let k = 0; k < a.length; k += 3) if (Math.abs(a[k + 2] - 4.15) < 0.01 && a[k + 1] < 2.87) far = Math.max(far, a[k]);
    expect(far).toBeCloseTo(112, 2);
  });

  it('take a height correction and a colour', () => {
    const { group } = buildRoofs([{ id: 'a', pts: HIP, dy: 0.5, c: '#112233' }], t, opts());
    expect(box(group.children[0]).min.y).toBeCloseTo(3.5, 2);
    expect(group.children[0].material.color.getHexString()).toBe('112233');
    expect(box(group.children[1]).min.y).toBeCloseTo(3.38, 2);
  });

  it('have the walls of the plan carried up to them, and can be seated on those walls', () => {
    // walls of 30 cm, 40 cm inside the edge of the roof, their top at 2.6 m: the roof stands 3.12 m to 3.28 m over
    // their two faces
    const wall = (a, b, top = 2.6) => ({ a, b, thickness: 0.3, top, joinStart: true, joinEnd: true });
    const walls = [
      wall([100.4, 0.4], [111.6, 0.4]),
      wall([111.6, 0.4], [111.6, 7.6]),
      wall([111.6, 7.6], [100.4, 7.6]),
      wall([100.4, 7.6], [100.4, 0.4]),
    ];
    const { group, info } = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls }));
    expect(info[0].seat).toBeCloseTo(-0.525, 1);
    const sides = group.children[1].geometry.getAttribute('position').array;
    let low = 0;
    let gap = 0;
    for (let k = 0; k < sides.length; k += 3) {
      const [x, y, z] = [sides[k] - 100, sides[k + 1], sides[k + 2]];
      const edge = Math.min(x, 12 - x, z, 8 - z); // how far in from the edge of the roof
      if (edge < 0.01) continue; // (the fascia)
      // a point of a wall carried up: on one of its faces, from its top to just under the roof
      expect([x, 12 - x, z, 8 - z].some((d) => Math.abs(d - 0.25) < 1e-4 || Math.abs(d - 0.55) < 1e-4)).toBe(true);
      const roof = 3 + 0.5 * edge;
      expect(y).toBeGreaterThan(2.6 - 1e-4);
      expect(y).toBeLessThan(roof);
      if (Math.abs(y - 2.6) < 1e-4) low++;
      else gap = Math.max(gap, Math.abs(y - (roof - 0.01)));
    }
    expect(low).toBeGreaterThan(300);
    expect(gap).toBeLessThan(1e-3);
    // seated: the roof comes down onto the outer face of the walls, where nothing is left to carry up
    const seated = buildRoofs([{ id: 'a', pts: HIP, dy: info[0].seat }], t, opts({ walls }));
    expect(box(seated.group.children[0]).min.y).toBeCloseTo(3 + info[0].seat, 2);
    expect(seated.info[0].seat).toBe(info[0].seat); // (what it takes does not depend on the correction in place)
    // walls that stand higher than the roof are left as they are; the roof would have to go up to sit on them
    const high = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: walls.map((w) => ({ ...w, top: 4 })) }));
    expect(box(high.group.children[1]).min.y).toBeCloseTo(2.88, 2);
    expect(high.info[0].seat).toBeCloseTo(0.875, 1);
    // a wall out of the roof, a wall half under it
    expect(buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: [wall([130, 0], [140, 0])] })).info[0].seat).toBeNull();
    const half = buildRoofs(
      [{ id: 'a', pts: HIP }],
      t,
      opts({ walls: [{ ...wall([106, 4], [120, 4]), joinStart: false, joinEnd: false }] }),
    );
    expect(box(half.group.children[1]).max.x).toBeLessThan(112.01);
    // a low wall under the roof (a porch, the garden) does not carry it: it is left as it is
    const porch = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: [wall([102, 4], [110, 4], 1.2)] }));
    expect(porch.info[0].seat).toBeNull();
    expect(box(porch.group.children[1]).min.y).toBeCloseTo(2.88, 2);
    // a roof that is hidden still tells what it would take
    expect(buildRoofs([{ id: 'a', pts: HIP, hidden: true }], t, opts({ walls })).info[0].seat).toBeCloseTo(-0.525, 1);
  });

  it('carry up a wall set back under the slope when it goes on from the walls along the eaves', () => {
    const wall = (a, b, top = 2.6) => ({ a, b, thickness: 0.3, top, joinStart: true, joinEnd: true });
    // the front wall of the house with an entrance set back by 3 m: the roof is 2 m above the wall of the door
    const front = [wall([100.4, 0.4], [104, 0.4]), wall([107, 0.4], [111.6, 0.4])];
    const recess = [wall([104, 0.4], [104, 3.4]), wall([104, 3.4], [107, 3.4]), wall([107, 3.4], [107, 0.4])];
    const top = (g) => box(g.children[1]).max.y;
    const whole = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: [...front, ...recess] }));
    // the wall of the door reaches the roof: 3 + 0.5 x 3.55 m over its inner face
    expect(top(whole.group)).toBeCloseTo(3 + 0.5 * 3.55 - 0.01, 2);
    const sides = whole.group.children[1].geometry.getAttribute('position').array;
    let door = 0;
    for (let k = 0; k < sides.length; k += 3) if (Math.abs(sides[k + 2] - 3.25) < 1e-4 && sides[k] > 104.5 && sides[k] < 106.5) door++;
    expect(door).toBeGreaterThan(20); // its outer face, carried up
    // what it takes to seat the roof is still told by the walls along the eaves
    expect(whole.info[0].seat).toBe(buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: front })).info[0].seat);
    // the same wall alone under the slope, or lower than the walls it touches, is left as it is
    const alone = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: [...front, recess[1]] }));
    expect(top(alone.group)).toBeLessThan(3.3);
    const low = buildRoofs([{ id: 'a', pts: HIP }], t, opts({ walls: [...front, recess[0], { ...recess[1], top: 2 }, recess[2]] }));
    let lowDoor = 0;
    const ls = low.group.children[1].geometry.getAttribute('position').array;
    for (let k = 0; k < ls.length; k += 3) if (Math.abs(ls[k + 2] - 3.25) < 1e-4 && ls[k] > 104.5 && ls[k] < 106.5) lowDoor++;
    expect(lowDoor).toBe(0);
  });

  it('are carried by the outer walls no other wall stands on', () => {
    const w = (a, b, more = {}) => ({ a, b, thickness: 0.2, height: 2.5, exterior: true, joinStart: true, joinEnd: false, ...more });
    const levels = [
      // the ground floor: its front under the upper floor, a wing on the side, a partition
      {
        elevation: 0,
        walls: [w([0, 0], [6, 0]), w([6, 0], [10, 0], { height: 2.8 }), w([3, 0], [3, 4], { exterior: false }), w([0, 0], [0, 0])],
      },
      { elevation: 2.7, walls: [w([0, 0], [6, 0.05], { height: 2.4 })] },
    ];
    expect(topWalls(levels)).toEqual([
      { a: [6, 0], b: [10, 0], thickness: 0.2, top: 2.8, joinStart: true, joinEnd: false },
      { a: [0, 0], b: [6, 0.05], thickness: 0.2, top: expect.closeTo(5.1, 5), joinStart: true, joinEnd: false },
    ]);
    expect(topWalls([{ walls: [w([0, 0], [4, 0])] }])[0].top).toBe(2.5); // (a level without elevation stands at 0)
    expect(topWalls([{ elevation: 0 }])).toEqual([]);
    expect(topWalls(null)).toEqual([]);
  });

  it('read an outline given on the plan, and leave out what is hidden or cannot be read', () => {
    const plan = HIP.map(([x, z]) => [x + 100, z]);
    const { group, info } = buildRoofs(
      [
        { id: 'p', pts: plan, frame: 'plan' },
        { id: 'h', pts: HIP, hidden: true },
        { id: 'g', pts: rect(20, 20, 28, 28) },
        { id: 'n', pts: [[0, 0]] }, // prettier-ignore
      ],
      t,
      opts(),
    );
    expect(group.children.map((c) => c.name)).toEqual(['roof-read-p', 'roof-read-sides-p']);
    expect(info.map((i) => (i ? i.planes : null))).toEqual([4, 4, null, null]);
    expect(buildRoofs(null, t, opts()).info).toEqual([]);
  });

  it('take the place of the roof of the plan where they stand', () => {
    const { outlines } = buildRoofs([{ id: 'a', pts: HIP }, { id: 'h', pts: rect(20, 0, 28, 8), hidden: true }], t, opts()); // prettier-ignore
    expect(outlines).toEqual([HIP.map(([x, z]) => [x + 100, z])]);
    // a flat roof of two slabs: the one under the roof read goes, the other one (a terrace beside it) stays
    const flat = { type: 'flat', y: 3, thickness: 0.2, polys: [rect(101, 1, 111, 7), rect(112.5, 0, 118, 8)] };
    expect(uncoveredRoof(flat, outlines)).toEqual({ ...flat, polys: [rect(112.5, 0, 118, 8)] });
    expect(uncoveredRoof({ ...flat, polys: [rect(101, 1, 111, 7)] }, outlines)).toBeNull();
    // a roof of two slopes: all of it or nothing
    const two = { type: 'gable', fp: { x0: 100, z0: 0, x1: 112, z1: 8 }, eaveY: 3, ridgeH: 2, overhang: 0.5, axis: 'x' };
    expect(uncoveredRoof(two, outlines)).toBeNull();
    expect(uncoveredRoof({ ...two, fp: { x0: 130, z0: 0, x1: 140, z1: 8 } }, outlines)).toMatchObject({ type: 'gable' });
    // no roof read: the roof of the plan as it is
    expect(uncoveredRoof(flat, [])).toBe(flat);
    expect(uncoveredRoof(null, outlines)).toBeNull();
  });

  it('take its place by how much of it they cover, and not by where its middle falls', () => {
    // two roofs read side by side, the middle of the slab of the plan falling in the gap between them
    const apart = [rect(100, 0, 105.6, 8), rect(106.4, 0, 112, 8)];
    const slab = { type: 'flat', y: 3, thickness: 0.2, polys: [rect(100, 0, 112, 8)] };
    expect(uncoveredRoof(slab, apart)).toBeNull(); // 93% of it stands under them
    const gable = { type: 'gable', fp: { x0: 100, z0: 0, x1: 112, z1: 8 }, eaveY: 3, ridgeH: 2, overhang: 0.5, axis: 'x' };
    expect(uncoveredRoof(gable, apart)).toBeNull();
    // a roof read over a corner of it only: the roof of the plan is what holds the storey up, it stays
    const corner = [rect(100, 0, 104, 3)];
    expect(uncoveredRoof(slab, corner)).toEqual(slab);
    expect(uncoveredRoof(gable, corner)).toBe(gable);
  });
});

describe('an outline brought square', () => {
  const angles = (poly) =>
    poly.map(([ax, az], i) => {
      const [bx, bz] = poly[(i + 1) % poly.length];
      return (Math.atan2(bz - az, bx - ax) * 180) / Math.PI;
    });

  it('turns the sides near the square of the roof onto it, and leaves the others', () => {
    // a rectangle read from the model: its sides wander by a few centimetres
    const square = squareOutline([[0, 0], [10.03, 0.08], [9.97, 6.02], [0.05, 5.98]]); // prettier-ignore
    const a = angles(square);
    for (let i = 0; i < 4; i++) expect(Math.abs(((a[(i + 1) % 4] - a[i] + 540) % 180) - 90)).toBeLessThan(0.05);
    for (const [k, p] of square.entries()) expect(Math.hypot(p[0] - [0, 10.03, 9.97, 0.05][k], p[1] - [0, 0.08, 6.02, 5.98][k])).toBeLessThan(0.1); // prettier-ignore
    // a cut corner is no mistake of the model: it is left as it was drawn
    const cut = squareOutline([[0, 0], [10, 0.05], [10, 6], [5, 9], [0, 6]]); // prettier-ignore
    expect(cut[3]).toEqual([5, 9]);
    // nothing to square
    expect(squareOutline([[0, 0], [1, 1]])).toEqual([[0, 0], [1, 1]]); // prettier-ignore
    expect(squareOutline(null)).toBeNull();
    expect(squareOutline([[0, 0], [0, 0], [0, 0]])).toEqual([[0, 0], [0, 0], [0, 0]]); // prettier-ignore
  });
});

describe('where a roof stands on the surface model', () => {
  it('gives its altitude, and nothing over the ground or out of the model', async () => {
    const { roofAltitude } = await import('../src/roofs.js');
    // 3 x 2 cells of 0.5 m from (10, 20): ground at 100, a roof at 104.2 on two of them, a hedge of 1 m, a gap
    const t = { origin: [10, 20], step: 0.5, nx: 3, nz: 2, z: [100, 100, 100, 100, 100, 100], s: [104.2, 104.2, 101, 100, null, 101.5] };
    const at = roofAltitude(t);
    expect(at(10, 20)).toBe(104.2);
    expect(at(10.6, 20.1)).toBe(104.2); // the nearest cell
    expect(at(11, 20)).toBeNull(); // a hedge
    expect(at(10, 20.5)).toBeNull(); // the ground
    expect(at(10.5, 20.5)).toBeNull(); // no measure
    expect(at(11, 20.5)).toBe(101.5); // 1.5 m: a low roof
    expect(at(9, 20)).toBeNull();
    expect(at(10, 22)).toBeNull();
    expect(roofAltitude({ ...t, s: null })(10, 20)).toBeNull();
    expect(roofAltitude(null)(10, 20)).toBeNull();
  });
});

describe('several roofs standing in one outline', () => {
  // a flat roof 1.2 m under the eaves of the hipped one, against its long side
  const low = (x, z) => (x >= 2 && x <= 10 && z > 8 && z <= 12 ? 101.8 : null);
  const both = (x, z) => hip(0, 0, 12, 8)(x, z) ?? low(x, z);
  const outline = [[0, 0], [12, 0], [12, 8], [10, 8], [10, 12], [2, 12], [2, 8], [0, 8]]; // prettier-ignore
  const t = terrain(both);

  it('tells them apart at the steps, the highest first, each held by a point of its own', () => {
    const groups = roofGroups(roofPlanes(t, outline));
    expect(groups).toHaveLength(2);
    expect(groups[0].planes).toHaveLength(4); // the four slopes of the hipped roof, which meet in ridges and hips
    expect(groups[1].planes).toHaveLength(1); // the flat one, stepped from all of them
    expect(groups[0].alt).toBeGreaterThan(groups[1].alt);
    expect(groups[1].alt).toBeCloseTo(101.8, 1);
    expect(groups[1].slope).toBeLessThan(1);
    expect(inPolygon(outline, groups[0].at[0], groups[0].at[1])).toBe(true);
    expect(low(groups[1].at[0], groups[1].at[1])).not.toBeNull(); // its point stands on the flat roof
  });

  it('reads one at a time, each a surface of its own, with nothing standing on the step', () => {
    const parts = roofParts(roofPlanes(t, outline));
    expect(parts.map((p) => Math.round(p.alt))).toEqual([103, 102]); // the middle of each: eaves at 103, ridge at 105
    const area = [];
    for (const p of parts) {
      const m = roofPlanes(t, outline, { at: p.at });
      const mesh = roofMesh(m, outline);
      expect(tallest(mesh.pos)).toBeLessThan(0.2);
      area.push(areaOf(mesh.pos));
    }
    // between them they cover the whole outline (128 m2), overlapping only by the band the lower one is carried
    // under the eaves of the higher one
    expect(area[0] + area[1]).toBeGreaterThanOrEqual(128);
    expect(area[0] + area[1]).toBeLessThan(148);
    expect(area[0]).toBeGreaterThan(95); // the hipped roof keeps its own 12 m by 8 m, give or take the edge cells
    expect(area[0]).toBeLessThan(100);
    const flat = roofPlanes(t, outline, { at: parts[1].at });
    expect(flat.planes).toHaveLength(1);
    expect(roofSurface(flat)(6, 10).y).toBeCloseTo(101.8, 2);
    expect(roofSurface(flat)(6, 7)).not.toBeNull(); // it is carried a little under the eaves of the hipped roof
    expect(roofSurface(flat)(6, 4)).toBeNull(); // but no further: the middle of the hipped roof is not its business
    // read as one, as before, the roof is torn over the step
    expect(tallest(roofMesh(roofPlanes(t, outline), outline).pos)).toBeGreaterThan(1);
  });

  it('each take the outline of what they cover, so that each is moved and squared on its own', () => {
    const parts = roofParts(roofPlanes(t, outline));
    const own = parts.map((p) => roofOutlines(t, outline, p.at));
    expect(own.map((o) => o.length)).toEqual([1, 1]); // neither is cut in two
    expect(own[0][0].pts).not.toEqual(own[1][0].pts);
    for (const o of own) {
      expect(o[0].pts.length).toBeGreaterThanOrEqual(4);
      expect(inPolygon(o[0].pts, o[0].at[0], o[0].at[1])).toBe(true); // each comes with a point its roof stands on
      expect(polyArea(o[0].pts)).toBeLessThan(128); // and covers a part only of the outline they were read in
    }
    expect(polyArea(own[0][0].pts)).toBeGreaterThan(90); // the hipped roof keeps its 12 m by 8 m
    expect(polyArea(own[1][0].pts)).toBeGreaterThan(30); // the flat one its wing, carried a little under the eaves
    expect(roofOutlines(t, outline, null)).toEqual([]); // nothing to read apart: the outline is kept as it is
  });

  it('are cut in as many surfaces as they really make: a storey across a roof leaves one each side of it', () => {
    // a high block in the middle of a long flat roof: left and right of it, one and the same roof read in two
    const high = (x, z) => (x >= 8 && x <= 14 && z >= 0 && z <= 10 ? 106 + 0.4 * Math.min(z, 10 - z) : null);
    const flat = (x, z) => (x >= 0 && x <= 22 && z >= 0 && z <= 10 ? 102.5 : null);
    const d = terrain((x, z) => high(x, z) ?? flat(x, z));
    const out = rect(0, 0, 22, 10);
    const parts = roofParts(roofPlanes(d, out));
    expect(parts.map((p) => Math.round(p.alt))).toEqual([107, 103]);
    const [over, under] = parts.map((p) => roofOutlines(d, out, p.at));
    expect(over).toHaveLength(1);
    expect(under).toHaveLength(2); // and not the largest of the two alone: half the roof would be missing
    expect(under[0].at[0]).toBeLessThan(8); // one each side of the block
    expect(under[1].at[0]).toBeGreaterThan(14);
    for (const o of under) {
      expect(polyArea(o.pts)).toBeGreaterThan(85);
      const laid = roofMesh(roofPlanes(d, o.pts, { at: o.at }), o.pts);
      expect(areaOf(laid.pos)).toBeCloseTo(polyArea(o.pts), 0); // each piece is covered whole
      expect(tallest(laid.pos)).toBeLessThan(0.1);
    }
  });

  it('meet on a straight limit, not on the grid of the model', () => {
    // a flat roof against the hipped one along a diagonal: cell by cell that limit comes out as a staircase of
    // half a metre, which shows on the edge of the mesh as battlements
    const slice = (x, z) => (x + z >= 14 ? 101.8 : null);
    const d = terrain((x, z) => (x < 0 || x > 20 || z < 0 || z > 12 ? null : (slice(x, z) ?? hip(0, 0, 12, 8)(x, z))));
    const out = rect(0, 0, 20, 12);
    const parts = roofParts(roofPlanes(d, out));
    expect(parts).toHaveLength(2);
    for (const p of parts) {
      const m = roofPlanes(d, out, { at: p.at });
      expect(m.inside.reduce((n, ring) => n + ring.length, 0)).toBeLessThan(12); // a staircase has dozens of corners
      // the limit is one line across the roof, not forty of half a metre
      const sides = m.inside.flatMap((ring) => ring.map((q, i) => [q, ring[(i + 1) % ring.length]]));
      const diagonal = sides.filter(
        ([q, r]) => Math.hypot(r[0] - q[0], r[1] - q[1]) > 6 && Math.abs(Math.abs(r[0] - q[0]) - Math.abs(r[1] - q[1])) < 1,
      );
      expect(diagonal).toHaveLength(1);
      expect(tallest(roofMesh(m, out).pos)).toBeLessThan(0.2);
    }
    // between them they still cover the outline
    const laid = parts.reduce((n, p) => n + areaOf(roofMesh(roofPlanes(d, out, { at: p.at }), out).pos), 0);
    expect(laid).toBeGreaterThanOrEqual(240);
  });

  it('leaves out what is not a roof of the house: foliage over it, a shed away from it', () => {
    const crown = (x, z) => (x >= 16 && x <= 24 && z >= 2 && z <= 10 ? 112 + 0.3 * (x - 16) : null);
    const shed = (x, z) => (x >= 16 && x <= 22 && z >= 14 && z <= 20 ? 102.5 : null);
    const all = (x, z) => both(x, z) ?? crown(x, z) ?? shed(x, z);
    const wide = rect(-2, -2, 26, 22);
    const model = roofPlanes(terrain(all), wide);
    expect(roofGroups(model).length).toBeGreaterThanOrEqual(4);
    // the crown stands far over the main roof: never a roof. The shed is one, but not of this house.
    expect(
      roofParts(model)
        .map((p) => Math.round(p.alt))
        .sort((a, b) => a - b),
    ).toEqual([102, 103, 103]); // the flat roof, the shed and the hipped one
    expect(roofParts(model, { over: [outline] }).map((p) => Math.round(p.alt))).toEqual([103, 102]);
  });

  it('keeps the only roof it finds when nothing is stepped, with or without a point', () => {
    const one = terrain(hip(0, 0, 12, 8));
    const model = roofPlanes(one, HIP);
    expect(roofGroups(model)).toHaveLength(1);
    expect(roofParts(model)).toHaveLength(1);
    expect(roofPlanes(one, HIP, { at: [6, 4] }).planes).toHaveLength(4);
    expect(roofParts(null)).toEqual([]);
  });
});

describe('a roof drawn where none can be read', () => {
  const R = rect(0, 0, 6, 4);
  const turned = (poly, deg) => {
    const a = (deg * Math.PI) / 180;
    return poly.map(([x, z]) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]);
  };
  const roof = (more) => normalizeRoof({ id: 'r', pts: R, ...more });
  /** The heights the mesh of a drawn roof reaches, and how far it strays from the lowest of its slopes. */
  const span = (r, poly, eaves = 10) => {
    const model = drawnRoof(r, poly, eaves);
    const mesh = roofMesh(model, poly);
    let lo = Infinity;
    let hi = -Infinity;
    for (let k = 1; k < mesh.pos.length; k += 3) {
      lo = Math.min(lo, mesh.pos[k]);
      hi = Math.max(hi, mesh.pos[k]);
    }
    return { model, mesh, lo, hi, info: roofInfo(model, mesh) };
  };
  const T30 = Math.tan(Math.PI / 6);

  it('has the usual slope of its shape, or its own', () => {
    for (const shape of ROOF_SHAPES) expect(roofPitch(roof({ shape }))).toBe(SHAPE_PITCH[shape]);
    expect(roofPitch(roof({ shape: 'gable', pitch: 42 }))).toBe(42);
    expect(roofPitch(roof({ shape: 'flat', pitch: 42 }))).toBe(0); // flat is flat
  });

  it('is not made for a roof that is read, nor without an outline', () => {
    expect(drawnRoof(roof({}), R, 10)).toBeNull();
    expect(drawnRoof(roof({ shape: 'gable' }), [[0, 0], [1, 1]], 10)).toBeNull(); // prettier-ignore
    expect(drawnRoof(roof({ shape: 'gable' }), [[1, 1], [1, 1], [1, 1]], 10)).toBeNull(); // prettier-ignore
    expect(drawnRoof(null, R, 10)).toBeNull();
  });

  it('lies flat at the height of its eaves', () => {
    const { lo, hi, info } = span(roof({ shape: 'flat' }), R);
    expect([lo, hi]).toEqual([10, 10]);
    expect(info).toMatchObject({ planes: 1, slope: 0, rise: 0, eaves: 10 });
    // a slope of nothing is flat too
    expect(span(roof({ shape: 'gable', pitch: 0 }), R).hi).toBe(10);
  });

  it('comes down in one slope across its length, turned to each side in turn', () => {
    // across 4 m, then along 6 m, and back
    const rises = [0, 1, 2, 3].map((turn) => span(roof({ shape: 'mono', pitch: 30, turn }), R).hi - 10);
    expect(rises[0]).toBeCloseTo(4 * T30, 5);
    expect(rises[1]).toBeCloseTo(6 * T30, 5);
    expect(rises[2]).toBeCloseTo(4 * T30, 5);
    expect(rises[3]).toBeCloseTo(6 * T30, 5);
    // each turn brings the low side to the next side of the outline
    const low = [0, 1, 2, 3].map((turn) => {
      const { model } = span(roof({ shape: 'mono', pitch: 30, turn }), R);
      return [[3, 0], [6, 2], [3, 4], [0, 2]].map(([x, z]) => model.at(x, z)).map((y) => Math.abs(y - 10) < 1e-6); // prettier-ignore
    });
    expect(low.map((sides) => sides.filter(Boolean).length)).toEqual([1, 1, 1, 1]);
    expect(new Set(low.map((sides) => sides.indexOf(true))).size).toBe(4);
  });

  it('meets in a ridge along its length, or across it after a quarter turn', () => {
    const along = span(roof({ shape: 'gable', pitch: 30 }), R);
    expect(along.info).toMatchObject({ planes: 2, slope: expect.closeTo(30, 5) });
    expect(along.hi - 10).toBeCloseTo(2 * T30, 5);
    expect(along.model.at(1, 2)).toBeCloseTo(10 + 2 * T30, 5); // the ridge runs the 6 m
    expect(along.model.at(5, 2)).toBeCloseTo(10 + 2 * T30, 5);
    const across = span(roof({ shape: 'gable', pitch: 30, turn: 1 }), R);
    expect(across.hi - 10).toBeCloseTo(3 * T30, 5);
    expect(across.model.at(3, 0.5)).toBeCloseTo(10 + 3 * T30, 5);
    // every point of the mesh lies on the lower of the two slopes
    for (let k = 0; k < along.mesh.pos.length; k += 3)
      expect(along.mesh.pos[k + 1]).toBeCloseTo(along.model.at(along.mesh.pos[k], along.mesh.pos[k + 2]), 6);
  });

  it('comes down to its four sides in four slopes', () => {
    const { model, info, hi } = span(roof({ shape: 'hip', pitch: 30 }), R);
    expect(info.planes).toBe(4);
    expect(hi - 10).toBeGreaterThan(2 * T30 - 1e-6);
    expect(hi - 10).toBeLessThan(2 * T30 + 0.1); // (the mesh is cut a little off where three slopes meet)
    for (const [x, z] of [[3, 0], [6, 2], [3, 4], [0, 2]]) expect(model.at(x, z)).toBeCloseTo(10, 6); // prettier-ignore
    expect(model.at(3, 2)).toBeCloseTo(10 + 2 * T30, 6);
    expect(model.at(0.5, 2)).toBeCloseTo(10 + 0.5 * T30, 6); // the end is a slope too
  });

  it('is set out along the longest side of its outline, however the house is turned', () => {
    const poly = turned(R, 30);
    const { hi, model } = span(roof({ shape: 'gable', pitch: 30 }), poly);
    expect(hi - 10).toBeCloseTo(2 * T30, 4);
    const [[ax, az], [bx, bz]] = [turned([[1, 2]], 30)[0], turned([[5, 2]], 30)[0]]; // prettier-ignore
    expect(model.at(ax, az)).toBeCloseTo(10 + 2 * T30, 5);
    expect(model.at(bx, bz)).toBeCloseTo(10 + 2 * T30, 5);
    // an outline longer across its longest side than along it: the ridge still follows the length of the roof
    const tall = [[0, 0], [3, 0], [3, 2], [2, 2], [2, 9], [0, 9]]; // prettier-ignore
    expect(span(roof({ shape: 'gable', pitch: 30 }), tall).hi - 10).toBeCloseTo(1.5 * T30, 5);
  });

  it('stands on the highest wall of the plan under it, else over the ground', () => {
    const wall = (a, b, top) => ({ a, b, thickness: 0.2, top });
    const shed = [wall([0, 0], [6, 0], 2.4), wall([6, 0], [6, 4], 2.4), wall([6, 4], [0, 4], 2.6), wall([0, 4], [0, 0], 2.4)];
    // (the outline drawn on the walls, or with eaves around them)
    expect(drawnEaves(roof({ shape: 'flat' }), R, shed)).toEqual({ y: 2.6, carried: true });
    expect(drawnEaves(roof({ shape: 'flat' }), rect(-0.4, -0.4, 6.4, 4.4), shed)).toEqual({ y: 2.6, carried: true });
    // a wall of the house going by, far from the outline, or one that only crosses a corner of it: not under it
    const house = [wall([20, 0], [30, 0], 5), wall([5.8, -3], [5.8, 0.6], 7)];
    expect(drawnEaves(roof({ shape: 'flat' }), R, [...shed, ...house]).y).toBe(2.6);
    // no wall at all: its own height over the ground at its middle, or the usual one
    expect(drawnEaves(roof({ shape: 'flat', h: 3 }), R, house, (x, z) => 100 + x + z)).toEqual({ y: 108, carried: false });
    expect(drawnEaves(roof({ shape: 'flat' }), R, [], null)).toEqual({ y: ROOF_H_DEFAULT, carried: false });
    expect(drawnEaves(roof({ shape: 'flat' }), R, null, () => NaN).y).toBe(ROOF_H_DEFAULT);
  });
});

describe('drawn roofs in the view', () => {
  const opts = (more = {}) => ({
    toGrid: (r) => (r.frame === 'plan' ? (x, z) => [x - 100, z] : (x, z) => [x, z]),
    toPlan: (x, z) => [x + 100, z],
    altToY: (alt) => alt - 100,
    material: () => new THREE.MeshBasicMaterial(),
    edgeMaterial: new THREE.MeshBasicMaterial(),
    ...more,
  });
  const box = (mesh) => new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position'));
  const wall = (a, b, top) => ({ a, b, thickness: 0.2, top, joinStart: true, joinEnd: true });
  // a shed of 3 m by 2.4 m on the plan, its walls 2.3 m high, standing where the terrain shows nothing but trees
  const SHED = rect(100, 20, 103, 22.4);
  const walls = [
    wall([100, 20], [103, 20], 2.3),
    wall([103, 20], [103, 22.4], 2.3),
    wall([103, 22.4], [100, 22.4], 2.3),
    wall([100, 22.4], [100, 20], 2.3),
  ];
  const T30 = Math.tan(Math.PI / 6);

  it('stand on the walls of an annex, with nothing read from the terrain', () => {
    const r = { id: 'shed', frame: 'plan', pts: SHED, shape: 'gable', pitch: 30 };
    // no terrain at all, then one with a surface model that shows no roof there
    for (const t of [null, terrain(() => null)]) {
      const { group, info, outlines } = buildRoofs([r], t, opts({ walls }));
      expect(info[0]).toMatchObject({ planes: 2, drawn: true, carried: true, seat: null, slope: expect.closeTo(30, 4) });
      expect(outlines).toHaveLength(1);
      const top = box(group.children.find((c) => c.name === 'roof-read-shed'));
      expect(top.min.x).toBeCloseTo(100, 4);
      expect(top.max.x).toBeCloseTo(103, 4);
      // the slopes rest on the outer face of the walls along the eaves, the ridge runs along the 3 m
      expect(top.max.y - top.min.y).toBeCloseTo(1.2 * T30, 3);
      expect(top.min.y).toBeLessThanOrEqual(2.3 + 1e-6);
      expect(top.min.y).toBeGreaterThan(2.3 - 0.2 * T30 - 1e-6);
      // the gables are closed: the walls of the two ends are carried up to the ridge
      const sides = box(group.children.find((c) => c.name === 'roof-read-sides-shed'));
      expect(sides.max.y).toBeCloseTo(top.max.y, 1);
    }
  });

  it('take the height correction of the user on top of that', () => {
    const at = (dy) =>
      box(buildRoofs([{ id: 'shed', frame: 'plan', pts: SHED, shape: 'flat', dy }], null, opts({ walls })).group.children[0]).max.y;
    expect(at(0)).toBeCloseTo(2.3, 4);
    expect(at(0.4)).toBeCloseTo(2.7, 4);
  });

  it('stand over the ground where no wall carries them, at their own height', () => {
    const r = { id: 'port', frame: 'plan', pts: rect(120, 0, 125, 3), shape: 'mono', pitch: 10, h: 2.5 };
    const { group, info } = buildRoofs([r], null, opts({ walls, groundAt: () => 1.2 }));
    expect(info[0]).toMatchObject({ drawn: true, carried: false, planes: 1 });
    const top = box(group.children[0]);
    expect(top.min.y).toBeCloseTo(3.7, 4);
    expect(top.max.y).toBeCloseTo(3.7 + 3 * Math.tan((10 * Math.PI) / 180), 4);
  });

  it('are left out when hidden, and say nothing of a roof that is neither drawn nor read', () => {
    const hidden = buildRoofs([{ id: 'h', frame: 'plan', pts: SHED, shape: 'hip', hidden: true }], null, opts({ walls }));
    expect(hidden.group.children).toHaveLength(0);
    expect(hidden.info[0]).toMatchObject({ drawn: true, planes: 4 });
    const unread = buildRoofs([{ id: 'u', frame: 'plan', pts: SHED }], null, opts({ walls }));
    expect(unread.info).toEqual([null]);
    expect(unread.group.children).toHaveLength(0);
  });

  it('lie exactly on their slopes, where three of them meet too', () => {
    const { group } = buildRoofs([{ id: 'hip', frame: 'plan', pts: SHED, shape: 'hip', pitch: 30 }], null, opts({ walls }));
    const top = box(group.children[0]);
    expect(top.max.y - top.min.y).toBeCloseTo(1.2 * T30, 5);
  });
});
