// Cameras placed on the plan: an eye on the wall that turns red when something was seen. The camera rides the same
// list as the other placed labels (`edits.entities`, with kind = 'camera'), so it is placed, dragged, layered and
// hidden exactly like them; what belongs to a camera alone lives here.
//
// Camera: { id, kind: 'camera', entity (camera.*), person, car, truck, dog, cat… (the entities that say what was
//           seen, one per key of DETECTORS), model (an object of the catalog of category camera), aim, tilt, fov, range,
//           cone (its field of view drawn on the plan),
//           window (minutes a detection stays shown), light (a light to see something at night, with lightAuto to
//           switch it on by itself when its window opens after dark), + the fields of a placed label }
// Nothing here touches three.js or Home Assistant: it is the part that can be tested on its own.

/** What a camera looks like on the plan, and what it becomes once something was seen. */
export const CAM_ICON = 'mdi:cctv';
export const CAM_ALERT_COLOR = '#e53935';

/**
 * What a camera can report, in the order the badges are drawn. `names`: how the integrations call it in the ids of
 * their entities (Frigate: `car`, Reolink: `vehicle`; Reolink: `animal`, before: `pet`).
 */
export const DETECTORS = [
  { key: 'person', icon: 'mdi:account', names: ['person', 'people', 'human'] },
  { key: 'car', icon: 'mdi:car', names: ['car', 'vehicle'] },
  { key: 'truck', icon: 'mdi:truck', names: ['truck', 'bus'] },
  { key: 'motorcycle', icon: 'mdi:motorbike', names: ['motorcycle', 'motorbike'] },
  { key: 'bicycle', icon: 'mdi:bicycle', names: ['bicycle', 'bike'] },
  { key: 'dog', icon: 'mdi:dog', names: ['dog'] },
  { key: 'cat', icon: 'mdi:cat', names: ['cat'] },
  { key: 'bird', icon: 'mdi:bird', names: ['bird'] },
  { key: 'animal', icon: 'mdi:paw', names: ['animal', 'pet'] },
  { key: 'package', icon: 'mdi:package-variant-closed', names: ['package', 'parcel'] },
];
/** The detectors always offered in the editor; the others fold under "more". */
export const MAIN_DETECTORS = ['person', 'car'];

/** What a camera sees when neither its model nor its owner says: a common lens, a common reach. */
export const DEFAULT_SPEC = { hfov: 90, vfov: 50, range: 10 };
/** Limits of what can be set by hand: angle of view (degrees), reach (m), aim (degrees), tilt (degrees down). */
export const FOV = [10, 360];
export const RANGE = [1, 60];
export const AIM = [-180, 180];
export const TILT = [-30, 90];
export const TILT_DEFAULT = 25;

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
    ...Object.fromEntries(DETECTORS.filter((d) => !MAIN_DETECTORS.includes(d.key)).map((d) => [d.key, ''])),
    model: '', // the model of the catalog (objects of category camera): its look and its angle of view
    aim: 0, // degrees: turned from straight out of its wall (or from the north of the plan, off a wall)
    tilt: TILT_DEFAULT, // degrees under the horizon
    fov: 0, // angle of view set by hand (degrees), 0: the one of its model
    range: 0, // reach set by hand (m), 0: the one of its model
    cone: true, // its field of view drawn on the plan
    intruder: true, // someone seen by it while nobody is home is a critical alarm (critical.js)
    source: '', // where its detectors come from: 'frigate' | 'device' (its own integration) | '' (by hand / by name)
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
  const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== '' && v !== null ? Math.min(hi, Math.max(lo, +v)) : d);
  cam.aim = num(cam.aim, AIM[0], AIM[1], 0);
  cam.tilt = num(cam.tilt, TILT[0], TILT[1], TILT_DEFAULT);
  cam.fov = +cam.fov ? num(cam.fov, FOV[0], FOV[1], 0) : 0;
  cam.range = +cam.range ? num(cam.range, RANGE[0], RANGE[1], 0) : 0;
  cam.cone = cam.cone !== false;
  cam.model = typeof cam.model === 'string' ? cam.model : '';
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
  // (Reolink: `camera.drive_fluent`, `camera.drive_clear`, `camera.drive_snapshots_fluent_lens_0`…)
  const stems = [name, cameraStem(name), name.replace(/_(sub|sd|hd|main|stream)$/, '')].filter((v, i, a) => v && a.indexOf(v) === i);
  for (const { key, names } of DETECTORS) {
    search: for (const stem of stems) {
      for (const n of names) {
        const tries = [
          `binary_sensor.${stem}_${n}_occupancy`,
          `binary_sensor.${stem}_${n}`,
          `binary_sensor.${stem}_${n}_detected`,
          `binary_sensor.${stem}_${n}_detection`,
          `sensor.${stem}_${n}_count`,
          `sensor.${stem}_${n}`,
        ];
        const found = tries.find((id) => known.has(id));
        if (found) {
          out[key] = found;
          break search;
        }
      }
    }
  }
  return out;
}

