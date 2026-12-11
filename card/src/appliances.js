// Appliances placed in the house: a 3D printer, a washing machine, a dishwasher — the machines that work on their
// own and are worth a look from across the room. Each one is a small model on the floor with a timer over it, and
// it says what it is doing: off, lit, at work (its own animation), in trouble (red, with a warning sign).
//
// Appliance: { id, kind: 'printer3d' | 'washer' | 'dishwasher' | 'dryer' | 'oven', name, at: [x, z], base, lift, rot (degrees),
//              level, room, scope, hidden,
//              state, progress, remaining, problem (entities), unit ('auto' | 's' | 'min'),
//              thumbnail (the picture of the piece being printed), cameras: [entity…], keep (minutes the
//              finished piece stays) }
// Everything here is pure: what a machine is doing, the time it has left, and the outline of the piece read from
// its picture. No three.js, no Home Assistant.

export const KINDS = ['printer3d', 'washer', 'dishwasher', 'dryer', 'oven'];
export const KIND_ICONS = {
  printer3d: 'mdi:printer-3d-nozzle',
  washer: 'mdi:washing-machine',
  dishwasher: 'mdi:dishwasher',
  dryer: 'mdi:tumble-dryer',
  oven: 'mdi:stove',
};
/** Size of each machine (m): width, height, depth. */
export const KIND_SIZE = {
  printer3d: [0.45, 0.52, 0.45],
  washer: [0.6, 0.85, 0.6],
  dishwasher: [0.6, 0.85, 0.6],
  dryer: [0.6, 0.85, 0.6],
  oven: [0.6, 0.6, 0.57],
};
export const STATE_DOMAINS = ['sensor', 'binary_sensor', 'switch', 'input_select', 'select', 'vacuum', 'input_boolean'];
export const NUMBER_DOMAINS = ['sensor', 'number', 'input_number'];
export const PROBLEM_DOMAINS = ['binary_sensor', 'sensor', 'input_boolean'];
export const PICTURE_DOMAINS = ['camera', 'image'];
/** How long the finished piece of a print stays on the plate, in minutes. */
export const KEEP = [1, 240];
export const KEEP_DEFAULT = 30;
/** How high a machine can be lifted over the floor it stands on, in metres: a bench, a plinth, a shelf. */
export const LIFT = [0, 3];

/** What a state says the machine is doing. */
const OFF_WORDS = ['off', 'unavailable', 'unknown', 'none', 'standby', 'disconnected', 'offline', 'poweroff'];
const RUNNING_WORDS = [
  'printing',
  'running',
  'busy',
  'on',
  'active',
  'washing',
  'wash',
  'rinse',
  'spin',
  'drying',
  'cleaning',
  'heating',
  'in_progress',
  'work',
  'started',
  'resumed',
  'play',
];
const DONE_WORDS = ['complete', 'completed', 'finished', 'finish', 'done', 'ready', 'end', 'success'];
const BAD_WORDS = ['error', 'failed', 'failure', 'fault', 'cancelled', 'canceled', 'klipper_error', 'shutdown', 'jam', 'stuck'];

const words = (st) =>
  String((st && st.state) || '')
    .trim()
    .toLowerCase();
const has = (list, state) => list.some((w) => state === w || state.includes(w));

export function newAppliance(id, kind = 'printer3d') {
  return {
    id,
    kind,
    name: '',
    at: null,
    base: 0, // the floor it was placed on, read from the plan
    lift: 0, // how high it stands over that floor: on a bench, on a plinth, on a shelf
    rot: 0,
    level: null,
    room: null,
    scope: 'general',
    hidden: false,
    state: '',
    progress: '',
    remaining: '',
    problem: '',
    unit: 'auto',
    thumbnail: '',
    cameras: [],
    keep: KEEP_DEFAULT,
  };
}

/** The appliance with its defaults filled in and its numbers in range (the stored document is left alone). */
export function normalizeAppliance(raw) {
  const app = { ...newAppliance((raw && raw.id) || 'app', (raw && raw.kind) || 'printer3d'), ...(raw || {}) };
  if (!KINDS.includes(app.kind)) app.kind = 'printer3d';
  app.rot = Number.isFinite(+app.rot) ? ((+app.rot % 360) + 360) % 360 : 0;
  app.lift = Number.isFinite(+app.lift) ? Math.min(LIFT[1], Math.max(LIFT[0], +app.lift)) : 0;
  app.keep = Number.isFinite(+app.keep) ? Math.min(KEEP[1], Math.max(KEEP[0], +app.keep)) : KEEP_DEFAULT;
  app.cameras = Array.isArray(app.cameras) ? app.cameras.filter((e) => typeof e === 'string' && e) : [];
  app.unit = ['auto', 's', 'min'].includes(app.unit) ? app.unit : 'auto';
  return app;
}

export const placed = (app) => !!(app && Array.isArray(app.at));

