import { describe, expect, it } from 'vitest';
import {
  CATALOG_TO_NP,
  NP_TO_CATALOG,
  exportNeonplan,
  exportNeonplanSimple,
  importNeonplan,
  mergeNeonplanEdits,
  neonplanKind,
} from '../src/engine/neonplan.js';
import { normalizeScene } from '../src/engine/scene-model.js';
import { openingKey } from '../src/openings.js';
import { sceneFromPlan } from '../src/plan-builder.js';

// A NeonPlan plan as "Export plan" writes it: a ground floor of two rooms (living room linked to its area, a tiled
// kitchen), a door between them, a window with a contact and a blind, a terrace door, a free partition with a door
// in it, a sofa, a TV with its media player, a ceiling lamp with its light, a camera and a temperature sensor; and
// an upper floor of one room.
const rect = (id, name, area_id, x0, z0, x1, z1, floor_material = 'wood') => ({
  id,
  name,
  area_id,
  points: [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ],
  floor_material,
});
const BUILDING = {
  version: 1,
  settings: { wall_exterior: 0.3, wall_interior: 0.1, grid: 0.05, north: 20, roof: { type: 'gable', pitch: 35, overhang: 0.4 } },
  energy: {},
  presence: [],
  floors: [
    {
      id: 'og',
      name: 'Upstairs',
      elevation: 2.75,
      height: 2.5,
      cut_height: 1.15,
      rooms: [rect('bed', 'Bedroom', 'bedroom', 0, 0, 6, 4)],
      openings: [],
      furniture: [],
      placements: [],
      background: null,
    },
    {
      id: 'eg',
      name: 'Ground floor',
      elevation: 0,
      height: 2.5,
      cut_height: 1.15,
      rooms: [rect('living', 'Living room', 'living_room', 0, 0, 6, 4), rect('kitchen', 'Kitchen', null, 6, 0, 10, 4, 'tiles')],
      walls: [{ id: 'part', a: [3, 0], b: [3, 2.5], thickness: 0.1 }],
      openings: [
        // shared edge living (1,0)->... edge 1 of living runs (6,0)->(6,4): door in its middle
        { id: 'd1', room_id: 'living', edge: 1, offset: 2, width: 0.9, type: 'door', sill: 0, height: 2.01 },
        // edge 0 of living runs (0,0)->(6,0): a window at x = 1.5 with sensors
        {
          id: 'w1',
          room_id: 'living',
          edge: 0,
          offset: 1.5,
          width: 1.2,
          type: 'window',
          sill: 0.9,
          height: 1.3,
          contact: 'binary_sensor.win',
          cover: 'cover.blind',
        },
        // edge 2 of living runs (6,4)->(0,4): a terrace door (window with no sill) 4 m from (6,4) -> x = 2
        { id: 'p1', room_id: 'living', edge: 2, offset: 4, width: 2.0, type: 'window', sill: 0, height: 2.1 },
        // a door in the free partition, 1 m from its start
        { id: 'd2', room_id: 'living', wall: 'part', edge: 0, offset: 1, width: 0.8, type: 'door', sill: 0, height: 2 },
      ],
      furniture: [
        { id: 'sofa1', type: 'sofa', x: 2, z: 3, rotation: 180, w: 2.2, d: 0.9, h: 0.82, variant: null, entity: null },
        {
          id: 'tv1',
          type: 'tv_wall',
          x: 2,
          z: 0.2,
          rotation: 0,
          w: 1.3,
          d: 0.08,
          h: 0.75,
          variant: null,
          entity: 'media_player.tv',
          mount_y: 0.9,
        },
        { id: 'lamp1', type: 'lamp_ceiling', x: 3, z: 2, rotation: 0, w: 0.4, d: 0.4, h: 0.08, variant: null, entity: 'light.living' },
        { id: 'lamp2', type: 'lamp_floor', x: 8, z: 1, rotation: 0, w: 0.4, d: 0.4, h: 1.7, variant: null, entity: null },
        { id: 'odd', type: 'neon_sign', x: 8, z: 3, rotation: 0, w: 0.9, d: 0.03, h: 0.32, variant: null, entity: null },
      ],
      placements: [
        { entity_id: 'camera.garden', x: 9.5, z: 0.5, y: 2.2, rotation: 45 },
        { entity_id: 'sensor.kitchen_temp', x: 8, z: 2, y: null },
      ],
      background: null,
      outdoor: [
        {
          id: 'lawn',
          type: 'lawn',
          points: [
            [0, 5],
            [10, 5],
            [10, 9],
          ],
        },
      ],
    },
  ],
};
const FILE = { format: 'neonplan3d', version: 1, exported_at: '2026-12-13T00:00:00Z', building: BUILDING };
const CATALOG = { 'sofa-3-seats': {}, 'wall-tv': {}, 'camera-dome': { category: 'camera' } };

