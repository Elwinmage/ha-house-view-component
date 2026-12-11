// "Where is…?" (find.js) on the card: the search box at the top of the view, its results, the way to what was
// chosen (its room zoomed on, a ring that pulses where it is), the button that makes it ring (ring.js), the fields of
// the ring in the editors, and the section of the equipment to find again. Plain functions of the card instance,
// like ui-general.js.
import { html, nothing } from 'lit';

import { FIND_ICONS, entityRoom, findMatches, normalizeFind } from './find.js';
import { areaOfEntity } from './ha-bridge.js';
import { RING_DOMAINS, RING_MODES, guessNotify, normalizeRing, phoneServices, ringCalls, ringable } from './ring.js';
import { roomOfWord } from './presence.js';
import { appliancesOf } from './ui-appliances.js';
import { camerasOf } from './ui-cameras.js';
import { objectsOf } from './ui-objects.js';
import { peopleOf, planRooms } from './ui-people.js';
import { vehiclesOf } from './ui-vehicles.js';
import { bleSpotOf } from './ui-ble.js';
import { placedName } from './objects.js';
import { catalogObjects } from './engine/catalog.js';
import { isCamera } from './cameras.js';

/** How long the ring over what was found pulses (ms). */
const PULSE_MS = 7000;
const newId = () => `fd${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const findsOf = (card) => ((card._data && card._data.edits.finds) || []).map((f, i) => normalizeFind(f, i));

/** The room of the plan of an area. */
function roomOfAreaFn(card) {
  const by = new Map();
  for (const [room, area] of Object.entries(card._areas || {})) if (!by.has(area)) by.set(area, room);
  return (area) => by.get(area) || null;
}

/** Everything the search knows: [{ kind, id, name, words, room, pos, ring, entity }]. */
export function findItems(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !card._hass) return [];
  const hass = card._hass;
  const states = hass.states;
  const rooms = planRooms(card);
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const centre = (id) => {
    const r = roomById.get(id);
    return r ? [r.centre[0], r.y + 0.1, r.centre[1]] : null;
  };
  const fname = (id) => (states[id] && states[id].attributes && states[id].attributes.friendly_name) || id;
  const lang = hass.language;
  const items = [];
  for (const lv of eng.world.sd.levels)
    for (const r of lv.rooms)
      if (r.poly && r.poly.length >= 3) items.push({ kind: 'room', id: r.id, name: r.name || r.id, room: r.id, pos: centre(r.id) });
  const now = new Map((card._peopleNow || []).map((p) => [p.id, p]));
  for (const p of peopleOf(card)) {
    const here = now.get(p.id);
    items.push({
      kind: 'person',
      id: p.id,
      name: p.name || fname(p.entity),
      words: [p.entity],
      room: here ? here.room : null,
      // the ring pulses around the object marked, which floats over the floor (engine/people-3d.js)
      pos: here ? [here.pos[0], here.pos[1] + 1.1, here.pos[2]] : null,
      ring: p.ring,
      entity: p.entity,
    });
  }
  const roomOfArea = roomOfAreaFn(card);
  const byWord = (w) => roomOfWord(w, rooms, card._areas || {}, hass.areas);
  for (const f of findsOf(card)) {
    // heard by the Bluetooth scanners lately: where they put it (ui-ble.js), else the room of its area
    const heard = bleSpotOf(card, f.id);
    const room = heard ? heard.room : f.entity ? entityRoom(f.entity, states, (id) => areaOfEntity(hass, id), roomOfArea, byWord) : null;
    items.push({
      kind: 'find',
      id: f.id,
      name: f.name || fname(f.entity),
      words: [f.entity],
      room,
      pos: heard ? [heard.pos[0], heard.pos[1] + 1.1, heard.pos[2]] : room ? centre(room) : null,
      ring: f.ring,
      entity: f.entity,
      icon: f.icon,
    });
  }
  for (const s of (card._data && card._data.edits.entities) || []) {
    if (!s.at || !s.entity) continue;
    const kind = isCamera(s) ? 'camera' : 'entity';
    const a = card._anchorOf(s);
    items.push({
      kind,
      id: s.id,
      name: s.label || fname(s.entity),
      words: [s.entity],
      room: s.layer || s.room || null,
      pos: a.pos,
      entity: s.entity,
    });
  }
  for (const o of objectsOf(card)) {
    if (!o.at || o.hidden) continue;
    items.push({
      kind: 'object',
      id: o.id,
      name: placedName(o, catalogObjects(), lang),
      words: [o.object, o.entity],
      room: o.room,
      pos: [o.at[0], o.base + 0.5, o.at[1]],
    });
  }
  for (const a of appliancesOf(card)) {
    if (!a.at) continue;
    items.push({
      kind: 'appliance',
      id: a.id,
      name: a.name || card._t(`appliances_${a.kind}`),
      words: [a.kind],
      room: a.room,
      pos: [a.at[0], (a.base || 0) + 0.5, a.at[1]],
    });
  }
  for (const v of vehiclesOf(card)) {
    if (!v.at) continue;
    items.push({
      kind: 'vehicle',
      id: v.id,
      name: v.name || card._t('vehicles'),
      words: [v.model],
      room: v.room,
      pos: [v.at[0], (v.base || 0) + 0.8, v.at[1]],
    });
  }
  return items;
}

export function toggleFind(card) {
  card._findOpen = !card._findOpen;
  card._findQuery = '';
  card._findMsg = '';
  card.requestUpdate();
  if (card._findOpen)
    card.updateComplete.then(() => {
      const el = card.renderRoot && card.renderRoot.querySelector('.find-box input');
      if (el) el.focus();
    });
}

/** Lead the view to an item: its room zoomed on (out of any room when it has none), a ring pulsing where it is. */
export function goToItem(card, item) {
  if (!item) return;
  if (item.room) card._goToRoom(item.room);
  else if (card._focus) card._unfocus();
  const pos = item.pos || null;
  card._findPulse = pos ? { pos, until: Date.now() + PULSE_MS } : null;
  card._findMsg = item.room || pos ? '' : card._t('find_nowhere');
  card.requestUpdate();
}

/** Make an item ring: the services of its ring called in order. */
export async function ringItem(card, ring) {
  const calls = ringCalls(ring, card._t('ring_default'));
  if (!calls.length || !card._hass) return;
  try {
    for (const [d, svc, data] of calls) await card._hass.callService(d, svc, data);
    card._findMsg = card._t('ring_sent');
  } catch (err) {
    card._findMsg = `${card._t('error')} : ${(err && err.message) || err}`;
  }
  card.requestUpdate();
}

/** A person found by a tap on its name in the view (ui-people.js). */
export function findPerson(card, id) {
  const it = findItems(card).find((x) => x.kind === 'person' && x.id === id);
  goToItem(card, it);
}

/** The search box and its results, at the top of the view. */
export function renderFind(card) {
  if (!card._findOpen || card._status !== 'ready') return nothing;
  const t = card._t;
  const q = card._findQuery || '';
  const items = findItems(card);
  // with nothing typed: the people and the equipment to find again, the quickest to reach
  const list = q ? findMatches(items, q) : items.filter((it) => it.kind === 'person' || it.kind === 'find');
  const roomName = (id) => {
    const r = card._engine.rooms.find((x) => x.id === id);
    return r ? r.name || r.id : '';
  };
  return html`<div class="find-box" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="fb-row">
      <ha-icon icon="mdi:magnify"></ha-icon>
      <input
        type="search"
        placeholder=${t('find_placeholder')}
        .value=${q}
        @input=${(e) => {
          card._findQuery = e.target.value;
          card.requestUpdate();
        }}
        @keydown=${(e) => {
          if (e.key === 'Enter' && list.length) goToItem(card, list[0]);
          if (e.key === 'Escape') toggleFind(card);
        }}
      />
      <button class="x" @click=${() => toggleFind(card)}>✕</button>
    </div>
    ${card._findMsg ? html`<div class="fb-msg">${card._findMsg}</div>` : nothing}
    <div class="fb-list">
      ${list.map(
        (it) =>
          html`<div class="fb-item">
            <button class="fb-go" @click=${() => goToItem(card, it)}>
              <ha-icon .icon=${it.icon || FIND_ICONS[it.kind]}></ha-icon>
              <span class="n">${it.name}</span>
              <small>${it.kind === 'room' ? '' : it.room ? roomName(it.room) : it.kind === 'person' ? t('find_unknown_room') : ''}</small>
            </button>
            ${
              ringable(it.ring)
                ? html`<button class="fb-ring" title=${t('ring_now')} @click=${() => ringItem(card, it.ring)}>
                    <ha-icon icon="mdi:bell-ring"></ha-icon>
                  </button>`
                : nothing
            }
          </div>`,
      )}
      ${q && !list.length ? html`<small class="fb-none">${t('find_none')}</small>` : nothing}
    </div>
  </div>`;
}

/** The ring pulsing where what was found stands. */
export function renderFindPulse(card) {
  const p = card._findPulse;
  if (!p) return nothing;
  if (Date.now() > p.until) {
    card._findPulse = null;
    return nothing;
  }
  setTimeout(() => card.requestUpdate(), Math.max(50, p.until - Date.now() + 50));
  return html`<div class="anchors"><div class="findpulse"></div></div>`;
}

export function placeFindPulse(card) {
  const root = card.renderRoot;
  const eng = card._engine;
  const el = root && root.querySelector('.findpulse');
  if (!el || !eng || !card._findPulse) return;
  const p = eng.project(...card._findPulse.pos);
  el.style.display = p ? '' : 'none';
  if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -50%)`;
}

