// RGB LED strips: what the model keeps, where a point is caught, the ribbon and the lamps along the line.
import { describe, it, expect } from 'vitest';
import {
  FIXTURES,
  LED_DEFAULT,
  buildLeds,
  fixtureModel,
  ledColour,
  ledConeMesh,
  ledFixtureMesh,
  ledLamps,
  ledLength,
  ledRibbon,
  ledSpotsAt,
  normalizeLed,
  setLightCatalog,
  snapLed,
} from '../src/leds.js';

const line = (pts) => pts.map(([x, y, z]) => [x, y, z]);

describe('what a strip keeps', () => {
  it('fills in what is missing and holds the rest between bounds', () => {
    const d = normalizeLed(null);
    expect(d).toEqual({
      id: '',
      pts: [],
      frame: 'grid',
      kind: 'strip',
      model: 'spot',
      beam: 'up',
      h: 0.1,
      angle: 35,
      cone: false,
      every: 2,
      y: 0,
      base: null,
      level: null,
      room: null,
      w: LED_DEFAULT.w,
      c: LED_DEFAULT.c,
      entity: '',
      glow: LED_DEFAULT.glow,
      name: '',
      hidden: false,
    });
    const l = normalizeLed({ id: 'a', pts: [[0, 0], [2, 0], ['x', 1]], frame: 'plan', y: 99, w: 9, glow: -4, c: 'red', entity: 'light.a', base: 2.7, level: 'up', room: 'r1', name: 'Cuisine', hidden: 1 }); // prettier-ignore
    expect(l.pts).toEqual([[0, 0], [2, 0]]); // prettier-ignore
    expect([l.frame, l.y, l.w, l.glow, l.c, l.entity, l.base, l.level, l.room, l.name, l.hidden]).toEqual([
      'plan',
      20,
      0.2,
      0,
      LED_DEFAULT.c,
      'light.a',
      2.7,
      'up',
      'r1',
      'Cuisine',
      true,
    ]);
    expect(normalizeLed({ c: '#A1B2C3' }).c).toBe('#A1B2C3');
  });

  it('measures the line it is drawn along', () => {
    expect(ledLength([[0, 0], [3, 0], [3, 4]])).toBe(7); // prettier-ignore
    expect(ledLength([[1, 1]])).toBe(0); // prettier-ignore
    expect(ledLength([])).toBe(0);
  });
});

describe('a point caught while the strip is drawn', () => {
  const walls = [{ a: [0, 0], b: [6, 0], thickness: 0.2, top: 2.5 }];
  const edges = [{ pts: [[0, 4], [6, 4], [6, 8], [0, 8]], y: 0.4 }]; // prettier-ignore

  it('takes the face of a wall of the plan and the height of its top', () => {
    const on = snapLed(2, 0.08, { walls });
    expect(on.at).toEqual([2, 0.1]); // the face of the masonry, not the middle of the wall
    expect(on.y).toBe(2.5);
    expect(snapLed(2, -0.08, { walls }).at).toEqual([2, -0.1]); // the other face
    expect(snapLed(2, 1.2, { walls })).toBeNull(); // too far: the point is left where it was drawn
    expect(snapLed(2, 0.08, { walls, reach: 0 })).toBeNull();
  });

  it('takes the edge of a terrace and the height one walks on there', () => {
    const on = snapLed(3, 4.2, { walls, edges });
    expect(on).toEqual({ at: [3, 4], y: 0.4 });
    expect(snapLed(0.05, 0.05, { walls, edges }).y).toBe(2.5); // the wall is nearer than the terrace
    expect(snapLed(20, 20, { walls, edges })).toBeNull();
  });
});