/** How high a machine stands: the floor it was placed on, plus how high it was lifted over it (m). */
export const standsAt = (app) => (app.base || 0) + (app.lift || 0);

/**
 * How far along a job is, as 0..1, or null when nothing says: a percentage (0..100) or a share (0..1), whichever
 * the sensor gives.
 */
export function progressOf(st) {
  if (!st) return null;
  const v = Number(st.state);
  if (!Number.isFinite(v)) return null;
  const unit = String((st.attributes && st.attributes.unit_of_measurement) || '').trim();
  const share = unit === '%' || v > 1 ? v / 100 : v;
  return Math.min(1, Math.max(0, share));
}

/**
 * How long a job has left, in milliseconds, or null when nothing says. Home Assistant integrations say it in every
 * way there is: a moment it ends (Moonraker's print ETA, OctoPrint's estimated finish time), a number of seconds
 * (OctoPrint), a number of minutes (Bambu Lab), or a clock like 1:23:45. `unit` forces the reading of a bare
 * number when the sensor gives no unit of its own.
 */
export function remainingOf(st, unit = 'auto', now = Date.now()) {
  if (!st) return null;
  const raw = String(st.state || '').trim();
  if (!raw || OFF_WORDS.includes(raw.toLowerCase())) return null;
  const attrs = st.attributes || {};
  const given = String(attrs.unit_of_measurement || '')
    .trim()
    .toLowerCase();
  // a moment: the sensor gives the time the job ends
  if (attrs.device_class === 'timestamp' || /\d{4}-\d{2}-\d{2}t/i.test(raw)) {
    const end = Date.parse(raw);
    return Number.isFinite(end) ? Math.max(0, end - now) : null;
  }
  // a clock: hours:minutes:seconds, or minutes:seconds
  if (/^\d{1,3}:\d{2}(:\d{2})?$/.test(raw)) {
    const parts = raw.split(':').map(Number);
    const [h, m, s] = parts.length === 3 ? parts : [0, parts[0], parts[1]];
    return ((h * 60 + m) * 60 + s) * 1000;
  }
  const v = Number(raw);
  if (!Number.isFinite(v) || v < 0) return null;
  const scale = { s: 1000, min: 60000 };
  if (unit !== 'auto') return v * scale[unit];
  if (['s', 'sec', 'secs', 'second', 'seconds'].includes(given)) return v * 1000;
  if (['min', 'mins', 'minute', 'minutes'].includes(given)) return v * 60000;
  if (['h', 'hr', 'hour', 'hours'].includes(given)) return v * 3600000;
  // no unit at all: a job rarely has more than 600 of anything left in minutes, so a large number is seconds
  return v > 600 ? v * 1000 : v * 60000;
}

/** The time left, written short: 1 h 23, 12 min, 45 s. */
export function remainingText(ms) {
  if (ms === null || ms === undefined) return '';
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h) return `${h} h ${String(m).padStart(2, '0')}`;
  if (m) return `${m} min`;
  return `${total} s`;
}

/**
 * What a machine is doing: { on, running, done, problem, progress, remainingMs, text }.
 *  - `on`: it is not off (or nothing says, and then it is taken as on so that it can be seen)
 *  - `running`: at work — the drum turns, the print head moves
 *  - `done`: the job is over and nothing new has started (what keeps the finished piece on the plate)
 *  - `problem`: the problem entity says yes, or the state itself is an error — red, with a warning sign
 */
export function applianceState(app, states, now = Date.now()) {
  const st = app.state ? states[app.state] : null;
  const state = words(st);
  const progress = progressOf(app.progress ? states[app.progress] : null);
  const remainingMs = remainingOf(app.remaining ? states[app.remaining] : null, app.unit, now);
  const problemSt = app.problem ? states[app.problem] : null;
  const problem = !!problemSt && (words(problemSt) === 'on' || has(BAD_WORDS, words(problemSt))) ? true : has(BAD_WORDS, state);
  const off = !st ? false : OFF_WORDS.includes(state) || state === '';
  // a machine that says it has finished has finished, even when a timer it left behind is still running
  const saidDone = has(DONE_WORDS, state);
  const running = !saidDone && !off && (has(RUNNING_WORDS, state) || (remainingMs !== null && remainingMs > 0));
  const done = !running && (saidDone || (progress !== null && progress >= 0.999));
  return {
    on: !off,
    running: running && !problem,
    done,
    problem,
    progress,
    remainingMs,
    text: running ? remainingText(remainingMs) : '',
  };
}

