import { describe, it, expect } from 'vitest';
import { emptyEdits, normalizeEdits, levelEdit, shiftLevels } from '../src/engine/edits.js';

const scene = () => ({
  levels: [
    {
      id: 'g',
      name: 'Rez',
      elevation: 0,
      rooms: [
        {
          id: 'r1',
          poly: [
            [0, 0],
            [4, 0],
            [4, 3],
            [0, 3],
          ],
        },
      ],
      walls: [{ a: [0, 0], b: [4, 0], thickness: 0.2, height: 2.5 }],
    },
    {
      id: 'shed',
      name: 'Cabanon',
      elevation: 1.2,
      rooms: [
        {
          id: 'r2',
          poly: [
            [10, 10],
            [13, 10],
            [13, 12],
            [10, 12],
          ],
        },
      ],
      walls: [{ a: [10, 10], b: [13, 10], thickness: 0.2, height: 2.2 }],
    },
  ],
  openings: [
    { level: 'shed', type: 'door', at: [11, 10], width: 0.9, sill: 0, height: 2 },
    { level: 'g', type: 'window', at: [2, 0], width: 1, sill: 1, height: 1.2 },
  ],
  furniture: [{ kind: 'box', level: 'shed', at: [12, 11], size: [0.6, 1, 0.6] }],
  lights: [{ id: 'l1', level: 'shed', room: 'r2', pos: [11.5, 3.4, 11], kind: 'spot' }],
});

describe('a level of the plan put back on the terrain', () => {
  it('keeps the shifts in the edits file, with its defaults', () => {
    expect(emptyEdits().levels).toEqual({});
    const e = normalizeEdits({ levels: { shed: { dy: -0.7 } } });
    expect(levelEdit(e, 'shed')).toEqual({ dx: 0, dz: 0, dy: -0.7 });
    expect(levelEdit(e, 'g')).toEqual({ dx: 0, dz: 0, dy: 0 });
    expect(levelEdit(emptyEdits(), 'nope')).toEqual({ dx: 0, dz: 0, dy: 0 });
    expect(normalizeEdits({ levels: 'nope' }).levels).toEqual({});
  });

  it('moves that level alone: elevation, walls, rooms, openings, furniture and lights', () => {
    const s = shiftLevels(scene(), { shed: { dx: 2, dz: -1, dy: 0.5 } });
    const [ground, shed] = s.levels;
    expect(shed.elevation).toBeCloseTo(1.7);
    expect(shed.rooms[0].poly[0]).toEqual([12, 9]);
    expect(shed.walls[0].a).toEqual([12, 9]);
    expect(shed.walls[0].b).toEqual([15, 9]);
    expect(s.openings[0].at).toEqual([13, 9]);
    expect(s.openings[0].sill).toBe(0); // relative to its level: untouched
    expect(s.furniture[0].at).toEqual([14, 10]);
    expect(s.lights[0].pos).toEqual([13.5, 3.9, 10]);
    // the rest of the plan stays exactly where it was
    expect(ground.elevation).toBe(0);
    expect(ground.rooms[0].poly[1]).toEqual([4, 0]);
    expect(ground.walls[0].b).toEqual([4, 0]);
    expect(s.openings[1].at).toEqual([2, 0]);
  });

  it('leaves the plan alone without a shift, an empty shift or a level it does not know', () => {
    expect(shiftLevels(scene(), {})).toEqual(scene());
    expect(shiftLevels(scene(), { shed: { dx: 0, dz: 0, dy: 0 } })).toEqual(scene());
    expect(shiftLevels(scene(), { nope: { dx: 5 } })).toEqual(scene());
    expect(shiftLevels(scene(), null)).toEqual(scene());
    expect(shiftLevels(null, { shed: { dx: 1 } })).toBe(null);
  });

  it('copes with a plan whose walls are not derived yet', () => {
    const bare = { levels: [{ id: 'shed', elevation: 0, rooms: [{ id: 'r', poly: [[1, 1]] }] }] };
    const s = shiftLevels(bare, { shed: { dx: 1, dz: 1 } });
    expect(s.levels[0].rooms[0].poly[0]).toEqual([2, 2]);
  });
});
