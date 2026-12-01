// Solar panel fields stuck on the roofs: a grid of panels laid in the plane of a roof face (the normal read by
// engine.pickRoof), each panel linked to the power sensor of its microinverter. Everything here is pure — what a
// field holds, the basis of its plane, where each panel stands, the colour of a production, the panel that fell
// behind, and the grid read from an Enlighten layout — so it is free of three.js and tested on its own.
//
// Field: { id, name, model, anchor: { p: [x, y, z] (centre of the grid), n: [nx, ny, nz] (out of the roof) },
//          rot (degrees, turn of the grid in the plane of the roof), rows, cols, gap (m), landscape, hidden,
//          cells: [{ r, c, entity, serial, hidden }] }
// Units: meters, plan frame (x right, z down the plan, y up).
import { localName } from './catalog-lib.js';

/** Thickness of a panel with its frame (m), and how far it stands off the roof. */
export const PANEL_T = 0.04;
export const PANEL_LIFT = 0.06;

/**
 * The module formats the card knows by itself, with their size standing up (m) and their nominal power (W). The
 * catalog of the house (section `solar`) adds to them and replaces them by id (setSolarCatalog), as it does for
 * the sprinklers and the light fittings.
 */
const BUILTIN_PANELS = [
  { id: 'half-cells-108', name: '108 half-cells (1.76 × 1.13 m)', w: 1.134, h: 1.762, wp: 430 },
  { id: 'half-cells-120', name: '120 half-cells (1.77 × 1.04 m)', w: 1.038, h: 1.765, wp: 400 },
  { id: 'half-cells-132', name: '132 half-cells (1.72 × 1.13 m)', w: 1.134, h: 1.722, wp: 415 },
  { id: 'half-cells-144', name: '144 half-cells (2.38 × 1.10 m)', w: 1.096, h: 2.384, wp: 545 },
  { id: 'cells-60', name: '60 cells (1.65 × 0.99 m)', w: 0.992, h: 1.65, wp: 320 },
  { id: 'cells-72', name: '72 cells (1.96 × 0.99 m)', w: 0.992, h: 1.956, wp: 390 },
  { id: 'cells-36', name: '36 cells (1.20 × 0.54 m)', w: 0.541, h: 1.195, wp: 100 },
];
export const PANELS = [...BUILTIN_PANELS];

/** The module of an id, the first one when it is unknown. */
export const panelModel = (id) => PANELS.find((m) => m.id === id) || PANELS[0];

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const size = (v, def) => (Number.isFinite(+v) && +v > 0 ? +v : def);

/**
 * The modules of the house catalog (`solar` section), by id, with the names of `lang`: they replace the formats of
 * the card that carry the same id, the others are added after them. A module may give the colour of its face and
 * of its frame (an all-black module); without them the view keeps its own.
 */
