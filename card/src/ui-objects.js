// Objects of the house catalog placed by hand (objects.js): their editor section — the list to choose from, with
// its pictures and its search field, the click that puts one down, the drag that moves it — the states pushed to
// the view, and what a tap on one does. Plain functions of the card instance, like ui-vehicles.js.
import { html, nothing } from 'lit';

import { catalogObjects } from './engine/catalog.js';
import {
  COLD_DELAY,
  COLD_ICON,
  COLD_MAX,
  DOOR_DOMAINS,
  TEMP_DOMAINS,
  coldAlarms,
  coldMax,
  coldState,
  isCold,
  nextColdCheck,
} from './cold.js';
import { MATERIAL_FAMILIES, materialKind, materialList, materialName } from './materials.js';
import { objectThumb } from './object-art.js';
import {
  CATEGORIES,
  SIZE,
  TAPS,
  LIFT,
  SCREENS,
  CAMERA_FOR,
  CAMERA_REFRESH_MS,
  CAMERA_WHEN,
  carryAlong,
  entryMaterials,
  entrySize,
  glowRoles,
  newPlaced,
  normalizePlaced,
  objectStates,
  partLook,
  placed,
  placedName,
  searchObjects,
  sizeOf,
  standingOn,
} from './objects.js';
import { surfaceSwatch } from './surface-art.js';
import { recolorSurface } from './surface-lib.js';