// What the backend of NeonPlan checks on save (schema.py), for the parts written here
const ID = /^[A-Za-z0-9_\-.]{1,64}$/;
function checkBuilding(b) {
  expect(b.version).toBe(1);
  for (const k of ['wall_exterior', 'wall_interior', 'grid']) expect(b.settings[k]).toBeGreaterThanOrEqual(0.01);
  expect(['none', 'flat', 'gable', 'custom']).toContain(b.settings.roof.type);
  const ids = new Set();
  for (const f of b.floors) {
    expect(f.id).toMatch(ID);
    expect(f.height).toBeGreaterThanOrEqual(1);
    for (const k of ['rooms', 'openings', 'furniture', 'placements']) expect(Array.isArray(f[k])).toBe(true);
    expect(f).toHaveProperty('background', null);
    for (const r of f.rooms) {
      expect(r.id).toMatch(ID);
      ids.add(r.id);
      expect(r.points.length).toBeGreaterThanOrEqual(3);
      expect(typeof r.floor_material).toBe('string');
      expect(r).toHaveProperty('area_id');
    }
    for (const o of f.openings) {
      expect(o.id).toMatch(ID);
      expect(ids.has(o.room_id)).toBe(true);
      expect(Number.isInteger(o.edge)).toBe(true);
      expect(o.offset).toBeGreaterThanOrEqual(0);
      expect(['door', 'window', 'garage']).toContain(o.type);
    }
    for (const m of f.furniture) {
      expect(m.id).toMatch(ID);
      expect(m).toHaveProperty('variant');
      for (const k of ['x', 'z', 'rotation', 'w', 'd', 'h']) expect(Number.isFinite(m[k])).toBe(true);
      if (m.name) expect(m.name.length).toBeLessThanOrEqual(60);
    }
    for (const p of f.placements) expect(p).toHaveProperty('y');
    for (const w of f.walls) expect(w.id).toMatch(ID);
  }
}

describe('NeonPlan files', () => {
  it('tells the plan file, the backup and the import format from other JSON files', () => {
    expect(neonplanKind(FILE)).toBe('plan');
    expect(neonplanKind(BUILDING)).toBe('plan');
    expect(neonplanKind({ format: 'neonplan3d-backup', version: 2, building: BUILDING, plans: [] })).toBe('plan');
    expect(neonplanKind({ format: 'neonplan-import', floors: [] })).toBe('simple');
    expect(neonplanKind({ version: 1, edits: true })).toBe(null);
    expect(neonplanKind({ terrain: [] })).toBe(null);
    expect(() => importNeonplan('{"x":1}')).toThrow();
    expect(() => importNeonplan('nope')).toThrow();
  });

  it('every furniture kind of NeonPlan that has an object goes back to a kind', () => {
    for (const id of Object.values(NP_TO_CATALOG)) expect(CATALOG_TO_NP[id]).toBeTruthy();
    expect(CATALOG_TO_NP['sofa-3-seats']).toBe('sofa');
    expect(CATALOG_TO_NP['gaming-chair']).toBe('office_chair');
  });
});