/** Entity names each 3D printer integration uses, in the order they are looked for. */
const PRINTER_HINTS = {
  // Moonraker / Klipper (HACS), OctoPrint (official), Bambu Lab (HACS), PrusaLink (official)
  state: ['current_print_state', 'printer_state', 'current_state', 'print_status', 'printer_status', 'state'],
  progress: ['print_progress', 'progress', 'job_percentage', 'percentage', 'completion'],
  remaining: ['print_eta', 'remaining_time', 'time_remaining', 'estimated_finish_time', 'print_time_left', 'eta'],
  problem: ['printer_error', 'print_error', 'error', 'problem', 'hms_errors'],
  thumbnail: ['thumbnail', 'cover_image', 'preview'],
};

/**
 * The entities of a 3D printer guessed from one of them: every integration names them after the printer, so the
 * stem of the id given (`sensor.ender3_print_progress` → `ender3`) leads to the others. Returns what was found,
 * ready to be filled in. Works for Moonraker, OctoPrint, Bambu Lab and PrusaLink alike.
 */
export function guessPrinter(entity, ids) {
  const known = Array.from(new Set(ids || []));
  const [, rest] = String(entity || '').split('.');
  if (!rest) return {};
  let stem = rest;
  for (const field of Object.keys(PRINTER_HINTS))
    for (const hint of PRINTER_HINTS[field]) if (stem.endsWith(`_${hint}`)) stem = stem.slice(0, -hint.length - 1);
  if (!stem) return {};
  const out = {};
  for (const [field, hints] of Object.entries(PRINTER_HINTS))
    for (const hint of hints) {
      const found = known.find((id) => {
        const [domain, name] = id.split('.');
        if (name !== `${stem}_${hint}`) return false;
        if (field === 'thumbnail') return domain === 'camera' || domain === 'image';
        if (field === 'problem') return domain === 'binary_sensor' || domain === 'sensor';
        return domain === 'sensor' || domain === 'binary_sensor';
      });
      if (found) {
        out[field] = found;
        break;
      }
    }
  // the camera watching the printer carries the same name
  const cam = known.find(
    (id) => id.startsWith('camera.') && (id === `camera.${stem}` || id.startsWith(`camera.${stem}_`)) && id !== out.thumbnail,
  );
  if (cam) out.cameras = [cam];
  return out;
}

/**
 * Outline of the piece read from its picture: the biggest shape the slicer drew, as a ring of points in -0.5..0.5
 * (x to the right, y up), ready to be extruded. `mask` says which pixels belong to the piece (anything but the
 * background), row by row, `w` x `h`. Returns null when the picture holds nothing usable.
 *
 * The ring is walked with the squares of the marching-squares method, then thinned down so that a few hundred
 * points are left at most: enough for a shape seen from across the room.
 */
export function silhouette(mask, w, h, maxPoints = 160) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : mask[y * w + x] ? 1 : 0);
  let start = -1;
  for (let i = 0; i < w * h; i++)
    if (mask[i]) {
      start = i;
      break;
    }
  if (start < 0) return null;
  // walk the edge of the shape, keeping the inside on the right (Moore neighbourhood)
  const sx = start % w;
  const sy = (start / w) | 0;
  const dirs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  const ring = [];
  let x = sx;
  let y = sy;
  let dir = 0;
  const limit = 8 * (w + h) + 16;
  for (let step = 0; step < limit; step++) {
    ring.push([x, y]);
    // turn left as much as possible, then follow the edge
    let turned = false;
    for (let k = 3; k < 7; k++) {
      const d = dirs[(dir + k) % 4];
      if (at(x + d[0], y + d[1])) {
        dir = (dir + k) % 4;
        x += d[0];
        y += d[1];
        turned = true;
        break;
      }
    }
    if (!turned) break;
    if (x === sx && y === sy) break;
  }
  if (ring.length < 8) return null;
  const keep = Math.max(1, Math.ceil(ring.length / maxPoints));
  const out = [];
  for (let i = 0; i < ring.length; i += keep) out.push(ring[i]);
  // the picture grows downwards, the view upwards; the shape is centred on the plate
  return out.map(([px, py]) => [px / w - 0.5, 0.5 - py / h]);
}

/**
 * Which pixels of a picture belong to the piece: anything that is not the background. A slicer draws the piece on
 * a clear background (an alpha channel, or a plain colour), so a pixel counts when it is opaque and far enough
 * from the colour of the corners.
 */
export function maskOf(data, w, h) {
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, (w * h - 1) * 4];
  let br = 0;
  let bg = 0;
  let bb = 0;
  let opaque = 0;
  for (const i of corners) {
    br += data[i];
    bg += data[i + 1];
    bb += data[i + 2];
    opaque += data[i + 3];
  }
  br /= 4;
  bg /= 4;
  bb /= 4;
  const transparentBackground = opaque / 4 < 32;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (transparentBackground) {
      mask[i] = data[o + 3] > 60 ? 1 : 0;
      continue;
    }
    const far = Math.abs(data[o] - br) + Math.abs(data[o + 1] - bg) + Math.abs(data[o + 2] - bb);
    mask[i] = data[o + 3] > 60 && far > 48 ? 1 : 0;
  }
  return mask;
}
