// What Frigate tracks, on the card: the subscription to the integration (frigate.py), the objects placed on the plan
// with their trails (frigate-pos.js), and the calibration of a camera — 4 marks clicked on its picture, then the
// same 4 marks clicked on the ground of the view. Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { frigateName, placeObjects, updateTrails } from './frigate-pos.js';
import { camerasOf } from './ui-cameras.js';

/** The cameras whose objects Frigate can tell: those with a name in Frigate. */
const frigateCams = (card) => camerasOf(card).filter((c) => c.at && frigateName(c) && (c.source === 'frigate' || c.frigate));

/** Listen to the integration while cameras of Frigate are placed (and the option leaves it on). */
export function ensureFrigate(card) {
  const want = card._config.show_frigate !== false && !card._demo && card._data && frigateCams(card).length > 0;
  const conn = card._realHass && card._realHass.connection;
  if (want && !card._frigateSub && conn) {
    card._frigateSub = conn
      .subscribeMessage(
        (msg) => {
          card._frigateObjs = (msg && msg.objects) || [];
          card._frigateOn = !!(msg && msg.available);
          card._frigateDirty = true;
          card.requestUpdate();
        },
        { type: 'house_view/frigate/subscribe' },
      )
      .catch(() => null); // an integration of another version: nothing to show
  } else if (!want && card._frigateSub) stopFrigate(card);
}

export function stopFrigate(card) {
  const sub = card._frigateSub;
  card._frigateSub = null;
  card._frigateObjs = [];
  if (sub) sub.then((unsub) => unsub && unsub()).catch(() => null);
}

/** The objects of Frigate on the plan, with their trails: [{ id, label, icon, color, cam, pos, level, trail }]. */
export function frigatePlaced(card) {
  if (card._config.show_frigate === false || !(card._frigateObjs || []).length) {
    card._frigateTrails = {};
    return [];
  }
  const placed = placeObjects(card._frigateObjs, camerasOf(card), card._camRigs || [], card._camHeights || {});
  card._frigateTrails = updateTrails(card._frigateTrails, placed, Date.now());
  return placed.map((p) => ({ ...p, kind: 'detect', trail: (card._frigateTrails[p.id] || []).map((s) => s.pos) }));
}

// ---------------------------------------------------------------- calibration of a camera

/** The picture of a camera, as Home Assistant serves it (its proxy, with its token). */
const pictureOf = (card, cam) => {
  const st = card._hass && card._hass.states[cam.entity];
  return st && st.attributes && st.attributes.entity_picture ? st.attributes.entity_picture : '';
};

/** Start calibrating a camera: its picture opens, 4 marks to click on it. */
export function startCalibration(card, cam) {
  card._calib = { cam: cam.id, img: [], plan: [], step: 'image', t: Date.now() };
  card.requestUpdate();
}

function stopCalibration(card) {
  card._calib = null;
  if (card._editors && card._editors.clickTool && card._editors.clickTool.key === 'cam-calib') card._editors.setClickTool(null);
  card.requestUpdate();
}

/** The 4 marks of the picture given: the same 4 to click on the ground, one after the other. */
function pickOnPlan(card, cam) {
  const ed = card._editors;
  const C = card._calib;
  C.step = 'plan';
  ed.setClickTool({
    key: 'cam-calib',
    pick: (ev) => card._engine.pickPoint(ev),
    click: (hit) => {
      if (!hit) return;
      C.plan.push([hit.point.x, hit.point.z]);
      C.ys = [...(C.ys || []), hit.point.y];
      if (C.plan.length === 4) {
        const r3 = (v) => Math.round(v * 1000) / 1000;
        ed.editEntity(cam.id, {
          calib: {
            img: C.img.map(([u, v]) => [r3(u), r3(v)]),
            plan: C.plan.map(([x, z]) => [r3(x), r3(z)]),
            y: r3(C.ys.reduce((a, b) => a + b, 0) / C.ys.length),
          },
        });
        card._edited(true);
        stopCalibration(card);
        return;
      }
      ed.drawDraft();
      card.requestUpdate();
    },
    draft: (d) => {
      C.plan.forEach(([x, z]) => d.dot(x, z, '#ffd54f'));
    },
  });
  card.requestUpdate();
}

