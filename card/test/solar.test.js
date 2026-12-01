import { describe, expect, it } from 'vitest';

import {
  COLS,
  FAULT_SHARE,
  PANELS,
  PANEL_LIFT,
  PANEL_T,
  anchorForPanel,
  applyGrid,
  azimuthOf,
  cellOf,
  fieldBasis,
  fieldSize,
  fieldState,
  gridsFromLayout,
  bestEnergy,
  bestSensor,
  labelMode,
  matchSerials,
  newField,
  normalizeField,
  panelColour,
  panelCount,
  setSolarCatalog,
  panelKey,
  panelModel,
  panelOffsets,
  panelPos,
  panelPower,
  panelSize,
  placed,
  tiltOf,
  withCell,
} from '../src/solar.js';

const ROOF_N = [0, Math.SQRT1_2, -Math.SQRT1_2]; // a 45° roof facing north
const near = (a, b, d = 6) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], d));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const field = (over = {}) => normalizeField({ id: 'f1', anchor: { p: [0, 3, 0], n: ROOF_N }, ...over });

describe('a field of panels', () => {
  it('fills in its defaults and keeps its numbers in range', () => {
    const f = normalizeField({ id: 'f1', rows: 99, cols: -3, gap: 'x', rot: 400, model: 'nope' });
    expect(f.rows).toBe(12);
    expect(f.cols).toBe(1);
    expect(f.gap).toBe(0.02);
    expect(f.rot).toBe(40);
    expect(f.model).toBe(PANELS[0].id);
    expect(placed(f)).toBe(false);
    expect(normalizeField(null).id).toBe('solar');
    expect(normalizeField({ id: 'f', anchor: { p: [0, 0, 0] } }).anchor).toBe(null);
  });

  it('is placed once it carries the point and the normal of a roof', () => {
    expect(placed(field())).toBe(true);
    expect(placed(newField('f2'))).toBe(false);
  });

  it('lies in the plane of its roof, (u, n, v) right-handed and v down the slope', () => {
    for (const n of [ROOF_N, [0, 1, 0], [0.6, 0.8, 0], [-0.3, 0.5, 0.81]]) {
      for (const rot of [0, 37, 180]) {
        const b = fieldBasis(n, rot);
        expect(dot(b.u, b.n)).toBeCloseTo(0, 6);
        expect(dot(b.u, b.v)).toBeCloseTo(0, 6);
        near(cross3(b.u, b.n), b.v); // columns (u, n, v): a right-handed frame
        expect(Math.hypot(...b.u)).toBeCloseTo(1, 6);
      }
    }
    expect(fieldBasis(ROOF_N).v[1]).toBeLessThan(0); // v goes down the slope
  });

  it('turns its grid around the normal of the roof', () => {
    const straight = fieldBasis(ROOF_N, 0);
    const turned = fieldBasis(ROOF_N, 180);
    near(
      turned.u,
      straight.u.map((x) => -x),
      5,
    );
    expect(dot(turned.n, straight.n)).toBeCloseTo(1, 6);
  });

  it('measures the slope and where the panels look', () => {
    expect(tiltOf(ROOF_N)).toBeCloseTo(45, 4);
    expect(tiltOf([0, 1, 0])).toBeCloseTo(0, 6);
    expect(azimuthOf(ROOF_N)).toBeCloseTo(0, 4); // -z: the north of the plan
    expect(azimuthOf([0, Math.SQRT1_2, Math.SQRT1_2])).toBeCloseTo(180, 4);
    expect(azimuthOf([Math.SQRT1_2, Math.SQRT1_2, 0])).toBeCloseTo(90, 4);
    expect(azimuthOf([Math.SQRT1_2, Math.SQRT1_2, 0], 20)).toBeCloseTo(110, 4);
    expect(azimuthOf([0, 1, 0])).toBe(null); // a flat roof looks nowhere in particular
  });

  it('spreads its panels over the grid, centred on its anchor', () => {
    const f = field({ rows: 2, cols: 3, gap: 0.1 });
    const offs = panelOffsets(f);
    expect(offs).toHaveLength(6);
    const [w, h] = panelSize(f);
    expect(fieldSize(f)).toEqual([3 * w + 2 * 0.1, 2 * h + 0.1]);
    // the middle of the grid is the anchor: the offsets cancel out
    expect(offs.reduce((a, o) => a + o.du, 0)).toBeCloseTo(0, 6);
    expect(offs.reduce((a, o) => a + o.dv, 0)).toBeCloseTo(0, 6);
    // every panel stands off the roof, on the same side as its normal
    const b = fieldBasis(f.anchor.n, f.rot);
    for (const off of offs) {
      const p = panelPos(f, off, b);
      const d = [p[0] - f.anchor.p[0], p[1] - f.anchor.p[1], p[2] - f.anchor.p[2]];
      expect(dot(d, b.n)).toBeGreaterThan(0.05);
    }
  });

  it('turns a panel on its side when the field lies down', () => {
    const up = panelSize(field());
    const flat = panelSize(field({ landscape: true }));
    expect(flat).toEqual([up[1], up[0]]);
  });

  it('keeps only the panels that were given something, and leaves a place out', () => {
    let f = field({ rows: 1, cols: 2 });
    expect(cellOf(f, 0, 0)).toEqual({});
    f = withCell(f, 0, 1, { entity: 'sensor.p2' });
    expect(f.cells).toHaveLength(1);
    expect(cellOf(f, 0, 1).entity).toBe('sensor.p2');
    f = withCell(f, 0, 1, { entity: '' });
    expect(f.cells).toHaveLength(0); // nothing left to keep
    f = withCell(f, 0, 0, { hidden: true });
    expect(panelOffsets(f)).toHaveLength(1); // the hidden place carries no panel
  });
});

