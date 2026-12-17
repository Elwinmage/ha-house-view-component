import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  editTarget,
  inPolygon,
  robotRunning,
  newLamp,
  newCover,
  newSheet,
  coverKindMatches,
  SHEET_KINDS,
  lampsOf,
  poolLight,
  coverClosed,
  sideFrame,
  sideExtent,
  sidePoint,
  nearestSide,
  nearestOnOutline,
  polygonArea,
  centroidOf,
  rectFromCorners,
  newPool,
  poolValid,
  robotStep,
  POOL_KINDS,
  islandsOf,
  poolRoomsOf,
  roomFocus,
  POOL_ROOM,
  rectSize,
  resizeRect,
  MIN_SIDE,
  MAX_UP,
  standsUp,
  shellOf,
  SHELL_COLOR,
  newFall,
  normalizeFall,
  fallsOf,
  fallRunning,
  FALL_COLOR,
  AERATOR_DOMAINS,
  AERATOR_SIZE,
  newAerator,
  normalizeAerator,
  aeratorsOf,
  aeratorRunning,
  aeratorSwitched,
  freezes,
  DETECT_COLORS,
  detectCovers,
  detectDevices,
  detectEntitiesOf,
  detectedCover,
  sheetColor,
} from '../src/pools.js';
import { FROZEN, buildPools, offsetOutline } from '../src/engine/pools-3d.js';
import { MIN_ACTIVITY, pondFish } from '../src/fish.js';
import { buildTerrain, syntheticTerrain } from '../src/engine/terrain.js';

const square = rectFromCorners([0, 0], [4, 3]);

