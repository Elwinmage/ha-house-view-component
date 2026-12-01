// Cameras placed on the plan: an eye on the wall that turns red when something was seen. The camera rides the same
// list as the other placed labels (`edits.entities`, with kind = 'camera'), so it is placed, dragged, layered and
// hidden exactly like them; what belongs to a camera alone lives here.
//
// Camera: { id, kind: 'camera', entity (camera.*), person, car (the entities that say what was seen),
//           window (minutes a detection stays shown), light (a light to see something at night, with lightAuto to
//           switch it on by itself when its window opens after dark), + the fields of a placed label }
// Nothing here touches three.js or Home Assistant: it is the part that can be tested on its own.

/** What a camera looks like on the plan, and what it becomes once something was seen. */
export const CAM_ICON = 'mdi:cctv';
export const CAM_ALERT_COLOR = '#e53935';

/** What a camera can report, in the order the badges are drawn. */
export const DETECTORS = [
  { key: 'person', icon: 'mdi:account' },
  { key: 'car', icon: 'mdi:car' },
];

export const CAM_DOMAINS = ['camera'];
export const DETECT_DOMAINS = ['binary_sensor', 'sensor', 'input_boolean'];
/** What a camera can switch on to see something after dark. */
export const LIGHT_DOMAINS = ['light', 'switch', 'input_boolean'];
/** How long a detection stays shown, in minutes: the X of "seen less than X minutes ago". */
export const WINDOW = [1, 120];
export const WINDOW_DEFAULT = 5;

export const isCamera = (s) => !!s && s.kind === 'camera';

/** A new camera, to be placed on the plan. */
export function newCamera(id) {
  return {
    id,
    kind: 'camera',
    entity: '',
    person: '',
    car: '',
    light: '', // a light of the place the camera watches, to see something at night
    lightAuto: false, // switch it on by itself when the window of the camera opens after dark
    window: WINDOW_DEFAULT,
    at: null,
    mount: 'wall', // a camera hangs on a wall, where it is usually screwed
    y: 2.4,
    base: 0,
    level: null,
    room: null,
    scope: 'general',
    display: 'icon',
    icon: CAM_ICON,
    color: '',
    label: '',
  };
}

/** The camera with its defaults filled in and its window in range (the stored document is left alone). */
export function normalizeCamera(raw) {
  const cam = { ...newCamera((raw && raw.id) || 'cam'), ...(raw || {}) };
  cam.window = Number.isFinite(+cam.window) ? Math.min(WINDOW[1], Math.max(WINDOW[0], +cam.window)) : WINDOW_DEFAULT;
  cam.lightAuto = !!cam.lightAuto;
  return cam;
}

/**
 * How many objects a detector says it sees: a count when it gives a number (Frigate's `sensor.<cam>_person`), one
 * when it only says yes (a binary sensor), zero when it says no and null when it says nothing usable.
 */
export function detectCount(st) {
  if (!st || st.state === 'unavailable' || st.state === 'unknown') return null;
  const n = Number(st.state);
  if (Number.isFinite(n)) return Math.max(0, Math.round(n));
  if (['on', 'true', 'detected', 'home'].includes(String(st.state).toLowerCase())) return 1;
  if (['off', 'false', 'clear', 'not_home'].includes(String(st.state).toLowerCase())) return 0;
  return null;
}

