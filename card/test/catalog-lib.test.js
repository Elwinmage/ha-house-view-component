import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import {
  CLUMPS,
  CURTAINS,
  crownSolids,
  drawableObject,
  drawableTree,
  fitScale,
  localName,
  matchEntry,
  mixHex,
  objectBounds,
  objectSize,
  rotationMatrix,
  searchSpecies,
  thinning,
  treeLook,
  treeSpecies,
  treeVarieties,
  varietyId,
  varietyTree,
  words,
  BARE,
  SHAPES_OF_TREES,
  WATER_DORMANT,
  WATER_FLOWERS,
  WATER_LEAVES,
  WATER_PADS,
  WATER_SHAPES,
  flowerColor,
  flowering,
  isWaterPlant,
  waterGrowth,
  waterPlant,
} from '../src/catalog-lib.js';
import { climateFor, seasonBlend } from '../src/climate.js';

// the built-in snapshot of the catalog: what the integration serves before the first download
const BUILTIN = new URL('../../custom_components/house_view/', import.meta.url);
const read = (folder, file) =>
  Object.fromEntries(
    readdirSync(new URL(`${folder}/items/`, BUILTIN)).map((id) => [
      id,
      JSON.parse(readFileSync(new URL(`${folder}/items/${id}/${file}`, BUILTIN), 'utf8')),
    ]),
  );
const TREES = read('catalog_builtin', 'tree.json');
const OBJECTS = read('catalog_builtin_objects', 'object.json');

const OAK = {
  name: { en: 'Oak', fr: 'Chêne' },
  keywords: ['oak', 'chene'],
  shape: 'round',
  evergreen: false,
  height: { default: 9, min: 4, max: 25 },
  crown_radius: 3.8,
  trunk: { height: 3.2, radius: 0.3, color: '#5c4636' },
  seasons: {
    spring: { foliage: '#9ccf62', density: 0.6, flowers: { color: '#ffffff', amount: 0.8 } },
    summer: { foliage: '#3f7f35', fruits: { color: '#aa0000', amount: 0.4 } },
    autumn: { foliage: '#c98a2e', density: 0.8, fruits: { color: '#550000', amount: 0.2 }, fallen: { color: '#b8792a', amount: 0.5 } },
    winter: { foliage: '#8a6a45', density: 0 },
  },
};

describe('names and keywords', () => {
  it('names an entry in the language of the user, English else', () => {
    expect(localName(OAK.name, 'fr')).toBe('Chêne');
    expect(localName(OAK.name, 'fr-CA')).toBe('Chêne');
    expect(localName(OAK.name, 'de')).toBe('Oak');
    expect(localName(OAK.name, undefined)).toBe('Oak');
    expect(localName({ fr: 'Chêne' }, 'de', 'oak')).toBe('oak');
    expect(localName(null, 'fr', 'oak')).toBe('oak');
    expect(localName('Oak', 'fr')).toBe('');
  });

  it('splits a name into plain words', () => {
    expect(words('Chêne  d’Amérique (grand) n°2')).toEqual(['chene', 'd', 'amerique', 'grand', 'n', '2']);
    expect(words(null)).toEqual([]);
  });

  it('finds the entry a plan names, by whole words', () => {
    const items = {
      oak: { keywords: ['oak', 'chene'] },
      chair: { keywords: ['chair', 'chaise'] },
      sun: { keywords: ['chaise longue'] },
      none: {},
    };
    expect(matchEntry('Grand Chêne', items)).toBe('oak');
    expect(matchEntry('chaise_de_jardin', items)).toBe('chair');
    expect(matchEntry('Chaise longue en teck', items)).toBe('sun'); // the longest keyword wins
    expect(matchEntry('Chaises', items)).toBeNull(); // not the same word
    expect(matchEntry('Oakland sofa', items)).toBeNull();
    expect(matchEntry('', items)).toBeNull();
    expect(matchEntry('oak', null)).toBeNull();
    // the same keyword twice: the first id, whatever the order of the catalog
    expect(matchEntry('table', { b: { keywords: ['table'] }, a: { keywords: ['table'] } })).toBe('a');
  });

  it('recognises the first entries of the catalog in a plan', () => {
    expect(matchEntry('Cerisier', TREES)).toBe('cherry-tree');
    expect(matchEntry('Abricotier nain', TREES)).toBe('apricot-tree');
    expect(matchEntry('If taillé', TREES)).toBe('yew');
    expect(matchEntry('Pin sylvestre', TREES)).toBe('pine');
    expect(matchEntry('Table basse', TREES)).toBeNull();
    expect(matchEntry('Chaise cuisine', OBJECTS)).toBe('chair');
  });
});

describe('colours', () => {
  it('mixes two colours', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#102030', '#302010', 0.5)).toBe('#202020');
    expect(mixHex('#000000', '#ffffff', 7)).toBe('#ffffff');
    expect(mixHex('#0a0b0c', '#0a0b0c', 0.3)).toBe('#0a0b0c');
  });
});