/**
 * The fields of the ring of a person or of an equipment: how it rings, the phone (its notify service) or the
 * entity, the message, and a button to try it. `personState`: the state of the person, to guess its phone.
 */
export function renderRingFields(card, raw, onChange, personState = null) {
  const t = card._t;
  const r = normalizeRing(raw);
  const set = (patch) => onChange({ ...r, ...patch });
  const phones = phoneServices(card._hass && card._hass.services);
  const guessed = personState ? guessNotify(personState, card._hass && card._hass.services) : '';
  return html`<div class="sub">${t('ring_title')}</div>
    <div class="grid">
      <span>${t('ring_mode')}</span>
      <select @change=${(e) => set({ mode: e.target.value, notify: r.notify || guessed })}>
        ${RING_MODES.map((m) => html`<option value=${m} ?selected=${m === r.mode}>${t(`ring_mode_${m}`)}</option>`)}
      </select>
      ${
        ['android', 'ios', 'notify'].includes(r.mode)
          ? html`<span>${t('ring_notify')}</span>
              <select @change=${(e) => set({ notify: e.target.value })}>
                <option value="" ?selected=${!r.notify}>—</option>
                ${[...new Set([...phones, ...(r.notify ? [r.notify] : [])])].map((s) => html`<option value=${s} ?selected=${s === r.notify}>notify.${s}</option>`)}
              </select>`
          : nothing
      }
      ${r.mode === 'entity' ? html`<span>${t('ring_entity')}</span>${card._entityInput(r.entity, (id) => set({ entity: id || '' }), RING_DOMAINS, '')}` : nothing}
      ${
        r.mode !== 'none'
          ? html`<span>${t('ring_message')}</span
              ><input
                type="text"
                .value=${r.message}
                placeholder=${t('ring_default')}
                @change=${(e) => set({ message: e.target.value })}
              />`
          : nothing
      }
    </div>
    ${r.mode !== 'none' ? html`<div class="hint">${t(`ring_hint_${r.mode}`)}</div>` : nothing}
    ${ringable(r) ? html`<div class="row"><button @click=${() => ringItem(card, r)}>${t('ring_now')}</button></div>` : nothing}
    ${card._findMsg && card._panel ? html`<div class="hint">${card._findMsg}</div>` : nothing}`;
}