describe('a field dragged on its roof', () => {
  it('keeps the panel it was taken by under the pointer', () => {
    const f = field({ rows: 3, cols: 4, gap: 0.05 });
    const point = [4, 5.5, -2];
    const anchor = anchorForPanel(f, point, ROOF_N, 2, 3);
    const moved = { ...f, anchor };
    const off = panelOffsets(moved).find((o) => o.r === 2 && o.c === 3);
    const pos = panelPos(moved, off);
    const lift = PANEL_LIFT + PANEL_T / 2;
    near(
      pos,
      point.map((v, i) => v + ROOF_N[i] * lift),
      6,
    );
  });

  it('takes the slope of the roof it is dropped on', () => {
    const f = field();
    const other = [0.5, 0.5, Math.SQRT1_2 / 1.4142];
    const anchor = anchorForPanel(f, [0, 4, 0], other, 0, 0);
    near(anchor.n, other);
  });
});

describe('the models of the catalog', () => {
  it('replaces a format of the card by its id and adds the others', () => {
    const own = PANELS.length;
    setSolarCatalog(
      {
        'half-cells-108': { name: { en: 'Refined' }, width: 1.14, height: 1.77, power: 440 },
        maxeon: { name: { en: 'Maxeon 3' }, brand: 'SunPower', width: 1.05, height: 1.69, power: 400, face: '#121216' },
      },
      'en',
    );
    expect(PANELS).toHaveLength(own + 1);
    expect(panelModel('half-cells-108')).toMatchObject({ wp: 440, name: 'Refined' });
    expect(panelModel('maxeon')).toMatchObject({ brand: 'SunPower', face: '#121216' });
    // a module of the catalog missing its numbers is not trusted blindly
    setSolarCatalog({ odd: { name: { en: 'Odd' }, width: 0, height: -1, power: 'x' } }, 'en');
    expect(panelModel('odd').w).toBeGreaterThan(0);
    expect(panelModel('odd').wp).toBeGreaterThan(0);
    setSolarCatalog({}, 'en');
    expect(PANELS).toHaveLength(own);
    expect(panelModel('half-cells-108').wp).toBe(430); // the format of the card is back
  });

  it('takes the colour of the face of an all-black module', () => {
    expect(panelColour(0, '#121216')).toBe('#121216');
    expect(panelColour(1, '#121216')).toBe(panelColour(1));
    expect(panelColour(0, 'not a colour')).toBe(panelColour(0));
  });
});