describe('the strip in the view', () => {
  it('sweeps three faces along the line', () => {
    const g = ledRibbon(line([[0, 1, 0], [2, 1, 0], [2, 1, 3]]), 0.04); // prettier-ignore
    expect(g.getAttribute('position').count).toBe(2 * 3 * 6); // two segments, three faces, two triangles each
    const ys = [...g.getAttribute('position').array].filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeCloseTo(1, 6);
    expect(Math.max(...ys)).toBeCloseTo(1 + 0.04 * 0.6, 6); // the profile stands on the line
  });

  it('stands a few lamps along it, never more than four', () => {
    expect(ledLamps(line([[0, 1, 0], [10, 1, 0]]), 2)).toHaveLength(4); // prettier-ignore
    expect(ledLamps(line([[0, 1, 0], [2, 1, 0]]), 2)).toHaveLength(1); // prettier-ignore
    expect(
      ledLamps(
        line([
          [0, 1, 0],
          [40, 1, 0],
        ]),
        2,
      ),
    ).toHaveLength(4); // and not sixteen: the room keeps room
    const one = ledLamps(
      line([
        [0, 1, 0],
        [10, 1, 0],
      ]),
      0,
    ); // lighting nothing, it still says whether it is on
    expect(one).toHaveLength(1);
    expect(one[0][0]).toBeCloseTo(5, 6);
    const four = ledLamps(
      line([
        [0, 1, 0],
        [10, 1, 0],
      ]),
      2,
    );
    expect(four.map((p) => Math.round(p[0] * 100) / 100)).toEqual([1.25, 3.75, 6.25, 8.75]);
  });

  it('is built once per strip, on the ground outside and on its own floor inside', () => {
    const leds = [
      { id: 'g', pts: [[0, 0], [4, 0]], frame: 'grid', y: 0.3, glow: 2, entity: 'light.g' }, // prettier-ignore
      { id: 'p', pts: [[0, 0], [4, 0]], frame: 'plan', y: 0.1, base: 2.7, level: 'up', room: 'r1', entity: 'light.p' }, // prettier-ignore
      {
        id: 'h',
        pts: [
          [0, 0],
          [4, 0],
        ],
        frame: 'grid',
        hidden: true,
      },
      { id: 'short', pts: [[0, 0]], frame: 'grid' },
    ];
    const { group, strips, lamps } = buildLeds(leds, () => (x, z) => [x, z], () => 12); // prettier-ignore
    expect(strips.map((s) => s.led.id)).toEqual(['g', 'p']); // the hidden one and the one point are left out
    expect(group.children).toHaveLength(4); // the ribbon and its glow, for each
    expect(lamps.map((l) => l.led.id)).toEqual(['g', 'g', 'p', 'p']); // one every 2.5 m of strip
    expect(lamps[0].pos[1]).toBeCloseTo(12.3, 6); // outside: the ground it is drawn on, plus its height
    expect(lamps[2].pos[1]).toBeCloseTo(2.8, 6); // inside: the floor of its own level
    const onLevel = buildLeds([{ id: 'n', pts: [[0, 0], [4, 0]], frame: 'plan', y: 0.1, level: 'up' }], () => (x, z) => [x, z], () => 12, { levelY: () => 3 }); // prettier-ignore
    expect(onLevel.lamps[0].pos[1]).toBeCloseTo(3.1, 6); // no floor kept: the elevation of its level
  });

  it('takes the colour of its entity, and the grey of a cold strip when it is off', () => {
    const [strip] = buildLeds([{ id: 'a', pts: [[0, 0], [4, 0]], frame: 'grid', c: '#ff0000' }], () => (x, z) => [x, z], () => 0).strips; // prettier-ignore
    const off = ledColour(strip, { on: false, color: '#00ff00', brightness: 1 });
    const alsoOff = ledColour(strip, { on: false, color: '#0000ff', brightness: 1 });
    expect(off.glow).toBe(0);
    expect(off.colour.g).toBeLessThan(0.05); // nearly black, and nothing of the colour of its entity
    expect([off.colour.r, off.colour.g, off.colour.b]).toEqual([alsoOff.colour.r, alsoOff.colour.g, alsoOff.colour.b]);
    const on = ledColour(strip, { on: true, color: '#00ff00', brightness: 1 });
    expect([on.colour.r, on.colour.g, on.colour.b]).toEqual([0, 1, 0]);
    expect(on.glow).toBeCloseTo(0.35, 6);
    const dim = ledColour(strip, { on: true, color: '#00ff00', brightness: 0 });
    expect(dim.colour.g).toBeCloseTo(0.35, 6); // dimmed, but still showing
    expect(ledColour(strip, { on: true, brightness: 1 }).colour.r).toBeCloseTo(1, 1); // no colour: the strip's own
    expect(ledColour(strip, null).glow).toBe(0); // no entity at all
  });
});