const newId = () => `ob${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const r2 = (v) => Math.round(v * 100) / 100;

const listOf = (card) => (card._data.edits.objects ||= []);

/** Where an object stands now: what carryAlong compares. */
const spotOf = (o) => ({ at: o.at ? [...o.at] : null, base: o.base, rot: o.rot, lift: o.lift, level: o.level, room: o.room });

/**
 * An object moved, turned or raised: `change` applied to it, and what stands on it carried along. Returns the ids
 * of everything moved, itself first.
 */
function moveWithLoad(list, raw, change) {
  const from = spotOf(raw);
  Object.assign(raw, change);
  return [raw.id, ...carryAlong(list, raw.id, from, raw)];
}

/** Where an object can be put down: on a floor, on the ground, or on a placed object that is neither it nor on it. */
const pickFor = (card, list, id) => (ev) => card._engine.pickSurface(ev, new Set([id, ...standingOn(list, id)]));
export const objectsOf = (card) => ((card._data && card._data.edits.objects) || []).map(normalizePlaced);
const langOf = (card) => (card._hass && card._hass.language) || 'en';
const nameOf = (card, o) => placedName(o, catalogObjects(), langOf(card));

/** Colour a part shows in a picture: its material's, or its own; the other materials greyed when one is `focus`. */
export function painter(o, focus = '') {
  return (part) => {
    const key = String(part.color || '').toLowerCase();
    if (focus && key !== focus) return '#d6d6d6';
    const look = partLook(o, part);
    const kind = materialKind(look.material);
    return kind && !look.recolored ? kind.surface.color : look.color;
  };
}

/** The picture of a placed object as it is drawn (its materials), or of one of its materials (`focus`). */
const thumbOf = (entry, o, focus = '') => objectThumb(entry, painter(o, focus), JSON.stringify([o.looks, o.color, focus]));

/** Are the objects being arranged? Their section of the editor is open: they are then taken with the pointer. */
const arranging = (card) => !!card._editing && card._section === 'objects';

/** Every entity the placed objects follow. */
export const objectWatched = (card) =>
  objectsOf(card)
    .flatMap((o) => [o.entity, o.cold.door, o.cold.temp])
    .filter(Boolean);

/** What every object shows, pushed to the view (only when it changed); and the drag installed with the section. */
export function pushObjects(card) {
  const eng = card._engine;
  if (eng) eng.objectDrag = arranging(card) && card._data ? objectDrag(card) : null;
  if (!eng || !eng.world || !eng.world.objects || !card._data || !card._hass) return;
  const h = card._hass;
  const url = (path) => (/^https?:/.test(path) || !h.hassUrl ? path : h.hassUrl(path));
  const now = card._now || Date.now();
  const list = objectsOf(card);
  const out = objectStates(list, h.states, catalogObjects(), url, now);
  scheduleColdTick(card);
  // a camera on a screen: its picture taken again every couple of seconds while it shows, and the end of its time
  // after its trigger watched (objects.js)
  clearTimeout(card._camScreenTimer);
  const showing = Object.values(out).some((st) => st.screen && st.screen.kind === 'camera');
  if (showing || list.some((o) => o.camera && o.cameraWhen === 'trigger'))
    card._camScreenTimer = setTimeout(
      () => {
        card._now = Date.now();
        pushObjects(card);
      },
      showing ? CAMERA_REFRESH_MS : 5000,
    );
  const sig = JSON.stringify(out);
  if (sig === card._objSig && eng.world === card._objWorld) return;
  card._objSig = sig;
  card._objWorld = eng.world;
  eng.setObjectState(out);
}

/**
 * Moving an object with the pointer while its section is open: it follows the pointer over the floors and the
 * ground, and stays where it is dropped — on the floor of the room it is in, or on the ground outside. A tap on one
 * unfolds it in the panel.
 */
function objectDrag(card) {
  const find = (id) => listOf(card).find((o) => o.id === id);
  return {
    start: (id) => !!find(id),
    // (it lands on the top of another object, never on itself or on what stands on it)
    pick: (ev, id) => pickFor(card, listOf(card), id)(ev),
    move(id, to) {
      const o = find(id);
      if (!o) return;
      const moved = moveWithLoad(listOf(card), o, {
        at: [r2(to.x), r2(to.z)],
        base: r2(to.y),
        level: to.level,
        room: to.room,
        on: to.on || '',
      });
      for (const m of moved) card._engine.moveObject(m, find(m));
    },
    end() {
      card._edited(true);
      card._engine.refreshObjects(listOf(card));
      card._objSig = null;
      pushObjects(card);
      card.requestUpdate();
    },
    tap(id) {
      card._objSel = card._objSel === id ? null : id;
      card.requestUpdate();
    },
  };
}

/** What a tap on a placed object does outside the editor: '' when it does nothing (its room then takes the tap). */
export function objectAction(card, id) {
  if (card._editing) return '';
  const o = objectsOf(card).find((x) => x.id === id);
  return o && o.entity && o.tap !== 'none' ? o.tap : '';
}

/** A tap on a placed object of the view: its entity switched, or its window opened. True when it was taken. */
export function tapObject(card, hit) {
  const what = objectAction(card, hit.object);
  if (!what) return false;
  const o = objectsOf(card).find((x) => x.id === hit.object);
  if (what === 'toggle') card._hass.callService('homeassistant', 'toggle', { entity_id: o.entity });
  else card._moreInfo(o.entity);
  return true;
}

/** The pictures of the catalog to choose from, narrowed by the search field; `pick(id)` is called with the one chosen. */
function renderPicker(card, current, pick) {
  const t = card._t;
  const found = searchObjects(catalogObjects(), card._objQuery, langOf(card));
  let family = null;
  return html`<input
      type="search"
      class="treesearch"
      placeholder=${t('objects_search')}
      .value=${card._objQuery || ''}
      @input=${(e) => {
        card._objQuery = e.target.value;
        card.requestUpdate();
      }}
      @keydown=${(e) => {
        // Enter takes the first object found
        if (e.key === 'Enter' && card._objQuery && found.length) pick(found[0][0]);
      }}
    />
    <div class="treepick">
      ${found.map(([id, entry, name]) => {
        const cat = CATEGORIES.includes(entry.category) ? entry.category : 'other';
        const head = cat !== family ? html`<div class="objcat">${t(`objects_cat_${cat}`)}</div>` : nothing;
        family = cat;
        return html`${head}<button class=${id === current ? 'on' : ''} title=${name} @click=${() => pick(id)}>
            <img src=${objectThumb(entry)} alt="" />
            <span>${name}</span>
          </button>`;
      })}
    </div>
    ${found.length ? nothing : html`<div class="hint">${t(Object.keys(catalogObjects()).length ? 'objects_search_none' : 'objects_catalog_empty')}</div>`}`;
}

/**
 * The materials of a placed object, each one recoloured or covered with a material of the catalog (or both: the
 * material in that colour): the parts of one colour of the entry change together.
 */
function renderMaterials(card, raw, o, entry, patch) {
  const t = card._t;
  const mats = entryMaterials(entry);
  const set = (key, change) => {
    const looks = { ...(raw.looks || {}) };
    const look = { ...(looks[key] || {}), ...change };
    for (const k of Object.keys(look)) if (!look[k]) delete look[k];
    if (Object.keys(look).length) looks[key] = look;
    else delete looks[key];
    patch(raw, { looks });
  };
  const reset = (m) => {
    const looks = { ...(raw.looks || {}) };
    delete looks[m.key];
    // (the colour of the first versions, given to the parts marked `tint`, goes with it)
    patch(raw, m.tint ? { looks, color: '' } : { looks });
  };
  const list = materialList();
  let family = null;
  const picker = (m, look) =>
    html`<div class="pathpick objmats">
      <button class=${look.material ? '' : 'on'} @click=${() => set(m.key, { material: '' })}>
        <i class="sw big" style=${`background:${look.color || m.key}`}></i><span>${t('objects_texture_none')}</span>
      </button>
      ${list.map(([id, kind]) => {
        const cat = MATERIAL_FAMILIES.includes(kind.category) ? kind.category : 'other';
        const head = cat !== family ? html`<div class="objcat">${t(`objects_mat_${cat}`)}</div>` : nothing;
        family = cat;
        const swatch = surfaceSwatch(look.color ? recolorSurface(kind.surface, look.color) : kind.surface, id);
        return html`${head}<button
            class=${look.material === id ? 'on' : ''}
            title=${materialName(id)}
            @click=${() => set(m.key, { material: id })}
          >
            ${swatch ? html`<img src=${swatch} alt="" />` : html`<i class="sw big" style=${`background:${kind.surface.color}`}></i>`}
            <span>${materialName(id)}</span>
          </button>`;
      })}
    </div>`;
  return html`<div class="sub">${t('objects_materials')}</div>
    ${mats.map((m, i) => {
      const look = o.looks[m.key] || {};
      const kind = materialKind(look.material);
      const shown = look.color || (m.tint && o.color) || (kind ? kind.surface.color : m.key);
      const changed = !!(look.color || look.material || (m.tint && o.color));
      const open = card._objMat === `${o.id}|${m.key}`;
      return html`<div class="row objmat">
          <img class="objthumb" src=${thumbOf(entry, o, m.key)} alt="" />
          <span class="grow">${t('objects_material_n').replace('{n}', String(i + 1))}</span>
          <input type="color" title=${t('objects_color')} .value=${shown} @change=${(e) => set(m.key, { color: e.target.value })} />
          <button
            class=${open ? 'on' : ''}
            @click=${() => {
              card._objMat = open ? null : `${o.id}|${m.key}`;
              card.requestUpdate();
            }}
          >
            ${look.material ? materialName(look.material) : t('objects_texture')}
          </button>
          ${changed ? html`<button title=${t('objects_material_reset')} @click=${() => reset(m)}>↺</button>` : nothing}
        </div>
        ${open ? picker(m, look) : nothing}`;
    })}
    <div class="hint">${t(list.length ? 'objects_materials_hint' : 'objects_materials_empty')}</div>`;
}

export function renderObjectsEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const eng = card._engine;
  const list = listOf(card);
  const catalog = catalogObjects();
  const sel = list.find((o) => o.id === card._objSel) || null;
  const save = (rebuild = true) => {
    card._edited(true);
    if (rebuild) eng.refreshObjects(list);
    card._objSig = null;
    pushObjects(card);
    card.requestUpdate();
  };
  const patch = (raw, p) => {
    Object.assign(raw, p);
    save();
  };
  /** The click that puts an object down: on a floor or on the ground. `then` follows (a copy put down again…). */
  const place = (raw) =>
    ed.setClickTool({
      key: `object-${raw.id}`,
      // a click on a desk, a table, a shelf puts it on its top; on a floor or the ground, there
      pick: pickFor(card, list, raw.id),
      click: (hit) => {
        moveWithLoad(list, raw, {
          at: [r2(hit.point.x), r2(hit.point.z)],
          base: r2(hit.floorY ?? hit.point.y),
          level: hit.level || null,
          room: hit.room || null,
          on: hit.object || '',
        });
        ed.setClickTool(null);
        save();
      },
    });
  const add = (object) => {
    const o = newPlaced(newId(), object);
    list.push(o);
    card._objSel = o.id;
    card._objAdding = false;
    save(false);
    place(o); // the next click in the view puts it down
  };
  const copy = (raw) => {
    const o = { ...normalizePlaced(raw), id: newId(), at: null, on: '' };
    list.push(o);
    card._objSel = o.id;
    save(false);
    place(o);
  };
  const tool = ed.clickTool && ed.clickTool.key;
  const roomName = (o) => {
    const r = o.room && (eng.rooms || []).find((x) => x.id === o.room);
    return r ? r.name || r.id : '';
  };

  const body = (raw) => {
    const o = normalizePlaced(raw);
    const entry = catalog[o.object];
    const own = entrySize(entry);
    const size = sizeOf(o, catalog);
    const placing = tool === `object-${o.id}`;
    const under = o.on ? list.find((x) => x.id === o.on) : null;
    const roles = glowRoles(entry);
    const setSide = (axis, cm) => {
      const next = [...size];
      next[axis] = Math.min(SIZE[1], Math.max(SIZE[0], (parseFloat(cm) || 0) / 100));
      patch(raw, { size: next });
    };
    return html`<div class="grid">
        <span>${t('objects_name')}</span>
        <input
          type="text"
          .value=${o.name}
          placeholder=${nameOf(card, { ...o, name: '' })}
          @change=${(e) => patch(raw, { name: e.target.value.trim() })}
        />
      </div>
      ${entry ? nothing : html`<div class="hint warn">${t('objects_missing').replace('{id}', o.object)}</div>`}
      <div class="row">
        <img class="objthumb big" src=${entry ? thumbOf(entry, o) : ''} alt="" />
        <button
          class=${card._objChange ? 'on' : ''}
          @click=${() => {
            card._objChange = !card._objChange;
            card.requestUpdate();
          }}
        >
          ${t('objects_change')}
        </button>
      </div>
      ${
        card._objChange
          ? renderPicker(card, o.object, (id) => {
              card._objChange = false;
              patch(raw, { object: id, size: null });
            })
          : nothing
      }
      <div class="sub">${t('objects_size')}</div>
      <div class="row objsize">
        ${['objects_width', 'objects_height', 'objects_depth'].map(
          (key, axis) =>
            html`<label
              >${t(key)}
              <input
                type="number"
                min=${SIZE[0] * 100}
                max=${SIZE[1] * 100}
                step="1"
                .value=${String(Math.round(size[axis] * 100))}
                @change=${(e) => setSide(axis, e.target.value)}
              />
              cm</label
            >`,
        )}
        <button
          ?disabled=${!o.size}
          title=${own ? own.map((v) => Math.round(v * 100)).join(' × ') : ''}
          @click=${() => patch(raw, { size: null })}
        >
          ${t('objects_size_reset')}
        </button>
      </div>
      ${entry ? renderMaterials(card, raw, o, entry, patch) : nothing}
      ${card._range(
        t('objects_rot'),
        o.rot,
        0,
        359,
        1,
        (x) => {
          moveWithLoad(list, raw, { rot: x });
          save();
        },
        (x) => `${Math.round(x)}°`,
        true,
      )}
      ${card._range(
        t('objects_lift'),
        o.lift * 100,
        LIFT[0] * 100,
        LIFT[1] * 100,
        1,
        (x) => {
          moveWithLoad(list, raw, { lift: Math.round(x) / 100 });
          save();
        },
        (x) => `${Math.round(x)} cm`,
        true,
      )}
      ${
        under
          ? html`<div class="row">
              <span class="grow">${t('objects_on').replace('{name}', nameOf(card, normalizePlaced(under)))}</span>
              <button title=${t('objects_on_hint')} @click=${() => patch(raw, { on: '' })}>${t('objects_unlink')}</button>
            </div>`
          : nothing
      }
      <div class="sub">${t('objects_entity')}</div>
      <div class="grid">
        <span>${t('objects_entity_pick')}</span>${card._entityInput(o.entity, (id) => patch(raw, { entity: id || '' }), null, '')}
        ${
          o.entity
            ? html`<span>${t('objects_tap')}</span>
                <select @change=${(e) => patch(raw, { tap: e.target.value })}>
                  ${TAPS.map((k) => html`<option value=${k} ?selected=${k === o.tap}>${t(`objects_tap_${k}`)}</option>`)}
                </select>
                ${
                  roles.has('screen')
                    ? html`<span>${t('objects_screen')}</span>
                        <select @change=${(e) => patch(raw, { screen: e.target.value })}>
                          ${SCREENS.map((k) => html`<option value=${k} ?selected=${k === o.screen}>${t(`objects_screen_${k}`)}</option>`)}
                        </select>`
                    : nothing
                }
                <span></span>
                ${
                  !roles.size
                    ? html`<label
                        ><input type="checkbox" .checked=${o.glow} @change=${(e) => patch(raw, { glow: e.target.checked })} />
                        ${t('objects_glow')}</label
                      >`
                    : roles.has('screen') || roles.has('lamp')
                      ? html`<label
                          ><input type="checkbox" .checked=${o.room_light} @change=${(e) => patch(raw, { room_light: e.target.checked })} />
                          ${t('objects_room_light')}</label
                        >`
                      : nothing
                }`
            : nothing
        }
      </div>
      <div class="hint">${t(roles.has('screen') ? 'objects_screen_hint' : 'objects_entity_hint')}</div>
      ${roles.has('screen') ? renderScreenCamera(card, o, (p) => patch(raw, p)) : nothing}
      ${isCold(entry) ? renderColdFields(card, raw, o, entry, (p) => patch(raw, { cold: { ...o.cold, ...p } })) : nothing}
      <div class="row">
        <button class=${placing ? 'on' : ''} @click=${() => (placing ? ed.setClickTool(null) : place(raw))}>${t('objects_place')}</button>
        <button @click=${() => copy(raw)}>${t('objects_copy')}</button>
        <label
          ><input type="checkbox" .checked=${o.hidden} @change=${(e) => patch(raw, { hidden: e.target.checked })} />
          ${t('objects_hidden')}</label
        >
      </div>
      ${placing ? html`<div class="hint">${t('objects_place_hint')}</div>` : nothing}
      ${placed(o) ? nothing : html`<div class="hint">${t('objects_unplaced_hint')}</div>`}
      <div class="row">
        <button
          @click=${() => {
            list.splice(list.indexOf(raw), 1);
            // what stood on it stays where it is, on nothing
            for (const x of list) if (x.on === raw.id) x.on = '';
            card._objSel = null;
            ed.setClickTool(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };

  return html`<div class="hint">${t('objects_hint')}</div>
    ${list.some((o) => placed(normalizePlaced(o))) ? html`<div class="hint">✥ ${t('objects_drag_hint')}</div>` : nothing}
    ${list.map((raw) => {
      const o = normalizePlaced(raw);
      const open = sel === raw;
      const entry = catalog[o.object];
      const status = !placed(o) ? t('objects_unplaced') : roomName(o) || (o.level ? '' : t('objects_outside'));
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._objSel = open ? null : raw.id;
            card._objChange = false;
            card.requestUpdate();
          }}
        >
          ${entry ? html`<img class="objthumb" src=${thumbOf(entry, o)} alt="" />` : html`<ha-icon icon="mdi:help-box-outline"></ha-icon>`}
          <b>${nameOf(card, o)}</b>
          ${o.entity ? html`<ha-icon icon="mdi:link-variant" title=${o.entity}></ha-icon>` : nothing}
          ${o.hidden ? html`<ha-icon icon="mdi:eye-off-outline"></ha-icon>` : nothing}
          <small>${status}</small>
        </div>
        ${open ? card._asWindow(nameOf(card, o), body(raw), () => (card._objSel = null)) : nothing}
      </div>`;
    })}
    ${
      card._objAdding
        ? html`<div class="sub">${t('objects_choose')}</div>
            ${renderPicker(card, '', add)}
            <div class="row">
              <button
                @click=${() => {
                  card._objAdding = false;
                  card.requestUpdate();
                }}
              >
                ${t('objects_cancel')}
              </button>
            </div>`
        : html`<div class="row">
            <button
              @click=${() => {
                card._objAdding = true;
                card.requestUpdate();
              }}
            >
              ${t('objects_add')}
            </button>
          </div>`
    }`;
}

// ---------------------------------------------------------------- fridges and freezers (cold.js)

/** The fridges in alarm: [{ id, alarm: 'door' | 'temp', entity }]. */
export const coldAlarmsOf = (card) =>
  card._data && card._hass ? coldAlarms(objectsOf(card), catalogObjects(), card._hass.states, card._now || Date.now()) : [];

/** A door left open becomes an alarm after its delay, while nothing moves in Home Assistant: the view looks again then. */
function scheduleColdTick(card) {
  if (!card._hass) return;
  const left = nextColdCheck(objectsOf(card), catalogObjects(), card._hass.states, Date.now());
  const at = left === null ? null : Date.now() + left;
  if (at === card._coldAt) return;
  clearTimeout(card._coldTimer);
  card._coldAt = at;
  if (left === null) return;
  card._coldTimer = setTimeout(
    () => {
      card._coldAt = null;
      card._now = Date.now();
      card._objSig = null;
      pushObjects(card);
      card.requestUpdate();
    },
    Math.min(3600000, left + 300),
  );
}

/** The pins over the fridges in alarm: why (an open door, a temperature), a tap opens what says it. */
export function renderColdPins(card) {
  const list = card._status === 'ready' ? coldAlarmsOf(card) : [];
  card._coldPins = list;
  if (!list.length) return nothing;
  const t = card._t;
  return html`<div class="anchors">
    ${list.map(
      (a) =>
        html`<button class="coldpin" data-id=${a.id} title=${t(`cold_alarm_${a.alarm}`)} @click=${() => card._moreInfo(a.entity)}>
          <ha-icon icon=${COLD_ICON[a.alarm]}></ha-icon>
        </button>`,
    )}
  </div>`;
}

/** On every frame: each pin over its fridge, hidden with its level. */
export function placeColdPins(card) {
  const root = card.renderRoot;
  const eng = card._engine;
  if (!root || !eng || !eng.world || !eng.world.objects) return;
  for (const el of root.querySelectorAll('.coldpin')) {
    const it = eng.world.objects.items.find((x) => x.id === el.dataset.id);
    const pos = it && it.group.visible ? eng.world.objects.pinAt(it.id) : null;
    const p = pos ? eng.project(...pos) : null;
    el.style.display = p ? '' : 'none';
    if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -100%)`;
  }
}