describe('trees', () => {
  it('reads a season as it is', () => {
    const summer = treeLook(OAK, { from: 'summer', to: 'autumn', t: 0 });
    expect(summer).toEqual({ foliage: '#3f7f35', density: 1, flowers: null, fruits: { color: '#aa0000', amount: 0.4 }, fallen: null });
    const winter = treeLook(OAK, { from: 'winter', to: 'spring', t: 0 });
    expect(winter.density).toBe(0);
    expect(winter.flowers).toBeNull();
  });

  it('blends two seasons', () => {
    const look = treeLook(OAK, { from: 'summer', to: 'autumn', t: 0.5 });
    expect(look.foliage).toBe(mixHex('#3f7f35', '#c98a2e', 0.5));
    expect(look.density).toBeCloseTo(0.9);
    // fruits on both sides: amount and colour blend; fallen leaves only come: they fade in with their own colour
    expect(look.fruits.amount).toBeCloseTo(0.3);
    expect(look.fruits.color).toBe(mixHex('#aa0000', '#550000', 0.5));
    expect(look.fallen).toEqual({ color: '#b8792a', amount: 0.25 });
    // blossom fades out toward summer
    const late = treeLook(OAK, { from: 'spring', to: 'summer', t: 0.75 });
    expect(late.flowers.color).toBe('#ffffff');
    expect(late.flowers.amount).toBeCloseTo(0.2);
    expect(treeLook(OAK, { from: 'spring', to: 'summer', t: 1 }).flowers).toBeNull();
  });

  it('draws a missing season like summer', () => {
    const evergreen = { ...OAK, seasons: { summer: { foliage: '#205030' } } };
    expect(treeLook(evergreen, { from: 'winter', to: 'spring', t: 0.4 })).toEqual({
      foliage: '#205030',
      density: 1,
      flowers: null,
      fruits: null,
      fallen: null,
    });
  });

  it('thins the foliage where it is', () => {
    expect(thinning(1)).toBe(1);
    expect(thinning(0)).toBe(0);
    expect(thinning(0.65)).toBeCloseTo(0.772, 3);
    expect(thinning(3)).toBe(1);
  });

  it('fills the crown box of a round tree', () => {
    const solids = crownSolids(OAK);
    expect(solids).toHaveLength(CLUMPS.length);
    const reach = (axis) => Math.max(...solids.map((s) => Math.abs(s.at[axis] - (axis === 1 ? 6.1 : 0)) + s.size[axis]));
    expect(reach(0)).toBeCloseTo(3.8); // crown_radius
    expect(reach(2)).toBeLessThanOrEqual(3.8 + 1e-9);
    expect(reach(1)).toBeLessThanOrEqual(2.9 + 1e-9); // half of the height above the trunk
    expect(Math.max(...solids.map((s) => s.at[1] + s.size[1]))).toBeCloseTo(9); // the top of the tree
    expect(Math.min(...solids.map((s) => s.at[1] - s.size[1]))).toBeGreaterThanOrEqual(3.2 - 1e-9); // the top of the trunk
  });

  it('stacks the cones of a conical tree up to its top', () => {
    const solids = crownSolids({ ...OAK, shape: 'conical' });
    expect(solids.map((s) => s.kind)).toEqual(['cone', 'cone', 'cone', 'cone']);
    expect(solids[0].at).toEqual([0, 3.2, 0]);
    expect(solids[0].size[0]).toBeCloseTo(3.8);
    expect(solids[3].size[0]).toBeCloseTo(3.8 * 0.4);
    expect(solids[3].at[1] + solids[3].size[1]).toBeCloseTo(9);
  });

  it('builds a column of foliage for a columnar tree, down to the ground', () => {
    // a yew, a cypress: as wide near the foot as in the middle, rounded off at the top
    const solids = crownSolids({ ...OAK, shape: 'columnar', crown_radius: 0.9 });
    expect(new Set(solids.map((s) => s.kind))).toEqual(new Set(['blob']));
    const width = solids.map((s) => s.size[0]);
    expect(Math.max(...width)).toBeCloseTo(0.9);
    expect(width[0]).toBeGreaterThan(0.9 * 0.8); // full at the foot, unlike a cone
    expect(width.at(-1)).toBeLessThan(0.9 * 0.4); // and narrowing only at the top
    expect(Math.min(...solids.map((s) => s.at[1] - s.size[1]))).toBeLessThan(OAK.trunk.height); // under the trunk top
    expect(Math.max(...solids.map((s) => s.at[1] + s.size[1]))).toBeCloseTo(9, 0); // up to the top of the tree
    expect(drawableTree({ ...OAK, shape: 'columnar' })).toBe(true);
  });

  it('lists a tree as a species of the engine', () => {
    const sp = treeSpecies('oak', OAK, 'fr');
    expect(sp).toMatchObject({
      name: 'Chêne',
      kind: 'catalog',
      height: 9,
      minHeight: 4,
      maxHeight: 25,
      crown: 3.8,
      trunkR: 0.3,
      trunk: '#5c4636',
      deciduous: true,
    });
    expect(sp.tree).toBe(OAK);
    expect(treeSpecies('fir', { ...OAK, name: {}, evergreen: true }, 'fr')).toMatchObject({ name: 'fir', deciduous: false });
  });

  it('tells what it can draw', () => {
    expect(drawableTree(OAK)).toBe(true);
    for (const [id, tree] of Object.entries(TREES)) expect(drawableTree(tree), id).toBe(true);
    const broken = [
      null,
      {},
      { ...OAK, shape: 'banyan' },
      { ...OAK, height: { default: 0 } },
      { ...OAK, crown_radius: 0 },
      { ...OAK, trunk: { ...OAK.trunk, height: 9 } },
      { ...OAK, trunk: { ...OAK.trunk, color: 'brown' } },
      { ...OAK, seasons: { spring: OAK.seasons.spring } },
      { ...OAK, seasons: { summer: { foliage: 'green' } } },
    ];
    for (const tree of broken) expect(drawableTree(tree)).toBe(false);
  });
});

