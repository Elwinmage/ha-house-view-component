import { describe, it, expect } from 'vitest';
import { sameView, viewLabel, legacyViewName, migrateViews, newViewId } from '../src/engine/scene-model.js';

const V = (over = {}) => ({
  name: 'Vue générale',
  pos: [10, 20, 30],
  target: [0, 1, 0],
  zoom: 1.5,
  levels: { g: true, up: true },
  roof: true,
  ...over,
});
const IDS = ['g', 'up'];

describe('telling a view that was moved from one still where the plan puts it', () => {
  it('sees the same view through rounding', () => {
    expect(sameView(V(), V(), IDS)).toBe(true);
    expect(sameView(V(), V({ pos: [10.005, 20, 30] }), IDS)).toBe(true);
    expect(sameView(V(), V({ zoom: 1.505 }), IDS)).toBe(true);
    expect(sameView(V(), V({ name: 'Autre nom' }), IDS)).toBe(true); // the name is not the placement
  });

  it('sees a camera, a zoom, a roof or a level that moved', () => {
    expect(sameView(V(), V({ pos: [10.5, 20, 30] }), IDS)).toBe(false);
    expect(sameView(V(), V({ target: [0, 1, 2] }), IDS)).toBe(false);
    expect(sameView(V(), V({ zoom: 2 }), IDS)).toBe(false);
    expect(sameView(V(), V({ roof: false }), IDS)).toBe(false);
    expect(sameView(V(), V({ levels: { g: true, up: false } }), IDS)).toBe(false);
  });

  it('reads a missing or unknown level as shown, and watches only the levels it is given', () => {
    expect(sameView(V({ levels: {} }), V(), IDS)).toBe(true); // nothing said: every level is shown
    expect(sameView(V(), V({ levels: { g: true, up: true, cellar: false } }), IDS)).toBe(true); // not a level of this plan
    expect(sameView(V(), V({ levels: { g: true, up: false } }), ['g'])).toBe(true); // that level is not watched
    expect(sameView(V({ levels: undefined }), V({ levels: { g: false, up: true } }), IDS)).toBe(false);
  });

  it('answers no without a view to compare, and needs no level at all', () => {
    expect(sameView(null, V(), IDS)).toBe(false);
    expect(sameView(V(), undefined, IDS)).toBe(false);
    expect(sameView(V(), V())).toBe(true);
    expect(sameView(V(), V({ pos: [0, 0] }), IDS)).toBe(false); // a view cut short is not the same
  });
});

const LEVELS = [
  { id: 'g', name: 'Rez-de-chaussée' },
  { id: 'up', name: 'Étage' },
];
const DICT = { view_general: 'General view', view_no_roof: 'No roof', view_top: 'From above', view_cut: 'section', view_nth: 'View {n}' };
const t = (k) => DICT[k] || k;

describe('the name shown for a view', () => {
  it('translates the views of the plan, and names a cutaway after its level', () => {
    expect(viewLabel({ id: 'general' }, t, LEVELS)).toBe('General view');
    expect(viewLabel({ id: 'no_roof' }, t, LEVELS)).toBe('No roof');
    expect(viewLabel({ id: 'top' }, t, LEVELS)).toBe('From above');
    expect(viewLabel({ id: 'cut:up' }, t, LEVELS)).toBe('Étage (section)');
  });

  it('gives way to the name its owner typed', () => {
    expect(viewLabel({ id: 'general', label: 'Depuis la rue' }, t, LEVELS)).toBe('Depuis la rue');
    expect(viewLabel({ id: 'cut:g', label: 'Chez moi' }, t, LEVELS)).toBe('Chez moi');
    expect(viewLabel({ id: 'general', label: '' }, t, LEVELS)).toBe('General view'); // emptied: the plan's name is back
  });

  it('numbers a view saved without a name, and falls back on an unknown id', () => {
    expect(viewLabel({ id: 'v-2' }, t, LEVELS, 4)).toBe('View 5');
    expect(viewLabel({ id: 'cut:gone' }, t, LEVELS, 1)).toBe('View 2'); // level no longer in the plan
    expect(viewLabel({ id: 'v-1', name: 'Vue 1' }, t, LEVELS, 0)).toBe('Vue 1'); // written before the labels
    expect(viewLabel(null, t, LEVELS)).toBe('');
  });
});

describe('views saved before the ids', () => {
  const auto = [{ id: 'general' }, { id: 'no_roof' }, { id: 'cut:g' }, { id: 'cut:up' }, { id: 'top' }];

  it('finds back the view of the plan each came from', () => {
    const old = [
      { name: 'Vue générale', zoom: 1 },
      { name: 'Rez-de-chaussée (coupe)', zoom: 2 },
      { name: 'Dessus', zoom: 3 },
    ];
    expect(migrateViews(old, auto, LEVELS)).toEqual([
      { id: 'general', zoom: 1 },
      { id: 'cut:g', zoom: 2 },
      { id: 'top', zoom: 3 },
    ]);
  });

  it('makes a view of its owner out of one renamed or made by hand, keeping its name', () => {
    const old = [{ name: 'Sans toit' }, { name: 'Depuis la rue' }, { name: '' }];
    expect(migrateViews(old, auto, LEVELS)).toEqual([{ id: 'no_roof' }, { id: 'v-1', label: 'Depuis la rue' }, { id: 'v-2', label: '' }]);
  });

  it('gives the same name to only one view, and leaves a list that already has ids alone', () => {
    const twice = migrateViews([{ name: 'Dessus' }, { name: 'Dessus' }], auto, LEVELS);
    expect(twice.map((v) => v.id)).toEqual(['top', 'v-1']);
    const done = [{ id: 'general', label: 'x' }];
    expect(migrateViews(done, auto, LEVELS)).toBe(done);
  });

  it('knows the name each view of the plan went by', () => {
    expect(legacyViewName({ id: 'general' }, LEVELS)).toBe('Vue générale');
    expect(legacyViewName({ id: 'no_roof' }, LEVELS)).toBe('Sans toit');
    expect(legacyViewName({ id: 'top' }, LEVELS)).toBe('Dessus');
    expect(legacyViewName({ id: 'cut:up' }, LEVELS)).toBe('Étage (coupe)');
    expect(legacyViewName({ id: 'v-1' }, LEVELS)).toBe(null);
    expect(legacyViewName(null, LEVELS)).toBe(null);
  });

  it('hands out an id no view of the list holds', () => {
    expect(newViewId()).toBe('v-1');
    expect(newViewId(new Set(['v-1', 'v-2', 'general']))).toBe('v-3');
  });
});