/** The watch of a fridge in its editor: its door, its temperature, the highest allowed, the delay of the door. */
function renderColdFields(card, raw, o, entry, set) {
  const t = card._t;
  const st = card._hass ? coldState(o.cold, entry, card._hass.states, Date.now()) : null;
  const max = coldMax(o.cold, entry);
  return html`<div class="sub">${t('cold_title')}</div>
    <div class="grid">
      <span>${t('cold_door')}</span>${card._entityInput(o.cold.door, (id) => set({ door: id || '' }), DOOR_DOMAINS, '')}
      <span>${t('cold_temp')}</span>${card._entityInput(o.cold.temp, (id) => set({ temp: id || '' }), TEMP_DOMAINS, '')}
    </div>
    ${card._range(
      t('cold_max'),
      max,
      COLD_MAX[0],
      COLD_MAX[1],
      1,
      (v) => set({ max: Math.round(v) }),
      (v) => `${Math.round(v)} °C${Number.isFinite(o.cold.max) ? '' : ` (${t('cameras_from_model')})`}`,
      true,
    )}
    ${card._range(
      t('cold_delay'),
      o.cold.delay,
      COLD_DELAY[0],
      COLD_DELAY[1],
      15,
      (v) => set({ delay: Math.round(v) }),
      (v) => (v >= 60 ? `${Math.round(v / 6) / 10} min` : `${Math.round(v)} s`),
      true,
    )}
    ${st && st.alarm ? html`<div class="hint bad">${t(`cold_alarm_${st.alarm}`)}</div>` : nothing}
    <div class="hint">${t('cold_hint')}</div>`;
}

