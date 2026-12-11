// mmWave radars placed on the plan (HLK-LD2450 and the like, through ESPHome): each target a radar reports — its x
// (to the side) and y (straight ahead) from the radar — is drawn as an anonymous point where it stands, never a
// figure. A radar rides the list of the placed labels (`edits.entities`, with kind = 'radar'), placed and dragged as
// they are. Pure: no three.js, no DOM, unit-tested.
//
// Radar: { id, kind: 'radar', targets: [{ x, y }] (the entities of each target), aim (degrees, turned from straight out
// of its wall), flip (its x counted the other way), + the fields of a placed label }

export const RADAR_ICON = 'mdi:radar';
export const RADAR_COLOR = '#80deea';
/** The most targets a radar reports (the LD2450 follows 3). */
export const MAX_TARGETS = 3;
export const isRadar = (s) => !!s && s.kind === 'radar';

/** A new radar, to be placed on the plan. */
export function newRadar(id) {
  return {
    id,
    kind: 'radar',
    entity: '',
    targets: [],
    aim: 0,
    flip: false,
    at: null,
    mount: 'wall',
    y: 1.8,
    base: 0,
    level: null,
    room: null,
    scope: 'general',
    display: 'icon',
    icon: RADAR_ICON,
  };
}

/** The radar with its fields whatever was saved. */
export function normalizeRadar(raw) {
  const r = { ...newRadar((raw && raw.id) || 'radar'), ...(raw || {}) };
  r.targets = (Array.isArray(r.targets) ? r.targets : [])
    .filter((t) => t && typeof t === 'object')
    .slice(0, MAX_TARGETS)
    .map((t) => ({ x: typeof t.x === 'string' ? t.x : '', y: typeof t.y === 'string' ? t.y : '' }));
  r.aim = Number.isFinite(+r.aim) ? Math.max(-180, Math.min(180, +r.aim)) : 0;
  r.flip = !!r.flip;
  return r;
}

/**
 * The targets of a radar found from one of its entities: the `…_target_<n>_x` / `_y` sensors of the same name.
 * [{ x, y }] (ids), at most MAX_TARGETS.
 */
export function guessTargets(entity, ids) {
  const m = /^(sensor\.[a-z0-9_]*?)_?target_?\d+_[xy]$/.exec(String(entity || ''));
  const stem = m
    ? m[1]
    : String(entity || '')
        .replace(/^sensor\./, 'sensor.')
        .replace(/_(x|y|distance|presence)$/, '');
  const known = new Set(ids || []);
  const out = [];
  for (let n = 1; n <= MAX_TARGETS; n++) {
    for (const sep of ['_target_', '_target', 'target_']) {
      const x = `${stem}${sep}${n}_x`;
      const y = `${stem}${sep}${n}_y`;
      if (known.has(x) && known.has(y)) {
        out.push({ x, y });
        break;
      }
    }
  }
  return out;
}

/** A length of a sensor in metres, read in the unit it gives (mm by default: the LD2450). Null when it says nothing. */
export function metres(st) {
  const v = st ? Number(st.state) : NaN;
  if (!Number.isFinite(v)) return null;
  const unit = String((st.attributes && st.attributes.unit_of_measurement) || 'mm').toLowerCase();
  return v / (unit === 'm' ? 1 : unit === 'cm' ? 100 : unit === 'in' ? 39.37 : 1000);
}

/**
 * Where the targets of a radar stand: [[x, y, z]] on the plan. `anchor`: { pos, normal } of the radar (its wall: the
 * normal points into the room); `ground`: the height of the floor the points are drawn on. A target at 0, 0 is none.
 */
export function radarPoints(radar, states, anchor, ground = 0) {
  const r = normalizeRadar(radar);
  if (!anchor) return [];
  const n = anchor.normal || [0, 1];
  const base = Math.atan2(n[0], n[1]) + (r.aim * Math.PI) / 180;
  const fwd = [Math.sin(base), Math.cos(base)];
  // its right, looking out of the radar: the forward turned a quarter clockwise seen from above
  const right = [-fwd[1], fwd[0]];
  const out = [];
  for (const t of r.targets) {
    const x = metres(states && states[t.x]);
    const y = metres(states && states[t.y]);
    if (x === null || y === null || (x === 0 && y === 0) || y < 0) continue;
    const side = r.flip ? -x : x;
    const r2 = (v) => Math.round(v * 100) / 100;
    out.push([r2(anchor.pos[0] + fwd[0] * y + right[0] * side), r2(ground), r2(anchor.pos[2] + fwd[1] * y + right[1] * side)]);
  }
  return out;
}