describe('objects', () => {
  const box = { shape: 'box', width: 2, height: 4, depth: 6, color: '#808080' };
  const apply = (m, v) => m.map((row) => +(row[0] * v[0] + row[1] * v[1] + row[2] * v[2]).toFixed(6));

  it('turns a part like the catalog says', () => {
    expect(apply(rotationMatrix(), [1, 2, 3])).toEqual([1, 2, 3]);
    expect(apply(rotationMatrix(90), [0, 0, 1])).toEqual([1, 0, 0]); // yaw: the front turns toward +x
    expect(apply(rotationMatrix(0, 90), [0, 1, 0])).toEqual([0, 0, 1]); // pitch: the top leans to the front
    expect(apply(rotationMatrix(0, 0, 90), [0, 1, 0])).toEqual([-1, 0, 0]); // roll: the top leans toward -x
    expect(apply(rotationMatrix(90, 90, 0), [0, 1, 0])).toEqual([1, 0, 0]); // yaw is applied last
  });

  it('measures an object like the checks of the catalog', () => {
    expect(objectBounds([{ ...box, x: 1, z: -1, elevation: 3 }])).toEqual({ low: [0, 3, -4], high: [2, 7, 2] });
    const turned = objectSize([{ ...box, yaw: 90 }]);
    expect(turned[0]).toBeCloseTo(6);
    expect(turned[2]).toBeCloseTo(2);
    const ball = objectSize([{ ...box, shape: 'sphere', width: 2, height: 2, depth: 2, yaw: 33, pitch: 71 }]);
    for (const side of ball) expect(side).toBeCloseTo(2);
    const chair = objectSize(OBJECTS.chair.parts);
    expect(chair.map((v) => +v.toFixed(2))).toEqual([0.42, 0.9, 0.42]);
  });

  it('fits an object to a piece of furniture', () => {
    expect(fitScale([box], [4, 2, 6])).toEqual([2, 0.5, 1]);
    expect(fitScale([box], null)).toEqual([1, 1, 1]);
    expect(fitScale([box], [0, 4, undefined])).toEqual([1, 1, 1]);
  });

  it('tells what it can draw', () => {
    expect(drawableObject(OBJECTS.chair)).toBe(true);
    const broken = [
      null,
      {},
      { parts: [] },
      { parts: [null] },
      { parts: [{ ...box, shape: 'torus' }] },
      { parts: [{ ...box, width: 0 }] },
      { parts: [{ ...box, color: 'red' }] },
    ];
    for (const object of broken) expect(drawableObject(object)).toBe(false);
  });
});

describe('weeping trees', () => {
  const WILLOW = TREES['weeping-willow'];

  it('draws a dome and curtains of branches down to the trunk', () => {
    expect(drawableTree(WILLOW)).toBe(true);
    const solids = crownSolids(WILLOW);
    expect(solids).toHaveLength(5 + CURTAINS);
    expect(solids.every((s) => s.kind === 'blob')).toBe(true);
    const top = WILLOW.height.default;
    const bottoms = solids.map((s) => s.at[1] - s.size[1]);
    const tops = solids.map((s) => s.at[1] + s.size[1]);
    expect(Math.max(...tops)).toBeLessThanOrEqual(top + 1e-9);
    expect(Math.max(...tops)).toBeGreaterThan(top * 0.95);
    // the longest curtain hangs close to the bare trunk
    expect(Math.min(...bottoms)).toBeLessThan(WILLOW.trunk.height + 0.4);
    // curtains hang on a ring around the dome, some longer than others
    const curtains = solids.slice(5);
    for (const c of curtains) expect(Math.hypot(c.at[0], c.at[2])).toBeCloseTo(0.85 * WILLOW.crown_radius, 6);
    expect(new Set(curtains.map((c) => c.size[1])).size).toBeGreaterThan(1);
  });
});