export function setSolarCatalog(items = {}, lang = 'en') {
  const made = Object.entries(items)
    .map(([id, e]) => ({
      id,
      name: localName(e.name, lang, id),
      brand: typeof e.brand === 'string' ? e.brand : '',
      w: size(e.width, 1),
      h: size(e.height, 1.7),
      wp: size(e.power, 400),
      face: COLOR_RE.test(e.face) ? e.face : '',
      frame: COLOR_RE.test(e.frame) ? e.frame : '',
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const byId = new Map(made.map((m) => [m.id, m]));
  PANELS.length = 0;
  for (const m of BUILTIN_PANELS) PANELS.push(byId.get(m.id) || m);
  for (const m of made) if (!BUILTIN_PANELS.some((b) => b.id === m.id)) PANELS.push(m);
}

export const ROWS = [1, 12];
export const COLS = [1, 24];
export const GAP = [0, 0.5]; // panels touching .. a wide gap between the rails (m)
export const SOLAR_DEFAULT = { model: 'half-cells-108', rows: 2, cols: 4, gap: 0.02, rot: 0, landscape: false };
/** What can be written on each panel of a field: nothing, what it gives now (W), what it gave today (Wh). */
export const LABELS = ['none', 'now', 'today'];

/** The way a field asks for its panels to be written on; a plain yes from an older document means the power. */
export function labelMode(value) {
  if (value === true) return 'now';
  return LABELS.includes(value) ? value : 'none';
}
/** Domains a panel can be linked to: the power sensor of its microinverter. */
export const PANEL_DOMAINS = ['sensor'];

const clamp = (v, [lo, hi], def) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : def);
const unit = (v) => {
  const len = Math.hypot(v[0], v[1], v[2]);
  return len > 1e-9 ? [v[0] / len, v[1] / len, v[2] / len] : [0, 1, 0];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A new field, to be placed on a roof. */
export function newField(id, name = '') {
  // `entity`: what the whole field gives, for panels without a sensor of their own (a string inverter)
  // `labels`: what is written on each panel in the view, one of LABELS
  return { id, name, ...SOLAR_DEFAULT, anchor: null, hidden: false, entity: '', labels: 'none', cells: [] };
}

/** A field with its defaults filled in and its numbers in range (the stored document is left alone). */
export function normalizeField(raw) {
  const f = { ...newField(raw && raw.id ? raw.id : 'solar', (raw && raw.name) || ''), ...(raw || {}) };
  f.model = panelModel(f.model).id;
  f.rows = Math.round(clamp(f.rows, ROWS, SOLAR_DEFAULT.rows));
  f.cols = Math.round(clamp(f.cols, COLS, SOLAR_DEFAULT.cols));
  f.gap = clamp(f.gap, GAP, SOLAR_DEFAULT.gap);
  f.rot = Number.isFinite(+f.rot) ? ((+f.rot % 360) + 360) % 360 : 0;
  f.landscape = !!f.landscape;
  f.labels = labelMode(f.labels);
  f.cells = Array.isArray(f.cells) ? f.cells.filter((c) => c && Number.isFinite(+c.r) && Number.isFinite(+c.c)) : [];
  if (f.anchor && Array.isArray(f.anchor.p) && Array.isArray(f.anchor.n)) f.anchor = { p: f.anchor.p, n: unit(f.anchor.n) };
  else f.anchor = null;
  return f;
}

/** True once a field has been laid on a roof: before that it is only in the list. */
export const placed = (f) => !!(f && f.anchor && Array.isArray(f.anchor.p));

/**
 * Basis of the plane of a field, turned by its `rot`: `u` along the roof (horizontal on a sloped roof, the
 * direction of the ridge), `v` down the slope, `n` out of the roof. Taken as the columns (u, n, v) they are a
 * right-handed frame, which is the frame the meshes of solar-3d.js are given: local x along the roof, y out of
 * it, z down the slope.
 */
export function fieldBasis(n, rotDeg = 0) {
  const N = unit(n);
  let u = cross([0, 1, 0], N); // horizontal, along the eaves
  if (Math.hypot(u[0], u[1], u[2]) < 1e-6) u = [1, 0, 0]; // flat roof: no slope to follow
  u = unit(u);
  const a = ((rotDeg || 0) * Math.PI) / 180;
  if (a) {
    // turn u around the normal (Rodrigues, u ⟂ n so only the cosine and the cross product are left)
    const w = cross(N, u);
    u = unit([u[0] * Math.cos(a) + w[0] * Math.sin(a), u[1] * Math.cos(a) + w[1] * Math.sin(a), u[2] * Math.cos(a) + w[2] * Math.sin(a)]);
  }
  return { u, v: unit(cross(u, N)), n: N };
}

/** Size of one panel of a field: [along u, along v] (m), turned when it lies down. */
export function panelSize(f) {
  const m = panelModel(f.model);
  return f.landscape ? [m.h, m.w] : [m.w, m.h];
}

/** Size of the whole grid of a field: [along u, along v] (m). */
export function fieldSize(f) {
  const [w, h] = panelSize(f);
  return [f.cols * w + (f.cols - 1) * f.gap, f.rows * h + (f.rows - 1) * f.gap];
}

/**
 * Offsets of every panel of a field in the plane of its roof: [{ r, c, du (along u), dv (along v, down the slope) }],
 * row 0 at the top of the field. The grid is centred on the anchor of the field.
 */
export function panelOffsets(f) {
  const [w, h] = panelSize(f);
  const out = [];
  for (let r = 0; r < f.rows; r++)
    for (let c = 0; c < f.cols; c++) {
      if (cellOf(f, r, c).hidden) continue;
      out.push({ r, c, du: (c - (f.cols - 1) / 2) * (w + f.gap), dv: (r - (f.rows - 1) / 2) * (h + f.gap) });
    }
  return out;
}

/** Where a panel stands in the plan frame ([x, y, z]), lifted off the roof so that it is seen over it. */
export function panelPos(f, off, basis = null) {
  const b = basis || fieldBasis(f.anchor.n, f.rot);
  const p = f.anchor.p;
  const lift = PANEL_LIFT + PANEL_T / 2;
  return [
    p[0] + b.u[0] * off.du + b.v[0] * off.dv + b.n[0] * lift,
    p[1] + b.u[1] * off.du + b.v[1] * off.dv + b.n[1] * lift,
    p[2] + b.u[2] * off.du + b.v[2] * off.dv + b.n[2] * lift,
  ];
}

/**
 * Anchor a field needs so that the panel (r, c) sits on the point `p` of a roof whose normal is `n`: what a field
 * dragged by one of its panels becomes, the grabbed panel staying under the pointer.
 */
export function anchorForPanel(f, p, n, r, c) {
  const b = fieldBasis(n, f.rot);
  const [w, h] = panelSize(f);
  const du = (c - (f.cols - 1) / 2) * (w + f.gap);
  const dv = (r - (f.rows - 1) / 2) * (h + f.gap);
  return { p: [0, 1, 2].map((i) => p[i] - b.u[i] * du - b.v[i] * dv), n: [...n] };
}

/** Key of a panel, as the states of the card name it. */
export const panelKey = (fieldId, r, c) => `${fieldId}:${r},${c}`;

/** The stored settings of a panel of a field ({} when it has none yet). */
export function cellOf(f, r, c) {
  return (f.cells || []).find((x) => +x.r === r && +x.c === c) || {};
}

/** The field with the settings of one panel changed (the list of cells is kept small: only what was set). */
export function withCell(f, r, c, patch) {
  const cells = (f.cells || []).filter((x) => !(+x.r === r && +x.c === c));
  const next = { ...cellOf(f, r, c), r, c, ...patch };
  const empty = !next.entity && !next.serial && !next.hidden;
  return { ...f, cells: empty ? cells : [...cells, next] };
}

/** How steep a roof face is, in degrees (0: flat). */
export const tiltOf = (n) => (Math.acos(Math.min(1, Math.abs(unit(n)[1]))) * 180) / Math.PI;

/**
 * Where the panels look, in degrees of the compass (0 north, 90 east), the north of the plan turned by
 * `northOffsetDeg`. null on a flat roof, which looks nowhere in particular.
 */
export function azimuthOf(n, northOffsetDeg = 0) {
  const N = unit(n);
  if (Math.hypot(N[0], N[2]) < 1e-3) return null;
  // the plan frame has x east and z south when its north is up: the compass turns from -z towards +x
  const deg = (Math.atan2(N[0], -N[2]) * 180) / Math.PI;
  return (((deg + (northOffsetDeg || 0)) % 360) + 360) % 360;
}

/** Power of a panel in watts from the state of its sensor, null when it says nothing usable. */
export function panelPower(st) {
  if (!st) return null;
  const v = parseFloat(st.state);
  if (!Number.isFinite(v)) return null;
  const unitStr = String((st.attributes && st.attributes.unit_of_measurement) || 'W')
    .trim()
    .toLowerCase();
  if (unitStr === 'kw') return v * 1000;
  if (unitStr === 'mw') return v * 1e6;
  return v;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** A panel producing less than this share of what its neighbours of the same roof face give has fallen behind. */
export const FAULT_SHARE = 0.25;
/** Below this share of the nominal power, the whole field is resting (night, clouds): nothing is called a fault. */
const AWAKE_SHARE = 0.08;

/**
 * State of every panel of a field: { key: { w, ratio, fault } }. `powers` holds what each panel gives
 * ({ 'r,c': watts }, from the sensor of its microinverter); `total` is what the whole field gives, for panels
 * without a sensor of their own — a string inverter, any installation that is not Enphase — and every panel then
 * shows the same share. `ratio` is the share of the nominal power of the module (0..1), what the colour of the
 * panel follows. A panel is at fault when its neighbours of the same field produce and it does not — a shadow, a
 * microinverter in trouble; told apart only where each panel has its own sensor.
 */
export function fieldState(f, powers, total = null) {
  const wp = panelModel(f.model).wp;
  const offs = panelOffsets(f);
  const known = [];
  const out = {};
  for (const off of offs) {
    const w = powers[`${off.r},${off.c}`];
    if (Number.isFinite(w)) known.push(w);
    out[panelKey(f.id, off.r, off.c)] = { w: Number.isFinite(w) ? w : null, ratio: 0, fault: false };
  }
  const mid = median(known.filter((w) => w > 0));
  const awake = mid > wp * AWAKE_SHARE;
  const share = Number.isFinite(total) && offs.length ? total / offs.length : null;
  for (const off of offs) {
    const cell = out[panelKey(f.id, off.r, off.c)];
    if (cell.w === null && share !== null) cell.w = share; // what the field gives, spread over its panels
    if (cell.w === null) continue;
    cell.ratio = Math.min(1, Math.max(0, cell.w / wp));
    cell.fault = known.length > 1 && awake && Number.isFinite(powers[`${off.r},${off.c}`]) && cell.w < mid * FAULT_SHARE;
  }
  return out;
}

const hex = (v) =>
  Math.round(Math.min(255, Math.max(0, v * 255)))
    .toString(16)
    .padStart(2, '0');

/** The three parts of a colour `#rrggbb` as 0..1, or null when it is not one. */
function rgbOf(colour) {
  if (!COLOR_RE.test(colour || '')) return null;
  const v = parseInt(colour.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/**
 * Colour of a panel giving `ratio` of its nominal power: the dark blue of a resting module (or the colour of the
 * face the catalog gives it), then violet, ember and the gold of full sun. A panel with no sensor keeps the
 * resting colour.
 */
export function panelColour(ratio, face = '') {
  const k = Math.min(1, Math.max(0, ratio || 0));
  const stops = [
    [0, rgbOf(face) || [0.09, 0.11, 0.17]],
    [0.3, [0.25, 0.16, 0.42]],
    [0.6, [0.72, 0.33, 0.25]],
    [0.85, [0.95, 0.62, 0.18]],
    [1, [1, 0.92, 0.55]],
  ];
  let i = 1;
  while (i < stops.length - 1 && k > stops[i][0]) i++;
  const [k0, c0] = stops[i - 1];
  const [k1, c1] = stops[i];
  const m = k1 > k0 ? (k - k0) / (k1 - k0) : 0;
  return `#${c0.map((v, j) => hex(v + (c1[j] - v) * m)).join('')}`;
}

/**
 * Grids read from an Enlighten layout (the arrays of /pv/systems/{id}/array_layout_x.json, as the integration
 * parses them): [{ name, rows, cols, landscape, azimuth, tilt, cells: [{ r, c, serial }] }].
 * The modules of an array carry an offset from its centre in units where a module is 100 x 200 (lying down when it
 * is turned), so the columns and the rows are the groups of their x and of their y.
 */
export function gridsFromLayout(arrays) {
  const out = [];
  for (const arr of Array.isArray(arrays) ? arrays : []) {
    const mods = (arr && Array.isArray(arr.modules) ? arr.modules : []).filter((m) => m && Number.isFinite(+m.x) && Number.isFinite(+m.y));
    if (!mods.length) continue;
    const landscape = mods.filter((m) => +m.w > +m.h).length > mods.length / 2;
    const cols = groupBy(
      mods.map((m) => +m.x),
      (landscape ? 200 : 100) / 2,
    );
    const rows = groupBy(
      mods.map((m) => +m.y),
      (landscape ? 100 : 200) / 2,
    );
    out.push({
      name: String((arr && arr.label) || '').trim(),
      rows: rows.length,
      cols: cols.length,
      landscape,
      azimuth: Number.isFinite(+arr.azimuth) ? +arr.azimuth : null,
      tilt: Number.isFinite(+arr.tilt) ? +arr.tilt : null,
      cells: mods.map((m) => ({
        r: nearest(rows, +m.y),
        c: nearest(cols, +m.x),
        serial: m.serial ? String(m.serial) : '',
        // the drawing can name both the microinverter and the module: Home Assistant may know either one
        serial2: m.module_serial ? String(m.module_serial) : '',
      })),
    });
  }
  return out;
}

/** The values of `xs` gathered in groups no wider than `tol`, as the middle of each group, in order. */
function groupBy(xs, tol) {
  const sorted = [...xs].sort((a, b) => a - b);
  const groups = [];
  for (const x of sorted) {
    const last = groups[groups.length - 1];
    if (last && x - last[0] <= tol) last.push(x);
    else groups.push([x]);
  }
  return groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
}

/** Index of the value of `mids` nearest to `x`. */
function nearest(mids, x) {
  let best = 0;
  for (let i = 1; i < mids.length; i++) if (Math.abs(mids[i] - x) < Math.abs(mids[best] - x)) best = i;
  return best;
}

/**
 * A field of the view filled from a grid read from Enlighten: the number of rows and columns, the orientation, and
 * the serial number of every panel. What belongs to the roof of the house — where the field sits and the slope it
 * lies on — is left alone: Enlighten knows no such thing, only a drawing.
 */
export function applyGrid(f, grid) {
  let out = {
    ...f,
    rows: Math.min(ROWS[1], Math.max(ROWS[0], grid.rows)),
    cols: Math.min(COLS[1], Math.max(COLS[0], grid.cols)),
    landscape: !!grid.landscape,
    cells: [],
  };
  if (grid.name && !f.name) out.name = grid.name;
  // the slope and the heading of the drawing: they say which roof this field goes on, before it is placed
  if (Number.isFinite(grid.azimuth) || Number.isFinite(grid.tilt)) {
    out.drawn = { azimuth: Number.isFinite(grid.azimuth) ? grid.azimuth : null, tilt: Number.isFinite(grid.tilt) ? grid.tilt : null };
  }
  const taken = new Set();
  for (const cell of grid.cells || []) {
    if (cell.r >= out.rows || cell.c >= out.cols) continue;
    taken.add(`${cell.r},${cell.c}`);
    if (cell.serial) out = withCell(out, cell.r, cell.c, { serial: cell.serial, serial2: cell.serial2 || '' });
  }
  // an array is rarely a full rectangle: a slot of the rectangle the drawing leaves empty holds no panel at all
  for (let r = 0; r < out.rows; r++) {
    for (let c = 0; c < out.cols; c++) if (!taken.has(`${r},${c}`)) out = withCell(out, r, c, { hidden: true });
  }
  return out;
}

/** How many panels a field really carries: its slots, minus the ones no panel sits on. */
export const panelCount = (f) => panelOffsets(f).length;

/**
 * Panels of a field matched with the entities of Home Assistant by their serial number: { 'r,c': entityId }.
 * `entities` is [{ entity, text }] — the id and what is searched (its name, its unique id): a panel is matched when
 * its serial number is found in the text of exactly one entity.
 */
export function matchSerials(f, entities) {
  const out = {};
  for (const cell of f.cells || []) {
    for (const serial of [cell.serial, cell.serial2]) {
      const want = String(serial || '').trim();
      if (!want) continue;
      const found = entities.filter((e) =>
        String(e.text || '')
          .toLowerCase()
          .includes(want.toLowerCase()),
      );
      const power = bestSensor(found);
      const energy = bestEnergy(found);
      if (power || energy) {
        out[`${cell.r},${cell.c}`] = { entity: power ? power.entity : '', energy: energy ? energy.entity : '' };
        break; // the microinverter is looked for first, the module only when that gave nothing
      }
    }
  }
  return out;
}

/**
 * Which of the entities that carry the same serial number reads what that panel made today. Home Assistant leaves
 * these off until they are asked for, so there is often none. Null when nothing reads an energy of the day.
 */
export function bestEnergy(found) {
  const ofDay = found.filter((e) => {
    const unit = String(e.unit || '');
    if (e.deviceClass !== 'energy' && unit !== 'Wh' && unit !== 'kWh') return false;
    // a lifetime and a seven-day sensor read an energy too: only the one of the day is wanted
    return /today|jour|day|heute|hoy|oggi|dzi|hoje|vandaag/i.test(String(e.text || ''));
  });
  const sorted = [...ofDay].sort((a, b) => String(a.entity).length - String(b.entity).length);
  return sorted.length ? sorted[0] : null;
}

/**
 * Which of the entities that carry the same serial number gives what that panel produces. An integration holds
 * several per microinverter (what it gives now, when it last reported, its energy of the day), so the one that
 * reads a power in watts comes first, and the shortest name breaks a tie. Null when there is none.
 */
export function bestSensor(found) {
  const rank = (e) => {
    const unit = String(e.unit || '');
    if (e.deviceClass === 'power') return 0;
    if (unit === 'W' || unit === 'kW') return 1;
    if (e.deviceClass === 'energy' || unit === 'Wh' || unit === 'kWh') return 3; // an energy is not a production
    return 2;
  };
  const sorted = [...found].sort((a, b) => rank(a) - rank(b) || String(a.entity).length - String(b.entity).length);
  return sorted.length ? sorted[0] : null;
}
