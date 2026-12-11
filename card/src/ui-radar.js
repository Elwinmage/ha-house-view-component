// mmWave radars on the card (radar.js): their section of the editor, their icon on the plan, and the points of their
// targets pushed to the view with the other markers (ui-people.js). Plain functions of the card instance.
import { html, nothing } from 'lit';

import { RADAR_COLOR, RADAR_ICON, MAX_TARGETS, guessTargets, isRadar, newRadar, normalizeRadar, radarPoints } from './radar.js';

const newId = () => `rd${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const radarsOf = (card) => ((card._data && card._data.edits.entities) || []).filter(isRadar);

/** The points of the targets of every radar: markers for the view ([{ id, kind: 'radar', color, pos, level }]). */
export function radarPlaced(card) {
  if (card._config.show_radar === false || !card._hass) return [];
  const out = [];
  for (const raw of radarsOf(card)) {
    if (!raw.at || raw.hidden) continue;
    const pts = radarPoints(raw, card._hass.states, card._anchorOf(raw), raw.base ?? 0);
    pts.forEach((pos, i) => out.push({ id: `rd:${raw.id}:${i}`, kind: 'radar', color: RADAR_COLOR, pos, level: raw.level || null }));
  }
  return out;
}

/** A radar on the plan: its icon, dragged like a label. */
export function renderRadarAnchor(card, s) {
  const sel = card._editing && card._entSel === s.id;
  return html`<div
    class=${`anchor icon ${sel ? 'sel' : ''} ${card._editing ? 'edit' : ''}`}
    data-id=${s.id}
    style=${`--c:${RADAR_COLOR}`}
    title=${s.label || card._t('radar')}
    @pointerdown=${(e) => card._anchorDown(e, s)}
    @pointermove=${(e) => card._anchorMove(e, s)}
    @pointerup=${(e) => card._anchorUp(e, s)}
  >
    <ha-icon icon=${RADAR_ICON}></ha-icon>
  </div>`;
}

/** The section of the radars: add one, place it on its wall, its targets, which way it looks. */
export function renderRadarsEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const list = (card._data.edits.entities ||= []);
  const radars = radarsOf(card);
  const save = () => {
    card._edited(true);
    card.requestUpdate();
  };
  const edit = (r, patch) => {
    ed.editEntity(r.id, patch);
    save();
  };
  const body = (raw) => {
    const r = normalizeRadar(raw);
    const targets = [...r.targets];
    while (targets.length < MAX_TARGETS) targets.push({ x: '', y: '' });
    const setTarget = (i, k, id) => {
      const next = targets.map((x) => ({ ...x }));
      next[i][k] = id || '';
      // the first one given: the others of the same radar are found by their names
      const guessed = id ? guessTargets(id, Object.keys(card._hass.states)) : [];
      const filled = guessed.length > next.filter((x) => x.x && x.y).length ? guessed : next;
      edit(raw, { targets: filled.filter((x) => x.x || x.y) });
    };
    return html`<div class="grid">
        <span>${t('entity_label')}</span>
        <input type="text" .value=${raw.label || ''} @change=${(e) => edit(raw, { label: e.target.value })} />
        ${targets.map(
          (tg, i) =>
            html`<span>${t('radar_target').replace('{n}', String(i + 1))} X</span>
              ${card._entityInput(tg.x, (id) => setTarget(i, 'x', id), ['sensor'], '')}
              <span>${t('radar_target').replace('{n}', String(i + 1))} Y</span>
              ${card._entityInput(tg.y, (id) => setTarget(i, 'y', id), ['sensor'], '')}`,
        )}
      </div>
      ${card._range(
        t('cameras_aim'),
        r.aim,
        -180,
        180,
        1,
        (v) => edit(raw, { aim: Math.round(v) }),
        (v) => `${Math.round(v)}°`,
        true,
      )}
      <label class="chk"
        ><input type="checkbox" .checked=${r.flip} @change=${(e) => edit(raw, { flip: e.target.checked })} /> ${t('radar_flip')}</label
      >
      <div class="hint">${t('radar_hint')}</div>
      <div class="row">
        <button
          class=${ed.placing === raw.id ? 'on' : ''}
          @click=${() => (ed.placing === raw.id ? ed.placeEntity(null) : ed.placeEntity(raw.id))}
        >
          ${t('cameras_place')}
        </button>
        <button
          @click=${() => {
            list.splice(list.indexOf(raw), 1);
            card._radarSel = null;
            if (ed.placing === raw.id) ed.placeEntity(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };
  return html`<div class="hint">${t('radar_section_hint')}</div>
    ${radars.map((raw) => {
      const open = card._radarSel === raw.id;
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._radarSel = open ? null : raw.id;
            card.requestUpdate();
          }}
        >
          <ha-icon icon=${RADAR_ICON} style=${`color:${RADAR_COLOR}`}></ha-icon>
          <b>${raw.label || t('radar')}</b>
          <small>${raw.at ? t('cameras_placed') : t('cameras_unplaced')}</small>
        </div>
        ${open ? card._asWindow(raw.label || t('radar'), body(raw), () => (card._radarSel = null)) : nothing}
      </div>`;
    })}
    <div class="row">
      <button
        @click=${() => {
          const r = newRadar(newId());
          list.push(r);
          card._radarSel = r.id;
          save();
          ed.placeEntity(r.id);
        }}
      >
        ${t('radar_add')}
      </button>
    </div>`;
}