/** A camera on the screen of an object: which one, always or after its trigger, and for how long. */
function renderScreenCamera(card, o, patch) {
  const t = card._t;
  return html`<div class="sub">${t('objects_camera')}</div>
    <div class="grid">
      <span>${t('objects_camera_entity')}</span>${card._entityInput(o.camera, (id) => patch({ camera: id || '' }), ['camera'], '')}
      ${
        o.camera
          ? html`<span>${t('objects_camera_when')}</span>
              <select @change=${(e) => patch({ cameraWhen: e.target.value })}>
                ${CAMERA_WHEN.map((k) => html`<option value=${k} ?selected=${k === o.cameraWhen}>${t(`objects_camera_when_${k}`)}</option>`)}
              </select>
              ${
                o.cameraWhen === 'trigger'
                  ? html`<span>${t('objects_camera_trigger')}</span>${card._entityInput(
                        o.cameraTrigger,
                        (id) => patch({ cameraTrigger: id || '' }),
                        ['binary_sensor', 'sensor', 'event', 'input_boolean', 'switch'],
                        '',
                      )}
                      <span>${t('objects_camera_for')}</span>
                      <input
                        type="number"
                        min=${CAMERA_FOR[0]}
                        max=${CAMERA_FOR[1]}
                        .value=${String(o.cameraFor)}
                        @change=${(e) => patch({ cameraFor: parseInt(e.target.value, 10) || CAMERA_FOR[0] })}
                      />`
                  : nothing
              }`
          : nothing
      }
    </div>
    <div class="hint">${t('objects_camera_hint')}</div>`;
}