describe('a line of fittings', () => {
  const at = (pts) => pts.map(([x, y, z]) => [x, y, z]);

  it('sets one every so many metres, from one end to the other', () => {
    expect(ledSpotsAt(at([[0, 0, 0], [10, 0, 0]]), 2).map((p) => p[0])).toEqual([0, 2, 4, 6, 8, 10]); // prettier-ignore
    expect(ledSpotsAt(at([[0, 0, 0], [5, 0, 0]]), 2).map((p) => p[0])).toEqual([0, 2.5, 5]); // prettier-ignore
    expect(
      ledSpotsAt(
        at([
          [0, 0, 0],
          [1, 0, 0],
        ]),
        4,
      ),
    ).toHaveLength(1); // shorter than the step: one in the middle
    expect(
      ledSpotsAt(
        at([
          [0, 0, 0],
          [500, 0, 0],
        ]),
        0.5,
      ),
    ).toHaveLength(60); // never a thousand of them
    const bent = ledSpotsAt(
      at([
        [0, 1, 0],
        [4, 1, 0],
        [4, 1, 4],
      ]),
      4,
    ); // (it follows the bends of the line)
    expect(bent.map((p) => [p[0], p[2]])).toEqual([[0, 0], [4, 0], [4, 4]]); // prettier-ignore
  });

  it('stands its fittings on their posts, the lens looking the way the beam goes', () => {
    const post = fixtureModel('lamppost');
    expect([post.h, post.mast > 0.5]).toEqual([3, true]);
    const up = ledFixtureMesh(at([[0, 0, 0]]), fixtureModel('spot'), { h: 1, w: 0.1, beam: 'up' });
    const down = ledFixtureMesh(at([[0, 0, 0]]), fixtureModel('spot'), { h: 1, w: 0.1, beam: 'down' });
    expect(up.at[0][1]).toBeCloseTo(1, 6); // the light of a spot looking up is thrown from its top
    expect(down.at[0][1]).toBeCloseTo(0, 6); // looking down, from under its head
    const high = ledFixtureMesh(at([[0, 0, 0]]), post, { h: 3, w: 0.26, beam: 'down' });
    expect(high.at[0][1]).toBeCloseTo(3 * post.mast, 6); // under the head of the post, not on the ground
    const ys = [...high.body.getAttribute('position').array].filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeCloseTo(3, 1); // the post stands its full height
  });

  it('lights from its fittings, four of them at most', () => {
    const made = (kind, every) =>
      buildLeds([{ id: 'a', pts: [[0, 0], [20, 0]], frame: 'grid', kind, every, model: 'bollard', beam: 'down', h: 0.7, glow: 3 }], () => (x, z) => [x, z], () => 0); // prettier-ignore
    const line = made('spots', 2);
    expect(line.lamps).toHaveLength(4); // eleven bollards, four light sources
    expect(line.lamps[0].pos[1]).toBeCloseTo(0.7 * fixtureModel('bollard').mast - 0.1, 6);
    expect(line.strips[0].body).toBeTruthy(); // the posts and the heads, unlit
    expect(made('strip', 2).strips[0].body).toBeNull();
  });

  it('takes the fittings of the house catalog, by id, and keeps the rest', () => {
    const was = FIXTURES.map((f) => f.id);
    setLightCatalog({ lamppost: { name: { en: 'Avenue post' }, h: 4.5, mast: 0.9, w: 0.3, beam: 'down', brand: 'Roger Pradier' }, 'wash-wall': { name: { en: 'Wall washer' }, h: 0.3, w: 0.15, beam: 'up' } }, 'en'); // prettier-ignore
    expect(fixtureModel('lamppost')).toMatchObject({ name: 'Avenue post', h: 4.5, brand: 'Roger Pradier' });
    expect(fixtureModel('wash-wall').h).toBe(0.3);
    expect(FIXTURES.map((f) => f.id)).toEqual([...was, 'wash-wall']); // the new one after the card's own
    expect(fixtureModel('spot').name).toBe('Spot'); // untouched
    setLightCatalog({}, 'en');
    expect(FIXTURES.map((f) => f.id)).toEqual(was);
    expect(fixtureModel('lamppost').h).toBe(3);
    expect(fixtureModel('nothing-of-the-sort').id).toBe('spot'); // an id that is gone falls back on the first
  });
});