/** When a state last moved, in milliseconds, or null when it says nothing. */
function changedAt(st) {
  const when = st && (st.last_changed || st.last_updated);
  const ms = when ? Date.parse(when) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/**
 * What a camera has seen: { person: { count, seen, ageMs }, car: {…}, alert, since }.
 *  - `count`: how many are seen right now (0 when they have gone)
 *  - `seen`: something is there, or was there less than `window` minutes ago — what the badge follows
 *  - `alert`: any of them seen, which turns the camera red
 * `now` is the time in milliseconds; the states are those of Home Assistant.
 */
export function detectionState(cam, states, now = Date.now()) {
  const out = { alert: false, since: null };
  const windowMs = (cam.window || WINDOW_DEFAULT) * 60000;
  for (const { key } of DETECTORS) {
    const st = cam[key] ? states[cam[key]] : null;
    const count = detectCount(st);
    const moved = changedAt(st);
    const ageMs = count === null ? null : count > 0 ? 0 : moved === null ? null : Math.max(0, now - moved);
    const seen = count === null ? false : count > 0 || (ageMs !== null && ageMs <= windowMs);
    out[key] = { count: count || 0, seen, ageMs };
    if (seen) {
      out.alert = true;
      if (ageMs !== null && (out.since === null || ageMs < out.since)) out.since = ageMs;
    }
  }
  return out;
}

/**
 * When the view has to look again at a camera even though nothing moved in Home Assistant: the moment its oldest
 * detection leaves the window. In milliseconds from now, or null when there is nothing waiting to expire.
 */
export function nextExpiry(cams, states, now = Date.now()) {
  let soonest = null;
  for (const raw of cams) {
    const cam = normalizeCamera(raw);
    const st = detectionState(cam, states, now);
    for (const { key } of DETECTORS) {
      const one = st[key];
      if (!one || !one.seen || one.count > 0 || one.ageMs === null) continue;
      const left = cam.window * 60000 - one.ageMs;
      if (soonest === null || left < soonest) soonest = Math.max(0, left);
    }
  }
  return soonest;
}

/**
 * The entities that say what a camera sees, guessed from its own id, the way Frigate names them:
 * `camera.drive` → `binary_sensor.drive_person_occupancy`, `sensor.drive_person`, … The first name that exists
 * among the ids of Home Assistant wins; an empty answer leaves the field to the user.
 */
export function guessDetectors(entity, ids) {
  const name = String(entity || '').split('.')[1] || '';
  const known = new Set(ids || []);
  const out = {};
  if (!name) return out;
  // the sub-stream of a camera carries the same name as the main one, less its suffix
  const stems = [name, name.replace(/_(sub|sd|hd|main|stream)$/, '')].filter((v, i, a) => v && a.indexOf(v) === i);
  for (const { key } of DETECTORS) {
    for (const stem of stems) {
      const tries = [
        `binary_sensor.${stem}_${key}_occupancy`,
        `binary_sensor.${stem}_${key}`,
        `binary_sensor.${stem}_${key}_detected`,
        `sensor.${stem}_${key}_count`,
        `sensor.${stem}_${key}`,
      ];
      const found = tries.find((id) => known.has(id));
      if (found) {
        out[key] = found;
        break;
      }
    }
  }
  return out;
}

/**
 * The card shown in the window of a camera: the Advanced Camera Card (the former Frigate card) when it is
 * installed, else the live picture Home Assistant draws by itself. `installed` is the type found in the browser.
 */
export function cameraCardConfig(entity, installed = '') {
  if (installed === 'advanced-camera-card') return { type: 'custom:advanced-camera-card', cameras: [{ camera_entity: entity }] };
  if (installed === 'frigate-card') return { type: 'custom:frigate-card', cameras: [{ camera_entity: entity }] };
  return { type: 'picture-entity', entity, camera_view: 'live', show_name: false, show_state: false };
}

/**
 * What to do with the light of a camera when its window opens: switch it on when a light was linked and asked to
 * come on by itself, it is dark outside and the light is still off. The view then switches it back off as the
 * window closes, so that it only puts out what it put on.
 */
export const lightWanted = (cam, st, night) => !!(cam && cam.light && cam.lightAuto && night && !lightOn(st));

/** Whether a light (or a switch standing in for one) is on. */
export const lightOn = (st) => !!st && ['on', 'open', 'true', 'home'].includes(String(st.state).toLowerCase());

/**
 * Whether it is dark outside, the way the view draws it: the height of the sun of the scene when there is one
 * (so that a season or a time being previewed counts), else what `sun.sun` of Home Assistant says.
 */
export function isNight(sunY, sunState) {
  if (Number.isFinite(sunY)) return sunY <= 0.02;
  return String(sunState || '') === 'below_horizon';
}

/** Which camera card the browser holds, '' when none: the view then draws the picture itself. */
export function advancedCameraCard(registry = typeof customElements === 'undefined' ? null : customElements) {
  if (!registry || typeof registry.get !== 'function') return '';
  for (const tag of ['advanced-camera-card', 'frigate-card']) if (registry.get(tag)) return tag;
  return '';
}