/** The name of a camera less the suffix of its stream (Reolink: fluent / clear / balanced, a lens, its snapshots). */
export function cameraStem(name) {
  return String(name || '')
    .replace(/_lens_\d+$/, '')
    .replace(/_(snapshots_)?(fluent|clear|balanced|sub|sd|hd|main|stream|ext)$/, '')
    .replace(/_snapshots$/, '');
}

/**
 * The detectors of a camera found among the entities of its own device (the registry of Home Assistant,
 * `hass.entities`): the way Reolink, UniFi Protect or the other integrations give them, whatever their ids became
 * after a rename. A sibling binary sensor whose id or translation key ends with a name of DETECTORS wins.
 */
export function deviceDetectors(entity, registry) {
  const reg = registry || {};
  const own = reg[entity];
  const out = {};
  if (!own || !own.device_id) return out;
  const siblings = Object.values(reg).filter(
    (e) => e && e.device_id === own.device_id && String(e.entity_id || '').startsWith('binary_sensor.') && !e.hidden,
  );
  for (const { key, names } of DETECTORS) {
    const hit = (e) => {
      const obj = String(e.entity_id)
        .split('.')[1]
        .replace(/_lens_\d+$/, '');
      const tk = String(e.translation_key || '');
      return names.some((n) => tk === n || tk === `${n}_detection` || obj.endsWith(`_${n}`) || obj.endsWith(`_${n}_detected`));
    };
    const found = siblings.filter(hit).sort((a, b) => a.entity_id.length - b.entity_id.length)[0];
    if (found) out[key] = found.entity_id;
  }
  return out;
}

/** The cameras Frigate gives (`hass.entities` of platform frigate): their entity ids. */
export function frigateCameras(registry) {
  return Object.values(registry || {})
    .filter((e) => e && e.platform === 'frigate' && String(e.entity_id || '').startsWith('camera.'))
    .map((e) => e.entity_id)
    .sort();
}

/**
 * The camera of Frigate that is the same as `entity` (seen by another integration): the one of the same name, less
 * the suffix of its stream. '' when none.
 */
export function frigateTwin(entity, frigate) {
  if (!entity || !frigate || !frigate.length) return '';
  if (frigate.includes(entity)) return entity;
  const stem = tidy(cameraStem(String(entity).split('.')[1]));
  if (!stem) return '';
  return frigate.find((f) => tidy(cameraStem(f.split('.')[1])) === stem) || '';
}

/**
 * The detectors to fill for a camera, and where they come from: { source: 'frigate' | 'device' | 'name' | '', from
 * (the camera of Frigate, when it is the source), found: { person: id, … } }. Frigate is taken first when it watches
 * the same camera (its detection of people, cars and animals is usually the better one), unless `prefer` says
 * 'device'; then the detectors of the device of the camera (Reolink…); then those whose ids are named after the
 * camera.
 */
