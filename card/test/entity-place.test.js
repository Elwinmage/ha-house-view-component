// Placed entities and the roof: a click or a drag puts the entity on what the pointer shows (editors.js, mounts.js).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WorldEditors } from '../src/editors.js';
import { emptyEdits } from '../src/engine/edits.js';

/**
 * A stand-in for the engine, seen from straight above: under the pointer stand, from the top, a roof at 6 m
 * (`roof`), a wall whose top is at 2.5 m (`wall`), and the floor of a room at 0.
 */
function setup(entity) {
  const under = { roof: true, wall: false };
  const engine = {
    scene: new THREE.Scene(),
    edits: { ...emptyEdits(), entities: [{ id: 'e1', entity: 'sensor.x', at: null, scope: 'general', ...entity }] },
    world: { groundAt: () => 0, terrain: null },
    terrainCfg: null,
    picker: null,
    commits: 0,
    setPicker(fn) {
      this.picker = fn;
    },
    commit() {
      this.commits++;
    },
    rayAt: () => ({ ray: { origin: { x: 3, y: 50, z: 4 }, direction: { x: 0, y: -1, z: 0 } } }),
    pickRoof: () => (under.roof ? { point: { x: 3, y: 6, z: 4 }, normal: [0, 0.866, 0.5] } : null),
    pickPoint: (ev, wall) =>
      wall && under.wall
        ? { point: { x: 3, y: 2.5, z: 4 }, normal: [0, 1], level: 'l0', room: 'r1', floorY: 0 }
        : { point: { x: 3, y: 0, z: 4 }, level: 'l0', room: 'r1', floorY: 0 },
  };
  const ed = new WorldEditors(engine, {});
  return { ed, under, s: engine.edits.entities[0] };
}

describe('an entity put down with the roof shown', () => {
  it('sticks to the roof it is put on, and remembers the mount it had', () => {
    const { ed, s } = setup({ mount: 'floor' });
    ed.placeEntity('e1');
    ed._entityClick({});
    expect(ed.placing).toBeNull();
    expect(s).toMatchObject({ mount: 'roof', offRoof: 'floor', at: [3, 4], base: 6, level: null, room: null, wall: null });
    expect(s.surf).toEqual({ p: [3, 6, 4], n: [0, 0.866, 0.5] });
  });

  it('goes back to the floor when it is dragged off the roof, and onto the roof again', () => {
    const { ed, under, s } = setup({ mount: 'floor' });
    ed.dragEntity('e1', {});
    expect(s.mount).toBe('roof');
    under.roof = false;
    ed.dragEntity('e1', {});
    expect(s).toMatchObject({ mount: 'floor', at: [3, 4], base: 0, level: 'l0', room: 'r1', surf: null });
    expect('offRoof' in s).toBe(false);
    under.roof = true;
    ed.dragEntity('e1', {});
    expect(s).toMatchObject({ mount: 'roof', offRoof: 'floor' });
  });

  it('takes a camera of the walls too, and gives it back to the wall it is dropped on', () => {
    const { ed, under, s } = setup({ mount: 'wall', kind: 'camera' });
    // the roof before a wall of the house, then alone under the pointer
    under.wall = true;
    expect(ed._locate(s, {})).toBe(true);
    expect(s).toMatchObject({ mount: 'roof', offRoof: 'wall' });
    under.wall = false;
    expect(ed._locate(s, {})).toBe(true);
    expect(s.mount).toBe('roof');
    // off the roof: on a wall, or nowhere when there is none
    under.roof = false;
    expect(ed._locate(s, {})).toBe(false);
    expect(s.mount).toBe('roof');
    under.wall = true;
    expect(ed._locate(s, {})).toBe(true);
    expect(s).toMatchObject({ mount: 'wall', level: 'l0', room: 'r1', surf: null });
    expect(s.wall).toEqual({ p: [3, 2.5, 4], n: [0, 1] });
    expect(s.at).toEqual([3, 4.3]); // inside the room, as a wall mount is
  });

  it('keeps on the roof an entity the user stuck there himself', () => {
    const { ed, under, s } = setup({ mount: 'floor' });
    ed.dragEntity('e1', {});
    expect(s.offRoof).toBe('floor');
    // "on the roof" chosen in its settings: nothing to go back to
    ed.editEntity('e1', { mount: 'roof' });
    expect('offRoof' in s).toBe(false);
    under.roof = false;
    expect(ed._locate(s, {})).toBe(false);
    expect(s).toMatchObject({ mount: 'roof', base: 6 });
    under.roof = true;
    expect(ed._locate(s, {})).toBe(true);
  });

  it('leaves in its room a label seen over the roof, and on its floor one that is free at a height', () => {
    for (const entity of [
      { mount: 'floor', overRoof: true },
      { mount: 'free', y: 2 },
      { mount: 'floor', scope: 'far' },
    ]) {
      const { ed, s } = setup(entity);
      expect(ed._locate(s, {})).toBe(true);
      expect(s).toMatchObject({ mount: entity.mount, base: 0, level: 'l0', room: 'r1' });
      expect(s.offRoof).toBeUndefined();
    }
  });

  it('places as before an entity of before the mounts, and a light source is built again', () => {
    const { ed, under, s } = setup({ entity: 'light.lamp' });
    under.roof = false;
    ed.placeEntity('e1');
    ed._entityClick({});
    expect(s).toMatchObject({ at: [3, 4], base: 0, level: 'l0' });
    expect(s.mount).toBeUndefined();
    expect(ed.engine.commits).toBe(1);
  });
});