/** The window of the calibration: the picture with its marks, or the hint while the ground is clicked. */
export function renderCalibration(card) {
  const C = card._calib;
  if (!C) return nothing;
  const t = card._t;
  const cam = camerasOf(card).find((c) => c.id === C.cam);
  if (!cam) return nothing;
  if (C.step === 'plan')
    return html`<div class="calib-hint" @pointerdown=${(e) => e.stopPropagation()}>
      <b>${t('calib_plan')}</b> <span>${C.plan.length + 1} / 4</span>
      <button @click=${() => stopCalibration(card)}>✕</button>
    </div>`;
  const src = pictureOf(card, cam);
  const click = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    C.img.push([(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]);
    if (C.img.length === 4) pickOnPlan(card, cam);
    card.requestUpdate();
  };
  return html`<div class="calib-win" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="calib-head">
      <b>${t('calib_title')}</b>
      <button @click=${() => stopCalibration(card)}>✕</button>
    </div>
    <div class="hint">${t('calib_image')} (${C.img.length + 1} / 4)</div>
    <div class="calib-pic" @click=${click}>
      ${src ? html`<img src=${`${src}${src.includes('?') ? '&' : '?'}t=${C.t}`} alt="" />` : html`<div class="hint">${t('calib_no_picture')}</div>`}
      ${C.img.map(([u, v], i) => html`<span class="calib-mark" style=${`left:${u * 100}%;top:${v * 100}%`}>${i + 1}</span>`)}
    </div>
    ${C.img.length ? html`<button @click=${() => (C.img.pop(), card.requestUpdate())}>${t('calib_undo')}</button>` : nothing}
  </div>`;
}

/** The part of the editor of a camera about Frigate: its name there, the size of its picture, its calibration. */
export function renderFrigateFields(card, cam, save) {
  const t = card._t;
  const ed = card._editors;
  const named = frigateName(cam);
  const pixels = (card._frigateObjs || []).some((o) => o.camera === named && o.unit === 'px');
  const size = Array.isArray(cam.frigateSize) ? cam.frigateSize : ['', ''];
  return html`<details class="cam-more" ?open=${!!cam.calib}>
    <summary>${t('calib_section')}</summary>
    <div class="hint">${t('calib_hint')}</div>
    <div class="grid">
      <span>${t('calib_name')}</span>
      <input
        type="text"
        .value=${cam.frigateName || ''}
        placeholder=${named}
        @change=${(e) => (ed.editEntity(cam.id, { frigateName: e.target.value.trim() }), save())}
      />
      ${
        pixels || cam.frigateSize
          ? html`<span>${t('calib_size')}</span>
              <span class="row">
                ${[0, 1].map(
                  (i) =>
                    html`<input
                      type="number"
                      min="1"
                      style="width:6em"
                      .value=${String(size[i] || '')}
                      @change=${(e) => {
                        const next = [...size];
                        next[i] = parseInt(e.target.value, 10) || 0;
                        ed.editEntity(cam.id, { frigateSize: next[0] > 0 && next[1] > 0 ? next : null });
                        save();
                      }}
                    />`,
                )}
              </span>`
          : nothing
      }
    </div>
    <div class="row">
      <button ?disabled=${!cam.entity || !cam.at} @click=${() => startCalibration(card, cam)}>
        ${cam.calib ? t('calib_again') : t('calib_start')}
      </button>
      ${cam.calib ? html`<button @click=${() => (ed.editEntity(cam.id, { calib: null }), save())}>${t('calib_clear')}</button>` : nothing}
    </div>
    <div class="hint">${cam.calib ? t('calib_done') : t('calib_none')}</div>
  </details>`;
}