export function camDetectors(entity, hass, prefer = 'frigate', frigateCam = '') {
  const reg = (hass && hass.entities) || {};
  const ids = Object.keys((hass && hass.states) || {});
  const twin = frigateCam || frigateTwin(entity, frigateCameras(reg));
  const fromFrigate = twin ? guessDetectors(twin, ids) : {};
  const fromDevice = deviceDetectors(entity, reg);
  const byName = guessDetectors(entity, ids);
  const has = (o) => Object.keys(o).length > 0;
  if (prefer !== 'device' && has(fromFrigate)) return { source: 'frigate', from: twin, found: fromFrigate };
  if (has(fromDevice)) return { source: 'device', from: '', found: { ...byName, ...fromDevice } };
  if (has(byName)) return { source: 'name', from: '', found: byName };
  return { source: '', from: '', found: {} };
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

// ---------------------------------------------------------------- model and field of view

/** The cameras of the catalog: its objects of category camera, by id. */
export function cameraModels(objects) {
  return Object.fromEntries(Object.entries(objects || {}).filter(([, e]) => e && e.category === 'camera'));
}

/**
 * What a camera sees: { hfov, vfov, range } — what was set by hand, else what its model of the catalog says, else
 * a common lens. A lens of 360° (a fisheye) sees all around.
 */
export function cameraSpec(cam, entry) {
  const lens = (entry && entry.camera) || {};
  const hfov = cam.fov || lens.hfov || DEFAULT_SPEC.hfov;
  const vfov = lens.vfov || Math.min(DEFAULT_SPEC.vfov * (hfov / DEFAULT_SPEC.hfov), 120);
  return {
    hfov: Math.min(FOV[1], Math.max(FOV[0], hfov)),
    vfov: Math.min(170, Math.max(5, vfov)),
    range: cam.range || lens.range || DEFAULT_SPEC.range,
  };
}

const tidy = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

/**
 * The model of the catalog a camera is, read from the device Home Assistant knows it by: the model of the device
 * (`RLC-810A`, `E1 Outdoor PoE`…) against the `models` each camera of the catalog lists, the longest match winning
 * (`RLC-810A` before `RLC-81`). `device`: { manufacturer, model, hw_version }. The id of the entry, or ''.
 */
export function matchModel(models, device) {
  if (!device) return '';
  const said = [device.model, device.hw_version, device.model_id].map(tidy).filter(Boolean);
  const maker = tidy(device.manufacturer);
  let best = '';
  let bestLen = 0;
  for (const [id, entry] of Object.entries(models || {})) {
    const lens = (entry && entry.camera) || {};
    const brand = tidy(lens.brand);
    if (brand && maker && !maker.includes(brand) && !brand.includes(maker)) continue;
    for (const raw of lens.models || []) {
      const m = tidy(raw);
      if (!m || m.length <= bestLen) continue;
      if (said.some((s) => s === m || s.startsWith(m) || s.includes(m))) {
        best = id;
        bestLen = m.length;
      }
    }
  }
  return best;
}

/** The device of a camera entity in the registries of Home Assistant, or null. */
export function cameraDevice(hass, entityId) {
  const e = hass && hass.entities && hass.entities[entityId];
  return (e && e.device_id && hass.devices && hass.devices[e.device_id]) || null;
}

/**
 * Where a camera looks, in the frame of the plan: { yaw (radians, around the vertical, 0 toward +z), tilt
 * (radians under the horizon) }. On a wall it looks straight out of it (`normal`: [nx, nz]), turned by its aim; off
 * a wall its aim is taken from +z of the plan.
 */
export function cameraAim(cam, normal = null) {
  const base = normal && (normal[0] || normal[1]) ? Math.atan2(normal[0], normal[1]) : 0;
  return { yaw: base + ((cam.aim || 0) * Math.PI) / 180, tilt: ((cam.tilt ?? TILT_DEFAULT) * Math.PI) / 180 };
}

/** The kinds of things seen (keys of DETECTORS) by a detection state, in the order of DETECTORS. */
export function seenKinds(seen) {
  return DETECTORS.filter(({ key }) => seen && seen[key] && seen[key].seen).map(({ key }) => key);
}
