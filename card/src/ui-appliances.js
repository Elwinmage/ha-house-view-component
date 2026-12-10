// Appliances in the house (appliances.js): their editor section, the states pushed to the view, the timer written
// over them, and the window a tap opens — what the machine is doing and the cameras watching it. Plain functions
// of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import {
  KEEP,
  KINDS,
  KIND_ICONS,
  KIND_SIZE,
  LIFT,
  NUMBER_DOMAINS,
  PICTURE_DOMAINS,
  PROBLEM_DOMAINS,
  STATE_DOMAINS,
  applianceState,
  guessPrinter,
  maskOf,
  newAppliance,
  normalizeAppliance,
  placed,
  remainingText,
  silhouette,
  standsAt,
} from './appliances.js';
import { CAM_DOMAINS, advancedCameraCard, cameraCardConfig } from './cameras.js';
import { cardElement } from './ui-general.js';

const newId = () => `ap${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const r2 = (v) => Math.round(v * 100) / 100;
/** How wide the picture of a piece is read: enough for its outline, small enough to stay quick. */
const READ = 96;

export const appliancesOf = (card) => ((card._data && card._data.edits.appliances) || []).map(normalizeAppliance);

/** Every entity the appliances follow. */
export function applianceWatched(card) {
  const out = [];
  for (const app of appliancesOf(card)) {
    for (const key of ['state', 'progress', 'remaining', 'problem', 'thumbnail']) if (app[key]) out.push(app[key]);
    out.push(...app.cameras);
  }
  return out;
}

/**
 * What every machine is doing, pushed to the view, with the piece of a printer: it is read from the picture of the
 * slicer the first time it is seen, grows with the print, shines when it came out well, and leaves on its own once
 * its time is up (or when the next print starts).
 */
export function pushAppliances(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !eng.world.appliances || !card._data || !card._hass) return;
  const states = card._hass.states;
  const now = Date.now();
  const out = {};
  card._appPieces = card._appPieces || new Map();
  for (const app of appliancesOf(card)) {
    if (!placed(app)) continue;
    const st = applianceState(app, states, now);
    out[app.id] = st;
    if (app.kind !== 'printer3d') continue;
    const mem = card._appPieces.get(app.id) || {};
    if (st.running) mem.doneAt = null;
    if (st.done && !mem.doneAt) mem.doneAt = now;
    // the finished piece goes once its time is up; a new print takes the old one away as well
    const over = mem.doneAt && now - mem.doneAt > app.keep * 60000;
    if (over || (!st.running && !st.done)) {
      if (mem.key) {
        eng.world.appliances.setPiece(app.id, null);
        mem.key = null;
      }
      card._appPieces.set(app.id, mem);
      continue;
    }
    const picture = app.thumbnail ? states[app.thumbnail] : null;
    const key = picture ? `${app.thumbnail}|${picture.attributes.entity_picture || picture.last_changed}` : '';
    if (key && key !== mem.key && !mem.loading) {
      mem.loading = true;
      readOutline(picture.attributes.entity_picture)
        .then((outline) => {
          mem.loading = false;
          mem.key = key;
          eng.world.appliances.setPiece(app.id, outline);
          pushAppliances(card);
        })
        .catch(() => {
          mem.loading = false;
        });
    }
    card._appPieces.set(app.id, mem);
  }
  const sig = JSON.stringify(out);
  if (sig === card._appSig && eng.world === card._appWorld) return;
  card._appSig = sig;
  card._appWorld = eng.world;
  eng.world.appliances.setState(out);
}

/** The outline of a piece read from the picture of the slicer (a camera or an image entity of Home Assistant). */
function readOutline(url) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error('no picture'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = READ;
        c.height = READ;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, READ, READ);
        const { data } = g.getImageData(0, 0, READ, READ);
        resolve(silhouette(maskOf(data, READ, READ), READ, READ));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('picture cannot be read'));
    img.src = url;
  });
}

/** The time left, written over the machine that is working (placed like the labels of the robot). */
export function applianceTags(card) {
  if (!card._hass || !card._data) return [];
  const out = [];
  for (const app of appliancesOf(card)) {
    if (!placed(app)) continue;
    const st = applianceState(app, card._hass.states, Date.now());
    const text = st.problem ? '' : st.text || (st.done ? card._t('appliances_done') : '');
    if (!text) continue;
    const size = KIND_SIZE[app.kind] || KIND_SIZE.printer3d;
    out.push({
      id: `app-${app.id}`,
      pos: [app.at[0], standsAt(app) + size[1] + 0.3, app.at[1]],
      level: app.level,
      text,
      kind: st.done ? 'done' : 'time',
    });
  }
  return out;
}

/** A tap in the view: on a finished piece it sends it off, on the machine it opens its window. */
export function openAppliance(card, hit) {
  if (card._editing) return;
  const eng = card._engine;
  if (hit.part === 'piece') {
    const app = appliancesOf(card).find((a) => a.id === hit.appliance);
    const st = app && card._hass ? applianceState(app, card._hass.states, Date.now()) : null;
    if (st && st.done) {
      eng.world.appliances.burst(hit.appliance);
      const mem = (card._appPieces && card._appPieces.get(hit.appliance)) || {};
      mem.key = null;
      if (card._appPieces) card._appPieces.set(hit.appliance, mem);
      return;
    }
  }
  card._appOpen = hit.appliance;
  card.requestUpdate();
}

const appName = (card, app) => app.name || card._t(`appliances_${app.kind}`);

/** The window of a machine: what it is doing, and the cameras watching it. */
export function renderApplianceDialog(card) {
  const app = appliancesOf(card).find((a) => a.id === card._appOpen);
  if (!app) return nothing;
  const t = card._t;
  const st = applianceState(app, card._hass.states, Date.now());
  const close = () => {
    card._appOpen = null;
    card.requestUpdate();
  };
  const kind = advancedCameraCard();
  const picture = app.thumbnail && card._hass.states[app.thumbnail];
  return html`<div class="dialog" @pointerdown=${(e) => e.stopPropagation()} @click=${(e) => e.target === e.currentTarget && close()}>
    <div class="box wide cam">
      <div class="head">
        <b><ha-icon icon=${KIND_ICONS[app.kind]}></ha-icon> ${appName(card, app)}</b>
        <button class="x" @click=${close}>✕</button>
      </div>
      <div class="appbody">
        <div class="approw">
          <span class=${`appstate ${st.problem ? 'bad' : st.running ? 'run' : ''}`}>
            ${st.problem ? t('appliances_problem') : st.running ? t('appliances_running') : st.done ? t('appliances_done') : t('appliances_idle')}
          </span>
          ${st.progress === null ? nothing : html`<span class="appbar"><i style=${`width:${Math.round(st.progress * 100)}%`}></i></span>`}
          ${st.progress === null ? nothing : html`<span>${Math.round(st.progress * 100)} %</span>`}
          ${st.remainingMs === null ? nothing : html`<span>${remainingText(st.remainingMs)}</span>`}
        </div>
        ${
          picture && picture.attributes.entity_picture
            ? html`<img class="appthumb" src=${picture.attributes.entity_picture} alt=${t('appliances_thumbnail')} />`
            : nothing
        }
        ${app.cameras.map((entity) => cardElement(card, `app-${app.id}-${entity}`, cameraCardConfig(entity, kind), t('cameras_no_stream')))}
      </div>
    </div>
  </div>`;
}

export function renderAppliancesEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const eng = card._engine;
  const list = (card._data.edits.appliances ||= []);
  const sel = list.find((a) => a.id === card._appSel) || null;
  const save = (rebuild = true) => {
    card._edited(true);
    if (rebuild) eng.refreshAppliances(list);
    pushAppliances(card);
    card.requestUpdate();
  };
  const patch = (app, p) => {
    Object.assign(app, p);
    save();
  };
  const place = (app) =>
    ed.setClickTool({
      key: `appliance-${app.id}`,
      pick: (ev) => eng.pickSurface(ev), // (on a desk, a table: the top of a placed object)
      click: (hit) => {
        app.at = [r2(hit.point.x), r2(hit.point.z)];
        app.base = r2(hit.floorY ?? hit.point.y);
        app.level = hit.level || null;
        app.room = hit.room || null;
        ed.setClickTool(null);
        save();
      },
    });
  const add = (kind) => {
    const app = newAppliance(newId(), kind);
    list.push(app);
    card._appSel = app.id;
    save(false);
    place(app);
  };
  const tool = ed.clickTool && ed.clickTool.key;
  const guess = (app) => {
    const anchor = app.state || app.progress || app.remaining || app.thumbnail;
    const found = guessPrinter(anchor, Object.keys(card._hass.states));
    const fill = {};
    for (const [key, value] of Object.entries(found)) {
      if (key === 'cameras') {
        if (!app.cameras.length) fill.cameras = value;
      } else if (!app[key]) fill[key] = value;
    }
    card._appMsg = {
      id: app.id,
      text: Object.keys(fill).length
        ? t('appliances_guessed').replace('{n}', String(Object.keys(fill).length))
        : t('appliances_guess_none'),
    };
    if (Object.keys(fill).length) Object.assign(app, fill);
    save();
  };
  const body = (app) => {
    const msg = card._appMsg && card._appMsg.id === app.id ? card._appMsg.text : '';
    const printer = app.kind === 'printer3d';
    const pick = (field, domains) => html`${card._entityInput(app[field] || '', (id) => patch(app, { [field]: id }), domains, '')}`;
    return html`<div class="grid">
        <span>${t('appliances_name')}</span>
        <input type="text" .value=${app.name || ''} @change=${(e) => patch(app, { name: e.target.value.trim() })} />
        <span>${t('appliances_kind')}</span>
        <select @change=${(e) => patch(app, { kind: e.target.value })}>
          ${KINDS.map((k) => html`<option value=${k} ?selected=${k === app.kind}>${t(`appliances_${k}`)}</option>`)}
        </select>
        <span>${t('appliances_state')}</span>${pick('state', STATE_DOMAINS)}
        <span>${t('appliances_progress')}</span>${pick('progress', NUMBER_DOMAINS)}
        <span>${t('appliances_remaining')}</span>${pick('remaining', NUMBER_DOMAINS)}
        <span>${t('appliances_unit')}</span>
        <select @change=${(e) => patch(app, { unit: e.target.value })}>
          ${['auto', 's', 'min'].map((u) => html`<option value=${u} ?selected=${u === app.unit}>${t(`appliances_unit_${u}`)}</option>`)}
        </select>
        <span>${t('appliances_problem_entity')}</span>${pick('problem', PROBLEM_DOMAINS)}
        ${printer ? html`<span>${t('appliances_thumbnail')}</span>${pick('thumbnail', PICTURE_DOMAINS)}` : nothing}
      </div>
      <div class="sub">${t('appliances_cameras')}</div>
      ${app.cameras.map(
        (entity, i) =>
          html`<div class="row">
            ${card._entityInput(
              entity,
              (id) => {
                const next = [...app.cameras];
                if (id) next[i] = id;
                else next.splice(i, 1);
                patch(app, { cameras: next });
              },
              CAM_DOMAINS,
              '',
            )}
          </div>`,
      )}
      <div class="row">
        ${card._entityInput('', (id) => id && patch(app, { cameras: [...app.cameras, id] }), CAM_DOMAINS, t('appliances_camera_add'))}
      </div>
      ${card._range(
        t('appliances_rot'),
        app.rot,
        0,
        359,
        1,
        (v) => patch(app, { rot: v }),
        (v) => `${Math.round(v)}°`,
        true,
      )}
      ${card._range(
        t('appliances_lift'),
        app.lift * 100,
        LIFT[0] * 100,
        LIFT[1] * 100,
        1,
        (v) => patch(app, { lift: v / 100 }),
        (v) => `${Math.round(v)} cm`,
        true,
      )}
      <div class="hint">${t('appliances_lift_hint')}</div>
      ${
        printer
          ? card._range(
              t('appliances_keep'),
              app.keep,
              KEEP[0],
              KEEP[1],
              1,
              (v) => patch(app, { keep: Math.round(v) }),
              (v) => `${Math.round(v)} min`,
              true,
            )
          : nothing
      }
      <div class="row">
        <button
          class=${tool === `appliance-${app.id}` ? 'on' : ''}
          @click=${() => (tool === `appliance-${app.id}` ? ed.setClickTool(null) : place(app))}
        >
          ${t('appliances_place')}
        </button>
        ${printer ? html`<button @click=${() => guess(app)}>${t('appliances_guess')}</button>` : nothing}
      </div>
      ${tool === `appliance-${app.id}` ? html`<div class="hint">${t('appliances_place_hint')}</div>` : nothing}
      ${placed(app) ? nothing : html`<div class="hint">${t('appliances_unplaced_hint')}</div>`}
      ${msg ? html`<div class="hint">${msg}</div>` : nothing}
      ${printer ? html`<div class="hint">${t('appliances_piece_hint')}</div>` : nothing}
      <div class="row">
        <button
          @click=${() => {
            list.splice(list.indexOf(app), 1);
            card._appSel = null;
            ed.setClickTool(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };
  return html`<div class="hint">${t('appliances_hint')}</div>
    ${list.map((raw) => {
      const app = normalizeAppliance(raw);
      const open = sel === raw;
      const st = card._hass ? applianceState(app, card._hass.states, Date.now()) : {};
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._appSel = open ? null : raw.id;
            card.requestUpdate();
          }}
        >
          <ha-icon icon=${KIND_ICONS[app.kind]} style=${st.problem ? 'color:#e53935' : ''}></ha-icon>
          <b>${appName(card, app)}</b>
          <small
            >${placed(app) ? (st.running ? st.text || t('appliances_running') : t('appliances_placed')) : t('appliances_unplaced')}</small
          >
        </div>
        ${open ? card._asWindow(appName(card, app), body(raw), () => (card._appSel = null)) : nothing}
      </div>`;
    })}
    <div class="row">${KINDS.map((k) => html`<button @click=${() => add(k)}>${t(`appliances_add_${k}`)}</button>`)}</div>`;
}