describe('pool helpers', () => {
  it('tests points and outlines', () => {
    expect(inPolygon(square, 1, 1)).toBe(true);
    expect(inPolygon(square, 5, 1)).toBe(false);
    expect(nearestOnOutline(square, 2, 1).d).toBeCloseTo(1);
    expect(nearestOnOutline(square, 6, 1)).toMatchObject({ px: 4, pz: 1 });
    expect(
      nearestOnOutline(
        [
          [1, 1],
          [1, 1],
          [3, 1],
        ],
        1,
        0,
      ).d,
    ).toBeCloseTo(1); // zero-length side
    expect(Math.abs(polygonArea(square))).toBe(12);
    expect(centroidOf(square)).toEqual([2, 1.5]);
  });

  it('makes new pools and checks them', () => {
    expect(newPool('pond', 'a')).toMatchObject({ id: 'a', kind: 'pond', depth: POOL_KINDS.pond.depth, pts: [] });
    expect(newPool('lake', 'b').kind).toBe('pool');
    expect(poolValid(newPool('pool', 'c'))).toBe(false);
    expect(poolValid({ pts: square })).toBe(true);
    expect(
      poolValid({
        pts: [
          [0, 0],
          [1, 0],
          [2, 0],
        ],
      }),
    ).toBe(false);
    expect(poolValid(null)).toBe(false);
  });

  it('keeps the robot inside, away from the walls', () => {
    let r = { x: 2, z: 1.5, h: 0 };
    let k = 0;
    const rand = () => (k = (k * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 2000; i++) {
      r = robotStep(square, r, 0.1, 0.35, 0.3, rand);
      expect(inPolygon(square, r.x, r.z)).toBe(true);
    }
    // parked against the wall: it goes back toward the middle
    const back = robotStep(square, { x: 0.05, z: 0.05, h: Math.PI }, 0.1, 0.35, 0.3, () => 0);
    expect(back.x).toBeGreaterThan(0.05);
  });
});

describe('pool meshes', () => {
  it('pushes an outline outward whatever its direction', () => {
    const o = offsetOutline(square, 0.5);
    expect(o[0][0]).toBeCloseTo(-0.5);
    expect(o[0][1]).toBeCloseTo(-0.5);
    const r = offsetOutline([...square].reverse(), 0.5);
    expect(r[3][0]).toBeCloseTo(-0.5);
  });

  it('builds pools and ponds, the robot runs only when on', () => {
    const pond = [];
    for (let i = 0; i < 10; i++) pond.push([10 + Math.cos((i / 10) * 6.283) * 3, Math.sin((i / 10) * 6.283) * 2]);
    const p = buildPools([
      { id: 'p', kind: 'pool', poly: square, rim: 0.2, depth: 1.4, color: '#2a9fd6', robot: 'binary_sensor.r' },
      { id: 'q', kind: 'pond', poly: pond, rim: 0, depth: 0.8, robot: 'binary_sensor.s' },
      { id: 'n', kind: 'pool', poly: square, rim: 0 },
    ]);
    expect(p.items).toHaveLength(3);
    expect(p.group.children).toHaveLength(3);
    const R = p.items[0].robot;
    const x0 = R.g.position.x;
    p.tick(0.5, 1);
    expect(R.g.position.x).toBe(x0); // parked
    p.setRobots({ p: true, q: true });
    for (let i = 0; i < 20; i++) p.tick(0.1, 1 + i * 0.1);
    expect(R.g.position.x).not.toBe(x0);
    expect(R.g.position.y).toBeCloseTo(0.2 - 1.4);
    expect(p.items[1].robot.g.position.y).toBeLessThan(0);
    expect(p.items[2].robot).toBe(null);
    p.setRobots(null);
    expect(R.on).toBe(false);
  });
});

describe('pools dug in the terrain', () => {
  it('flattens a rim and cuts the ground over the pool', () => {
    const t = syntheticTerrain([0, 0], 40, 1);
    const sd = { levels: [{ rooms: [{ poly: rectFromCorners([-12, -12], [-8, -8]) }] }], site: {} };
    const pool = { id: 'p', pts: rectFromCorners([2, 2], [6, 5]), frame: 'plan' };
    const plain = buildTerrain(t, sd, { base: 0 });
    const dug = buildTerrain(t, sd, { base: 0, pools: [pool, { id: 'bad', pts: [] }] });
    expect(dug.digs).toHaveLength(1);
    const rim = dug.digs[0].rim;
    // flat over the pool and its band, untouched far away
    expect(dug.heightAt(2.2, 2.2)).toBeCloseTo(rim);
    expect(dug.heightAt(6.4, 5.3)).toBeCloseTo(rim);
    expect(dug.heightAt(-15, -15)).toBeCloseTo(plain.heightAt(-15, -15));
    expect(dug.ground.geometry.index.count).toBeLessThan(plain.ground.geometry.index.count);
    // stored in the grid frame: converted with the registration
    const g = buildTerrain(t, sd, { base: 0, rot: 0, dx: 1, dz: 0, pools: [{ ...pool, frame: undefined }] });
    expect(g.digs[0].poly[0][0]).toBeCloseTo(3);
  });
});

describe('islands of a pond', () => {
  const isl = { shape: 'rect', pts: rectFromCorners([3, 3], [4, 4]), frame: 'plan' };

  it('keeps the usable islands only', () => {
    expect(islandsOf({ islands: [isl, { pts: [] }, null] })).toEqual([isl]);
    expect(islandsOf({})).toEqual([]);
    expect(islandsOf(null)).toEqual([]);
  });

  it('keeps the ground of an island above the water', () => {
    const t = syntheticTerrain([0, 0], 40, 1);
    const sd = { levels: [{ rooms: [{ poly: rectFromCorners([-12, -12], [-8, -8]) }] }], site: {} };
    const pond = { id: 'p', kind: 'pond', pts: rectFromCorners([1, 1], [7, 6]), frame: 'plan', islands: [isl] };
    const dug = buildTerrain(t, sd, { base: 0, pools: [pond] });
    const without = buildTerrain(t, sd, { base: 0, pools: [{ ...pond, islands: [] }] });
    const rim = dug.digs[0].rim;
    expect(dug.digs[0].islands).toHaveLength(1);
    expect(dug.heightAt(3.5, 3.5)).toBeGreaterThan(rim + 0.1);
    expect(dug.heightAt(3.02, 3.5)).toBeCloseTo(rim + 0.1, 1);
    expect(dug.heightAt(2, 2)).toBeCloseTo(rim);
    expect(dug.ground.geometry.index.count).toBeGreaterThan(without.ground.geometry.index.count);
  });

  it('draws the banks, a pebble ring and, without terrain, the ground of the island', () => {
    const p = buildPools([
      { id: 'q', kind: 'pond', poly: rectFromCorners([0, 0], [8, 6]), islands: [isl.pts], rim: 0, depth: 0.8, flat: true },
    ]);
    const g = p.items[0].g;
    const plain = buildPools([{ id: 'q', kind: 'pond', poly: rectFromCorners([0, 0], [8, 6]), rim: 0, depth: 0.8 }]);
    expect(g.children.length).toBe(plain.items[0].g.children.length + 3);
    expect(p.items[0].islands).toHaveLength(1);
  });
});

describe('pools as rooms', () => {
  const items = [
    {
      id: 'a',
      pond: false,
      poly: [
        [0, 0],
        [2, 0],
        [2, 2],
      ],
      rim: 0.1,
    },
    {
      id: 'b',
      pond: true,
      poly: [
        [5, 5],
        [6, 5],
        [6, 6],
      ],
      rim: 0,
    },
  ];
  it('gives each pool a room on the ground level', () => {
    const rooms = poolRoomsOf(items, [{ id: 'a', name: 'Piscine nord' }], 'L0', (k) => `default ${k}`);
    expect(rooms.map((r) => r.id)).toEqual([`${POOL_ROOM}a`, `${POOL_ROOM}b`]);
    expect(rooms.map((r) => r.name)).toEqual(['Piscine nord', 'default pond']);
    expect(rooms[0]).toMatchObject({ level: 'L0', pool: 'a', rim: 0.1, poly: items[0].poly });
  });
  it('frames a room of the plan at the height of its level, a pool at its rim', () => {
    // `floor` of a room of the plan is the colour of its floor: taken for a height, it sent the camera nowhere
    const room = { id: 'r1', floor: '#b99a6b', poly: [[0, 0], [4, 0], [4, 3], [0, 3]] }; // prettier-ignore
    expect(roomFocus(room, 2.8)).toEqual({ target: [2, 3.3, 1.5], span: 6 });
    const [pool] = poolRoomsOf(items, [], 'L0', (k) => k);
    const { target, span } = roomFocus(pool, 0);
    expect(target[1]).toBeCloseTo(0.6); // rim at 0.1
    expect([...target, span].every(Number.isFinite)).toBe(true);
  });
  it('copes with no drawn pools', () => {
    expect(poolRoomsOf([], undefined, 'L0', () => '')).toEqual([]);
    expect(poolRoomsOf([items[0]], undefined, 'L0', (k) => k)[0].name).toBe('pool');
  });
  it('names the room of a spa after its own kind', () => {
    const rooms = poolRoomsOf(items, [{ id: 'a', kind: 'spa' }], 'L0', (k) => k);
    expect(rooms[0].name).toBe('spa');
    expect(rooms[1].name).toBe('pond'); // no kind stored: the one the 3D item says
  });
});

describe('a spa, sized by hand', () => {
  it('is a basin of its own, drawn as a rectangle and standing on the ground', () => {
    expect(POOL_KINDS.spa).toBeTruthy();
    expect(newPool('spa', 's1')).toMatchObject({
      id: 's1',
      kind: 'spa',
      shape: 'rect',
      depth: POOL_KINDS.spa.depth,
      up: POOL_KINDS.spa.up,
    });
    expect(POOL_KINDS.spa.up).toBeCloseTo(POOL_KINDS.spa.depth); // its whole height is out of the ground
    expect(newPool('pool', 'p1').up).toBe(0); // a pool stays dug in
  });

  it('wears its own colour outside, the water keeping the one of the basin', () => {
    expect(shellOf({ shell: '#123456' })).toBe('#123456');
    expect(shellOf({})).toBe(SHELL_COLOR); // a basin saved before this field takes the usual cabinet colour
    expect(shellOf({ shell: 'taupe' })).toBe(SHELL_COLOR);
    expect(shellOf(null)).toBe(SHELL_COLOR);
    expect(newPool('spa', 's1').shell).toBe(SHELL_COLOR);
    // the shell and the coping over it are that colour, the liner and the water are not
    const b = buildPools([{ id: 's', kind: 'spa', poly: square, rim: 0.2, depth: 0.9, up: 0.9, color: '#2a9fd6', shell: '#804020' }]);
    const colors = b.group.children[0].children.map((m) => m.material && m.material.color && m.material.color.getHexString());
    expect(colors.filter((c) => c === '804020')).toHaveLength(2);
  });

  it('reads how high a basin stands over the ground, within bounds', () => {
    expect(standsUp({ up: 0.6 })).toBeCloseTo(0.6);
    expect(standsUp({})).toBe(0); // a basin saved before this field is dug in, as it was
    expect(standsUp(null)).toBe(0);
    expect(standsUp({ up: -2 })).toBe(0);
    expect(standsUp({ up: 99 })).toBe(MAX_UP);
    expect(standsUp({ up: 'haut' })).toBe(0);
  });

  it('reads the length and the width of a rectangular outline', () => {
    const sz = rectSize(rectFromCorners([0, 0], [4, 2]));
    expect(sz.l).toBeCloseTo(4);
    expect(sz.w).toBeCloseTo(2);
    expect(rectSize([[0, 0], [1, 0], [1, 1]])).toBeNull(); // prettier-ignore
    expect(rectSize(null)).toBeNull();
  });

  it('resizes it around its middle, keeping the order of its sides', () => {
    const r = rectFromCorners([1, 1], [5, 3]); // middle (3, 2)
    const bigger = resizeRect(r, 6, 3);
    const sz = rectSize(bigger);
    expect(sz.l).toBeCloseTo(6);
    expect(sz.w).toBeCloseTo(3);
    expect(centroidOf(bigger)[0]).toBeCloseTo(3);
    expect(centroidOf(bigger)[1]).toBeCloseTo(2);
    expect(bigger).toHaveLength(4);
    // the first side still runs the same way, so a lamp keeps the side it was put on
    const was = sideFrame(r, 0);
    const now = sideFrame(bigger, 0);
    expect(now.ux).toBeCloseTo(was.ux);
    expect(now.uz).toBeCloseTo(was.uz);
  });

  it('stands on the ground: the water is raised and the shell is built, a pool keeps its dug rim', () => {
    const dug = buildPools([{ id: 'p', kind: 'pool', poly: square, rim: 0.2, depth: 1.4 }]);
    const stand = buildPools([{ id: 's', kind: 'spa', poly: square, rim: 0.2, depth: 0.9, up: 0.9 }]);
    expect(dug.items[0].rim).toBeCloseTo(0.2); // dug in: the water is at the level of the cut ground
    expect(stand.items[0].rim).toBeCloseTo(1.1); // standing: raised by its height over the ground
    // the shell is one mesh more than the same basin dug in, and it rises right under the coping: no gap, and
    // nothing hanging in the air around it
    const meshes = (b) => b.group.children[0].children.length;
    expect(meshes(stand)).toBe(meshes(buildPools([{ id: 's', kind: 'spa', poly: square, rim: 0.2, depth: 0.9, up: 0 }])) + 1);
    const shell = stand.group.children[0].children[2].geometry.attributes.position.array;
    const ys = [...shell].filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeCloseTo(1.115); // the top of the coping
    expect(Math.min(...ys)).toBeCloseTo(0.05); // sunk under the ground, which is cut at 0.2
    const xs = [...shell].filter((_, i) => i % 3 === 0);
    expect(Math.max(...xs)).toBeCloseTo(4.32); // as wide as the coping, which rests on it
  });

  it('never shrinks below the shortest side', () => {
    const sz = rectSize(resizeRect(rectFromCorners([0, 0], [4, 2]), 0, -3));
    expect(sz.l).toBeCloseTo(MIN_SIDE);
    expect(sz.w).toBeCloseTo(MIN_SIDE);
  });
});

describe('entities of a pool', () => {
  it('runs the robot on an on-like state or a reading above zero', () => {
    expect(robotRunning({ state: 'on' })).toBe(true);
    expect(robotRunning({ state: 'cleaning' })).toBe(true);
    expect(robotRunning({ state: 'off' })).toBe(false);
    expect(robotRunning({ state: '12.5' })).toBe(true); // the power its plug draws
    expect(robotRunning({ state: '0' })).toBe(false);
    expect(robotRunning({ state: 'unavailable' })).toBe(false);
    expect(robotRunning(null)).toBe(false);
  });

  it('keeps only the lamps linked to an entity', () => {
    const lamp = newLamp('l1', 2);
    expect(lamp).toMatchObject({ id: 'l1', side: 2, t: 0.5, entity: '' });
    expect(lampsOf({ lights: [{ ...lamp, entity: 'light.a' }, lamp, null] })).toHaveLength(1);
    expect(lampsOf({})).toEqual([]);
    expect(lampsOf(null)).toEqual([]);
  });

  it('mixes the colours of the lamps that are on', () => {
    const lamps = [
      { id: 'a', entity: 'light.a', color: '#ff0000' },
      { id: 'b', entity: 'switch.b', color: '#0000ff' },
      { id: 'c', entity: 'light.c', color: '#00ff00' },
    ];
    const states = {
      'light.a': { on: true, color: '#ff0000', brightness: 1 },
      'switch.b': { on: true, brightness: 0.5 }, // a plug: it keeps the colour chosen in the editor
      'light.c': { on: false },
    };
    const lit = poolLight(lamps, (id) => states[id]);
    expect(lit.on).toBe(true);
    expect(lit.color).toBe('#800080'); // red and blue, half each
    expect(lit.level).toBeCloseTo(0.75);
    expect(lit.lamps.b).toMatchObject({ on: true, color: '#0000ff' });
    expect(lit.lamps.c.on).toBe(false);
    const off = poolLight(lamps, () => ({ on: false }));
    expect(off).toMatchObject({ on: false, level: 0 });
    expect(poolLight([], () => null).on).toBe(false);
  });

  it('reads the cover from a position, a state, or nothing at all', () => {
    const cov = { ...newCover(1), entity: 'cover.volet' };
    expect(newCover()).toMatchObject({ side: 0, roller: 'deck', invert: false });
    expect(coverClosed(cov, { state: 'open', attributes: { current_position: 100 } })).toEqual({ closed: 0, moving: false });
    expect(coverClosed(cov, { state: 'closed', attributes: { current_position: 0 } })).toEqual({ closed: 1, moving: false });
    expect(coverClosed(cov, { state: 'open', attributes: { current_position: 30 } }).closed).toBeCloseTo(0.7);
    expect(coverClosed(cov, { state: 'closing', attributes: {} })).toEqual({ closed: 1, moving: true });
    expect(coverClosed(cov, { state: 'closed', attributes: {} }).closed).toBe(1);
    // a plug or a contact: on is taken as closed, `invert` turns it around
    const sw = { ...cov, entity: 'switch.volet' };
    expect(coverClosed(sw, { state: 'on' }).closed).toBe(1);
    expect(coverClosed({ ...sw, invert: true }, { state: 'on' }).closed).toBe(0);
    expect(coverClosed(sw, { state: 'unavailable' })).toBe(null);
    expect(coverClosed({ ...cov, entity: '' }, { state: 'on' })).toBe(null);
    expect(coverClosed(cov, null)).toBe(null);
  });

  it('draws the cover the camera of pool_cover sees, and only that one', () => {
    expect(SHEET_KINDS).toEqual(['bubble', 'winter']);
    expect(newSheet()).toMatchObject({ kind: 'bubble', invert: false });
    expect(newSheet('winter').color).not.toBe(newSheet().color);
    // the binary sensor of pool_cover and its cover_type attribute
    const roller = { ...newCover(), entity: 'binary_sensor.pool_cover_deployed' };
    const bubble = { ...newSheet(), entity: 'binary_sensor.pool_cover_deployed' };
    const seen = (kind) => ({ state: 'on', attributes: { cover_type: kind } });
    expect(coverClosed(roller, seen('shutter'), 'shutter').closed).toBe(1);
    expect(coverClosed(bubble, seen('shutter'), 'bubble').closed).toBe(0);
    expect(coverClosed(roller, seen('bubble'), 'shutter').closed).toBe(0);
    expect(coverClosed(bubble, seen('bubble'), 'bubble').closed).toBe(1);
    // an unnamed cover stands for the roller cover
    expect(coverClosed(roller, seen(null), 'shutter').closed).toBe(1);
    expect(coverClosed(bubble, seen('other'), 'bubble').closed).toBe(0);
    // open pool: nothing over the water, whatever the kind
    expect(coverClosed(bubble, { state: 'off', attributes: { cover_type: null } }, 'bubble').closed).toBe(0);
    expect(coverClosed(roller, { state: 'unknown', attributes: {} }, 'shutter')).toBe(null);
    // the Cover type sensor: the kind on the water, unknown (empty) while the pool is open
    const kindSensor = { ...newSheet(), entity: 'sensor.pool_cover_type' };
    expect(coverClosed(kindSensor, { state: 'bubble' }, 'bubble')).toEqual({ closed: 1, moving: false });
    expect(coverClosed(kindSensor, { state: 'shutter' }, 'bubble').closed).toBe(0);
    expect(coverClosed(kindSensor, { state: 'unknown' }, 'bubble').closed).toBe(0);
    expect(coverClosed({ ...kindSensor, invert: true }, { state: 'unknown' }, 'bubble').closed).toBe(1);
    expect(coverClosed(kindSensor, { state: 'unavailable' }, 'bubble')).toBe(null);
    // an entity that says nothing of the kind is taken as it is
    expect(coverKindMatches('bubble', undefined)).toBe(true);
    expect(coverClosed({ ...bubble, entity: 'switch.bache' }, { state: 'on' }, 'bubble').closed).toBe(1);
  });
});

describe('frame of a side of an outline', () => {
  it('runs along the side, with its normal toward the water', () => {
    const f = sideFrame(square, 0); // [0, 0] -> [4, 0], the water on the +z side
    expect(f).toMatchObject({ x: 0, z: 0, len: 4 });
    expect(f.ux).toBe(1);
    expect(f.uz).toBe(0);
    expect(f.nx).toBeCloseTo(0);
    expect(f.nz).toBe(1);
    const back = sideFrame([...square].reverse(), 0); // drawn the other way round: the normal still looks inward
    expect(back.z + back.nz).toBeLessThan(back.z);
    expect(sideFrame(square, 5).x).toBe(sideFrame(square, 1).x); // the index runs around the outline
    expect(sideFrame([[1, 1], [1, 1], [3, 1]], 0).len).toBe(1); // prettier-ignore
  });

  it('takes the side nearest to a click', () => {
    expect(nearestSide(square, 2, -1)).toBe(0); // in front of [0, 0] -> [4, 0]
    expect(nearestSide(square, 5, 1.5)).toBe(1);
    expect(nearestSide(square, 2, 4)).toBe(2);
    expect(nearestSide(square, -1, 1.5)).toBe(3);
    expect(nearestSide([], 0, 0)).toBe(0);
  });

  it('measures the outline in that frame and places a point on the wall', () => {
    const f = sideFrame(square, 0);
    expect(sideExtent(square, f)).toEqual({ u0: 0, u1: 4, v0: 0, v1: 3 });
    const [x, z] = sidePoint(square, 0, 0.25, 0.1);
    expect(x).toBeCloseTo(1);
    expect(z).toBeCloseTo(0.1);
    expect(sidePoint(square, 0, 5)[0]).toBe(4); // t is kept between 0 and 1
  });
});

describe('lamps and cover of a pool in 3D', () => {
  const lamps = [
    { id: 'a', entity: 'light.a', color: '#49e0ff', side: 0, t: 0.5, depth: 0.5 },
    { id: 'b', entity: 'switch.b', color: '#ff8800', side: 2, t: 0.2, depth: 0.5 },
  ];
  const make = (over = {}) =>
    buildPools([{ id: 'p', kind: 'pool', poly: square, rim: 0.2, depth: 1.4, color: '#2a9fd6', lights: lamps, ...over }]);

  it('sinks a projector in the wall of its side and tints the water', () => {
    const p = make();
    const it = p.items[0];
    expect(it.lamps).toHaveLength(2);
    expect(it.lamps[0].group.position.y).toBeCloseTo(0.2 - 0.5);
    expect(it.lamps[0].group.position.x).toBeCloseTo(2);
    p.setLights({ p: { on: true, color: '#ff0000', level: 1, lamps: { a: { on: true, color: '#ff0000', level: 1 } } } }, 1);
    expect(it.lit).toBe(true);
    expect(it.wm.emissive.r).toBeGreaterThan(0);
    expect(it.wm.emissive.b).toBe(0);
    expect(it.linerMat.emissive.r).toBeGreaterThan(0);
    expect(it.lamps[0].haloMat.visible).toBe(true);
    expect(it.lamps[1].haloMat.visible).toBe(false);
    p.tick(0.1, 1); // the glow breathes
    expect(it.wm.emissiveIntensity).toBeGreaterThan(0.8);
    expect(p.lampMeshes().map((l) => l.lamp)).toEqual(['a', 'b']); // what a click can take hold of
    expect(p.lampMeshes()[0].mesh).toBe(it.lamps[0].pick);
    p.setLights(null);
    expect(it.lit).toBe(false);
    expect(it.wm.emissive.r).toBe(0);
    expect(it.lamps[0].haloMat.opacity).toBe(0);
  });

  it('unrolls the cover over the water and offers its sheet to a click', () => {
    const p = make({ cover: { entity: 'cover.v', side: 0, color: '#dfe4e8', roller: 'deck' } });
    const C = p.items[0].cover;
    expect(C.reach).toBeCloseTo(3); // the pool is 4 by 3, the cover comes from the 4 m side
    expect(C.deck.visible).toBe(false);
    expect(p.coverMeshes()).toEqual([{ pool: 'p', mesh: C.roller }]); // rolled up: only the roller answers a click
    p.setCovers({ p: { closed: 1, moving: true } });
    for (let i = 0; i < 12; i++) p.tick(1, i); // 0.3 m/s over 3 m
    expect(C.cur).toBeCloseTo(1);
    expect(C.deck.scale.z).toBeCloseTo(3);
    expect(C.spin.rotation.y).not.toBe(0); // the roller turned with it
    expect(p.coverMeshes()).toEqual([
      { pool: 'p', mesh: C.roller },
      { pool: 'p', mesh: C.deck },
    ]);
    expect(C.deck.userData.pool).toBe('p');
    expect(C.roller.userData.pool).toBe('p');
    // a cover already closed when the world is built shows closed at once
    const snap = buildPools([{ id: 'p', kind: 'pool', poly: square, rim: 0, depth: 1.4, cover: { entity: 'cover.v', roller: 'water' } }]);
    snap.setCovers({ p: { closed: 1 } }, true);
    expect(snap.items[0].cover.cur).toBe(1);
    expect(snap.items[0].cover.deck.visible).toBe(true);
    // a cover not linked yet is drawn all the same (it is placed and tried in the editor before being linked)
    expect(buildPools([{ id: 'p', kind: 'pool', poly: square, rim: 0, depth: 1, cover: { entity: '' } }]).items[0].cover).not.toBe(null);
    expect(buildPools([{ id: 'p', kind: 'pool', poly: square, rim: 0, depth: 1 }]).items[0].cover).toBe(null);
    expect(p.coverAt('p')).toBeCloseTo(1); // what the editor watches while it runs a cycle
    expect(p.coverAt('nope')).toBe(null);
  });

  it('lays the bubble sheet over the water and takes it off', () => {
    const p = make({ sheet: { entity: 'binary_sensor.c', kind: 'bubble', color: '#2f6fc9' } });
    const S = p.items[0].sheet;
    expect(S.mesh.visible).toBe(false);
    expect(p.sheetAt('p')).toBe(0);
    p.setCovers({ p: { sheet: { closed: 1 } } }); // no roller cover: only the sheet moves
    p.tick(0.5, 0);
    expect(S.cur).toBeCloseTo(0.5);
    p.tick(1, 1);
    expect(S.cur).toBe(1);
    expect(S.mesh.visible).toBe(true);
    expect(S.mat.opacity).toBeGreaterThan(0.9);
    p.setCovers({ p: { sheet: { closed: 0 } } }, true);
    expect(S.cur).toBe(0);
    expect(S.mesh.visible).toBe(false);
    expect(p.sheetAt('nope')).toBe(null);
    // a winter sheet, and a pond that never gets one
    const winter = buildPools([{ id: 'w', kind: 'pool', poly: square, rim: 0, depth: 1, sheet: { kind: 'winter' } }]);
    expect(winter.items[0].sheet.mat.roughness).toBeGreaterThan(0.5);
    const pond = buildPools([{ id: 'q', kind: 'pond', poly: square, rim: 0, depth: 1, sheet: { kind: 'bubble' } }]);
    expect(pond.items[0].sheet).toBe(null);
    // roller and sheet together: each one follows its own reading
    const both = make({ cover: { entity: 'x', side: 0 }, sheet: { entity: 'x', kind: 'bubble' } });
    both.setCovers({ p: { closed: 0, sheet: { closed: 1 } } }, true);
    expect(both.items[0].cover.cur).toBe(0);
    expect(both.items[0].sheet.cur).toBe(1);
  });
});

describe('where the editor opens', () => {
  const pools = [{ id: 'p1' }, null, { id: 'p2' }];
  it('goes to what is zoomed on', () => {
    expect(editTarget(null, pools)).toBeNull(); // nothing selected: the editor as it was left
    expect(editTarget('', pools)).toBeNull();
    expect(editTarget('room-3', pools)).toEqual({ section: 'entities' }); // the layer of the room
    // a pool or a pond is a room like another: its layer of entities, and its settings ready in their section
    expect(editTarget(`${POOL_ROOM}p2`, pools)).toEqual({ section: 'entities', pool: 'p2' });
    // the pool the plan draws, or one deleted meanwhile, has no settings to unfold
    expect(editTarget(`${POOL_ROOM}gone`, pools)).toEqual({ section: 'entities' });
    expect(editTarget(`${POOL_ROOM}p1`, undefined)).toEqual({ section: 'entities' });
    expect(editTarget(POOL_ROOM, pools)).toEqual({ section: 'entities' });
  });
});

describe('waterfalls of a basin', () => {
  it('starts one in the middle of a side, and keeps every value in its bounds', () => {
    expect(newFall('f1', 2)).toEqual({ id: 'f1', side: 2, t: 0.5, length: 0.6, height: 0.5, color: FALL_COLOR, entity: '' });
    expect(normalizeFall({ id: 'f', side: -3.4, t: 7, length: 99, height: -2, color: 'blue', entity: 'switch.pump' })).toEqual({
      id: 'f',
      side: 0,
      t: 1,
      length: 8,
      height: 0.1,
      color: FALL_COLOR,
      entity: 'switch.pump',
    });
    expect(normalizeFall({}).color).toBe(FALL_COLOR);
    expect(normalizeFall({ color: '#AABBCC' }).color).toBe('#AABBCC');
  });

  it('reads several of them off a basin, and drops what is not one', () => {
    expect(fallsOf(null)).toEqual([]);
    expect(fallsOf({ falls: 'no' })).toEqual([]);
    const two = fallsOf({ falls: [newFall('a'), null, { id: 'b', side: 1, height: 1.2 }] });
    expect(two.map((f) => f.id)).toEqual(['a', 'b']);
    expect(two[1].height).toBe(1.2);
  });

  it('pours all the time without an entity, and with the pump otherwise', () => {
    expect(fallRunning(newFall('a'), null)).toBe(true);
    const pump = { ...newFall('a'), entity: 'switch.pump' };
    expect(fallRunning(pump, { state: 'on' })).toBe(true);
    expect(fallRunning(pump, { state: 'off' })).toBe(false);
    expect(fallRunning(pump, null)).toBe(false);
    expect(fallRunning(null, { state: 'on' })).toBe(true);
  });

  it('draws the sheet from its lip down into the water, and runs it', () => {
    const p = buildPools([
      {
        id: 'p',
        kind: 'pool',
        poly: square,
        rim: 0.2,
        depth: 1.4,
        falls: [newFall('f1', 0), { id: 'f2', side: 1, length: 1.2, height: 1, color: '#88ccff' }],
      },
    ]);
    const falls = p.items[0].falls;
    expect(falls).toHaveLength(2);
    const [first, second] = falls;
    expect(second.sheet.material.color.getHexString()).toBe('88ccff');
    // the sheet hangs between the lip and the surface of the water
    const box = second.sheet.geometry.boundingBox || (second.sheet.geometry.computeBoundingBox(), second.sheet.geometry.boundingBox);
    expect(box.max.x - box.min.x).toBeCloseTo(1.2, 3);
    expect(second.sheet.position.y + box.max.y).toBeCloseTo(1 - 0.035, 3);
    expect(second.sheet.position.y + box.min.y).toBeCloseTo(-0.12, 3);
    // the foam lies on the water
    expect(second.foam.position.y).toBeCloseTo(-0.11, 3);

    // it pours, then the pump stops
    p.tick(0.1, 2);
    const moved = first.sheet.material.map;
    expect(moved === null || moved.offset.y <= 0).toBe(true);
    p.setFalls({ p: { f1: false } });
    expect(first.sheet.visible).toBe(false);
    expect(first.foam.visible).toBe(false);
    expect(second.sheet.visible).toBe(true); // not named: it keeps pouring
    p.setFalls(null);
    expect(first.sheet.visible).toBe(true);
  });
});

describe('aerators of a basin', () => {
  it('starts one unplaced, and keeps every value in its bounds', () => {
    expect(newAerator('a1')).toEqual({ id: 'a1', entity: '', at: null, size: 0.6 });
    expect(normalizeAerator({ id: 'a', entity: 'switch.air', at: [1, 2], size: 99 })).toEqual({
      id: 'a',
      entity: 'switch.air',
      at: [1, 2],
      size: AERATOR_SIZE[1],
    });
    expect(normalizeAerator({ size: 0 }).size).toBe(AERATOR_SIZE[0]);
    expect(normalizeAerator({ size: 'wide' }).size).toBe(0.6);
    // a point that is not one: not placed
    for (const at of [undefined, 'here', [1], [1, 'z'], [1, 2, 3], [NaN, 0]]) expect(normalizeAerator({ at }).at).toBeNull();
    expect(normalizeAerator(null)).toEqual({ id: '', entity: '', at: null, size: 0.6 });
  });

  it('reads several of them off a basin, and drops what is not one', () => {
    expect(aeratorsOf(null)).toEqual([]);
    expect(aeratorsOf({ aerators: 'no' })).toEqual([]);
    const two = aeratorsOf({ aerators: [newAerator('a'), null, { id: 'b', at: [3, 1] }] });
    expect(two.map((a) => a.id)).toEqual(['a', 'b']);
    expect(two[1].at).toEqual([3, 1]);
  });

  it('bubbles while its entity is on, and is switched only by what can be', () => {
    const air = { ...newAerator('a'), entity: 'switch.air' };
    expect(aeratorRunning(air, { state: 'on' })).toBe(true);
    expect(aeratorRunning(air, { state: 'off' })).toBe(false);
    expect(aeratorRunning(air, null)).toBe(false);
    expect(aeratorRunning({ ...air, entity: 'sensor.air_power' }, { state: '4.2' })).toBe(true); // the power of its plug
    expect(aeratorRunning(newAerator('a'), { state: 'on' })).toBe(false); // linked to nothing: at rest
    expect(aeratorRunning(null, { state: 'on' })).toBe(false);
    expect(aeratorSwitched(air)).toBe(true);
    expect(aeratorSwitched({ entity: 'input_boolean.air' })).toBe(true);
    expect(aeratorSwitched({ entity: 'binary_sensor.air' })).toBe(false);
    expect(aeratorSwitched({ entity: 'sensor.air_power' })).toBe(false);
    expect(aeratorSwitched(newAerator('a'))).toBe(false);
    expect(aeratorSwitched(null)).toBe(false);
    expect(AERATOR_DOMAINS).toContain('switch');
  });

  const pond = (aerators, more = {}) =>
    buildPools([
      { id: 'p', kind: 'pond', poly: rectFromCorners([0, 0], [8, 6]), rim: 0.5, depth: 0.9, color: '#3d6b4a', aerators, ...more },
    ]);

  it('lays the air stone on the bottom, under the zone that takes the clicks', () => {
    const p = pond([
      { id: 'a1', entity: 'switch.air', at: [4, 3], size: 0.8 },
      { id: 'a2', entity: '', at: null, size: 0.6 }, // not placed yet
      { id: 'a3', entity: '', at: [20, 20], size: 0.6 }, // out of the water
    ]);
    const it0 = p.items[0];
    expect(it0.aerators.map((a) => a.cfg.id)).toEqual(['a1']);
    const a = it0.aerators[0];
    expect(a.group.position.toArray()).toEqual([4, it0.surface, 3]);
    expect(a.stone.position.y).toBeLessThan(-0.5); // down on the bottom of the pond
    expect(a.stone.position.y).toBeGreaterThan(-0.95);
    expect(p.aeratorMeshes()).toEqual([{ pool: 'p', aerator: 'a1', mesh: a.pick }]);
    // the zone is at least wide enough to be aimed at, and stays marked on the water at rest
    a.pick.geometry.computeBoundingSphere();
    expect(a.pick.geometry.boundingSphere.radius).toBeGreaterThanOrEqual(0.4);
    expect(a.mark.visible).toBe(true);
    expect(a.bubbles.visible).toBe(false);
    expect(a.foam.visible).toBe(false);
    // on an island there is no water either
    const island = rectFromCorners([3, 2], [5, 4]);
    expect(pond([{ id: 'a1', at: [4, 3], size: 0.6 }], { islands: [island] }).items[0].aerators).toEqual([]);
  });

  it('bubbles when it is switched on, and comes to rest when it is switched off', () => {
    const p = pond([{ id: 'a1', entity: 'switch.air', at: [4, 3], size: 0.8 }]);
    const a = p.items[0].aerators[0];
    p.tick(0.1, 1);
    expect(a.level).toBe(0);
    p.setAerators({ p: { a1: true } });
    for (let i = 0; i < 5; i++) p.tick(0.1, 1 + i * 0.1);
    expect(a.level).toBeCloseTo(0.5); // it starts over a second
    expect(a.bubbles.visible).toBe(true);
    expect(a.foam.visible).toBe(true);
    for (let i = 0; i < 10; i++) p.tick(0.1, 2 + i * 0.1);
    expect(a.level).toBe(1);
    expect(a.foam.material.opacity).toBeGreaterThan(0.3);
    expect(a.ripples.every((r) => r.visible && r.material.opacity >= 0 && r.scale.x > 0)).toBe(true);
    // the bubbles are on their way up, between the stone and the surface, within the zone
    const m = new THREE.Matrix4();
    const at = new THREE.Vector3();
    for (let i = 0; i < a.bubbles.count; i++) {
      a.bubbles.getMatrixAt(i, m);
      at.setFromMatrixPosition(m);
      expect(at.y).toBeLessThanOrEqual(0);
      expect(at.y).toBeGreaterThanOrEqual(-a.rise);
      expect(Math.hypot(at.x, at.z)).toBeLessThan(0.4 + 0.02);
    }
    // and they move
    a.bubbles.getMatrixAt(0, m);
    const before = at.setFromMatrixPosition(m).y;
    p.tick(0.1, 3.1);
    a.bubbles.getMatrixAt(0, m);
    expect(at.setFromMatrixPosition(m).y).not.toBe(before);
    // switched off (not named any more): it rests again
    p.setAerators({ p: {} });
    for (let i = 0; i < 12; i++) p.tick(0.1, 4 + i * 0.1);
    expect(a.level).toBe(0);
    expect(a.bubbles.visible).toBe(false);
    expect(a.mark.visible).toBe(true);
    p.setAerators(null);
    expect(a.on).toBe(false);
  });

  it('tells the level of the water under a point, for what floats on it', () => {
    const island = rectFromCorners([3, 2], [5, 4]);
    const p = buildPools([
      { id: 'pond', kind: 'pond', poly: rectFromCorners([0, 0], [8, 6]), rim: 0.5, depth: 0.9, islands: [island] },
      { id: 'pool', kind: 'pool', poly: rectFromCorners([10, 0], [14, 3]), rim: 1, depth: 1.4 },
    ]);
    expect(p.surfaceAt(1, 1)).toBeCloseTo(0.42); // a pond: 8 cm under its rim
    expect(p.surfaceAt(12, 1)).toBeCloseTo(0.88); // a pool: 12 cm
    expect(p.surfaceAt(4, 3)).toBeNull(); // on the island
    expect(p.surfaceAt(9, 1)).toBeNull(); // on the ground
  });
});

describe('ice on a basin', () => {
  const KOI = {
    length: { default: 0.5, min: 0.2, max: 0.9 },
    body: { width: 0.2, height: 0.22, tail: 0.2 },
    swim: { speed: 0.2, depth: 'middle' },
    varieties: [{ id: 'kohaku', base: '#ffffff' }],
  };
  const build = () =>
    buildPools([
      {
        id: 'pond',
        kind: 'pond',
        poly: rectFromCorners([0, 0], [8, 6]),
        rim: 0.5,
        depth: 0.9,
        color: '#3d6b4a',
        falls: [newFall('f1', 0)],
        aerators: [{ id: 'a1', entity: 'switch.air', at: [4, 3], size: 0.8 }],
        fishList: pondFish([{ id: 'g', species: 'koi', variety: 'kohaku', count: 3 }], { koi: KOI }),
      },
      { id: 'spa', kind: 'spa', poly: square, rim: 0.2, depth: 0.9, up: 0.9 },
    ]);

  it('says which basins freeze', () => {
    expect(freezes({ kind: 'pond' })).toBe(true);
    expect(freezes({ kind: 'pool' })).toBe(true);
    expect(freezes({ kind: 'spa' })).toBe(false); // kept warm
    expect(freezes(null)).toBe(false);
  });

  it('closes over the water as the frost lasts, never over a spa', () => {
    const p = build();
    const [pond, spa] = p.items;
    expect(spa.ice).toBeNull();
    expect(pond.ice.mesh.visible).toBe(false);
    pond.ice.mesh.geometry.computeBoundingBox();
    expect(pond.ice.mesh.geometry.boundingBox.min.y).toBeCloseTo(pond.surface + 0.012); // just over the water
    p.setIce(1, true); // already frozen when the view is built: at once
    expect(pond.ice.cur).toBe(1);
    expect(pond.ice.mesh.visible).toBe(true);
    expect(pond.ice.mat.opacity).toBeCloseTo(0.93);
    expect(p.frozen('pond')).toBe(true);
    expect(p.frozen('spa')).toBe(false);
    expect(p.frozen('nowhere')).toBe(false);
    // a thin ice first: nothing under a quarter, a veil over half, not taken yet
    p.setIce(0.2, true);
    expect(pond.ice.mesh.visible).toBe(false);
    p.setIce(0.5, true);
    expect(pond.ice.mesh.visible).toBe(true);
    expect(pond.ice.mat.opacity).toBeLessThan(0.4);
    expect(p.frozen('pond')).toBe(false);
    p.setIce(FROZEN, true);
    expect(p.frozen('pond')).toBe(true);
    // out of bounds, or nothing: within them
    p.setIce(7, true);
    expect(pond.ice.cur).toBe(1);
    p.setIce(undefined, true);
    expect(pond.ice.cur).toBe(0);
  });

  it('shows and goes over a moment when its level changes at once', () => {
    const p = build();
    const pond = p.items[0];
    p.setIce(1);
    expect(pond.ice.cur).toBe(0);
    p.tick(1, 1);
    expect(pond.ice.cur).toBeCloseTo(0.5);
    for (let i = 0; i < 3; i++) p.tick(1, 2 + i);
    expect(pond.ice.cur).toBe(1);
    p.setIce(0);
    for (let i = 0; i < 3; i++) p.tick(1, 6 + i);
    expect(pond.ice.cur).toBe(0);
    expect(pond.ice.mesh.visible).toBe(false);
  });

  it('stills what moves on the water: the ripples, the waterfall and the fish', () => {
    const p = build();
    const pond = p.items[0];
    const fall = pond.falls[0];
    const fish = pond.fish.fish;
    const where = () => fish.map((f) => [f.s.x, f.s.z]);
    const moved = (from) => Math.max(...fish.map((f, i) => Math.hypot(f.s.x - from[i][0], f.s.z - from[i][1])));
    let from = where();
    for (let i = 0; i < 50; i++) p.tick(0.1, i * 0.1, 1);
    const lively = moved(from);
    expect(lively).toBeGreaterThan(0.3);
    expect(fall.foam.visible).toBe(true);

    p.setIce(1, true);
    const bob = pond.water.position.y;
    from = where();
    for (let i = 0; i < 50; i++) p.tick(0.1, 5 + i * 0.1, 1);
    expect(moved(from)).toBeLessThan(lively * MIN_ACTIVITY * 2); // numb under the ice, whatever the season says
    expect(pond.water.position.y).toBe(bob); // the water does not rock any more
    expect(fall.foam.visible).toBe(false); // nothing splashes on the ice
    expect(fall.sheet.visible).toBe(true); // the sheet hangs there, still

    // the thaw: it all moves again
    p.setIce(0, true);
    p.tick(0.1, 11, 1);
    expect(fall.foam.visible).toBe(true);
    expect(pond.water.position.y).not.toBe(bob);
  });

  it('keeps a hole open over an aerator that runs', () => {
    const p = build();
    const a = p.items[0].aerators[0];
    p.setIce(1, true);
    p.tick(0.1, 1);
    expect(a.hole.visible).toBe(false); // at rest: the ice closes over it
    p.setAerators({ pond: { a1: true } });
    for (let i = 0; i < 12; i++) p.tick(0.1, 1 + i * 0.1);
    expect(a.hole.visible).toBe(true);
    expect(a.hole.material.opacity).toBeCloseTo(0.95);
    expect(a.hole.material.color.getHexString()).toBe('3d6b4a'); // the water of the pond shows through
    // no ice: no hole to show
    p.setIce(0, true);
    p.tick(0.1, 3);
    expect(a.hole.visible).toBe(false);
    expect(a.bubbles.visible).toBe(true);
  });
});

describe('a basin linked to a device of the pool_cover integration', () => {
  const reg = (entity_id, device_id, translation_key, platform = 'pool_cover') => ({ entity_id, device_id, translation_key, platform });
  const hass = (states = {}) => ({
    entities: {
      'binary_sensor.piscine_couverture': reg('binary_sensor.piscine_couverture', 'dev1', 'cover_deployed'),
      'sensor.piscine_type': reg('sensor.piscine_type', 'dev1', 'cover_type'),
      'sensor.piscine_score': reg('sensor.piscine_score', 'dev1', 'score'),
      'binary_sensor.spa_cover': reg('binary_sensor.spa_cover', 'dev2', undefined),
      'sensor.spa_kind': reg('sensor.spa_kind', 'dev2', undefined),
      'light.salon': reg('light.salon', 'dev9', undefined, 'hue'),
    },
    devices: { dev1: { name: 'Piscine' }, dev2: { name: 'Caméra spa', name_by_user: 'Spa' }, dev9: { name: 'Salon' } },
    states,
  });

  it('offers the devices of the integration, by name, and nothing when it is not installed', () => {
    expect(detectDevices(hass())).toEqual([
      { id: 'dev1', name: 'Piscine' },
      { id: 'dev2', name: 'Spa' },
    ]);
    expect(detectDevices({ entities: { 'light.a': reg('light.a', 'd', undefined, 'hue') }, devices: {} })).toEqual([]);
    expect(detectDevices({})).toEqual([]);
    expect(detectDevices(null)).toEqual([]);
  });

  it('finds the binary sensor and the Cover type sensor of a device, by their key or else by what they are', () => {
    expect(detectEntitiesOf(hass(), 'dev1')).toEqual({ deployed: 'binary_sensor.piscine_couverture', type: 'sensor.piscine_type' });
    const h = hass({ 'sensor.spa_kind': { state: 'unknown', attributes: { options: ['shutter', 'bubble', 'winter', 'other'] } } });
    expect(detectEntitiesOf(h, 'dev2')).toEqual({ deployed: 'binary_sensor.spa_cover', type: 'sensor.spa_kind' });
    expect(detectEntitiesOf(hass(), 'dev2')).toEqual({ deployed: 'binary_sensor.spa_cover', type: null }); // (options not known)
    expect(detectEntitiesOf(hass(), 'gone')).toEqual({ deployed: null, type: null });
    expect(detectEntitiesOf(hass(), '')).toEqual({ deployed: null, type: null });
  });

  it('reads what the camera sees: a cover on the water or not, and which one', () => {
    const ids = { deployed: 'binary_sensor.c', type: 'sensor.t' };
    const seen = (on, type, attr) =>
      detectedCover({ 'binary_sensor.c': { state: on, attributes: attr ? { cover_type: attr } : {} }, 'sensor.t': { state: type } }, ids);
    expect(seen('on', 'bubble')).toEqual({ on: true, type: 'bubble' });
    expect(seen('off', 'unknown')).toEqual({ on: false, type: null });
    expect(seen('on', 'unknown', 'winter')).toEqual({ on: true, type: 'winter' }); // (the attribute, as the sensor lags)
    expect(seen('on', 'unavailable', 'Shutter')).toEqual({ on: true, type: 'shutter' });
    expect(seen('unavailable', 'bubble')).toBeNull();
    expect(seen('unknown', 'bubble')).toBeNull();
    expect(detectedCover({}, ids)).toBeNull();
    expect(detectedCover({ 'binary_sensor.c': { state: 'on' } }, { deployed: 'binary_sensor.c', type: null })).toEqual({
      on: true,
      type: null,
    });
    expect(detectedCover(null, ids)).toBeNull();
  });

  it('closes the roller for a shutter and lays the sheet for a bubble or winter cover, as that kind', () => {
    const p = { kind: 'pool', detect: 'dev1', cover: { entity: '' }, sheet: { entity: '', kind: 'bubble' } };
    expect(detectCovers(p, { on: true, type: 'shutter' })).toEqual({ cover: { closed: 1, moving: false }, sheet: { closed: 0 } });
    expect(detectCovers(p, { on: true, type: 'other' })).toEqual({ cover: { closed: 1, moving: false }, sheet: { closed: 0 } });
    expect(detectCovers(p, { on: true, type: null })).toEqual({ cover: { closed: 1, moving: false }, sheet: { closed: 0 } });
    expect(detectCovers(p, { on: true, type: 'winter' })).toEqual({
      cover: { closed: 0, moving: false },
      sheet: { closed: 1, kind: 'winter' },
    });
    expect(detectCovers(p, { on: true, type: 'bubble' })).toEqual({
      cover: { closed: 0, moving: false },
      sheet: { closed: 1, kind: 'bubble' },
    });
    expect(detectCovers(p, { on: false, type: null })).toEqual({ cover: { closed: 0, moving: false }, sheet: { closed: 0 } });
  });

  it('lays a shutter as a sheet of slats on a basin with no roller, and a sheet on a basin with none set up', () => {
    const spa = { kind: 'spa', detect: 'dev2' };
    expect(detectCovers(spa, { on: true, type: 'shutter' })).toEqual({ sheet: { closed: 1, kind: 'shutter' } });
    expect(detectCovers(spa, { on: true, type: 'bubble' })).toEqual({ sheet: { closed: 1, kind: 'bubble' } });
    expect(detectCovers(spa, { on: false, type: null })).toEqual({ sheet: { closed: 0 } });
  });

  it('leaves alone the covers that have an entity of their own, a pond, and a basin not linked', () => {
    const p = { kind: 'pool', detect: 'dev1', cover: { entity: 'cover.volet' }, sheet: { entity: 'switch.bache', kind: 'bubble' } };
    expect(detectCovers(p, { on: true, type: 'shutter' })).toEqual({});
    expect(detectCovers({ ...p, sheet: undefined }, { on: true, type: 'shutter' })).toEqual({ sheet: { closed: 0 } });
    expect(detectCovers({ kind: 'pond', detect: 'dev1' }, { on: true, type: 'bubble' })).toEqual({});
    expect(detectCovers({ kind: 'pool', cover: { entity: '' } }, { on: true, type: 'shutter' })).toEqual({});
    expect(detectCovers({ kind: 'pool', detect: 'dev1', cover: { entity: '' } }, null)).toEqual({});
  });

  it('draws each kind of sheet in its own colour', () => {
    expect(sheetColor({ sheet: { kind: 'bubble', color: '#123456' } }, 'bubble')).toBe('#123456');
    expect(sheetColor({ sheet: { kind: 'bubble', color: '#123456' } }, 'winter')).toBe(DETECT_COLORS.winter);
    expect(sheetColor({ sheet: { color: '#123456' } }, 'bubble')).toBe('#123456');
    expect(sheetColor({ sheet: { kind: 'bubble', color: '#123456', colors: { winter: '#00ff00' } } }, 'winter')).toBe('#00ff00');
    expect(sheetColor({}, 'shutter')).toBe(DETECT_COLORS.shutter);
    expect(sheetColor(null, 'strange')).toBe(DETECT_COLORS.bubble);
  });
});
