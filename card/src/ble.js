// Bluetooth: where a phone or a key tag is, from how loud the scanners of the home hear it (their RSSI). Each scanner
// stands where its device is placed on the plan (a Shelly behind a switch, a proxy), or where it was placed by hand.
// The signal gives a distance (the path loss of a home: d = 10^((tx - rssi) / 10n)), the distances a point, and how
// well they agree the size of the patch drawn: a phone in a pocket is not a dot. Pure: unit-tested.
//
// Kept in the edits: ble: { tx (dBm at 1 m), n (path loss exponent), anchors: { source: { at: [x, z], level, y } } }

export const BLE_TX = -59;
export const BLE_N = 2.7;
/** RSSI kept this long (ms): their median is used, one reading is too noisy. */
export const BLE_WINDOW = 15000;
export const BLE_MIN_RADIUS = 1;
export const BLE_MAX_RADIUS = 8;
/** Colours of the states of a scanner (the editor). */
export const BLE_STATUS_COLORS = {
  ok: '#4cd964',
  silent: '#ffb74d',
  disabled: '#ff5252',
  not_running: '#ff5252',
  firmware: '#ff5252',
  offline: '#9e9e9e',
  no_ble: '#9e9e9e',
};

const num = (v, lo, hi, dflt) => (Number.isFinite(+v) && v !== '' && v !== null ? Math.min(hi, Math.max(lo, +v)) : dflt);

/** The settings whatever was saved. */
export function normalizeBle(raw) {
  const b = raw && typeof raw === 'object' ? raw : {};
  const anchors = {};
  for (const [src, a] of Object.entries(b.anchors || {}))
    if (a && Array.isArray(a.at) && a.at.length === 2 && a.at.every(Number.isFinite))
      anchors[src] = { at: [a.at[0], a.at[1]], level: typeof a.level === 'string' ? a.level : null, y: Number.isFinite(a.y) ? a.y : 0 };
  return { tx: num(b.tx, -100, -30, BLE_TX), n: num(b.n, 1.5, 5, BLE_N), anchors };
}

/** Metres from an RSSI (0.3 to 30 m). */
export function rssiMetres(rssi, tx = BLE_TX, n = BLE_N) {
  const d = 10 ** ((tx - rssi) / (10 * n));
  return Math.min(30, Math.max(0.3, d));
}

/** Readings kept per source: the new ones added, the old ones dropped. `hist`: { source: [{ t, rssi }] }. */
export function keepReadings(hist, seen, now, windowMs = BLE_WINDOW) {
  const out = {};
  for (const [src, list] of Object.entries(hist || {})) out[src] = list.filter((r) => now - r.t <= windowMs);
  for (const s of seen || []) {
    if (!s || !s.source || !Number.isFinite(s.rssi)) continue;
    const t = now - (s.age || 0) * 1000;
    if (now - t > windowMs) continue;
    const list = (out[s.source] ||= []);
    if (!list.some((r) => r.t === t && r.rssi === s.rssi)) list.push({ t, rssi: s.rssi });
  }
  for (const k of Object.keys(out)) if (!out[k].length) delete out[k];
  return out;
}

export const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Where a thing is: { pos: [x, y, z], level, radius, count } from [{ pos: [x, y, z], level, d }] (each scanner that
 * hears it, placed, with its distance). Only the scanners of the level of the nearest are used. null with none.
 */
export function locate(readings) {
  const rs = (readings || []).filter((r) => r && Array.isArray(r.pos) && Number.isFinite(r.d));
  if (!rs.length) return null;
  const nearest = rs.reduce((a, b) => (b.d < a.d ? b : a));
  const same = rs.filter((r) => (r.level || null) === (nearest.level || null));
  const y = nearest.pos[1];
  if (same.length === 1)
    return { pos: [nearest.pos[0], y, nearest.pos[2]], level: nearest.level || null, radius: clampR(nearest.d), count: 1 };
  const w = same.map((r) => 1 / Math.max(0.25, r.d * r.d));
  const W = w.reduce((a, b) => a + b, 0);
  let x = same.reduce((a, r, i) => a + w[i] * r.pos[0], 0) / W;
  let z = same.reduce((a, r, i) => a + w[i] * r.pos[2], 0) / W;
  // Gauss-Newton on Σ w (|p - a| - d)²
  for (let it = 0; it < 30; it++) {
    let a11 = 1e-6;
    let a12 = 0;
    let a22 = 1e-6;
    let b1 = 0;
    let b2 = 0;
    same.forEach((r, i) => {
      const dx = x - r.pos[0];
      const dz = z - r.pos[2];
      const dist = Math.max(1e-3, Math.hypot(dx, dz));
      const res = dist - r.d;
      const jx = dx / dist;
      const jz = dz / dist;
      a11 += w[i] * jx * jx;
      a12 += w[i] * jx * jz;
      a22 += w[i] * jz * jz;
      b1 += w[i] * jx * res;
      b2 += w[i] * jz * res;
    });
    const det = a11 * a22 - a12 * a12;
    const sx = (a22 * b1 - a12 * b2) / det;
    const sz = (a11 * b2 - a12 * b1) / det;
    x -= sx;
    z -= sz;
    if (Math.hypot(sx, sz) < 1e-4) break;
  }
  const err = Math.sqrt(same.reduce((a, r, i) => a + w[i] * (Math.hypot(x - r.pos[0], z - r.pos[2]) - r.d) ** 2, 0) / W);
  const meanD = same.reduce((a, r) => a + r.d, 0) / same.length;
  // two scanners only: a line, not a point — a larger patch
  const radius = clampR(err + meanD * (same.length === 2 ? 0.35 : 0.2));
  return { pos: [x, y, z], level: nearest.level || null, radius, count: same.length };
}

const clampR = (r) => Math.min(BLE_MAX_RADIUS, Math.max(BLE_MIN_RADIUS, r));

/**
 * Where each scanner stands: { source: { pos, level, approx } } — placed by hand first, else where its device is
 * placed (`devicePos`: { deviceId: { pos, level, approx } }).
 */
export function scannerSpots(scanners, devicePos, settings) {
  const out = {};
  for (const s of scanners || []) {
    if (!s.source) continue;
    const a = settings.anchors[s.source];
    if (a) out[s.source] = { pos: [a.at[0], a.y + 1, a.at[1]], level: a.level, approx: false };
    else if (s.device_id && devicePos[s.device_id]) out[s.source] = devicePos[s.device_id];
  }
  return out;
}

/** The marker of a thing found: a phone, keys or a tag, from the icon of its equipment. */
export function bleKind(icon) {
  const i = String(icon || '');
  if (/key/.test(i)) return 'keys';
  if (/watch/.test(i)) return 'watch';
  if (/wallet/.test(i)) return 'wallet';
  if (/bag|backpack/.test(i)) return 'bag';
  if (/phone|cellphone|tablet/.test(i) || !i) return 'phone';
  return 'tag';
}