describe('what the panels give', () => {
  it('reads a power whatever its unit', () => {
    expect(panelPower({ state: '250', attributes: { unit_of_measurement: 'W' } })).toBe(250);
    expect(panelPower({ state: '0.25', attributes: { unit_of_measurement: 'kW' } })).toBe(250);
    expect(panelPower({ state: '0.00025', attributes: { unit_of_measurement: 'MW' } })).toBe(250);
    expect(panelPower({ state: '12' })).toBe(12);
    expect(panelPower({ state: 'unavailable' })).toBe(null);
    expect(panelPower(null)).toBe(null);
  });

  it('colours a panel from its share of the nominal power', () => {
    for (const r of [0, 0.3, 0.6, 0.85, 1]) expect(panelColour(r)).toMatch(/^#[0-9a-f]{6}$/);
    expect(panelColour(-5)).toBe(panelColour(0));
    expect(panelColour(12)).toBe(panelColour(1));
    expect(panelColour()).toBe(panelColour(0));
  });

  it('finds the panel that fell behind its neighbours', () => {
    const f = field({ rows: 1, cols: 4 });
    const wp = panelModel(f.model).wp;
    const st = fieldState(f, { '0,0': wp * 0.8, '0,1': wp * 0.8, '0,2': wp * 0.8 * FAULT_SHARE * 0.5, '0,3': wp * 0.75 });
    expect(st[panelKey('f1', 0, 2)].fault).toBe(true);
    expect(st[panelKey('f1', 0, 0)].fault).toBe(false);
    expect(st[panelKey('f1', 0, 0)].ratio).toBeCloseTo(0.8, 6);
  });

  it('spreads what the whole field gives over the panels without a sensor of their own', () => {
    const f = field({ rows: 1, cols: 4 });
    const wp = panelModel(f.model).wp;
    const st = fieldState(f, {}, wp * 4 * 0.5);
    expect(Object.values(st).map((c) => c.ratio)).toEqual([0.5, 0.5, 0.5, 0.5]);
    // nothing is a fault: one sensor for the whole field says nothing about one panel
    expect(Object.values(st).some((c) => c.fault)).toBe(false);
    // a panel with its own sensor keeps what it says
    const mixed = fieldState(f, { '0,0': wp * 0.9 }, wp * 4 * 0.5);
    expect(mixed[panelKey('f1', 0, 0)].ratio).toBeCloseTo(0.9, 6);
    expect(mixed[panelKey('f1', 0, 1)].ratio).toBeCloseTo(0.5, 6);
  });

  it('calls nothing a fault while the whole field rests, and leaves a panel without a sensor alone', () => {
    const f = field({ rows: 1, cols: 3 });
    const st = fieldState(f, { '0,0': 3, '0,1': 2, '0,2': 0 });
    expect(Object.values(st).every((c) => !c.fault)).toBe(true);
    const none = fieldState(f, {});
    expect(none[panelKey('f1', 0, 0)]).toEqual({ w: null, ratio: 0, fault: false });
  });
});

describe('the layout read from Enlighten', () => {
  const layout = [
    {
      label: 'South',
      azimuth: 180,
      tilt: 30,
      modules: [
        { serial: 'A1', x: -50, y: -100, w: 100, h: 200 },
        { serial: 'A2', x: 50, y: -100, w: 100, h: 200 },
        { serial: 'A3', x: -50, y: 100, w: 100, h: 200 },
        { serial: '', x: 50, y: 100, w: 100, h: 200 },
      ],
    },
  ];

  it('reads the rows, the columns and the serial numbers of an array', () => {
    const [grid] = gridsFromLayout(layout);
    expect(grid).toMatchObject({ name: 'South', rows: 2, cols: 2, landscape: false, azimuth: 180, tilt: 30 });
    expect(grid.cells.filter((c) => c.serial)).toHaveLength(3);
    expect(grid.cells[0]).toEqual({ r: 0, c: 0, serial: 'A1', serial2: '' });
  });

  it('sees an array of panels lying down', () => {
    const [grid] = gridsFromLayout([{ modules: [{ x: 0, y: 0, w: 200, h: 100 }] }]);
    expect(grid.landscape).toBe(true);
    expect(grid.azimuth).toBe(null);
  });

  it('leaves out what is not an array of modules', () => {
    expect(gridsFromLayout(null)).toEqual([]);
    expect(gridsFromLayout([null, {}, { modules: [1, { x: 'x', y: 0 }] }])).toEqual([]);
  });

  it('fills a field with the grid, and leaves where it sits on the roof alone', () => {
    const f = field({ rows: 1, cols: 1 });
    const [grid] = gridsFromLayout(layout);
    const out = applyGrid(f, grid);
    expect(out.rows).toBe(2);
    expect(out.cols).toBe(2);
    expect(out.name).toBe('South');
    expect(out.anchor).toEqual(f.anchor);
    expect(cellOf(out, 1, 0).serial).toBe('A3');
    // the slope and the heading of the drawing are kept: they say which roof the field goes on
    expect(out.drawn).toEqual({ azimuth: 180, tilt: 30 });
    // a grid larger than a field can hold is cut to its bounds
    const big = applyGrid(f, { rows: 99, cols: 99, cells: [{ r: 50, c: 50, serial: 'X' }] });
    expect(big.cols).toBe(COLS[1]);
    expect(big.cells.every((c) => c.hidden)).toBe(true); // nothing of the drawing landed inside
    expect(panelCount(big)).toBe(0);
  });

  it('leaves the slots the drawing does not fill empty, so a field is the shape of its array', () => {
    // seven modules in a rectangle of eight: the eighth slot carries no panel at all
    const modules = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ serial: `L${i}`, x: (i % 4) * 100, y: Math.floor(i / 4) * 200 }));
    const out = applyGrid(newField('f'), gridsFromLayout([{ label: 'L', modules }])[0]);
    expect([out.rows, out.cols]).toEqual([2, 4]);
    expect(panelCount(out)).toBe(7);
    expect(cellOf(out, 1, 3).hidden).toBe(true);
    expect(cellOf(out, 1, 2).hidden).toBeFalsy();
  });

  it('keeps no drawing when the layout gives neither slope nor heading', () => {
    expect(applyGrid(newField('f'), { rows: 1, cols: 1, cells: [], azimuth: null, tilt: null }).drawn).toBeUndefined();
  });

  it('links a panel to the sensor that carries its serial number', () => {
    let f = field({ rows: 1, cols: 2 });
    f = withCell(f, 0, 0, { serial: '482024' });
    f = withCell(f, 0, 1, { serial: '' });
    const found = matchSerials(f, [
      { entity: 'sensor.inverter_482024', text: 'sensor.inverter_482024 Inverter 482024' },
      { entity: 'sensor.other', text: 'sensor.other Something else' },
    ]);
    expect(found).toEqual({ '0,0': { entity: 'sensor.inverter_482024', energy: '' } });
  });

  it('takes the production among the several sensors of one microinverter', () => {
    // an integration holds a few entities per microinverter: only the one that reads a power is a production
    const entities = [
      { entity: 'sensor.inverter_482024_last_reported', text: 'inverter 482024 last reported', deviceClass: 'timestamp' },
      { entity: 'sensor.inverter_482024_energy_today', text: 'inverter 482024 energy today', deviceClass: 'energy', unit: 'Wh' },
      { entity: 'sensor.inverter_482024', text: 'inverter 482024', deviceClass: 'power', unit: 'W' },
    ];
    expect(matchSerials(withCell(field({ rows: 1, cols: 1 }), 0, 0, { serial: '482024' }), entities)).toEqual({
      // the energy of the day is taken as well, for what a panel has given since midnight
      '0,0': { entity: 'sensor.inverter_482024', energy: 'sensor.inverter_482024_energy_today' },
    });
    // nothing says which one is a power: the shortest name is the bare sensor of the microinverter
    expect(bestSensor([{ entity: 'sensor.inverter_482024_state' }, { entity: 'sensor.inverter_482024' }]).entity).toBe(
      'sensor.inverter_482024',
    );
    expect(bestSensor([])).toBe(null);
  });

  it('falls back to the serial of the module when nothing carries the one of its microinverter', () => {
    const f = withCell(field({ rows: 1, cols: 1 }), 0, 0, { serial: '482024', serial2: 'MOD-77' });
    const found = matchSerials(f, [{ entity: 'sensor.panneau_mod_77', text: 'sensor.panneau_mod_77 Panneau MOD-77', unit: 'W' }]);
    expect(found).toEqual({ '0,0': { entity: 'sensor.panneau_mod_77', energy: '' } });
  });

  it('tells the energy of the day from the one of a lifetime', () => {
    const day = { entity: 'sensor.inverter_1_energy_today', text: 'inverter 1 energy production today', unit: 'Wh' };
    const life = { entity: 'sensor.inverter_1_lifetime', text: 'inverter 1 lifetime energy', unit: 'Wh' };
    expect(bestEnergy([life, day]).entity).toBe('sensor.inverter_1_energy_today');
    expect(bestEnergy([life])).toBe(null);
    // a power is not an energy, whatever its name says
    expect(bestEnergy([{ entity: 'sensor.inverter_1', text: 'inverter 1 today', deviceClass: 'power', unit: 'W' }])).toBe(null);
  });

  it('reads how a field asks for its panels to be written on', () => {
    expect(labelMode(true)).toBe('now'); // a plain yes from an older document
    expect(labelMode(false)).toBe('none');
    expect(labelMode('today')).toBe('today');
    expect(labelMode('nonsense')).toBe('none');
    expect(normalizeField({ id: 'f', labels: true }).labels).toBe('now');
  });
});

function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