/** The section of the equipment to find again: a tag, a phone, a remote. */
export function renderFindsEditor(card) {
  const t = card._t;
  const hass = card._hass;
  const list = (card._data.edits.finds ||= []);
  const save = () => {
    card._edited(true);
    card.requestUpdate();
  };
  const set = (raw, patch) => {
    Object.assign(raw, patch);
    save();
  };
  const fname = (f) =>
    f.name || (hass.states[f.entity] && hass.states[f.entity].attributes.friendly_name) || f.entity || t('picker_choose');
  return html`<div class="hint">${t('finds_hint')}</div>
    ${list.map((raw, i) => {
      const f = normalizeFind(raw, i);
      const open = card._findSel === f.id;
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._findSel = open ? null : f.id;
            card.requestUpdate();
          }}
        >
          <ha-icon .icon=${f.icon || FIND_ICONS.find}></ha-icon>
          <b>${fname(f)}</b>
          <small>${ringable(f.ring) ? '🔔' : ''}</small>
        </div>
        ${
          open
            ? card._asWindow(
                fname(f),
                html`<div class="grid">
                    <span>${t('finds_entity')}</span>${card._entityInput(f.entity, (id) => set(raw, { entity: id || '' }), null, '')}
                    <span>${t('entity_label')}</span
                    ><input type="text" .value=${f.name} @change=${(e) => set(raw, { name: e.target.value.trim() })} />
                    <span>${t('entity_icon')}</span>${card._iconInput(f.icon, (icon) => set(raw, { icon }))}
                  </div>
                  <div class="hint">${t('finds_entity_hint')}</div>
                  ${renderRingFields(card, f.ring, (ring) => set(raw, { ring }))}
                  <div class="row">
                    <button
                      @click=${() => {
                        list.splice(i, 1);
                        card._findSel = null;
                        save();
                      }}
                    >
                      ${t('delete')}
                    </button>
                  </div>`,
                () => {
                  card._findSel = null;
                },
              )
            : nothing
        }
      </div>`;
    })}
    <div class="row">
      <button
        @click=${() => {
          const f = { id: newId(), name: '', entity: '' };
          list.push(f);
          card._findSel = f.id;
          save();
        }}
      >
        ${t('finds_add')}
      </button>
    </div>`;
}
