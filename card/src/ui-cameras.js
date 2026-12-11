// Cameras on the plan: their editor section, the badges drawn next to them, and the window a tap opens (the
// Advanced Camera Card when it is installed, else the live picture of Home Assistant), with the light of the place
// it watches, which the window can switch on after dark so that there is something to see. Plain functions of the card
// instance, like ui-general.js. A camera lives in `edits.entities` with kind = 'camera' (see cameras.js), so it is
// placed, dragged and layered like any other label.
import { html, nothing } from 'lit';
import { renderFrigateFields } from './ui-frigate.js';

import {
  AIM,
  FOV,
  MAIN_DETECTORS,
  RANGE,
  TILT,
  cameraAim,
  cameraDevice,
  cameraModels,
  cameraSpec,
  matchModel,
  seenKinds,
  CAM_ALERT_COLOR,
  CAM_DOMAINS,
  CAM_ICON,
  DETECTORS,
  DETECT_DOMAINS,
  LIGHT_DOMAINS,
  WINDOW,
  advancedCameraCard,
  cameraCardConfig,
  detectionState,
  camDetectors,
  frigateCameras,
  isCamera,
  isNight,
  lightOn,
  lightWanted,
  newCamera,
  nextExpiry,
  normalizeCamera,
} from './cameras.js';
import { cardElement } from './ui-general.js';
import { entryName } from './objects.js';
import { isHud } from './hud.js';

