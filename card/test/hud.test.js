// Entities shown on the screen rather than on the plan (hud.js), and how the editor puts them there (editors.js).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HUD, HUD_FIRST, HUD_MARGIN, HUD_STEP, hudAt, hudCss, hudDrag, hudSlot, hudStyle, isHud, layerOf } from '../src/hud.js';
import { WorldEditors } from '../src/editors.js';
import { emptyEdits } from '../src/engine/edits.js';

describe('an entity on the screen', () => {
  it('is told by its mount', () => {
    expect(isHud({ mount: HUD })).toBe(true);
    expect(isHud({ mount: 'floor', hud: [0.5, 0.5] })).toBe(false); // a place kept for later is not a mount
    expect(isHud({})).toBe(false);
    expect(isHud(null)).toBe(false);
  });

  it('has a place in shares of the view, kept between 0 and 1', () => {
    expect(hudAt({ hud: [0.25, 0.75] })).toEqual([0.25, 0.75]);
    expect(hudAt({ hud: [-0.3, 1.8] })).toEqual([0, 1]);
    expect(hudAt({ hud: ['0.5', 0.12345] })).toEqual([0.5, 0.123]);
    for (const none of [{}, { hud: null }, { hud: [0.5] }, { hud: [0.5, 'x'] }, { hud: 'top' }, null]) expect(hudAt(none)).toBeNull();
  });

  it('belongs to the layer of its room, or to the general view', () => {
    expect(layerOf({ scope: 'room', layer: 'r6', room: 'r2' })).toBe('r6');
    expect(layerOf({ scope: 'room', room: 'r2' })).toBe('r2'); // an older room entity: the room it stands in
    expect(layerOf({ scope: 'general', room: 'r2' })).toBe('');
    expect(layerOf({ scope: 'level', level: 'l0' })).toBe('');
    expect(layerOf({})).toBe('');
  });

  it('goes at the top of the view, in the middle, under those its layer already has', () => {
    const a = { id: 'a', mount: HUD, scope: 'room', layer: 'r6', hud: [0.2, 0.9] };
    const b = { id: 'b', mount: HUD, scope: 'room', layer: 'r6', hud: [0.8, 0.3] };
    const other = { id: 'c', mount: HUD, scope: 'room', layer: 'r7', hud: [0.5, 0.1] };
    const general = { id: 'd', mount: HUD, scope: 'general', hud: [0.5, 0.1] };
    const onPlan = { id: 'e', mount: 'floor', scope: 'room', layer: 'r6', at: [1, 2], hud: [0.5, 0.1] };
    const waiting = { id: 'f', mount: HUD, scope: 'room', layer: 'r6' }; // no place yet
    const all = [a, b, other, general, onPlan, waiting];
    const under = (n) => [HUD_FIRST[0], Math.round((HUD_FIRST[1] + n * HUD_STEP) * 1000) / 1000]; // (shares are kept to a thousandth)
    expect(hudSlot([], { scope: 'room', layer: 'r6' })).toEqual(HUD_FIRST);
    const next = { id: 'n', mount: HUD, scope: 'room', layer: 'r6' };
    expect(hudSlot([...all, next], next)).toEqual(under(2));
    expect(hudSlot(all, { scope: 'general' })).toEqual(under(1));
    expect(hudSlot(all, { scope: 'room', layer: 'r9' })).toEqual(HUD_FIRST);
    // a long list stops at the bottom of the view
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `m${i}`, mount: HUD, scope: 'general', hud: [0.5, 0.5] }));
    expect(hudSlot(many, { scope: 'general' })).toEqual([HUD_FIRST[0], 1]);
    expect(hudSlot(undefined, {})).toEqual(HUD_FIRST);
  });

  it('is held by the same share of itself as its place in the view: whole inside it everywhere', () => {
    const m = HUD_MARGIN;
    expect(hudCss([0, 0])).toEqual({
      left: `calc(${m}px + (100% - ${2 * m}px) * 0)`,
      top: `calc(${m}px + (100% - ${2 * m}px) * 0)`,
      transform: 'translate(0%, 0%)',
    });
    expect(hudCss([1, 0.5]).transform).toBe('translate(-100%, -50%)');
    expect(hudCss([0.333, 0.1]).transform).toBe('translate(-33.3%, -10%)');
    expect(hudCss([1, 0.5]).left).toBe(`calc(${m}px + (100% - ${2 * m}px) * 1)`);
    const style = hudStyle([0.25, 0.75]);
    expect(style).toBe(
      `left:calc(${m}px + (100% - ${2 * m}px) * 0.25);top:calc(${m}px + (100% - ${2 * m}px) * 0.75);transform:translate(-25%, -75%)`,
    );
    expect(style).toContain('translate'); // (what shows a label of the view)
  });

  it('follows the pointer by the point it is held by, and stays in the view', () => {
    const box = [1000, 600];
    const size = [100, 30];
    const m = HUD_MARGIN;
    // where the label is, for a place: its left edge (the inverse of hudCss)
    const left = (pos, i) => m + pos[i] * (box[i] - 2 * m - size[i]);
    for (const [point, grab] of [
      [
        [500, 300],
        [50, 15],
      ],
      [
        [120, 80],
        [10, 5],
      ],
      [
        [900, 500],
        [99, 29],
      ],
    ]) {
      const pos = hudDrag(point, grab, size, box);
      // the point held is under the pointer (to the rounding of the shares)
      expect(left(pos, 0) + grab[0]).toBeCloseTo(point[0], 0);
      expect(left(pos, 1) + grab[1]).toBeCloseTo(point[1], 0);
    }
    // dragged past an edge it stops against it
    expect(hudDrag([-200, 2000], [50, 15], size, box)).toEqual([0, 1]);
    expect(hudDrag([5000, -50], [50, 15], size, box)).toEqual([1, 0]);
    // a view no wider than the label: in the middle
    expect(hudDrag([10, 10], [5, 5], [300, 30], [300, 600])[0]).toBe(0.5);
  });
});