describe('varieties', () => {
  const APPLE = TREES['apple-tree'];

  it('lists the varieties that can be told apart', () => {
    expect(treeVarieties(APPLE).map((v) => v.id)).toEqual(['gala', 'golden-delicious', 'granny-smith', 'reinette-grise']);
    expect(treeVarieties(TREES.oak)).toEqual([]);
    const odd = {
      varieties: [
        { id: 'a', fruits: '#aa0000' },
        { id: 'a', fruits: '#bb0000' }, // repeated
        { id: 'b' }, // no colour
        { id: 'c', fruits: 'red' }, // not a colour
        { id: 'd', flowers: '#ffffff' },
        null,
        {},
      ],
    };
    expect(treeVarieties(odd).map((v) => v.id)).toEqual(['a', 'd']);
    expect(treeVarieties({ varieties: 'no' })).toEqual([]);
  });

  it('colours the fruits of every season that has some, and nothing else', () => {
    const yellow = APPLE.varieties.find((v) => v.id === 'golden-delicious');
    const tree = varietyTree(APPLE, yellow);
    expect(varietyId('apple-tree', yellow)).toBe('apple-tree:golden-delicious');
    expect(tree.seasons.summer.fruits).toEqual({ ...APPLE.seasons.summer.fruits, color: '#e3c534' });
    expect(tree.seasons.autumn.fruits.color).toBe('#e3c534');
    expect(tree.seasons.autumn.fruits.amount).toBe(APPLE.seasons.autumn.fruits.amount);
    // blossom keeps its colour (the variety gives none), seasons without fruits stay without
    expect(tree.seasons.spring.flowers).toEqual(APPLE.seasons.spring.flowers);
    expect(tree.seasons.spring.fruits).toBeUndefined();
    expect(tree.seasons.winter).toEqual(APPLE.seasons.winter);
    // the original is left alone
    expect(APPLE.seasons.summer.fruits.color).toBe('#c8281e');
  });

  it('colours the blossom of a variety', () => {
    const kanzan = TREES['japanese-cherry'].varieties.find((v) => v.id === 'kanzan');
    const tree = varietyTree(TREES['japanese-cherry'], kanzan);
    expect(tree.seasons.spring.flowers.color).toBe('#e87aa6');
    expect(tree.seasons.summer.flowers).toBeUndefined();
  });
});

describe('plants of the water', () => {
  const LILY = TREES['water-lily'];
  const LOTUS = TREES.lotus;

  it('ships a water lily and a lotus the engine can draw', () => {
    expect(LILY.shape).toBe('floating');
    expect(LOTUS.shape).toBe('emergent');
    for (const tree of [LILY, LOTUS]) {
      expect(drawableTree(tree)).toBe(true);
      expect(isWaterPlant(tree)).toBe(true);
      expect(Object.keys(tree.name).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'nl', 'pl', 'pt']);
      expect(tree.seasons.winter.density).toBe(0); // nothing in winter
      expect(flowering(tree)).toBe(true);
    }
    expect(WATER_SHAPES.every((shape) => SHAPES_OF_TREES.includes(shape))).toBe(true);
    expect(isWaterPlant(TREES.oak)).toBe(false);
    expect(isWaterPlant(null)).toBe(false);
  });

  it('tells whether a tree flowers, and in which colour', () => {
    expect(flowerColor(LILY)).toBe(LILY.seasons.summer.flowers.color);
    expect(flowerColor(TREES['cherry-tree'])).toBe(TREES['cherry-tree'].seasons.spring.flowers.color); // no blossom in summer: the spring one
    expect(flowering(TREES.yew)).toBe(false);
    expect(flowerColor(TREES.yew)).toBeNull();
    expect(flowering(null)).toBe(false);
    expect(flowerColor(undefined)).toBeNull();
    expect(flowering({ seasons: { summer: null } })).toBe(false);
  });

  it('keeps them under the water until their foliage is dense enough', () => {
    expect(waterGrowth(0)).toBe(0);
    expect(waterGrowth(WATER_DORMANT)).toBe(0);
    expect(waterGrowth(1)).toBe(1);
    expect(waterGrowth(2)).toBe(1);
    expect(waterGrowth((1 + WATER_DORMANT) / 2)).toBeCloseTo(0.5);
  });

  it('shows nothing in winter, grows in spring and shrinks in autumn', () => {
    const c = climateFor(45);
    for (const tree of [LILY, LOTUS]) {
      const on = (doy) => waterGrowth(treeLook(tree, seasonBlend(doy, c)).density);
      // from the end of November to the beginning of March: nothing on the water
      for (const doy of [335, 350, 365, 1, 15, 32, 59]) expect(on(doy)).toBeLessThanOrEqual(BARE);
      // it comes out in spring and goes on growing until the summer
      expect(on(90)).toBeGreaterThan(BARE);
      expect(on(105)).toBeGreaterThan(on(90));
      expect(on(150)).toBeGreaterThan(on(105));
      expect(on(200)).toBe(1);
      // and goes back in autumn
      expect(on(250)).toBeLessThan(1);
      expect(on(290)).toBeLessThan(on(250));
      expect(on(310)).toBeLessThan(on(290));
      // it flowers in summer only
      expect(treeLook(tree, seasonBlend(200, c)).flowers).toBeTruthy();
      expect(treeLook(tree, seasonBlend(15, c)).flowers).toBeNull();
    }
  });

  it('lays a water lily on the water: pads around its heart, blossoms among them', () => {
    const plant = waterPlant(LILY, 'water-lily');
    expect(plant.pads).toHaveLength(WATER_PADS.floating);
    expect(plant.leaves).toEqual([]);
    expect(plant.flowers).toHaveLength(WATER_FLOWERS.floating);
    const R = LILY.crown_radius;
    for (const pad of plant.pads) {
      expect(Math.hypot(pad.x, pad.z) + pad.r).toBeLessThanOrEqual(R * 1.1); // within the spread of the plant
      expect(pad.r).toBeGreaterThan(0);
    }
    for (const f of plant.flowers) {
      expect(f.y).toBeGreaterThan(0);
      expect(f.y + f.r).toBeLessThanOrEqual(LILY.height.default * 1.01); // no higher than the plant
      expect(Math.hypot(f.x, f.z)).toBeLessThan(R);
    }
    // from the middle outward, so that the first blossoms are in the heart of the plant
    const reach = plant.pads.map((pad) => Math.hypot(pad.x, pad.z));
    expect(reach[0]).toBeLessThan(reach[reach.length - 1]);
    // the same text, the same plant; another one, another plant
    expect(waterPlant(LILY, 'water-lily')).toEqual(plant);
    expect(waterPlant(LILY, 'other')).not.toEqual(plant);
    expect(waterPlant(LILY).pads).toHaveLength(WATER_PADS.floating);
  });

  it('holds the leaves and the blossoms of a lotus over the water, each on its stalk', () => {
    const plant = waterPlant(LOTUS, 'lotus');
    expect(plant.pads).toHaveLength(WATER_PADS.emergent);
    expect(plant.leaves).toHaveLength(WATER_LEAVES);
    expect(plant.flowers).toHaveLength(WATER_FLOWERS.emergent);
    const H = LOTUS.height.default;
    for (const leaf of plant.leaves) {
      expect(leaf.y).toBeGreaterThan(H * 0.3);
      expect(leaf.y).toBeLessThan(H);
      // its stalk leaves the water nearer the heart of the plant than the leaf is
      expect(Math.hypot(...leaf.foot)).toBeLessThanOrEqual(Math.hypot(leaf.x, leaf.z));
    }
    const top = Math.max(...plant.flowers.map((f) => f.y));
    expect(top).toBeCloseTo(H); // the tallest blossom is the height of the plant
    expect(Math.min(...plant.flowers.map((f) => f.y))).toBeGreaterThan(Math.max(...plant.leaves.map((l) => l.y)) * 0.9);
  });
});