/** What a camera can hang on: a wall first, where most are screwed; the roof takes it when it is put there. */
const CAM_MOUNTS = ['wall', 'roof', 'floor', 'free'];
const newId = () => `cam${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** The cameras of the home, in the order they were added. */
export const camerasOf = (card) => ((card._data && card._data.edits.entities) || []).filter(isCamera);

/** Every entity the cameras follow: the cameras themselves, what says what they see, and their lights. */
export function cameraWatched(card) {
  const out = [];
  for (const cam of camerasOf(card))
    for (const key of ['entity', 'light', ...DETECTORS.map((d) => d.key)]) if (cam[key]) out.push(cam[key]);
  return out;
}

/** Whether it is dark in the view: the sun of the scene when there is one (a previewed hour counts), else sun.sun. */
function nightNow(card) {
  const env = card._engine && card._engine.env;
  const sun = card._hass && card._hass.states['sun.sun'];
  return isNight(env && env.sunDir ? env.sunDir.y : NaN, sun && sun.state);
}

/** Switch the light of a camera: 'turn_on' and 'turn_off' for the view itself, 'toggle' for the button. */
function callLight(card, cam, service) {
  if (cam.light && card._hass) card._hass.callService('homeassistant', service, { entity_id: cam.light });
}

/** The name of a camera: its label, else the name Home Assistant gives it. */
function camName(card, cam) {
  const st = card._hass && card._hass.states[cam.entity];
  return cam.label || (st && st.attributes.friendly_name) || cam.entity || card._t('cameras_one');
}

/**
 * A camera on the plan: the eye, and next to it a badge per thing seen less than its window ago, with how many
 * when there is more than one. The whole label turns red as long as something is seen.
 */
export function renderCameraAnchor(card, s) {
  const cam = normalizeCamera(s);
  const seen = detectionState(cam, card._hass.states, card._now || Date.now());
  const sel = card._editing && card._entSel === s.id;
  const colour = seen.alert ? CAM_ALERT_COLOR : s.color;
  return html`<div
    class=${`anchor icon cam ${seen.alert ? 'alert' : ''} ${sel ? 'sel' : ''} ${card._editing ? 'edit' : ''}`}
    data-id=${s.id}
    style=${colour ? `--c:${colour}` : ''}
    title=${[camName(card, cam), ...seenKinds(seen).map((k) => card._t(`cameras_${k}`))].join(' · ')}
    @pointerdown=${(e) => card._anchorDown(e, s)}
    @pointermove=${(e) => card._anchorMove(e, s)}
    @pointerup=${(e) => card._anchorUp(e, s)}
    @click=${() => openCamera(card, s)}
  >
    <ha-icon icon=${s.icon || CAM_ICON}></ha-icon>
    ${DETECTORS.map(({ key, icon }) =>
      seen[key] && seen[key].seen
        ? html`<span class="det"
            ><ha-icon icon=${icon}></ha-icon>${seen[key].count > 1 ? html`<small>(${seen[key].count})</small>` : nothing}</span
          >`
        : nothing,
    )}
  </div>`;
}

/**
 * A tap on a camera opens its window; in the editor it only picks it. When a light was linked and asked to come on
 * by itself, opening the window after dark switches it on.
 */
export function openCamera(card, s) {
  if (card._editing) return;
  card._camOpen = s.id;
  const cam = normalizeCamera(s);
  if (lightWanted(cam, card._hass && card._hass.states[cam.light], nightNow(card))) {
    card._camLit = cam.id;
    callLight(card, cam, 'turn_on');
  }
  card.requestUpdate();
}

/** The window of a camera: its stream, with a button to fill the screen. */
export function renderCameraDialog(card) {
  const cam = camerasOf(card).find((c) => c.id === card._camOpen);
  if (!cam) return nothing;
  const t = card._t;
  const close = () => {
    if (card._camLit === cam.id) {
      card._camLit = null;
      callLight(card, cam, 'turn_off'); // the view put it on to see something: it puts it back out
    }
    card._camOpen = null;
    card.requestUpdate();
  };
  const lit = lightOn(card._hass && card._hass.states[cam.light]);
  const light = () => {
    card._camLit = null; // from now on the light is his, not the view's
    callLight(card, cam, 'toggle');
  };
  const full = (e) => {
    const box = e.target.closest('.box');
    if (box && box.requestFullscreen) box.requestFullscreen().catch(() => {});
  };
  const body = cam.entity ? cardElementOf(card, cam) : html`<div class="hint">${t('cameras_no_entity')}</div>`;
  return html`<div class="dialog" @pointerdown=${(e) => e.stopPropagation()} @click=${(e) => e.target === e.currentTarget && close()}>
    <div class="box wide cam">
      <div class="head">
        <b>${camName(card, cam)}</b>
        ${
          cam.light
            ? html`<button class=${`x ${lit ? 'on' : ''}`} title=${t(lit ? 'cameras_light_off' : 'cameras_light_on')} @click=${light}>
                <ha-icon icon=${lit ? 'mdi:lightbulb-on' : 'mdi:lightbulb'}></ha-icon>
              </button>`
            : nothing
        }
        <button class="x" title=${t('cameras_fullscreen')} @click=${full}><ha-icon icon="mdi:fullscreen"></ha-icon></button>
        <button class="x" @click=${close}>✕</button>
      </div>
      ${body} ${cam.light && nightNow(card) ? html`<div class="hint">${t('cameras_light_night')}</div>` : nothing}
    </div>
  </div>`;
}

function cardElementOf(card, cam) {
  const cfg = cameraCardConfig(cam.entity, advancedCameraCard());
  return cardElement(card, `cam-${cam.id}`, cfg, card._t('cameras_no_stream'));
}

/**
 * A detection leaves its window without anything moving in Home Assistant, so the view is told to look again at
 * that moment (and not every second in between).
 */
export function scheduleCameraTick(card) {
  if (card._camTimer) {
    clearTimeout(card._camTimer);
    card._camTimer = null;
  }
  const cams = camerasOf(card);
  if (!cams.length || !card._hass) return;
  const left = nextExpiry(cams, card._hass.states, Date.now());
  if (left === null) return;
  card._camTimer = setTimeout(
    () => {
      card._camTimer = null;
      card._now = Date.now();
      card.requestUpdate();
      scheduleCameraTick(card);
    },
    Math.min(60000, left + 500),
  );
}

export function renderCamerasEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const list = (card._data.edits.entities ||= []);
  const cams = camerasOf(card);
  const sel = cams.find((c) => c.id === card._camSel) || null;
  const save = () => {
    card._edited(true);
    scheduleCameraTick(card);
    card.requestUpdate();
  };
  const add = () => {
    const cam = newCamera(newId());
    list.push(cam);
    card._camSel = cam.id;
    save();
    ed.placeEntity(cam.id);
  };
  // where the detectors come from: Frigate when it watches the same camera, else the device of the camera
  const detect = (cam, entity = cam.entity, frigateCam = cam.frigate || '') =>
    camDetectors(entity, card._hass, cam.source === 'device' ? 'device' : 'frigate', frigateCam);
  const setSource = (cam, value) => {
    // value: 'device', or the camera of Frigate whose detection is taken
    const r = value === 'device' ? camDetectors(cam.entity, card._hass, 'device') : camDetectors(cam.entity, card._hass, 'frigate', value);
    const patch = { source: r.source === 'frigate' ? 'frigate' : 'device', frigate: r.source === 'frigate' ? r.from : '' };
    for (const { key } of DETECTORS) patch[key] = r.found[key] || '';
    ed.editEntity(cam.id, patch);
    card._camMsg = {
      id: cam.id,
      text: Object.keys(r.found).length
        ? t('cameras_guessed').replace('{n}', String(Object.keys(r.found).length))
        : t('cameras_guess_none'),
    };
    save();
  };
  const guess = (cam) => {
    const r = detect(cam);
    const found = r.found;
    const patch = {};
    if (r.source === 'frigate' && !cam.source) Object.assign(patch, { source: 'frigate', frigate: r.from });
    for (const { key } of DETECTORS) if (found[key] && !cam[key]) patch[key] = found[key];
    if (Object.keys(patch).length) ed.editEntity(cam.id, patch);
    card._camMsg = {
      id: cam.id,
      text: Object.keys(patch).length ? t('cameras_guessed').replace('{n}', String(Object.keys(patch).length)) : t('cameras_guess_none'),
    };
    save();
  };
  // the choice of the source of the detections, offered when Frigate watches cameras
  const renderSource = (cam) => {
    const frigate = frigateCameras(card._hass.entities);
    if (!frigate.length || !cam.entity) return nothing;
    const cur = cam.source === 'frigate' && cam.frigate ? cam.frigate : 'device';
    return html`<span>${t('cameras_source')}</span>
      <select @change=${(e) => setSource(cam, e.target.value)}>
        <option value="device" ?selected=${cur === 'device'}>${t('cameras_source_device')}</option>
        ${frigate.map(
          (f) =>
            html`<option value=${f} ?selected=${cur === f}>
              Frigate · ${(card._hass.states[f] && card._hass.states[f].attributes.friendly_name) || f}
            </option>`,
        )}
      </select>`;
  };
  const body = (cam) => {
    const msg = card._camMsg && card._camMsg.id === cam.id ? card._camMsg.text : '';
    const detectorRow = ({ key, icon }) =>
      html`<span><ha-icon class="det-ico" .icon=${icon}></ha-icon> ${t(`cameras_${key}`)}</span>
        ${card._entityInput(cam[key] || '', (id) => (ed.editEntity(cam.id, { [key]: id }), save()), DETECT_DOMAINS, '')}`;
    return html`<div class="grid">
        <span>${t('cameras_entity')}</span>
        ${card._entityInput(
          cam.entity || '',
          (id) => {
            const r = detect(cam, id, '');
            const found = r.found;
            const patch = {
              entity: id,
              source: r.source === 'frigate' ? 'frigate' : r.source === 'device' ? 'device' : '',
              frigate: r.from,
            };
            for (const { key } of DETECTORS) if (found[key] && !cam[key]) patch[key] = found[key];
            ed.editEntity(cam.id, patch);
            save();
          },
          CAM_DOMAINS,
          '',
        )}
        ${renderSource(cam)} ${DETECTORS.filter((d) => MAIN_DETECTORS.includes(d.key)).map(detectorRow)}
        <span>${t('cameras_light')}</span>
        ${card._entityInput(cam.light || '', (id) => (ed.editEntity(cam.id, { light: id }), save()), LIGHT_DOMAINS, '')}
        <span>${t('entity_label')}</span>
        <input type="text" .value=${cam.label || ''} @change=${(e) => (ed.editEntity(cam.id, { label: e.target.value }), save())} />
        <span>${t('entity_mount')}</span>
        <select @change=${(e) => (ed.editEntity(cam.id, { mount: e.target.value }), save())}>
          ${CAM_MOUNTS.map((m) => html`<option value=${m} ?selected=${(cam.mount || 'wall') === m}>${t(`mount_${m}`)}</option>`)}
        </select>
        ${
          cam.mount === 'free'
            ? html`<span>${t('entity_y')}</span
                ><input
                  type="number"
                  step="0.1"
                  .value=${String(cam.y ?? 1)}
                  @change=${(e) => (ed.editEntity(cam.id, { y: parseFloat(e.target.value) || 0 }), save())}
                />`
            : nothing
        }
      </div>
      <details class="cam-more" ?open=${DETECTORS.some((d) => !MAIN_DETECTORS.includes(d.key) && cam[d.key])}>
        <summary>${t('cameras_more_detectors')}</summary>
        <div class="grid">${DETECTORS.filter((d) => !MAIN_DETECTORS.includes(d.key)).map(detectorRow)}</div>
      </details>
      ${renderCameraModel(card, cam, save)} ${renderFrigateFields(card, cam, save)}
      <label class="chk"
        ><input
          type="checkbox"
          .checked=${!!cam.lightAuto}
          @change=${(e) => (ed.editEntity(cam.id, { lightAuto: e.target.checked }), save())}
        />
        ${t('cameras_light_auto')}</label
      >
      <div class="hint">${t('cameras_light_hint')}</div>
      <label class="chk"
        ><input
          type="checkbox"
          .checked=${cam.intruder !== false}
          @change=${(e) => (ed.editEntity(cam.id, { intruder: e.target.checked }), save())}
        />
        ${t('cameras_intruder')}</label
      >
      <div class="hint">${t('cameras_intruder_hint')}</div>
      <div class="hint">${t('cameras_detect_hint')}</div>
      ${card._range(
        t('cameras_window'),
        normalizeCamera(cam).window,
        WINDOW[0],
        WINDOW[1],
        1,
        (v) => (ed.editEntity(cam.id, { window: Math.round(v) }), save()),
        (v) => `${Math.round(v)} min`,
        true,
      )}
      <div class="row">
        <button @click=${() => guess(cam)}>${t('cameras_guess')}</button>
        <button
          class=${ed.placing === cam.id ? 'on' : ''}
          @click=${() => (ed.placing === cam.id ? ed.placeEntity(null) : ed.placeEntity(cam.id))}
        >
          ${t('cameras_place')}
        </button>
      </div>
      ${msg ? html`<div class="hint">${msg}</div>` : nothing}
      ${cam.at ? html`<div class="hint">${t('cameras_drag_hint')}</div>` : html`<div class="hint">${t('cameras_unplaced_hint')}</div>`}
      <div class="row">
        <button
          @click=${() => {
            list.splice(list.indexOf(cam), 1);
            card._camSel = null;
            if (ed.placing === cam.id) ed.placeEntity(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };
  return html`<div class="hint">${t('cameras_hint')}</div>
    ${cams.map((cam) => {
      const open = sel === cam;
      const seen = card._hass ? detectionState(normalizeCamera(cam), card._hass.states, Date.now()) : { alert: false };
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._camSel = open ? null : cam.id;
            card.requestUpdate();
          }}
        >
          <ha-icon icon=${cam.icon || CAM_ICON} style=${seen.alert ? `color:${CAM_ALERT_COLOR}` : ''}></ha-icon>
          <b>${camName(card, cam)}</b>
          <small>${cam.at ? t('cameras_placed') : t('cameras_unplaced')}</small>
        </div>
        ${open ? card._asWindow(camName(card, cam), body(cam), () => (card._camSel = null)) : nothing}
      </div>`;
    })}
    <div class="row"><button @click=${add}>${t('cameras_add')}</button></div>`;
}

// ---------------------------------------------------------------- cameras in the scene

/** The cameras of the catalog (objects of category camera). */
export const catalogCameras = (card) => cameraModels(card._catalog && card._catalog.objects);

/**
 * The cameras drawn in the scene (engine/cameras-3d.js): each placed camera with its model of the catalog and its
 * field of view, where its label stands, looking the way it was turned; and the ones that see something, whose
 * field of view turns red. Only what changed is built again (the engine compares).
 */
export function pushCameraRigs(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !card._hass) return;
  const models = catalogCameras(card);
  const rigs = [];
  const alerts = {};
  const now = card._now || Date.now();
  for (const raw of camerasOf(card)) {
    if (!raw.at || isHud(raw) || raw.hidden) continue;
    const cam = normalizeCamera(raw);
    const entry = cam.model ? models[cam.model] || null : null;
    if (!entry && !cam.cone) continue;
    const a = card._anchorOf(raw);
    const { yaw, tilt } = cameraAim(cam, a.normal);
    const spec = cameraSpec(cam, entry);
    const r2 = (v) => Math.round(v * 1000) / 1000;
    const seen = detectionState(cam, card._hass.states, now).alert;
    if (seen) alerts[cam.id] = true;
    rigs.push({
      id: cam.id,
      pos: a.pos.map(r2),
      yaw: r2(yaw),
      tilt: r2(tilt),
      ...spec,
      // its field of view only while the view is edited, or while it sees something: the rest of the time the
      // camera alone is drawn
      cone: cam.cone && (!!card._editing || seen),
      entry,
      entryId: entry ? cam.model : '',
      level: raw.level || null,
      roof: raw.mount === 'roof',
    });
  }
  eng.setCameraRigs(rigs);
  // where the cameras stand and how high they hang: the pets are found in their fields of view (pets.js)
  card._camRigs = rigs;
  card._camHeights = Object.fromEntries(camerasOf(card).map((c) => [c.id, Number.isFinite(+c.y) && +c.y > 0 ? +c.y : 2.4]));
  const sig = JSON.stringify(alerts);
  if (sig !== card._camAlertSig) {
    card._camAlertSig = sig;
    eng.setCameraAlerts(alerts);
  }
}

/** The model of the catalog a camera seems to be, read from its device; '' when none matches. */
export function guessModel(card, cam) {
  return matchModel(catalogCameras(card), cameraDevice(card._hass, cam.entity));
}

/**
 * The part of the editor of a camera about its look and its eye: its model in the catalog (found from its device,
 * or chosen), which way it looks, how far down, how wide and how far it sees, and whether that is drawn.
 */
function renderCameraModel(card, cam, save) {
  const t = card._t;
  const ed = card._editors;
  const models = catalogCameras(card);
  const n = normalizeCamera(cam);
  const lang = card._hass && card._hass.language;
  const entry = n.model ? models[n.model] : null;
  const spec = cameraSpec(n, entry);
  const set = (patch) => (ed.editEntity(cam.id, patch), save());
  const ids = Object.keys(models).sort((a, b) => entryName(models[a], a, lang).localeCompare(entryName(models[b], b, lang)));
  const found = () => {
    const id = guessModel(card, n);
    card._camMsg = {
      id: cam.id,
      text: id ? t('cameras_model_found').replace('{name}', entryName(models[id], id, lang)) : t('cameras_model_none'),
    };
    if (id) set({ model: id });
    else save();
  };
  return html`<div class="grid">
      <span>${t('cameras_model')}</span>
      <select @change=${(e) => set({ model: e.target.value })}>
        <option value="" ?selected=${!n.model}>${t('cameras_model_generic')}</option>
        ${ids.map((id) => html`<option value=${id} ?selected=${n.model === id}>${entryName(models[id], id, lang)}</option>`)}
      </select>
    </div>
    <div class="row"><button ?disabled=${!n.entity || !ids.length} @click=${found}>${t('cameras_model_guess')}</button></div>
    ${
      entry && entry.camera
        ? html`<div class="hint">
            ${t('cameras_model_lens')
              .replace('{h}', String(entry.camera.hfov || '?'))
              .replace('{v}', String(entry.camera.vfov || '?'))
              .replace('{r}', String(entry.camera.range || '?'))}
          </div>`
        : nothing
    }
    <label class="chk"
      ><input type="checkbox" .checked=${n.cone} @change=${(e) => set({ cone: e.target.checked })} /> ${t('cameras_cone')}</label
    >
    ${card._range(
      t('cameras_aim'),
      n.aim,
      AIM[0],
      AIM[1],
      1,
      (v) => set({ aim: Math.round(v) }),
      (v) => `${Math.round(v)}°`,
      true,
    )}
    ${card._range(
      t('cameras_tilt'),
      n.tilt,
      TILT[0],
      TILT[1],
      1,
      (v) => set({ tilt: Math.round(v) }),
      (v) => `${Math.round(v)}°`,
      true,
    )}
    ${card._range(
      t('cameras_fov'),
      n.fov || spec.hfov,
      FOV[0],
      FOV[1],
      1,
      (v) => set({ fov: Math.round(v) }),
      (v) => `${Math.round(v)}°${n.fov ? '' : ` (${t(entry ? 'cameras_from_model' : 'cameras_default')})`}`,
      true,
    )}
    ${card._range(
      t('cameras_range'),
      n.range || spec.range,
      RANGE[0],
      RANGE[1],
      0.5,
      (v) => set({ range: Math.round(v * 2) / 2 }),
      (v) => `${v} m${n.range ? '' : ` (${t(entry ? 'cameras_from_model' : 'cameras_default')})`}`,
      true,
    )}
    ${
      n.fov || n.range
        ? html`<div class="row"><button @click=${() => set({ fov: 0, range: 0 })}>${t('cameras_lens_reset')}</button></div>`
        : nothing
    }
    <div class="hint">${t('cameras_aim_hint')}</div>`;
}
