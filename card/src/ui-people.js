// What is followed in the home on the card: the objects people carry (presence.js) in their room, and the pets
// (pets.js) where a camera last saw them — pushed to the view as small glowing markers with their names over them —
// and their sections of the editor. Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { polyCentre } from './alarms.js';
import {
  PERSON_DOMAINS,
  ROOM_DOMAINS,
  TRACK_KINDS,
  guessPeople,
  guessTrackers,
  normalizePerson,
  peopleAt,
  personName,
  roomOfWord,
  roomWord,
  atHome,
} from './presence.js';
import { renderRingFields } from './ui-find.js';
import { PET_KINDS, ageText, lastSeen, normalizePet, petsAt } from './pets.js';
import { camerasOf, openCamera } from './ui-cameras.js';
import { blePlaced } from './ui-ble.js';
import { frigatePlaced } from './ui-frigate.js';
import { radarPlaced } from './ui-radar.js';

const newId = () => `pp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const peopleOf = (card) => ((card._data && card._data.edits.people) || []).map((p, i) => normalizePerson(p, i));

/** Every entity the people follow: their entity and the sensor of their room. */
export const peopleWatched = (card) => peopleOf(card).flatMap((p) => [p.entity, p.room].filter(Boolean));

/** The rooms of the plan, as presence.js takes them: their name, level, floor height and middle. */
export function planRooms(card) {
  const eng = card._engine;
  if (!eng || !eng.world) return [];
  return eng.world.sd.levels.flatMap((lv) =>
    lv.rooms
      .filter((r) => r.poly && r.poly.length >= 3)
      .map((r) => ({ id: r.id, name: r.name, level: lv.id, y: lv.elevation, centre: polyCentre(r.poly) })),
  );
}

export const petsOf = (card) => ((card._data && card._data.edits.pets) || []).map((p, i) => normalizePet(p, i));

/** The objects followed and the pets seen, pushed to the view (only when one came, went or moved). */
export function pushPeople(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !card._hass || !card._data) return;
  const off = card._config.show_people === false;
  const things = off ? [] : peopleAt(peopleOf(card), card._hass.states, planRooms(card), card._areas || {}, card._hass.areas);
  // what Frigate sees, where it stands (frigate-pos.js): its icon and its trail; an animal kept for the pets
  const seen = frigatePlaced(card);
  for (const o of seen) if (o.label === 'cat' || o.label === 'dog') (card._petSpots ||= {})[o.label] = { cam: o.cam, pos: o.pos };
  const pets = off
    ? []
    : petsAt(
        petsOf(card),
        camerasOf(card),
        card._camRigs || [],
        card._hass.states,
        Date.now(),
        card._camHeights || {},
        card._petSpots || {},
      );
  const list = [...things, ...pets, ...seen, ...radarPlaced(card), ...blePlaced(card)];
  card._peopleNow = list;
  eng.setPeople(list.map(({ id, kind, color, pos, level, trail, radius }) => ({ id, kind, color, pos, level, trail, radius })));
  // how long ago a pet was seen goes on while nothing moves: the labels are written again every minute
  clearTimeout(card._petTimer);
  if (pets.length) card._petTimer = setTimeout(() => card.requestUpdate(), 60000);
}

/** How long ago, in words. */
export function agoText(card, ms) {
  const t = card._t;
  return ageText(ms, { now: t('pets_now'), min: 'min', h: 'h', d: t('pets_days') });
}

/** The names over the figures. */
export function renderPeopleLabels(card) {
  const list = (card._status === 'ready' ? card._peopleNow || [] : []).filter((p) => p.kind !== 'radar');
  if (!list.length) return nothing;
  return html`<div class="anchors">
    ${list.map(
      (p) =>
        html`<button
          class="pplabel"
          data-id=${p.id}
          style=${`--c:${p.color}`}
          @click=${() => (p.cam ? openPetCamera(card, p.cam) : card._findPerson && card._findPerson(p.id))}
        >
          <ha-icon .icon=${p.icon}></ha-icon>
          ${p.name}${p.seenAt ? html` <small>· ${p.now ? card._t('pets_now') : agoText(card, Date.now() - p.seenAt)}</small>` : nothing}
        </button>`,
    )}
  </div>`;
}

/** On every frame: each name over its figure, hidden with its level. */
export function placePeopleLabels(card) {
  const root = card.renderRoot;
  const eng = card._engine;
  if (!root || !eng || !eng.world || !eng.world.people) return;
  for (const el of root.querySelectorAll('.pplabel')) {
    const it = eng.world.people.items.find((x) => x.id === el.dataset.id);
    const pos = it && it.group.visible ? eng.world.people.labelAt(it.id) : null;
    // under the roof the name hides with the figure, as the labels of the rooms do
    const p = !pos ? null : eng.visibility.roof ? eng.anchorScreen(`person:${it.id}`, pos, null, it.level) : eng.project(...pos);
    el.style.display = p ? '' : 'none';
    if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -100%)`;
  }
}