describe('the beam drawn in the air', () => {
  const at = (pts) => pts.map(([x, y, z]) => [x, y, z]);

  it('opens from the lens, the way the fitting looks, and dies out at its reach', () => {
    const up = ledConeMesh(at([[0, 2, 0]]), { beam: 'up', angle: 45, reach: 3, w: 0.1 });
    const pos = up.getAttribute('position');
    const ys = [...pos.array].filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeCloseTo(2, 6); // it starts at the lens
    expect(Math.max(...ys)).toBeCloseTo(5, 6); // and stops where the light no longer reaches
    const wide = [...pos.array].filter((_, i) => i % 3 === 0);
    expect(Math.max(...wide)).toBeCloseTo(3 * Math.tan(Math.PI / 4), 2); // 45 degrees: as wide as it is long
    // white where it leaves the lens, black where it dies out: added to the view, black adds nothing
    const col = up.getAttribute('color');
    const lit = [...Array(col.count).keys()].map((i) => [pos.getY(i), col.getX(i)]);
    expect(Math.max(...lit.filter(([y]) => y < 2.5).map(([, c]) => c))).toBeCloseTo(1, 2);
    expect(Math.max(...lit.filter(([y]) => y > 4.5).map(([, c]) => c))).toBeCloseTo(0, 2);
    const down = ledConeMesh(at([[0, 3, 0]]), { beam: 'down', angle: 30, reach: 2 });
    const dys = [...down.getAttribute('position').array].filter((_, i) => i % 3 === 1);
    expect([Math.min(...dys), Math.max(...dys)]).toEqual([1, 3]);
    expect(ledConeMesh([], {})).toBeNull();
  });

  it('is built for a line of fittings that lights something, and hidden until it is asked for', () => {
    const line = (glow) =>
      buildLeds([{ id: 'a', pts: [[0, 0], [6, 0]], frame: 'grid', kind: 'spots', model: 'bollard', every: 3, glow }], () => (x, z) => [x, z], () => 0).strips[0]; // prettier-ignore
    const lit = line(3);
    expect(lit.cone).toBeTruthy();
    expect(lit.cone.visible).toBe(false); // the editor and the view decide when it shows
    expect(lit.beam.opacity).toBe(0);
    expect(line(0).cone).toBeNull(); // a line that lights nothing has no beam to draw
    const strip = buildLeds([{ id: 'b', pts: [[0, 0], [6, 0]], frame: 'grid', glow: 3 }], () => (x, z) => [x, z], () => 0).strips[0]; // prettier-ignore
    expect(strip.cone).toBeNull(); // a ribbon has no cone: it is a line of light, not a fitting
  });
});
