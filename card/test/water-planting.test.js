// Planting what lives on the water: the tree editor puts a water lily on the water of a basin and nowhere else.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { WorldEditors, onWater } from '../src/editors.js';
import { emptyEdits } from '../src/engine/edits.js';
import { setCatalog } from '../src/engine/catalog.js';
import { POOL_ROOM } from '../src/pools.js';

const BUILTIN = new URL('../../custom_components/house_view/catalog_builtin/items/', import.meta.url);
const tree = (id) => JSON.parse(readFileSync(new URL(`${id}/tree.json`, BUILTIN), 'utf8'));

beforeAll(() => setCatalog({ trees: { 'water-lily': tree('water-lily'), lotus: tree('lotus'), oak: tree('oak') } }, 'fr'));
afterAll(() => setCatalog());

/**
 * A stand-in for the engine: a pond of 4 m by 4 m at the origin, lawn around it. A pointer event says where it
 * points on the ground ({ x, z }); the ray of a tree planted on the ground comes straight down on that point.
 */
function fakeEngine() {
  const inPond = (x, z) => x >= 0 && x <= 4 && z >= 0 && z <= 4;
  return {
    scene: new THREE.Scene(),
    edits: emptyEdits(),
    terrainCfg: null,
    commits: 0,
    world: {
      groundAt: () => 0,
      terrain: null,
      trees: [],
      veg: { group: new THREE.Group() },
      pools: { surfaceAt: (x, z) => (inPond(x, z) ? -0.08 : null) },
    },
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) } },
    setPicker() {},
    rayAt: (ev) => ({ ray: new THREE.Ray(new THREE.Vector3(ev.x, 10, ev.z), new THREE.Vector3(0, -1, 0)) }),
    pickPoint: (ev) => ({
      point: new THREE.Vector3(ev.x, inPond(ev.x, ev.z) ? -0.08 : 0, ev.z),
      room: inPond(ev.x, ev.z) ? `${POOL_ROOM}pond` : null,
    }),
    commit() {
      this.commits++;
    },
  };
}

function setup() {
  const engine = fakeEngine();
  let saved = 0;
  const ed = new WorldEditors(engine, { onChange: (persist = true) => (saved += persist ? 1 : 0) });
  ed.treeMode = 'add';
  return { engine, ed, added: engine.edits.trees.added, saved: () => saved };
}

describe('species of the water', () => {
  it('are told from the trees', () => {
    expect(onWater('water-lily')).toBe(true);
    expect(onWater('lotus')).toBe(true);
    expect(onWater('oak')).toBe(false);
    expect(onWater('maple')).toBe(false); // a built-in species
    expect(onWater('unknown')).toBe(false);
  });
});

describe('planting on the water', () => {
  it('puts a water lily where the water is clicked, in the colour chosen for its blossom', () => {
    const { ed, added, engine, saved } = setup();
    ed.setTreeParams({ species: 'water-lily', h: 0.2, color: '#ff5fa2' });
    ed._editTreeAt({ x: 1.23, z: 2.5 });
    expect(added).toEqual([{ species: 'water-lily', at: [1.2, 2.5], h: 0.2, color: '#ff5fa2' }]);
    expect(engine.commits).toBe(1);
    expect(saved()).toBe(1);
    // no colour chosen: none is stored, the plant keeps the one of its species
    ed.setTreeParams({ color: '' });
    ed._editTreeAt({ x: 3, z: 1 });
    expect(added[1]).toEqual({ species: 'water-lily', at: [3, 1], h: 0.2 });
  });

  it('takes no click on the ground for it', () => {
    const { ed, added, engine } = setup();
    ed.setTreeParams({ species: 'lotus', h: 1.1 });
    ed._editTreeAt({ x: 9, z: 9 });
    expect(added).toEqual([]);
    expect(engine.commits).toBe(0);
  });

  it('still plants a tree on the ground, wherever it is clicked', () => {
    const { ed, added } = setup();
    ed.setTreeParams({ species: 'oak', h: 8 });
    ed._editTreeAt({ x: 9, z: 9 });
    expect(added).toEqual([{ species: 'oak', at: [9, 9], h: 8 }]);
  });
});

describe('moving what was planted on the water', () => {
  /** The editor with one water lily and one oak in its world, as the engine builds them from the edits. */
  function planted() {
    const made = setup();
    made.added.push({ species: 'water-lily', at: [1, 1], h: 0.15, color: '#ffe066' }, { species: 'oak', at: [8, 8], h: 8 });
    made.engine.world.trees = [
      { species: 'water-lily', at: [1, 1], scale: 1, y: -0.072, _src: { kind: 'added', idx: 0 } },
      { species: 'oak', at: [8, 8], scale: 1, y: 0, _src: { kind: 'added', idx: 1 } },
    ];
    made.engine.commits = 0;
    return made;
  }

  it('takes it where it lies on the water, and drops it elsewhere on the water', () => {
    const { ed, added, engine } = planted();
    ed.startTreeMove();
    const spec = ed.move.spec;
    expect(spec.points()).toEqual([[1, 1], [8, 8]]); // prettier-ignore
    // the handle of the water lily is at the level of the water, the one of the oak in its crown
    expect(spec.pickAt({ i: 0, x: 1, z: 1 })).toBeCloseTo(-0.072 + 0.15 * 0.8);
    expect(spec.pickAt({ i: 1, x: 8, z: 8 })).toBeGreaterThan(5);
    const before = engine.commits;
    spec.move({ i: 0, x: 1, z: 1 }, 3.04, 2.96);
    spec.commit();
    expect(added[0]).toEqual({ species: 'water-lily', at: [3, 3], h: 0.15, color: '#ffe066' }); // its colour goes with it
    expect(engine.commits).toBe(before + 1);
  });

  it('puts it back where it was when it is dropped out of the water', () => {
    const { ed, added, engine, saved } = planted();
    ed.startTreeMove();
    const spec = ed.move.spec;
    const before = saved();
    spec.move({ i: 0, x: 1, z: 1 }, 9, 9);
    spec.commit();
    expect(added[0].at).toEqual([1, 1]);
    expect(engine.commits).toBeGreaterThan(0); // the view is built again, as it was saved
    expect(saved()).toBe(before); // and nothing is saved
    // a tree goes anywhere
    spec.move({ i: 1, x: 8, z: 8 }, 2, 2);
    spec.commit();
    expect(added[1].at).toEqual([2, 2]);
  });
});