describe('plants of the water in the view', async () => {
  const { setCatalog, createVegetation } = await import('../src/engine/catalog.js');
  const day = { winter: 15, spring: 105, summer: 200, autumn: 290 };
  const build = (placements) => {
    setCatalog({ trees: TREES }, 'fr');
    const surfaces = [];
    const veg = createVegetation(placements, surfaces);
    return { veg, surfaces };
  };
  const dots = (g, name) => g.children.find((c) => c.userData.dots === name);
  const drawn = (mesh) => mesh.geometry.drawRange.count;

  it('draws a water lily without a trunk, gone in winter and full in summer', () => {
    const { veg } = build([{ species: 'water-lily', at: [2, 3], scale: 1 }]);
    const g = veg.group.children[0];
    const [trunk, leaves] = g.children;
    expect(trunk.visible).toBe(false);
    const flowers = dots(g, 'flowers');
    const hearts = dots(g, 'hearts');
    expect(flowers && hearts).toBeTruthy();
    expect(dots(g, 'fallen')).toBeUndefined();

    veg.apply(day.winter);
    expect(leaves.visible).toBe(false);
    expect(flowers.visible).toBe(false);
    expect(hearts.visible).toBe(false);

    veg.apply(day.summer);
    expect(leaves.visible).toBe(true);
    expect(flowers.visible).toBe(true);
    expect(hearts.visible).toBe(true);
    const thin = leaves.customDepthMaterial; // (thinned like the foliage, so that the shadow follows)
    expect(thin).toBeTruthy();
    // three blossoms of the five are open, each one whole, with its heart
    const per = flowers.geometry.attributes.position.count / WATER_FLOWERS.floating;
    expect(drawn(flowers)).toBe(3 * per);
    expect(drawn(hearts)).toBe(3 * (hearts.geometry.attributes.position.count / WATER_FLOWERS.floating));
    expect(flowers.material.color.getHexString()).toBe(TREES['water-lily'].seasons.summer.flowers.color.slice(1));
    expect(hearts.material.color.getHexString()).toBe('f2c230'); // the heart keeps its own colour

    // in spring the leaves are out, smaller, and nothing flowers yet
    veg.apply(day.spring);
    expect(leaves.visible).toBe(true);
    expect(flowers.visible).toBe(false);
    veg.apply(day.autumn);
    expect(leaves.visible).toBe(true);
    expect(flowers.visible).toBe(false);
  });

  it('is drawn at its best while the plants are edited, as a ghost when the season shows nothing of it', () => {
    const { veg, surfaces } = build([
      { species: 'water-lily', at: [0, 0], scale: 1, color: '#ff5fa2' },
      { species: 'oak', at: [5, 0], scale: 1 },
    ]);
    const g = veg.group.children[0];
    const leaves = g.children[1];
    const flowers = dots(g, 'flowers');
    const per = flowers.geometry.attributes.position.count / WATER_FLOWERS.floating;
    const [lily, oak] = veg.instances;
    const snow = surfaces.find((e) => e.key === 'leaf:water-lily');
    const whitened = snow.snow;
    expect(whitened).toBeGreaterThan(0);

    veg.apply(day.winter);
    expect(leaves.visible).toBe(false);
    const oakThin = oak.res.thin.value;

    // in the editor, in winter: full grown and in blossom, in the colour chosen for it, but see-through
    veg.setPreview(true);
    expect(leaves.visible).toBe(true);
    expect(flowers.visible).toBe(true);
    expect(lily.res.thin.value).toBe(1);
    expect(drawn(flowers)).toBe(3 * per);
    expect(flowers.material.color.getHexString()).toBe('ff5fa2');
    expect(leaves.material.transparent).toBe(true);
    expect(leaves.material.opacity).toBeLessThan(1);
    expect(flowers.material.transparent).toBe(true);
    expect(dots(g, 'hearts').material.opacity).toBe(leaves.material.opacity);
    // a ghost casts no shadow, is drawn over the water and the ice of the basin, and keeps its colours under snow
    expect(leaves.castShadow).toBe(false);
    expect(leaves.renderOrder).toBeGreaterThan(7);
    expect(flowers.renderOrder).toBe(leaves.renderOrder);
    expect(snow.snow).toBe(0);
    // the trees are left to their season
    expect(oak.res.thin.value).toBe(oakThin);
    expect(oak.leaves.material.transparent).toBe(false);
    expect(oak.leaves.renderOrder).toBe(0);

    // in spring the plant is there, smaller and without a blossom: the editor shows it at its best, not as a ghost
    veg.apply(day.spring);
    expect(lily.res.thin.value).toBe(1);
    expect(flowers.visible).toBe(true);
    expect(leaves.material.transparent).toBe(false);
    expect(leaves.material.opacity).toBe(1);
    expect(flowers.material.opacity).toBe(1);
    expect(leaves.castShadow).toBe(true);
    expect(leaves.renderOrder).toBe(0);
    expect(flowers.renderOrder).toBe(0);

    // out of the editor the season is back, that very day
    veg.setPreview(false);
    expect(lily.res.thin.value).toBeLessThan(1);
    expect(flowers.visible).toBe(false);
    expect(snow.snow).toBe(whitened);
    veg.apply(day.winter);
    expect(leaves.visible).toBe(false);
    expect(leaves.material.transparent).toBe(false);

    // a view built while it is edited (a plant just put in): the preview is set before the first day is applied
    const again = build([{ species: 'lotus', at: [0, 0], scale: 1 }]);
    again.veg.setPreview(true);
    again.veg.apply(day.winter);
    const lotus = again.veg.group.children[0];
    expect(lotus.children[1].visible).toBe(true);
    expect(dots(lotus, 'flowers').visible).toBe(true);
    expect(dots(lotus, 'fruits').visible).toBe(false); // (its seed heads are of the autumn)
    expect(lotus.children[1].material.transparent).toBe(true);
  });

  it('grows the whole plant out of the water: every vertex shrinks toward its foot', () => {
    const { veg } = build([{ species: 'lotus', at: [0, 0], scale: 1 }]);
    const g = veg.group.children[0];
    const leaves = g.children[1];
    const centre = leaves.geometry.attributes.aCentre;
    expect(centre.count).toBe(leaves.geometry.attributes.position.count);
    for (let i = 0; i < centre.count; i += 37) expect([centre.getX(i), centre.getY(i), centre.getZ(i)]).toEqual([0, 0, 0]);
    // the leaves stand over the water, up to about the height of the plant
    leaves.geometry.computeBoundingBox();
    const H = TREES.lotus.height.default;
    expect(leaves.geometry.boundingBox.max.y).toBeGreaterThan(H * 0.8);
    expect(leaves.geometry.boundingBox.max.y).toBeLessThan(H * 1.2);
    expect(leaves.geometry.boundingBox.min.y).toBeGreaterThan(-0.02); // (the foot of a leaning stalk dips in the water)
    // its seed heads follow its blossoms, in autumn
    veg.apply(day.summer);
    expect(dots(g, 'flowers').visible).toBe(true);
    expect(dots(g, 'fruits').visible).toBe(false);
    veg.apply(day.autumn);
    expect(dots(g, 'flowers').visible).toBe(false);
    expect(dots(g, 'fruits').visible).toBe(true);
  });

  it('paints the blossom of a plant in the colour chosen for it, the others keeping theirs', () => {
    const { veg, surfaces } = build([
      { species: 'water-lily', at: [0, 0], scale: 1 },
      { species: 'water-lily', at: [3, 0], scale: 1, color: '#FF5FA2' },
      { species: 'water-lily', at: [6, 0], scale: 1, color: '#ff5fa2' },
      { species: 'water-lily', at: [9, 0], scale: 1, color: 'pink' }, // not a colour: the one of the species
      { species: 'oak', at: [12, 0], scale: 1, color: '#ff0000' }, // nothing to paint on an oak without blossom
      { species: 'cherry-tree', at: [15, 0], scale: 1, color: '#ffd24a' },
    ]);
    veg.apply(day.summer);
    const colour = (i) => dots(veg.group.children[i], 'flowers').material.color.getHexString();
    expect(colour(0)).toBe('f7f3ee');
    expect(colour(1)).toBe('ff5fa2');
    expect(dots(veg.group.children[2], 'flowers').material).toBe(dots(veg.group.children[1], 'flowers').material); // shared
    expect(colour(3)).toBe('f7f3ee');
    expect(dots(veg.group.children[3], 'flowers').material).toBe(dots(veg.group.children[0], 'flowers').material);
    // they all share the foliage of the species: one surface for the snow, whatever the colours
    expect(veg.group.children[1].children[1].material).toBe(veg.group.children[0].children[1].material);
    expect(surfaces.filter((e) => e.key === 'leaf:water-lily')).toHaveLength(1);
    // a tree of the catalog takes a colour too, where it has a blossom
    veg.apply(day.spring);
    expect(dots(veg.group.children[5], 'flowers').material.color.getHexString()).toBe('ffd24a');
    expect(dots(veg.group.children[5], 'fallen').material.color.getHexString()).not.toBe('ffd24a'); // its fallen petals keep theirs
    setCatalog();
  });
});

