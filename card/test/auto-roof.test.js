// The roof a plan that brings none is given: one slab per room of its top level, each on the walls of that room.
import { describe, it, expect } from 'vitest';
import { normalizeScene } from '../src/engine/scene-model.js';

const wall = (a, b, height) => ({ a, b, thickness: 0.2, height });
/** Walls all round a rectangle, at one height. */
const walls = (x0, z0, x1, z1, h) => [
  wall([x0, z0], [x1, z0], h),
  wall([x1, z0], [x1, z1], h),
  wall([x1, z1], [x0, z1], h),
  wall([x0, z1], [x0, z0], h),
];
const box = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const scene = (levels) => normalizeScene({ name: 'x', levels, openings: [], lights: [], furniture: [], vegetation: [], outdoor: [] });

describe('the roof a plan without one is given', () => {
  it('lays a slab over each room of the top level, each on the walls of that room', () => {
    // a storey whose rooms do not fill its rectangle: a room walled at 2.5 m, a lower one at 2 m
    const top = {
      id: 'up',
      name: 'Étage',
      elevation: 3,
      height: 2.5,
      rooms: [
        { id: 'a', name: 'Chambre', poly: box(0, 0, 6, 4) },
        { id: 'b', name: 'Annexe', poly: box(8, 0, 12, 2) },
      ],
      walls: [...walls(0, 0, 6, 4, 2.5), ...walls(8, 0, 12, 2, 2)],
    };
    const s = scene([{ id: 'g', name: 'RDC', elevation: 0, height: 3, rooms: [{ id: 'r', name: '', poly: box(0, 0, 12, 8) }] }, top]);
    expect(s.roof.type).toBe('flat');
    expect(s.roof.polys).toHaveLength(2);
    expect(s.roof.ys).toEqual([5.5, 5]); // 3 + 2.5 and 3 + 2, and no longer both on the tallest wall
  });

  it('leaves a terrace open to the sky, parapet or no parapet against the storey', () => {
    const top = {
      id: 'up',
      name: 'Étage',
      elevation: 2.82,
      height: 2.5,
      rooms: [
        { id: 'a', name: 'Pièce', poly: box(0, 0, 6, 4) },
        { id: 't', name: 'Terrasse', poly: box(6, 0, 12, 4) },
      ],
      // the terrace is held by a parapet, save along the wall of the room it leans against
      walls: [...walls(0, 0, 6, 4, 2.5), wall([6, 0], [12, 0], 1), wall([12, 0], [12, 4], 1), wall([12, 4], [6, 4], 1)],
    };
    const s = scene([{ id: 'g', name: 'RDC', elevation: 0, height: 2.82, rooms: [{ id: 'r', name: '', poly: box(0, 0, 12, 8) }] }, top]);
    expect(s.roof.polys).toHaveLength(1);
    expect(s.roof.polys[0]).toEqual(box(0, 0, 6, 4));
    expect(s.roof.ys).toEqual([5.32]);
  });

  it('gives no roof at all to a top level that is nothing but a terrace', () => {
    const top = { id: 'up', name: 'Toit-terrasse', elevation: 3, height: 1, rooms: [{ id: 't', name: 'Terrasse', poly: box(0, 0, 6, 4) }], walls: walls(0, 0, 6, 4, 1) }; // prettier-ignore
    const s = scene([{ id: 'g', name: 'RDC', elevation: 0, height: 3, rooms: [{ id: 'r', name: '', poly: box(0, 0, 10, 8) }] }, top]);
    expect(s.roof).toBeNull();
  });

  it('still gives two slopes to a top level that fills its rectangle', () => {
    const s = scene([
      {
        id: 'g',
        name: 'RDC',
        elevation: 0,
        height: 2.5,
        rooms: [{ id: 'r', name: '', poly: box(0, 0, 8, 5) }],
        walls: walls(0, 0, 8, 5, 2.5),
      },
    ]);
    expect(s.roof).toMatchObject({ type: 'gable', eaveY: 2.5 });
  });

  it('says it was invented, so that it can be turned off as a whole', () => {
    const slabs = scene([{ id: 'up', name: 'Étage', elevation: 3, height: 2.5, rooms: [{ id: 'a', poly: box(0, 0, 6, 4) }], walls: walls(0, 0, 6, 4, 2.5), furniture: [] }]); // prettier-ignore
    expect(slabs.roof.auto).toBe(true);
    const two = scene([{ id: 'up', elevation: 0, height: 2.5, rooms: [{ id: 'a', poly: box(0, 0, 10, 8) }], walls: walls(0, 0, 10, 8, 2.5), furniture: [] }]); // prettier-ignore
    expect(two.roof).toMatchObject({ type: 'gable', auto: true });
    const bare = scene([{ id: 'up', elevation: 0, height: 2.5, rooms: [], walls: walls(0, 0, 10, 8, 2.5), furniture: [] }]);
    expect(bare.roof.auto).toBe(true);
  });

  it('covers the bounding box when the top level has no room drawn', () => {
    const s = scene([
      { id: 'g', name: 'RDC', elevation: 0, height: 2.5, rooms: [{ id: 'r', name: '', poly: box(0, 0, 8, 5) }] },
      { id: 'up', name: 'Combles', elevation: 2.5, height: 2, rooms: [], walls: walls(0, 0, 8, 5, 2) },
    ]);
    expect(s.roof).toMatchObject({ type: 'flat', y: 4.5 });
    expect(s.roof.polys).toHaveLength(1);
    expect(s.roof.ys).toBeUndefined();
  });
});