export function renderPeopleEditor(card) {
  const t = card._t;
  const hass = card._hass;
  const edits = card._data.edits;
  const list = (edits.people ||= []);
  const save = () => {
    card._edited(true);
    pushPeople(card);
    card.requestUpdate();
  };
  const set = (raw, patch) => {
    Object.assign(raw, patch);
    save();
  };
  const rooms = planRooms(card);
  const where = (p) => {
    if (!atHome(p, hass.states)) return t('people_away');
    const word = roomWord(p, hass.states);
    const room = roomOfWord(word, rooms, card._areas || {}, hass.areas);
    const r = room && rooms.find((x) => x.id === room);
    return r ? r.name || r.id : word ? `${word} (${t('people_no_room')})` : t('people_unknown');
  };
  const guess = () => {
    const have = new Set(list.map((p) => p.entity).filter(Boolean));
    const rooms = new Set(list.map((p) => p.room).filter(Boolean));
    let n = 0;
    for (const g of guessPeople(hass.states)) {
      if (have.has(g.entity) || (g.room && rooms.has(g.room))) continue;
      list.push({ id: newId(), ...g });
      if (g.room) rooms.add(g.room);
      n += 1;
    }
    // the phones, watches and tags Bermuda follows on their own
    for (const g of guessTrackers(hass.states, hass.entities, rooms)) {
      list.push({ id: newId(), ...g });
      rooms.add(g.room);
      n += 1;
    }
    card._peopleMsg = n ? t('people_found').replace('{n}', String(n)) : t('people_found_none');
    save();
  };
  return html`<div class="hint">${t('people_hint')}</div>
    ${list.map((raw, i) => {
      const p = normalizePerson(raw, i);
      const open = card._peopleSel === p.id;
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._peopleSel = open ? null : p.id;
            card.requestUpdate();
          }}
        >
          <ha-icon .icon=${TRACK_KINDS[p.kind]} style=${`color:${p.color}`}></ha-icon>
          <b>${personName(p, hass.states)}</b>
          <small>${where(p)}</small>
        </div>
        ${
          open
            ? card._asWindow(
                personName(p, hass.states),
                html`<div class="grid">
                    <span>${t('people_entity')}</span
                    >${card._entityInput(p.entity, (id) => set(raw, { entity: id || '' }), PERSON_DOMAINS, '')}
                    <span>${t('people_room')}</span>${card._entityInput(p.room, (id) => set(raw, { room: id || '' }), ROOM_DOMAINS, '')}
                    <span>${t('entity_label')}</span
                    ><input type="text" .value=${p.name} @change=${(e) => set(raw, { name: e.target.value.trim() })} />
                    <span>${t('people_kind')}</span>
                    <select @change=${(e) => set(raw, { kind: e.target.value })}>
                      ${Object.keys(TRACK_KINDS).map((k) => html`<option value=${k} ?selected=${p.kind === k}>${t(`people_kind_${k}`)}</option>`)}
                    </select>
                    <span>${t('people_color')}</span
                    ><input type="color" .value=${p.color} @change=${(e) => set(raw, { color: e.target.value })} />
                  </div>
                  <label class="chk"
                    ><input type="checkbox" .checked=${p.hidden} @change=${(e) => set(raw, { hidden: e.target.checked })} />
                    ${t('people_hidden')}</label
                  >
                  <div class="hint">${t('people_room_hint')}</div>
                  ${renderRingFields(card, p.ring, (ring) => set(raw, { ring }), hass.states[p.entity])}
                  <div class="row">
                    <button
                      @click=${() => {
                        list.splice(i, 1);
                        card._peopleSel = null;
                        save();
                      }}
                    >
                      ${t('delete')}
                    </button>
                  </div>`,
                () => {
                  card._peopleSel = null;
                },
              )
            : nothing
        }
      </div>`;
    })}
    <div class="row">
      <button
        @click=${() => {
          const p = { id: newId(), entity: '', room: '', kind: 'phone' };
          list.push(p);
          card._peopleSel = p.id;
          save();
        }}
      >
        ${t('people_add')}
      </button>
      <button @click=${guess}>${t('people_guess')}</button>
    </div>
    ${card._peopleMsg ? html`<div class="hint">${card._peopleMsg}</div>` : nothing}`;
}

/** A tap on the name of a pet opens the window of the camera that saw it last. */
function openPetCamera(card, camId) {
  const cam = camerasOf(card).find((c) => c.id === camId);
  if (cam) {
    openCamera(card, cam);
    card.requestUpdate();
  }
}

/** The section of the pets: each one, the kind of animal it is, and the cameras that may see it. */
export function renderPetsEditor(card) {
  const t = card._t;
  const hass = card._hass;
  const list = (card._data.edits.pets ||= []);
  const cams = camerasOf(card);
  const save = () => {
    card._edited(true);
    pushPeople(card);
    card.requestUpdate();
  };
  const set = (raw, patch) => {
    Object.assign(raw, patch);
    save();
  };
  const camName = (c) => c.label || (hass.states[c.entity] && hass.states[c.entity].attributes.friendly_name) || c.entity || c.id;
  const seenText = (p) => {
    const seen = lastSeen(p, cams, hass.states, Date.now());
    if (!seen) return t('pets_never');
    const cam = cams.find((c) => c.id === seen.cam);
    return `${cam ? camName(cam) : ''} · ${seen.now ? t('pets_now') : agoText(card, Date.now() - seen.t)}`;
  };
  const watching = (p) => cams.filter((c) => PET_KINDS[p.kind].detectors.some((k) => c[k]));
  return html`<div class="hint">${t('pets_hint')}</div>
    ${list.map((raw, i) => {
      const p = normalizePet(raw, i);
      const open = card._petSel === p.id;
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._petSel = open ? null : p.id;
            card.requestUpdate();
          }}
        >
          <ha-icon .icon=${PET_KINDS[p.kind].icon} style=${`color:${p.color}`}></ha-icon>
          <b>${p.name || t(`pets_kind_${p.kind}`)}</b>
          <small>${seenText(p)}</small>
        </div>
        ${
          open
            ? card._asWindow(
                p.name || t(`pets_kind_${p.kind}`),
                html`<div class="grid">
                    <span>${t('entity_label')}</span
                    ><input type="text" .value=${p.name} @change=${(e) => set(raw, { name: e.target.value.trim() })} />
                    <span>${t('pets_kind')}</span>
                    <select @change=${(e) => set(raw, { kind: e.target.value })}>
                      ${Object.keys(PET_KINDS).map((k) => html`<option value=${k} ?selected=${p.kind === k}>${t(`pets_kind_${k}`)}</option>`)}
                    </select>
                    <span>${t('people_color')}</span
                    ><input type="color" .value=${p.color} @change=${(e) => set(raw, { color: e.target.value })} />
                  </div>
                  <div class="hint">${t('pets_cameras')}</div>
                  ${
                    watching(p).length
                      ? watching(p).map(
                          (c) =>
                            html`<label class="chk"
                              ><input
                                type="checkbox"
                                .checked=${!p.cameras.length || p.cameras.includes(c.id)}
                                @change=${(e) => {
                                  const all = watching(p).map((x) => x.id);
                                  const cur = p.cameras.length ? p.cameras : all;
                                  const next = e.target.checked ? [...new Set([...cur, c.id])] : cur.filter((x) => x !== c.id);
                                  set(raw, { cameras: next.length === all.length ? [] : next });
                                }}
                              />
                              ${camName(c)}</label
                            >`,
                        )
                      : html`<div class="hint">${t('pets_no_camera')}</div>`
                  }
                  <div class="row">
                    <button
                      @click=${() => {
                        list.splice(i, 1);
                        card._petSel = null;
                        save();
                      }}
                    >
                      ${t('delete')}
                    </button>
                  </div>`,
                () => {
                  card._petSel = null;
                },
              )
            : nothing
        }
      </div>`;
    })}
    <div class="row">
      <button
        @click=${() => {
          const p = { id: newId(), name: '', kind: 'cat', cameras: [] };
          list.push(p);
          card._petSel = p.id;
          save();
        }}
      >
        ${t('pets_add')}
      </button>
    </div>`;
}