describe('species of the catalog', async () => {
  const { setCatalog, SPECIES } = await import('../src/engine/catalog.js');

  it('offers each variety as a species and keeps the plain entry for the plans', () => {
    setCatalog({ trees: TREES }, 'fr');
    expect(SPECIES['apple-tree']).toMatchObject({ name: 'Pommier', hidden: true });
    expect(SPECIES['apple-tree:golden-delicious']).toMatchObject({ name: 'Pommier - Golden Delicious (jaune)' });
    expect(SPECIES['apple-tree:golden-delicious'].tree.seasons.summer.fruits.color).toBe('#e3c534');
    expect(SPECIES['apple-tree:gala'].tree.seasons.summer.fruits.color).toBe('#c8281e');
    // a tree without varieties is offered as it is
    expect(SPECIES.oak.hidden).toBeUndefined();
    expect(SPECIES['weeping-willow'].tree.shape).toBe('weeping');
    // a new catalog forgets the previous varieties
    setCatalog({ trees: { oak: TREES.oak } }, 'fr');
    expect(SPECIES['apple-tree:gala']).toBeUndefined();
  });

  it('finds the species typed in the search of the list', () => {
    setCatalog({ trees: TREES }, 'fr');
    const all = Object.entries(SPECIES).filter(([, sp]) => !sp.hidden);
    const ids = (query) => searchSpecies(all, query).map(([id]) => id);
    // nothing typed (or nothing that makes a word): the whole list, as it is
    expect(searchSpecies(all, '')).toBe(all);
    expect(searchSpecies(all, undefined)).toBe(all);
    expect(searchSpecies(all, ' - ')).toBe(all);
    // whatever the case and the accents, from the first letters
    expect(ids('ERABLE')).toEqual(['maple']);
    expect(ids('chên')).toEqual(['oak']);
    expect(ids('ceris')).toEqual(['cherry-tree', 'japanese-cherry:kanzan', 'japanese-cherry:yoshino', 'japanese-cherry:shirotae']);
    // every word typed, in any order; a variety by its own name only
    expect(ids('japon cerisier')).toEqual(['japanese-cherry:kanzan', 'japanese-cherry:yoshino', 'japanese-cherry:shirotae']);
    expect(ids('gala')).toEqual(['apple-tree:gala']);
    expect(ids('cerisier gala')).toEqual([]);
    // by the names the list does not show: botanical name, other languages, keywords, id
    expect(ids('quercus')).toEqual(['oak']);
    expect(ids('kirschbaum')).toEqual(['cherry-tree']);
    expect(ids('olive tree')).toEqual(['olive']);
    expect(ids('weeping-willow')).toEqual(['weeping-willow']);
    // ... from the start of their words only: "pin" is not found inside "weeping"
    expect(ids('pin')).toEqual(['pine', 'stone-pine', 'silver-fir']);
    // best first: a name starting with what is typed, a word of the name starting with it, the name holding it
    // (Sapin), then the other names (the "coconut palm" of Cocotier)
    expect(ids('pal')).toEqual(['canary-palm', 'date-palm', 'japanese-cherry:yoshino', 'coconut-palm']);
    // the species the engine draws by itself have a name and nothing else
    expect(ids('haie')).toEqual(['hedge']);
    expect(ids('zzz')).toEqual([]);
    // a list as the card may hand it: an entry without a name is never found
    expect(
      searchSpecies(
        [
          ['x', {}],
          ['y', null],
          ['oak', { name: 'Chêne' }],
        ],
        'ch',
      ).map(([id]) => id),
    ).toEqual(['oak']);
    expect(searchSpecies([['x', {}]], 'x').map(([id]) => id)).toEqual(['x']); // (but by its id)
    setCatalog();
  });
});

