import { describe, expect, it } from 'vitest';

import { HouseEngine } from '../src/engine.js';

/** Just what the answers of what the house hides need from an engine: a view that can be turned. */
function engine() {
  const e = Object.create(HouseEngine.prototype);
  e.view = 'a';
  e.shown = 'all';
  e._viewSig = () => e.view;
  e._visSig = () => e.shown;
  e._inFrame = false;
  return e;
}
const later = (ms) => {
  const t = performance.now() + ms;
  while (performance.now() < t);
};

describe('what the house hides of the labels', () => {
  it('is asked once for a view, and again once the view changed', () => {
    const e = engine();
    let asked = 0;
    const test = () => (asked++, true);
    expect(e._hiddenAt('a', test)).toBe(true);
    expect(e._hiddenAt('a', test)).toBe(true);
    expect(asked).toBe(1);
    e.view = 'b';
    later(160);
    e._hiddenAt('a', test);
    expect(asked).toBe(2);
  });

  it('is asked again a few labels a frame while the camera moves, the oldest answers first', () => {
    const e = engine();
    const asked = [];
    const slow = (k) => () => {
      asked.push(k);
      later(3); // (more than the budget of a frame: one label a frame)
      return false;
    };
    for (const k of ['a', 'b', 'c']) e._hiddenAt(k, slow(k));
    asked.length = 0;
    e.view = 'b';
    later(160);
    e._inFrame = true;
    for (const k of ['a', 'b', 'c']) e._hiddenAt(k, slow(k)); // (placed in a frame: the old answers are kept)
    expect(asked).toEqual([]);
    e._inFrame = false;
    e._refreshHidden();
    e._refreshHidden();
    e._refreshHidden();
    expect(asked).toHaveLength(3);
    expect(new Set(asked).size).toBe(3);
    e._refreshHidden();
    expect(asked).toHaveLength(3); // (all up to date)
  });

  it('starts again from nothing when a level or the roof is shown or hidden, and forgets the labels gone', () => {
    const e = engine();
    let hidden = true;
    expect(e._hiddenAt('a', () => hidden)).toBe(true);
    hidden = false;
    e.shown = 'no roof';
    expect(e._hiddenAt('a', () => hidden)).toBe(false);
    for (const view of ['b', 'c', 'd', 'e']) {
      e.view = view;
      later(160);
      e._hiddenAt('kept', () => false);
      e._refreshHidden();
    }
    expect(e._occ.has('a')).toBe(false);
    expect(e._occ.has('kept')).toBe(true);
  });
});