describe('NeonPlan import', () => {
  const { scene, edits, report } = importNeonplan(JSON.stringify(FILE), { latitude: 43.5, catalog: CATALOG });

  it('builds the levels from the floors, lowest first, with their rooms and areas', () => {
    expect(scene.levels.map((l) => l.id)).toEqual(['eg', 'og']);
    expect(scene.levels[1].elevation).toBe(2.75);
    const living = scene.levels[0].rooms.find((r) => r.id === 'living');
    expect(living.area).toBe('living_room');
    expect(edits.room_areas).toEqual({ living: 'living_room', bed: 'bedroom' });
    // no area in NeonPlan: the name gives one, as for the other plans
    expect(scene.levels[0].rooms.find((r) => r.id === 'kitchen').area).toBe('kitchen');
    expect(scene.levels[0].rooms.find((r) => r.id === 'kitchen').floor).toBe('#cfcfc8');
    expect(scene.site.northOffsetDeg).toBe(20);
    expect(scene.roof.type).toBe('gable');
  });

  it('takes the wall thicknesses of the plan and its free partition', () => {
    const walls = scene.levels[0].walls;
    expect(walls.filter((w) => w.exterior).every((w) => w.thickness === 0.3)).toBe(true);
    expect(walls.filter((w) => !w.exterior).every((w) => w.thickness === 0.1)).toBe(true);
    expect(walls.some((w) => w.a[0] === 3 && w.a[1] === 0 && w.b[1] === 2.5)).toBe(true);
  });

  it('puts the openings on their walls, with their sensors', () => {
    const byType = (t) => scene.openings.filter((o) => o.type === t);
    expect(byType('door')).toHaveLength(2);
    expect(byType('window')).toHaveLength(1);
    expect(byType('patio')).toHaveLength(1);
    const door = byType('door').find((o) => o.at[0] === 6);
    expect(door.at).toEqual([6, 2]);
    expect(byType('patio')[0].at).toEqual([2, 4]);
    expect(byType('door').find((o) => o.at[0] === 3).at).toEqual([3, 1]);
    const win = byType('window')[0];
    expect(win.at).toEqual([1.5, 0]);
    expect(edits.openings[openingKey(win)]).toEqual({ contact: 'binary_sensor.win', shutter: 'cover.blind' });
    // every opening finds its wall in the view
    const sd = normalizeScene(structuredClone(scene));
    expect(sd.openings.every((o) => o._wall >= 0)).toBe(true);
  });

  it('turns lamps, furniture and devices into what the view places', () => {
    const light = edits.entities.find((e) => e.entity === 'light.living');
    expect(light).toMatchObject({
      id: 'np_lamp1',
      at: [3, 2],
      level: 'eg',
      room: 'living',
      kind: 'pendant',
      scope: 'room',
      display: 'icon',
    });
    // a lamp with no light is left out (each room has its own ceiling light)
    expect(edits.entities.some((e) => e.id === 'np_lamp2')).toBe(false);
    const sofa = edits.objects.find((o) => o.id === 'np_sofa1');
    expect(sofa).toMatchObject({ object: 'sofa-3-seats', at: [2, 3], rot: 180, level: 'eg', room: 'living', entity: '' });
    expect(edits.objects.find((o) => o.id === 'np_tv1')).toMatchObject({ object: 'wall-tv', entity: 'media_player.tv', lift: 0.9 });
    const cam = edits.objects.find((o) => o.entity === 'camera.garden');
    expect(cam).toMatchObject({ object: 'camera-dome', camera: 'camera.garden', rot: 45, room: 'kitchen' });
    expect(edits.entities.find((e) => e.entity === 'sensor.kitchen_temp')).toMatchObject({
      display: 'badge',
      tap: 'more-info',
      room: 'kitchen',
    });
    // no object for a neon sign: a box named after it
    expect(scene.furniture).toEqual([expect.objectContaining({ kind: 'box', name: 'neon sign', level: 'eg', at: [8, 3] })]);
    expect(report.counts).toMatchObject({ niveaux: 2, pièces: 3, portes: 2, fenêtres: 2, lumières: 1, appareils: 2 });
    expect(report.warnings.some((w) => w.includes('extérieure'))).toBe(true);
  });

  it('replaces what a former import added, and keeps the rest of the edits', () => {
    const own = { id: 'e1', entity: 'sensor.mine' };
    const ed = {
      entities: [own, { id: 'np_old', entity: 'light.old' }],
      objects: [{ id: 'np_x' }, { id: 'o1' }],
      openings: { k: { contact: 'a' } },
      room_areas: {},
    };
    mergeNeonplanEdits(ed, edits);
    expect(ed.entities[0]).toBe(own);
    expect(ed.entities.some((e) => e.id === 'np_old')).toBe(false);
    expect(ed.objects.map((o) => o.id)).toContain('o1');
    expect(ed.objects.some((o) => o.id === 'np_x')).toBe(false);
    expect(ed.openings.k).toEqual({ contact: 'a' });
    mergeNeonplanEdits(ed, edits);
    expect(ed.entities.filter((e) => e.id === 'np_lamp1')).toHaveLength(1);
  });

  it('reads the main plan of a full backup', () => {
    const r = importNeonplan({ format: 'neonplan3d-backup', version: 2, building: BUILDING, plans: [] }, { catalog: CATALOG });
    expect(r.scene.levels).toHaveLength(2);
    expect(r.report.warnings[0]).toMatch(/principal/);
  });

  it('reads the simple import format, in centimetres', () => {
    const r = importNeonplan(
      {
        format: 'neonplan-import',
        units: 'cm',
        floors: [
          {
            name: 'RDC',
            rooms: [
              {
                name: 'Séjour',
                points: [
                  [0, 0],
                  [600, 0],
                  [600, 450],
                  [0, 450],
                ],
              },
              {
                name: 'Cuisine',
                points: [
                  [600, 0],
                  [1000, 0],
                  [1000, 450],
                  [600, 450],
                ],
              },
            ],
            walls: [{ from: [300, 450], to: [300, 250], thickness: 10 }],
            doors: [
              { at: [600, 225], width: 90 },
              { at: [300, 350], width: 80 },
            ],
            windows: [{ at: [300, 0], width: 150, height: 130, sill: 90 }],
            furniture: [
              { type: 'sofa', at: [300, 360], rotation: 180 },
              { name: 'Dining table', at: [800, 200] },
            ],
          },
        ],
      },
      { catalog: CATALOG },
    );
    expect(r.scene.levels[0].rooms.map((x) => x.name)).toEqual(['Séjour', 'Cuisine']);
    expect(r.scene.levels[0].rooms[0].poly[2]).toEqual([6, 4.5]);
    expect(r.scene.openings.map((o) => [o.type, o.at])).toEqual([
      ['door', [6, 2.25]],
      ['door', [3, 3.5]],
      ['window', [3, 0]],
    ]);
    expect(r.scene.openings[2]).toMatchObject({ width: 1.5, sill: 0.9, height: 1.3 });
    expect(r.edits.objects).toHaveLength(1);
  });
});