describe('sections of the catalog', async () => {
  const { setCatalog } = await import('../src/engine/catalog.js');
  const { pathKind } = await import('../src/path-art.js');
  const { terraceKind, terraceKindName } = await import('../src/terrace-art.js');
  const { hasWallKind, wallKindName } = await import('../src/wall-art.js');
  const { copingKind, copingKindName } = await import('../src/coping-art.js');
  const { fenceKind, fenceKindName } = await import('../src/fence-art.js');
  const { FENCE_TYPES } = await import('../src/fences.js');

  it('hands each section to what draws it, in the language of the user', () => {
    const surface = { color: '#808080' };
    setCatalog(
      {
        paths: { cinder: { name: { en: 'Cinder' }, kind: 'surface', draft: '#111111', surface } },
        terraces: { marble: { name: { en: 'Marble', fr: 'Marbre' }, draft: '#222222', surface } },
        walls: { flint: { name: { en: 'Flint', fr: 'Silex' }, draft: '#333333', surface } },
        copings: { lead: { name: { en: 'Lead sheet', fr: 'Feuille de plomb' }, surface, drop: 0.04 } },
        fences: { paling: { name: { en: 'Paling', fr: 'Ganivelle' }, draft: '#444444', height: { default: 1 }, surface } },
      },
      'fr',
    );
    expect(pathKind('cinder')).toBeTruthy();
    expect(terraceKindName('marble')).toBe('Marbre');
    expect(wallKindName('flint')).toBe('Silex');
    expect(copingKindName('lead')).toBe('Feuille de plomb');
    expect(fenceKindName('paling')).toBe('Ganivelle');
    expect(FENCE_TYPES.paling).toBe(fenceKind('paling')); // the palette and the views read the same kinds
    // a catalog without these sections (an older one): the card's own kinds only
    setCatalog({});
    expect(pathKind('cinder')).toBeNull();
    expect(terraceKind('marble')).toBeNull();
    expect(hasWallKind('flint')).toBe(false);
    expect(copingKind('lead')).toBeNull();
    expect(copingKind('brick')).toBeTruthy();
    expect(fenceKind('paling')).toBeNull();
    expect(FENCE_TYPES.mesh).toBeTruthy();
    setCatalog();
  });
});

