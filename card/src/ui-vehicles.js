// Vehicles of the home (vehicles.js): their editor section, the states pushed to the view, what is written over a
// car that has left, the chips that say on which side it is, and the window a tap opens. Plain functions of the
// card instance, like ui-appliances.js.
import { html, nothing } from 'lit';

import {
  DEFAULT_VEHICLE,
  ENERGY_DOMAINS,
  ENERGY_KINDS,
  ENERGY_MIN,
  ENTITY_FIELDS,
  LIFT,
  LIGHT_DOMAINS,
  LOCK_DOMAINS,
  PICTURE_DOMAINS,
  PRESENCE_DOMAINS,
  PROBLEM_DOMAINS,
  ROOF_DOMAINS,
  VEHICLES,
  chipSpots,
  discoverVehicle,
  distanceText,
  elapsedText,
  newVehicle,
  normalizeVehicle,
  paintOf,
  placed,
  vehicleModel,
  vehicleState,
} from './vehicles.js';
import { vehicleThumb } from './vehicle-art.js';

const newId = () => `vh${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const r2 = (v) => Math.round(v * 100) / 100;
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** How often what is written about a car that is away is read again (ms): the time it has been gone moves on. */
const TICK = 60000;
const ENERGY_ICON = { fuel: 'mdi:gas-station', battery: 'mdi:battery-alert-variant-outline' };
const FIELD_DOMAINS = {
  presence: PRESENCE_DOMAINS,
  problem: PROBLEM_DOMAINS,
  energy: ENERGY_DOMAINS,
  lights: LIGHT_DOMAINS,
  lock: LOCK_DOMAINS,
  roof: ROOF_DOMAINS,
  image: PICTURE_DOMAINS,
};

export const vehiclesOf = (card) => ((card._data && card._data.edits.vehicles) || []).map(normalizeVehicle);

const nameOf = (card, v) => v.name || vehicleModel(v.model).name || card._t('vehicles_default');

/**
 * Where the home is, for the distance of a car that has left: where the integration says this home stands (the
 * demo home is nowhere real), else the home of Home Assistant.
 */
function homeOf(card) {
  for (const at of [card._info, card._hass && card._hass.config])
    if (at && Number.isFinite(at.latitude) && Number.isFinite(at.longitude)) return { latitude: at.latitude, longitude: at.longitude };
  return null;
}

const stateOf = (card, v) => vehicleState(v, card._hass.states, homeOf(card));

/** Are the cars being parked? Their section of the editor is open: each one is drawn at its place, away or not. */
const parking = (card) => !!card._editing && card._section === 'vehicles';

/** Every entity the vehicles follow. */
export function vehicleWatched(card) {
  const out = [];
  for (const v of vehiclesOf(card)) for (const key of ENTITY_FIELDS) if (v[key]) out.push(v[key]);
  return out;
}

/** What every car is doing, pushed to the view; the time a car has been away is written again every minute. */
export function pushVehicles(card) {
  const eng = card._engine;
  // while they are being parked, the cars are dragged in the view (engine.vehicleDrag): installed and dropped
  // with their section, like the fields of solar panels
  if (eng) eng.vehicleDrag = parking(card) && card._data ? vehicleDrag(card) : null;
  if (!eng || !eng.world || !eng.world.vehicles || !card._data || !card._hass) return;
  const states = card._hass.states;
  const out = {};
  let away = false;
  for (const v of vehiclesOf(card)) {
    if (!placed(v) || v.hidden) continue;
    const st = stateOf(card, v);
    away = away || st.away;
    out[v.id] = {
      away: st.away && !parking(card),
      problem: st.problem,
      low: st.low,
      kind: st.energy ? st.energy.kind : 'fuel',
      lights: st.lights,
      roofOpen: st.roofOpen,
      paint: paintOf(v, states),
    };
  }
  if (away && !card._vehTimer) card._vehTimer = setInterval(() => card.requestUpdate(), TICK);
  else if (!away && card._vehTimer) stopVehicleTick(card);
  const sig = JSON.stringify(out);
  if (sig === card._vehSig && eng.world === card._vehWorld) return;
  card._vehSig = sig;
  card._vehWorld = eng.world;
  eng.setVehicleState(out);
}

/**
 * Moving a car with the pointer while its section is open: it follows the pointer over the floors and the
 * ground, and is parked where it is dropped — on the floor of the room it is in, or on the ground outside. A
 * tap on a car unfolds it in the panel.
 */
function vehicleDrag(card) {
  const list = () => card._data.edits.vehicles || [];
  const find = (id) => list().find((v) => v.id === id);
  return {
    start: (id) => !!find(id),
    move(id, to) {
      const v = find(id);
      if (!v) return;
      Object.assign(v, { at: [r2(to.x), r2(to.z)], base: r2(to.y), level: to.level, room: to.room });
      card._engine.moveVehicle(id, v);
    },
    end() {
      card._edited(true);
      card._engine.refreshVehicles(list());
      card._vehSig = null;
      pushVehicles(card);
      card.requestUpdate();
    },
    tap(id) {
      card._vehSel = card._vehSel === id ? null : id;
      card.requestUpdate();
    },
  };
}

export function stopVehicleTick(card) {
  clearInterval(card._vehTimer);
  card._vehTimer = null;
}

/** Height of the ground, or of the floor, a car stands on. */
function standsAt(card, v) {
  const w = card._engine && card._engine.world;
  const ground = v.level || !w || !w.groundAt ? v.base : w.groundAt(v.at[0], v.at[1]);
  return ground + v.lift;
}

/** How far a car is and for how long it has been gone: "12 km · 2 h 05" (what is known of it). */
function awayText(card, st, now = Date.now()) {
  const t = card._t;
  const gone = st.since === null ? '' : elapsedText(now - st.since);
  const parts = [distanceText(st.distanceKm), typeof gone === 'object' ? t('vehicles_days').replace('{n}', String(gone.days)) : gone];
  return parts.filter(Boolean).join(' · ');
}

/** Over the outline of a car that has left: how far it is, and for how long (placed like the labels of the robot). */
export function vehicleTags(card) {
  if (!card._hass || !card._data || parking(card)) return [];
  const out = [];
  for (const v of vehiclesOf(card)) {
    if (!placed(v) || v.hidden) continue;
    const st = stateOf(card, v);
    if (!st.away) continue;
    out.push({
      id: `veh-${v.id}`,
      pos: [v.at[0], standsAt(card, v) + 0.35, v.at[1]],
      level: v.level,
      text: awayText(card, st) || card._t('vehicles_away'),
      kind: 'away',
    });
  }
  return out;
}

/** A tap on a car of the view, or on its chip: its window opens. */
export function openVehicle(card, hit) {
  if (card._editing) return;
  card._vehOpen = hit.vehicle;
  card.requestUpdate();
}

/**
 * The chips of the cars that are away, one each: its name, how far it is, and the signs it raises — they stay in
 * sight while the car is not there to carry them. placeVehicleChips() puts each one at the edge of the view, on
 * the side the car is.
 */
export function renderVehicleChips(card) {
  if (!card._hass || !card._data || card._editing || card._status !== 'ready') return nothing;
  const t = card._t;
  const chips = [];
  card._vehChips = {};
  for (const v of vehiclesOf(card)) {
    if (!placed(v) || v.hidden) continue;
    const st = stateOf(card, v);
    if (!st.away) continue;
    card._vehChips[v.id] = { bearing: st.bearing, pos: [v.at[0], standsAt(card, v), v.at[1]] };
    chips.push(
      html`<button
        class=${`vchip ${st.problem ? 'bad' : ''}`}
        data-veh=${v.id}
        title=${[nameOf(card, v), t('vehicles_away'), awayText(card, st)].filter(Boolean).join(' · ')}
        @pointerdown=${(e) => e.stopPropagation()}
        @click=${() => openVehicle(card, { vehicle: v.id })}
      >
        <ha-icon class="vdir" icon="mdi:navigation"></ha-icon>
        <ha-icon icon=${vehicleModel(v.model).icon}></ha-icon>
        <span>${nameOf(card, v)}</span>
        ${Number.isFinite(st.distanceKm) ? html`<small>${distanceText(st.distanceKm)}</small>` : nothing}
        ${st.problem ? html`<ha-icon class="vwarn" icon="mdi:alert"></ha-icon>` : nothing}
        ${st.low ? html`<ha-icon class="vlow" icon=${ENERGY_ICON[st.energy.kind]}></ha-icon>` : nothing}
      </button>`,
    );
  }
  return chips.length ? html`<div class="anchors vchips">${chips}</div>` : nothing;
}

/** Each chip at the edge of the view, on the side its car is; its arrow points there. Called at every frame. */
export function placeVehicleChips(card) {
  const root = card.renderRoot;
  const eng = card._engine;
  if (!root || !eng || !eng.world || !card._vehChips) return;
  const chips = [...root.querySelectorAll('.vchip')];
  if (!chips.length) return;
  const el = eng.renderer.domElement;
  const dirs = chips.map((chip) => {
    const info = card._vehChips[chip.dataset.veh];
    return info && info.bearing !== null ? eng.bearingOnScreen(info.bearing, info.pos) : null;
  });
  const spots = chipSpots(dirs, el.clientWidth, el.clientHeight);
  chips.forEach((chip, i) => {
    const [x, y] = spots[i];
    chip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
    const arrow = chip.querySelector('.vdir');
    if (!arrow) return;
    arrow.style.display = dirs[i] ? '' : 'none';
    // (the icon points up: turned to where the bearing goes on the screen)
    if (dirs[i]) arrow.style.transform = `rotate(${Math.round((Math.atan2(dirs[i][1], dirs[i][0]) * 180) / Math.PI + 90)}deg)`;
  });
}

/** The window of a car: where it is, what it reports, its tank — each line opens its entity. */
export function renderVehicleDialog(card) {
  const v = vehiclesOf(card).find((x) => x.id === card._vehOpen);
  if (!v || !card._hass) return nothing;
  const t = card._t;
  const states = card._hass.states;
  const st = stateOf(card, v);
  const close = () => {
    card._vehOpen = null;
    card.requestUpdate();
  };
  const picture = v.image && states[v.image] && states[v.image].attributes.entity_picture;
  const line = (entity, icon, text, cls = '') =>
    html`<button class=${`vehline ${cls}`} ?disabled=${!entity} @click=${() => entity && card._moreInfo(entity)}>
      <ha-icon icon=${icon}></ha-icon><span>${text}</span>
    </button>`;
  // a tracker in a zone of Home Assistant names it: "Work · 12 km · 2 h 05"
  const seen = states[v.presence];
  const zone = st.away && /^(device_tracker|person)\./.test(v.presence) && seen.state !== 'not_home' ? card._stateText(seen) : '';
  const where = st.away
    ? [zone || capital(t('vehicles_away')), awayText(card, st)].filter(Boolean).join(' · ')
    : st.present === null && v.presence
      ? card._stateText(seen)
      : capital(t('vehicles_home'));
  const e = st.energy;
  return html`<div class="dialog" @pointerdown=${(ev) => ev.stopPropagation()} @click=${(ev) => ev.target === ev.currentTarget && close()}>
    <div class="box veh">
      <div class="head">
        <b><ha-icon icon=${vehicleModel(v.model).icon}></ha-icon> ${nameOf(card, v)}</b>
        <button class="x" @click=${close}>✕</button>
      </div>
      <div class="appbody">
        ${picture ? html`<img class="vehpic" src=${picture} alt=${nameOf(card, v)} />` : nothing}
        ${v.presence ? line(v.presence, st.away ? 'mdi:map-marker-distance' : 'mdi:home-map-marker', where) : nothing}
        ${
          v.problem
            ? line(
                v.problem,
                st.problem ? 'mdi:alert' : 'mdi:check-circle-outline',
                st.problem ? t('vehicles_problems').replace('{n}', String(st.problems)) : t('vehicles_no_problem'),
                st.problem ? 'bad' : '',
              )
            : nothing
        }
        ${
          v.energy && e
            ? html`${line(
                v.energy,
                e.kind === 'battery' ? 'mdi:battery' : 'mdi:gas-station',
                `${card._stateText(states[v.energy])}${e.low ? ` · ${t('vehicles_low')}` : ''}`,
                e.low ? 'low' : '',
              )}
              ${
                e.unit === '%'
                  ? html`<div class="approw">
                      <span class=${`appbar ${e.low ? 'low' : ''}`}><i style=${`width:${Math.max(0, Math.min(100, e.level))}%`}></i></span>
                    </div>`
                  : nothing
              }`
            : nothing
        }
        ${
          v.lock && st.locked !== null
            ? line(
                v.lock,
                st.locked ? 'mdi:lock' : 'mdi:lock-open-variant',
                t(st.locked ? 'vehicles_locked' : 'vehicles_unlocked'),
                st.locked ? '' : 'low',
              )
            : nothing
        }
        ${v.roof && states[v.roof] ? line(v.roof, 'mdi:car-convertible', t(st.roofOpen ? 'vehicles_roof_open' : 'vehicles_roof_closed')) : nothing}
        ${v.lights && st.lights ? line(v.lights, 'mdi:car-light-high', t('vehicles_lights_on')) : nothing}
      </div>
    </div>
  </div>`;
}

export function renderVehiclesEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const eng = card._engine;
  const list = (card._data.edits.vehicles ||= []);
  const sel = list.find((v) => v.id === card._vehSel) || null;
  const save = (rebuild = true) => {
    card._edited(true);
    if (rebuild) eng.refreshVehicles(list);
    pushVehicles(card);
    card.requestUpdate();
  };
  const patch = (v, p) => {
    Object.assign(v, p);
    save();
  };
  const place = (v) =>
    ed.setClickTool({
      key: `vehicle-${v.id}`,
      pick: (ev) => eng.pickPoint(ev, false),
      click: (hit) => {
        v.at = [r2(hit.point.x), r2(hit.point.z)];
        v.base = r2(hit.floorY ?? hit.point.y);
        v.level = hit.level || null;
        v.room = hit.room || null;
        ed.setClickTool(null);
        save();
      },
    });
  /** The entities of the same car found from one of them: only what is still empty is filled in. */
  const find = (v, anchor) => {
    const found = discoverVehicle(anchor, card._hass);
    const fill = {};
    for (const key of ENTITY_FIELDS) if (found[key] && !v[key]) fill[key] = found[key];
    const n = Object.keys(fill).length;
    if (found.name && !v.name) fill.name = found.name;
    if (found.model && (v.model || DEFAULT_VEHICLE) === DEFAULT_VEHICLE) fill.model = found.model;
    card._vehMsg = { id: v.id, text: n ? t('vehicles_found').replace('{n}', String(n)) : t('vehicles_found_none') };
    Object.assign(v, fill);
    save();
  };
  /** An entity chosen: the first one of a car brings the others of its device with it. */
  const link = (v, field, id) => {
    const first = !!id && ENTITY_FIELDS.every((key) => !v[key]);
    v[field] = id;
    if (first) find(v, id);
    else save();
  };
  const add = () => {
    const v = newVehicle(newId());
    list.push(v);
    card._vehSel = v.id;
    save(false);
  };
  const tool = ed.clickTool && ed.clickTool.key;
  const body = (raw) => {
    const v = normalizeVehicle(raw);
    const msg = card._vehMsg && card._vehMsg.id === v.id ? card._vehMsg.text : '';
    const pick = (field) => html`${card._entityInput(v[field], (id) => link(raw, field, id), FIELD_DOMAINS[field], '')}`;
    const energy = v.energy && card._hass.states[v.energy];
    const unit = String((energy && energy.attributes.unit_of_measurement) || '%');
    const usual = ENERGY_MIN[unit.toLowerCase()] ?? ENERGY_MIN['%'];
    const anchor = ENTITY_FIELDS.map((key) => v[key]).find(Boolean);
    return html`<div class="grid">
        <span>${t('vehicles_name')}</span>
        <input type="text" .value=${v.name} @change=${(e) => patch(raw, { name: e.target.value.trim() })} />
      </div>
      <div class="sub">${t('vehicles_model')}</div>
      <div class="vehpick">
        ${VEHICLES.map(
          (m) =>
            html`<button class=${m.id === vehicleModel(v.model).id ? 'on' : ''} title=${m.name} @click=${() => patch(raw, { model: m.id })}>
              <img src=${vehicleThumb(m, paintOf({ ...v, model: m.id }, card._hass.states))} alt="" />
              <span>${m.name}</span>
            </button>`,
        )}
      </div>
      <div class="grid">
        <span>${t('vehicles_color')}</span>
        <span class="row">
          <label
            ><input
              type="checkbox"
              .checked=${!v.color}
              @change=${(e) => patch(raw, { color: e.target.checked ? '' : paintOf(v, card._hass.states) })}
            />
            ${t('vehicles_color_auto')}</label
          >
          <input type="color" .value=${paintOf(v, card._hass.states)} @change=${(e) => patch(raw, { color: e.target.value })} />
        </span>
        <span>${t('vehicles_presence')}</span>${pick('presence')} <span>${t('vehicles_problem_entity')}</span>${pick('problem')}
        <span>${t('vehicles_energy')}</span>${pick('energy')}
        <span>${t('vehicles_energy_min')}</span>
        <span class="row">
          <input
            type="number"
            min="0"
            step="1"
            placeholder=${String(usual)}
            .value=${v.energy_min === null ? '' : String(v.energy_min)}
            @change=${(e) => patch(raw, { energy_min: e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value) || 0) })}
          />
          ${unit}
        </span>
        <span>${t('vehicles_energy_kind')}</span>
        <select @change=${(e) => patch(raw, { energy_kind: e.target.value })}>
          ${ENERGY_KINDS.map((k) => html`<option value=${k} ?selected=${k === v.energy_kind}>${t(`vehicles_kind_${k}`)}</option>`)}
        </select>
        <span>${t('vehicles_lights')}</span>${pick('lights')} <span>${t('vehicles_lock')}</span>${pick('lock')}
        <span>${t('vehicles_roof')}</span>${pick('roof')} <span>${t('vehicles_image')}</span>${pick('image')}
      </div>
      ${card._range(
        t('vehicles_rot'),
        v.rot,
        0,
        359,
        1,
        (x) => patch(raw, { rot: x }),
        (x) => `${Math.round(x)}°`,
        true,
      )}
      ${card._range(
        t('vehicles_lift'),
        v.lift * 100,
        LIFT[0] * 100,
        LIFT[1] * 100,
        5,
        (x) => patch(raw, { lift: x / 100 }),
        (x) => `${Math.round(x)} cm`,
        true,
      )}
      <div class="row">
        <button
          class=${tool === `vehicle-${v.id}` ? 'on' : ''}
          @click=${() => (tool === `vehicle-${v.id}` ? ed.setClickTool(null) : place(raw))}
        >
          ${t('vehicles_place')}
        </button>
        <button ?disabled=${!anchor} @click=${() => find(raw, anchor)}>${t('vehicles_find')}</button>
      </div>
      ${tool === `vehicle-${v.id}` ? html`<div class="hint">${t('vehicles_place_hint')}</div>` : nothing}
      ${placed(v) ? nothing : html`<div class="hint">${t('vehicles_unplaced_hint')}</div>`}
      ${msg ? html`<div class="hint">${msg}</div>` : html`<div class="hint">${t('vehicles_find_hint')}</div>`}
      <div class="row">
        <button
          @click=${() => {
            list.splice(list.indexOf(raw), 1);
            card._vehSel = null;
            ed.setClickTool(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };
  return html`<div class="hint">${t('vehicles_hint')}</div>
    ${list.some((v) => placed(normalizeVehicle(v))) ? html`<div class="hint">✥ ${t('vehicles_drag_hint')}</div>` : nothing}
    ${list.map((raw) => {
      const v = normalizeVehicle(raw);
      const open = sel === raw;
      const st = card._hass ? stateOf(card, v) : {};
      const status = !placed(v) ? t('vehicles_unplaced') : st.away ? t('vehicles_away') : t('vehicles_home');
      return html`<div class=${`zone ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._vehSel = open ? null : raw.id;
            card.requestUpdate();
          }}
        >
          <img class="vehthumb" src=${vehicleThumb(vehicleModel(v.model), card._hass ? paintOf(v, card._hass.states) : v.color)} alt="" />
          <b>${nameOf(card, v)}</b>
          ${st.problem ? html`<ha-icon icon="mdi:alert" style="color:#e53935"></ha-icon>` : nothing}
          ${st.low ? html`<ha-icon icon=${ENERGY_ICON[st.energy.kind]} style="color:#fb8c00"></ha-icon>` : nothing}
          <small>${status}</small>
        </div>
        ${open ? card._asWindow(nameOf(card, v), body(raw), () => (card._vehSel = null)) : nothing}
      </div>`;
    })}
    <div class="row"><button @click=${add}>${t('vehicles_add')}</button></div>`;
}