describe('NeonPlan export', () => {
  const imported = importNeonplan(FILE, { latitude: 43.5, catalog: CATALOG });
  const ctx = { edits: imported.edits, catalog: CATALOG, areas: new Set(['living_room', 'bedroom']) };

  it('writes a plan NeonPlan takes back, and that comes back the same', () => {
    const { file, report } = exportNeonplan(imported.scene, ctx);
    expect(file.format).toBe('neonplan3d');
    checkBuilding(file.building);
    expect(report.skipped).toBe(0);
    const eg = file.building.floors.find((f) => f.id === 'eg');
    expect(eg.rooms.find((r) => r.id === 'living').area_id).toBe('living_room');
    // an area HA does not know is not written
    expect(eg.rooms.find((r) => r.id === 'kitchen').area_id).toBe(null);
    expect(eg.walls).toHaveLength(1);
    expect(eg.openings.find((o) => o.wall === eg.walls[0].id)).toMatchObject({ type: 'door', offset: 1 });
    const win = eg.openings.find((o) => o.contact);
    expect(win).toMatchObject({
      type: 'window',
      room_id: 'living',
      edge: 0,
      offset: 1.5,
      contact: 'binary_sensor.win',
      cover: 'cover.blind',
    });
    expect(eg.openings.find((o) => o.type === 'window' && o.sill === 0)).toBeTruthy();
    expect(eg.furniture.find((m) => m.entity === 'light.living')).toMatchObject({ type: 'lamp_pendant', x: 3, z: 2 });
    expect(eg.furniture.find((m) => m.entity === 'media_player.tv')).toMatchObject({ type: 'tv_wall', mount_y: 0.9 });
    expect(eg.placements.map((p) => p.entity_id).sort()).toEqual(['camera.garden', 'sensor.kitchen_temp']);
    expect(file.building.settings).toMatchObject({ wall_exterior: 0.3, wall_interior: 0.1, north: 20 });
    expect(file.building.settings.roof.type).toBe('gable');

    const back = importNeonplan(JSON.stringify(file), { catalog: CATALOG });
    const counts = { ...back.report.counts };
    expect(counts).toMatchObject({ niveaux: 2, pièces: 3, portes: 2, fenêtres: 2, lumières: 1, appareils: 2 });
    expect(back.edits.openings).toEqual(imported.edits.openings);
  });

  it('writes the simple import format without entities', () => {
    const { file } = exportNeonplanSimple(imported.scene, ctx);
    expect(file.format).toBe('neonplan-import');
    expect(JSON.stringify(file)).not.toMatch(/light\.|binary_sensor\.|camera\./);
    const back = importNeonplan(file, { catalog: CATALOG });
    expect(back.scene.openings).toHaveLength(imported.scene.openings.length);
    expect(back.scene.levels[0].rooms).toHaveLength(2);
  });

  it('gives NeonPlan ids it accepts, whatever the plan of the view calls things', () => {
    const scene = sceneFromPlan({
      levels: [
        {
          id: 'Niveau 0 (RDC)',
          name: 'R'.repeat(140),
          elevation: 0,
          height: 2.5,
          rooms: [
            {
              id: 'pièce #1',
              name: 'Séjour',
              poly: [
                [0, 0],
                [5, 0],
                [5, 4],
                [0, 4],
              ],
            },
            {
              id: 'pièce #1 ',
              name: 'Bureau',
              poly: [
                [5, 0],
                [8, 0],
                [8, 4],
                [5, 4],
              ],
            },
          ],
        },
      ],
      openings: [{ level: 'Niveau 0 (RDC)', type: 'door', at: [5, 2], width: 0.9, sill: 0, height: 2, room: 'pièce #1' }],
    });
    scene.furniture = [
      {
        kind: 'box',
        level: 'Niveau 0 (RDC)',
        at: [1, 1],
        rot: Math.PI / 2,
        size: [2, 0.8, 0.9],
        name: 'Canapé d’angle très long '.repeat(5),
      },
    ];
    const { file } = exportNeonplan(scene, { catalogObjectFor: () => null });
    checkBuilding(file.building);
    const f = file.building.floors[0];
    expect(f.name).toHaveLength(100);
    expect(new Set(f.rooms.map((r) => r.id)).size).toBe(2);
    expect(f.furniture[0]).toMatchObject({ type: 'sideboard', rotation: 90 });
    expect(f.openings).toHaveLength(1);
  });

  it('refuses an empty view', () => {
    expect(() => exportNeonplan(null)).toThrow();
    expect(() => exportNeonplanSimple({ levels: [] })).toThrow();
  });
});