describe('the plants as they are drawn', async () => {
  const THREE = await import('three');
  const { setCatalog, createVegetation, PROXY_LAYER } = await import('../src/engine/catalog.js');
  const build = (placements) => {
    setCatalog({ trees: TREES }, 'fr');
    return createVegetation(placements, []);
  };
  const shown = (veg) => {
    const out = [];
    veg.group.traverse((m) => m.isMesh && m.visible && m.parent.visible && out.push(m));
    return out;
  };

  it('are a few instanced meshes, one for each kind of part, that hold every part that shows, where it is', () => {
    const veg = build([
      { species: 'oak', at: [5, 0], scale: 1 },
      { species: 'oak', at: [-3, 4], scale: 1.2 },
      { species: 'oak', at: [0, -6], scale: 0.9 },
      { species: 'water-lily', at: [2, 3], scale: 1 },
    ]);
    expect(veg.group.children).toHaveLength(4); // (one group a plant: the editor goes by them)
    veg.group.children[1].position.y = 2.5; // (placed on the ground after it was made, as the engine does)
    veg.apply(200);
    const parts = shown(veg);
    const batches = veg.drawn.children;
    expect(batches.every((b) => b.isInstancedMesh)).toBe(true);
    expect(batches.length).toBeLessThan(parts.length);
    expect(batches.reduce((n, b) => n + b.count, 0)).toBe(parts.length);
    // the parts themselves are kept out of sight and out of reach of the rays
    for (const p of parts) expect(p.layers.isEnabled(PROXY_LAYER) && !p.layers.isEnabled(0)).toBe(true);
    for (const b of batches) expect(b.layers.isEnabled(0)).toBe(true);
    // each part is drawn where it stands
    const at = new THREE.Matrix4();
    for (const p of parts) {
      const b = batches.find((x) => x.geometry === p.geometry && x.material === p.material);
      const found = Array.from({ length: b.count }, (_, i) => {
        b.getMatrixAt(i, at);
        return [...at.elements];
      }).some((e) => e.every((v, k) => Math.abs(v - p.matrixWorld.elements[k]) < 1e-6));
      expect(found).toBe(true);
    }
  });

  it('follow the seasons: what the winter takes is not drawn, and comes back in summer', () => {
    const veg = build([
      { species: 'oak', at: [5, 0], scale: 1 },
      { species: 'water-lily', at: [2, 3], scale: 1 },
    ]);
    veg.apply(15);
    const winter = veg.drawn.children.reduce((n, b) => n + b.count, 0);
    expect(winter).toBe(shown(veg).length);
    const lily = veg.group.children[1].children[1];
    const batch = veg.drawn.children.find((b) => b.geometry === lily.geometry);
    expect(batch.count).toBe(0);
    expect(batch.visible).toBe(false);
    veg.apply(200);
    expect(batch.count).toBe(1);
    expect(batch.visible).toBe(true);
    expect(veg.drawn.children.reduce((n, b) => n + b.count, 0)).toBeGreaterThan(winter);
  });

  it('take in the plants added afterwards', () => {
    const veg = build([{ species: 'oak', at: [5, 0], scale: 1 }]);
    veg.apply(200);
    const before = veg.drawn.children.reduce((n, b) => n + b.count, 0);
    veg.addStress(5, { x0: -1, x1: 1, z0: -1, z1: 1 });
    expect(veg.drawn.children.reduce((n, b) => n + b.count, 0)).toBe(shown(veg).length);
    expect(shown(veg).length).toBeGreaterThan(before);
  });
});