describe('the editor', () => {
  function setup(entity) {
    const engine = {
      scene: new THREE.Scene(),
      edits: {
        ...emptyEdits(),
        entities: [
          { id: 'e1', entity: 'sensor.x', at: [3, 4], mount: 'floor', scope: 'level', level: 'l0', room: 'r1', ...entity },
          { id: 'e2', entity: 'sensor.y', at: null, mount: HUD, scope: 'general', hud: [0.5, 0.1] },
        ],
      },
      world: { groundAt: () => 0, terrain: null },
      terrainCfg: null,
      commits: 0,
      setPicker() {},
      commit() {
        this.commits++;
      },
    };
    let saved = 0;
    const ed = new WorldEditors(engine, { onChange: (persist = true) => (saved += persist ? 1 : 0) });
    return { ed, engine, s: engine.edits.entities[0], saved: () => saved };
  }

  it('takes an entity off the plan and gives it a place of the view', () => {
    const { ed, engine, s, saved } = setup({ wall: { p: [3, 1, 4], n: [0, 1] }, surf: null });
    ed.editEntity('e1', { mount: HUD });
    expect(s).toMatchObject({ mount: HUD, at: null, wall: null, surf: null, scope: 'general' });
    expect(s.hud).toEqual([HUD_FIRST[0], Math.round((HUD_FIRST[1] + HUD_STEP) * 1000) / 1000]); // under the one the general view already has
    expect(saved()).toBe(1);
    expect(engine.commits).toBe(0); // nothing of the world changed
  });

  it('keeps an entity of a room in the layer of its room', () => {
    const { ed, s } = setup({ scope: 'room', layer: 'r6' });
    ed.editEntity('e1', { mount: HUD });
    expect(s).toMatchObject({ mount: HUD, scope: 'room', layer: 'r6', at: null });
    expect(s.hud).toEqual(HUD_FIRST); // the first one of its room
  });

  it('takes the light source of a light off the plan with it', () => {
    const { ed, engine, s } = setup({ entity: 'light.x', kind: 'spot' });
    ed.editEntity('e1', { mount: HUD });
    expect(s.at).toBeNull();
    expect(engine.commits).toBe(1); // the world is built again, without its source
    // on the screen, a change of the light is no longer one of the world
    ed.editEntity('e1', { kind: 'pendant' });
    expect(engine.commits).toBe(1);
  });

  it('stops waiting for a click on the plan', () => {
    const { ed, s } = setup({ at: null });
    ed.placeEntity('e1');
    expect(ed.placing).toBe('e1');
    ed.editEntity('e1', { mount: HUD });
    expect(ed.placing).toBeNull();
    expect(s.hud).toBeTruthy();
  });

  it('keeps the place an entity had on the screen when it comes back to it', () => {
    const { ed, s } = setup({ hud: [0.9, 0.8] });
    ed.editEntity('e1', { mount: HUD });
    expect(s.hud).toEqual([0.9, 0.8]);
    // back on the plan it is to be placed again, with a click
    ed.editEntity('e1', { mount: 'floor' });
    expect(s).toMatchObject({ mount: 'floor', at: null, hud: [0.9, 0.8] });
  });

  it('drags a label on the screen and saves it when it is dropped', () => {
    const { ed, engine, saved } = setup({ entity: 'light.x' });
    ed.editEntity('e1', { mount: HUD });
    const before = [saved(), engine.commits];
    ed.dragHud('e1', [0.2, 0.6]);
    ed.dragHud('e1', [0.25, 0.65]);
    expect(engine.edits.entities[0].hud).toEqual([0.25, 0.65]);
    expect(saved()).toBe(before[0]); // nothing saved while it moves
    ed.endDrag('e1');
    expect(saved()).toBe(before[0] + 1);
    expect(engine.commits).toBe(before[1]); // a light on the screen: no world to build again
    ed.dragHud('nobody', [0, 0]); // (an entity deleted meanwhile)
  });

  it('writes a place typed by hand', () => {
    const { ed, saved } = setup();
    ed.editEntity('e2', { hud: [1, 0] });
    expect(ed._ent('e2').hud).toEqual([1, 0]);
    expect(saved()).toBe(1);
  });
});
