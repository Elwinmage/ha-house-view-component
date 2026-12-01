// Fields of solar panels stuck on the roofs: their editor section, the live states the view follows, and the tap
// that opens a panel. Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { errorReason } from './api.js';

import {
  COLS,
  GAP,
  PANELS,
  PANEL_DOMAINS,
  ROWS,
  anchorForPanel,
  applyGrid,
  azimuthOf,
  cellOf,
  LABELS,
  fieldBasis,
  fieldSize,
  fieldState,
  gridsFromLayout,
  labelMode,
  matchSerials,
  newField,
  normalizeField,
  panelCount,
  panelModel,
  panelOffsets,
  panelPos,
  panelPower,
  panelSize,
  placed,
  tiltOf,
  withCell,
} from './solar.js';

const SOLAR_ICON = 'mdi:solar-panel';
const newId = () => `sp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** The fields of the home, with their defaults filled in. */
const fieldsOf = (card) => ((card._data && card._data.edits.solar) || []).map(normalizeField);

/** Every sensor a panel of a field is linked to: what the view watches to colour the panels. */
export function solarWatched(card) {
  const out = [];
  for (const f of (card._data && card._data.edits.solar) || []) for (const c of f.cells || []) if (c.entity) out.push(c.entity);
  return out;
}

/**
 * What every panel gives, pushed to the engine: the colour each one takes and the ones that fell behind their
 * neighbours (fieldState of solar.js). Called like the pools, whenever the states change.
 */
export function pushSolar(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !card._data || !card._hass) return;
  const states = card._hass.states;
  const out = {};
  for (const f of fieldsOf(card)) {
    if (!placed(f)) continue;
    const powers = {};
    for (const off of panelOffsets(f)) {
      const entity = cellOf(f, off.r, off.c).entity;
      const w = entity ? panelPower(states[entity]) : null;
      if (w !== null) powers[`${off.r},${off.c}`] = w;
    }
    // what the whole field gives: the panels without a sensor of their own share it
    const total = f.entity ? panelPower(states[f.entity]) : null;
    Object.assign(out, fieldState(f, powers, total));
  }
  const sig = JSON.stringify(out);
  if (sig === card._solarSig && eng.world === card._solarWorld) return;
  card._solarSig = sig;
  card._solarWorld = eng.world;
  eng.setSolarState(out);
}

/**
 * A tap on a panel of the view: the dialog of its own sensor, else the one of the whole field, else a window with
 * what the view knows of the field — so that a tap on a field with nothing linked to it says so instead of
 * looking broken.
 */
export function openSolarPanel(card, hit) {
  const f = fieldsOf(card).find((x) => x.id === hit.field);
  if (!f) return;
  const entity = cellOf(f, hit.r, hit.c).entity || f.entity;
  if (entity) {
    card._moreInfo(entity);
    return;
  }
  card._solarOpen = f.id;
  card.requestUpdate();
}

/** What a field gives: the sum of its panels that have a sensor, and how many of them answered. */
export function fieldPower(card, f) {
  let sum = 0;
  let found = 0;
  for (const off of panelOffsets(f)) {
    const entity = cellOf(f, off.r, off.c).entity;
    const w = entity ? panelPower(card._hass.states[entity]) : null;
    if (w !== null) {
      sum += w;
      found += 1;
    }
  }
  return { sum, found };
}

/** The window a tap opens on a field that has nothing linked to it: what it is, and what it is missing. */
export function renderSolarDialog(card) {
  if (!card._solarOpen) return nothing;
  const raw = fieldsOf(card).find((x) => x.id === card._solarOpen);
  if (!raw) return nothing;
  const f = normalizeField(raw);
  const t = (k) => card._t(k);
  const model = panelModel(f.model);
  const count = panelCount(f);
  const { sum, found } = fieldPower(card, f);
  const close = () => {
    card._solarOpen = null;
    card.requestUpdate();
  };
  return html`<div class="dialog" @click=${close}>
    <div class="box" @click=${(e) => e.stopPropagation()}>
      <div class="head">
        <b>${f.name || t('solar_field')}</b>
        <button class="x" title=${t('close')} @click=${close}><ha-icon icon="mdi:close"></ha-icon></button>
      </div>
      <div class="rows">
        <div><span>${t('solar_dialog_panels')}</span><b>${count}</b></div>
        <div><span>${t('solar_dialog_peak')}</span><b>${((count * model.wp) / 1000).toFixed(2)} kWc</b></div>
        ${
          found
            ? html`<div><span>${t('solar_dialog_now')}</span><b>${Math.round(sum)} W (${found}/${count})</b></div>`
            : html`<div class="hint">${t('solar_dialog_none')}</div>`
        }
      </div>
    </div>
  </div>`;
}

/**
 * What a field writes on its panels now: what the view was asked for by a long press on it, else what the field
 * itself says. A long press only lasts as long as the page: the field keeps what the editor set.
 */
export function labelsOf(card, f) {
  const held = card._solarLabels && card._solarLabels[f.id];
  return labelMode(held || f.labels);
}

/**
 * A long press on a field in the view: what is written on its panels goes round — nothing, what each one gives
 * now, what each one has given since midnight. It lasts as long as the page is open; the editor sets what the
 * field comes back to. Answers false when the field is gone, so the press stays a plain press.
 */
export function cycleLabels(card, id) {
  const raw = ((card._data && card._data.edits.solar) || []).find((x) => x.id === id);
  if (!raw) return false;
  const now = labelsOf(card, normalizeField(raw));
  card._solarLabels = { ...(card._solarLabels || {}), [id]: LABELS[(LABELS.indexOf(now) + 1) % LABELS.length] };
  card.requestUpdate();
  return true;
}

/** The figure written on a panel: a power in W or kW, an energy of the day in Wh or kWh. */
export function labelText(value, mode, state) {
  const unit = String((state && state.attributes && state.attributes.unit_of_measurement) || '').toLowerCase();
  const watts = unit.startsWith('k') ? value * 1000 : value; // a sensor can read either; the figure is scaled here
  if (mode === 'today') return watts >= 1000 ? `${(watts / 1000).toFixed(1)} kWh` : `${Math.round(watts)} Wh`;
  return watts >= 1000 ? `${(watts / 1000).toFixed(1)} kW` : `${Math.round(watts)} W`;
}

/** What each panel of a field gives, written next to it in the view (the fields that ask for it). */
export function solarTags(card) {
  if (!card._hass || !card._data) return [];
  const out = [];
  for (const raw of fieldsOf(card)) {
    const f = normalizeField(raw);
    if (!placed(f) || f.hidden) continue;
    const basis = fieldBasis(f.anchor.n, f.rot);
    const [pw] = panelSize(f);
    const mode = labelsOf(card, f);
    if (mode === 'none') continue;
    for (const off of panelOffsets(f)) {
      const cell = cellOf(f, off.r, off.c);
      const entity = mode === 'today' ? cell.energy : cell.entity;
      const w = entity ? panelPower(card._hass.states[entity]) : null;
      if (w === null) continue;
      out.push({
        id: `sol-${f.id}-${off.r}-${off.c}`,
        pos: panelPos(f, off, basis),
        // the panel next door: too close on the screen and the figures would pile up, so they are left out
        span: panelPos(f, { du: off.du + pw + f.gap, dv: off.dv }, basis),
        level: null,
        roof: true, // on the roof: written only while the roof is shown
        text: labelText(w, mode, card._hass.states[entity]),
        kind: 'watt',
      });
    }
  }
  return out;
}

/**
 * A field is dragged on its roof while its section is open (engine.solarDrag): installed and dropped with the
 * section, like the zones.
 */
export function pushSolarEdit(card) {
  const eng = card._engine;
  if (!eng) return;
  eng.solarDrag = card._panel === 'edit' && card._section === 'solar' ? solarDrag(card) : null;
}

/** Moving a field with the pointer: the panel it was taken by stays under it, on the roof it is dropped on. */
function solarDrag(card) {
  const find = (id) => (card._data.edits.solar || []).find((x) => x.id === id);
  return {
    start(id) {
      if (!find(id)) return false;
      card._solarSel = id;
      card.requestUpdate();
      return true;
    },
    move(id, p, n, grab) {
      const f = find(id);
      if (!f) return;
      f.anchor = anchorForPanel(normalizeField(f), p, n, grab.r, grab.c);
      card._engine.refreshSolar(card._data.edits.solar);
    },
    end() {
      card._edited(true);
      card.requestUpdate();
    },
  };
}

/** The panels of a field as the editor shows them: rows of cells, each with what it is linked to. */
function panelGrid(card, f, sel, choose) {
  const t = card._t;
  const rows = [];
  for (let r = 0; r < f.rows; r++) {
    const cells = [];
    for (let c = 0; c < f.cols; c++) {
      const cell = cellOf(f, r, c);
      const on = sel && sel.r === r && sel.c === c;
      const klass = `pcell ${cell.hidden ? 'off' : cell.entity ? 'linked' : cell.serial ? 'serial' : ''} ${on ? 'sel' : ''}`;
      cells.push(
        html`<button
          class=${klass}
          title=${cell.entity || cell.serial || t('solar_cell_empty')}
          @click=${() => choose(on ? null : { r, c })}
        >
          ${cell.hidden ? '·' : c + 1}
        </button>`,
      );
    }
    rows.push(html`<div class="prow">${cells}</div>`);
  }
  return html`<div class="pgrid">${rows}</div>`;
}

/** What Enlighten drew for a field: the slope it lies on and the way it looks, to tell one array from another. */
function drawnText(card, f) {
  const d = f.drawn || {};
  const tilt = Number.isFinite(d.tilt) ? `${Math.round(d.tilt)}\u00b0` : '?';
  const az = Number.isFinite(d.azimuth) ? `${Math.round(d.azimuth)}\u00b0` : '?';
  return card._t('solar_drawn').replace('{tilt}', tilt).replace('{az}', az);
}

/** A field in one line, as the summary of an import names it: its name, its grid and how many panels it carries. */
function fieldSummary(card, f) {
  const n = normalizeField(f);
  return `${n.name || card._t('solar_field')} ${n.rows}\u00d7${n.cols} (${panelCount(n)})`;
}

export function renderSolarEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const eng = card._engine;
  const edits = card._data.edits;
  const list = edits.solar || (edits.solar = []);
  const tool = ed.clickTool && ed.clickTool.key;
  const save = (rebuild = true) => {
    card._edited(true);
    if (rebuild) eng.refreshSolar(list);
    pushSolar(card);
    card.requestUpdate();
  };
  const sel = list.find((f) => f.id === card._solarSel) || null;
  const cell = card._solarCell || null;
  const patch = (f, p) => {
    Object.assign(f, p);
    save();
  };
  const place = (f) =>
    ed.setClickTool({
      key: 'solar-place',
      pick: (ev) => eng.pickRoof(ev),
      click: (hit) => {
        f.anchor = { p: [r2(hit.point.x), r2(hit.point.y), r2(hit.point.z)], n: hit.normal.map(r3) };
        ed.setClickTool(null);
        save();
      },
    });
  const add = () => {
    const f = newField(newId());
    list.push(f);
    card._solarSel = f.id;
    card._solarCell = null;
    save(false);
    place(f);
  };
  // the sensors a serial number is looked for in: their id and their name both carry it, depending on the setup
  const sensors = () =>
    Object.values(card._hass.states)
      .filter((st) => st.entity_id.startsWith('sensor.'))
      .map((st) => ({
        entity: st.entity_id,
        text: `${st.entity_id} ${(st.attributes && st.attributes.friendly_name) || ''}`,
        deviceClass: (st.attributes && st.attributes.device_class) || '',
        unit: (st.attributes && st.attributes.unit_of_measurement) || '',
      }));
  const linkSerials = (f) => {
    const found = matchSerials(f, sensors());
    let out = f;
    let days = 0;
    for (const [key, pair] of Object.entries(found)) {
      const [r, c] = key.split(',').map(Number);
      out = withCell(out, r, c, { entity: pair.entity, energy: pair.energy });
      if (pair.energy) days += 1;
    }
    Object.assign(f, { cells: out.cells });
    const serials = (f.cells || []).filter((c) => c.serial || c.serial2).length;
    const n = Object.keys(found).length;
    const text = [
      t('solar_linked').replace('{n}', String(n)),
      serials ? t('solar_linked_rest').replace('{n}', String(Math.max(0, serials - n))) : t('solar_no_serials'),
      days ? t('solar_linked_day').replace('{n}', String(days)) : '',
    ]
      .filter(Boolean)
      .join(' ');
    card._solarMsg = { id: f.id, text };
    save();
  };

  /**
   * Home Assistant leaves the energy of the day of each microinverter switched off until it is asked for. This
   * asks for the ones that carry a serial number of the field, over the registry of the entities; Home Assistant
   * then sets the integration up again, and the sensors answer a minute later.
   */
  const enableDay = async (f) => {
    card._solarMsg = { id: f.id, text: t('solar_day_running') };
    card.requestUpdate();
    const serials = (f.cells || []).flatMap((c) => [c.serial, c.serial2]).filter(Boolean);
    if (!serials.length) {
      card._solarMsg = { id: f.id, text: t('solar_no_serials') };
      card.requestUpdate();
      return;
    }
    try {
      const list = (await card._hass.callWS({ type: 'config/entity_registry/list' })) || [];
      const wanted = list.filter((e) => {
        if (!e.disabled_by) return false; // already on
        const text = `${e.entity_id} ${e.original_name || ''} ${e.name || ''} ${e.unique_id || ''}`.toLowerCase();
        if (!/today|jour|day|heute|hoy|oggi|dzi|hoje|vandaag/i.test(text)) return false;
        return serials.some((s) => text.includes(String(s).toLowerCase()));
      });
      for (const e of wanted) {
        await card._hass.callWS({ type: 'config/entity_registry/update', entity_id: e.entity_id, disabled_by: null });
      }
      card._solarMsg = {
        id: f.id,
        text: wanted.length ? t('solar_day_done').replace('{n}', String(wanted.length)) : t('solar_day_none'),
      };
    } catch (err) {
      card._solarMsg = { id: f.id, text: `${t('solar_day_failed')} ${(err && err.message) || ''}`.trim() };
    }
    card.requestUpdate();
  };
  const importLayout = async (f) => {
    card._solarMsg = { id: f.id, text: t('solar_import_running') };
    card.requestUpdate();
    try {
      const layout = await card._api.enphaseLayout();
      const grids = gridsFromLayout(layout && layout.arrays).sort((a, b) => b.cells.length - a.cells.length);
      if (!grids.length) throw new Error(t('solar_import_empty'));
      // the biggest array fills the field being edited; every other array of the system becomes a field of its
      // own, waiting to be placed on a roof (another pitch, or the same one)
      Object.assign(f, applyGrid(f, grids[0]));
      const made = [f];
      for (const grid of grids.slice(1)) {
        const other = applyGrid(newField(newId(), grid.name), grid);
        list.push(other);
        made.push(other);
      }
      const panels = grids.reduce((a, g) => a + g.cells.length, 0);
      save();
      for (const one of made) linkSerials(one);
      const text = [
        t('solar_import_done').replace('{n}', String(panels)).replace('{arrays}', String(grids.length)),
        t('solar_import_list').replace('{list}', made.map((one) => fieldSummary(card, one)).join(', ')),
      ].join(' ');
      if (made.length > 1) {
        // several fields came out of one import: the list of fields is what has to be seen now, not this one
        card._solarSel = null;
        card._solarCell = null;
        ed.setClickTool(null);
        card._solarMsg = { id: null, text };
      } else {
        card._solarMsg = { id: f.id, text };
      }
      card.requestUpdate();
    } catch (err) {
      // what Enlighten answered, as the integration read it: the user can select it to look it up or report it
      card._solarMsg = { id: f.id, text: `${t('solar_import_failed')} ${errorReason((err && err.message) || '')}`.trim() };
      card.requestUpdate();
    }
  };
  const where = (f) => {
    if (!placed(f)) return f.drawn ? `${t('solar_unplaced')} · ${drawnText(card, f)}` : t('solar_unplaced');
    const tilt = Math.round(tiltOf(f.anchor.n));
    const az = azimuthOf(f.anchor.n, (edits.registration || {}).northOffsetDeg || 0);
    const size = fieldSize(f).map((v) => v.toFixed(1));
    return `${f.rows} × ${f.cols} · ${size[0]} × ${size[1]} m · ${tilt}°${az === null ? '' : ` · ${Math.round(az)}°`}`;
  };
  const body = (f) => {
    const picked = cell && cell.id === f.id ? cell : null;
    const stored = picked ? cellOf(f, picked.r, picked.c) : null;
    const msg = card._solarMsg && card._solarMsg.id === f.id ? card._solarMsg.text : '';
    return html`<div class="grid">
        <span>${t('solar_name')}</span
        ><input type="text" .value=${f.name || ''} @change=${(e) => patch(f, { name: e.target.value.trim() })} />
        <span>${t('solar_model')}</span>
        <select @change=${(e) => patch(f, { model: e.target.value })}>
          ${PANELS.map(
            (m) => html`<option value=${m.id} ?selected=${m.id === f.model}>${m.brand ? `${m.brand} ` : ''}${m.name} · ${m.wp} Wc</option>`,
          )}
        </select>
        <span>${t('solar_field_entity')}</span>
        ${card._entityInput(f.entity || '', (id) => patch(f, { entity: id }), PANEL_DOMAINS, '')}
      </div>
      <div class="hint">${t('solar_field_entity_hint')}</div>
      ${card._range(
        t('solar_rows'),
        f.rows,
        ROWS[0],
        ROWS[1],
        1,
        (v) => patch(f, { rows: Math.round(v) }),
        (v) => String(Math.round(v)),
        true,
      )}
      ${card._range(
        t('solar_cols'),
        f.cols,
        COLS[0],
        COLS[1],
        1,
        (v) => patch(f, { cols: Math.round(v) }),
        (v) => String(Math.round(v)),
        true,
      )}
      ${card._range(
        t('solar_gap'),
        f.gap * 100,
        GAP[0] * 100,
        GAP[1] * 100,
        1,
        (v) => patch(f, { gap: v / 100 }),
        (v) => `${Math.round(v)} cm`,
        true,
      )}
      ${card._range(
        t('solar_rot'),
        f.rot,
        0,
        359,
        1,
        (v) => patch(f, { rot: v }),
        (v) => `${Math.round(v)}°`,
        true,
      )}
      <label class="chk"
        ><input type="checkbox" .checked=${!!f.landscape} @change=${(e) => patch(f, { landscape: e.target.checked })} />
        ${t('solar_landscape')}</label
      >
      <div class="grid">
        <span>${t('solar_labels')}</span>
        <select .value=${f.labels} @change=${(e) => patch(f, { labels: e.target.value })}>
          ${LABELS.map((m) => html`<option value=${m} ?selected=${f.labels === m}>${t(`solar_labels_${m}`)}</option>`)}
        </select>
      </div>
      <div class="hint">${t('solar_labels_hint')}</div>
      <button @click=${() => enableDay(f)}>${t('solar_day')}</button>
      <div class="hint">${t('solar_day_hint')}</div>
      <div class="row">
        <button class=${tool === 'solar-place' ? 'on' : ''} @click=${() => (tool === 'solar-place' ? ed.setClickTool(null) : place(f))}>
          ${t('solar_place')}
        </button>
        <button @click=${() => importLayout(f)}>${t('solar_import')}</button>
      </div>
      ${tool === 'solar-place' ? html`<div class="hint">${t('solar_place_hint')}</div>` : nothing}
      ${placed(f) ? html`<div class="hint">${t('solar_drag_hint')}</div>` : nothing}
      ${placed(f) ? nothing : html`<div class="hint">${t('solar_unplaced_hint')}</div>`}
      <div class="sub">${t('solar_panels')}</div>
      <div class="hint">${t('solar_panels_hint')}</div>
      ${panelGrid(card, f, picked, (c) => {
        card._solarCell = c ? { id: f.id, ...c } : null;
        card.requestUpdate();
      })}
      ${
        picked
          ? html`<div class="grid">
                <span
                  >${t('solar_panel_at')
                    .replace('{r}', String(picked.r + 1))
                    .replace('{c}', String(picked.c + 1))}</span
                >
                <span class="hint">${panelModel(f.model).wp} Wc</span>
                <span>${t('solar_panel_entity')}</span>
                ${card._entityInput(
                  stored.entity || '',
                  (id) => {
                    Object.assign(f, withCell(f, picked.r, picked.c, { entity: id }));
                    save(false);
                  },
                  PANEL_DOMAINS,
                  '',
                )}
                <span>${t('solar_panel_serial')}</span>
                <input
                  type="text"
                  .value=${stored.serial || ''}
                  @change=${(e) => {
                    Object.assign(f, withCell(f, picked.r, picked.c, { serial: e.target.value.trim() }));
                    save(false);
                  }}
                />
              </div>
              <label class="chk"
                ><input
                  type="checkbox"
                  .checked=${!!stored.hidden}
                  @change=${(e) => {
                    Object.assign(f, withCell(f, picked.r, picked.c, { hidden: e.target.checked }));
                    save();
                  }}
                />
                ${t('solar_panel_hidden')}</label
              >`
          : nothing
      }
      <div class="row">
        <button @click=${() => linkSerials(f)}>${t('solar_link_serials')}</button>
      </div>
      ${msg ? html`<div class="hint pick">${msg}</div>` : nothing}
      <div class="row">
        <button
          @click=${() => {
            list.splice(list.indexOf(f), 1);
            card._solarSel = null;
            card._solarCell = null;
            ed.setClickTool(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };
  const all = card._solarMsg && card._solarMsg.id === null ? card._solarMsg.text : '';
  return html`<div class="hint">${t('solar_hint')}</div>
    ${all ? html`<div class="hint pick">${all}</div>` : nothing}
    ${list.map((raw) => {
      const f = raw;
      const open = sel === f;
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._solarSel = open ? null : f.id;
            card._solarCell = null;
            card.requestUpdate();
          }}
        >
          <ha-icon icon=${SOLAR_ICON}></ha-icon>
          <b>${f.name || t('solar_field')}</b>
          <small>${where(normalizeField(f))}</small>
        </div>
        ${
          open
            ? card._asWindow(f.name || t('solar_field'), body(f), () => {
                card._solarSel = null;
                card._solarCell = null;
                ed.setClickTool(null);
              })
            : nothing
        }
      </div>`;
    })}
    <div class="row"><button @click=${add}>${t('solar_add')}</button></div>`;
}
