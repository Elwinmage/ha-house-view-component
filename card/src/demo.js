// Demo mode: the entities of the demo home are simulated here (no entity exists in Home Assistant). A scenario of
// the day drives them from the hour of the simulation (shutters, lights, watering, robots, a water leak...), and
// the services the card calls act on them, a manual change staying until the scenario moves that entity again.
// Pure logic (no lit / three): the card wraps its hass object with `hassFor`.
import { DEMO_AIRING, DEMO_AREAS, DEMO_ENTITIES } from './demo-data.js';

const COVER_SPEED = 25; // % per second of real time
const pretty = (id) => {
  const s = id.split('.')[1].replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const inRange = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
const TOGGLE = ['light', 'switch', 'binary_sensor', 'media_player'];
const POOL_COVER = 'cover.volet_piscine'; // its own hours: it is not a shutter of a window
const FORGOTTEN = 'binary_sensor.cuisine_fenetre'; // the window the "forgotten window" event opens
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Windows the day leaves open for too long at hour `h`: the one of the living room, opened at 10 and still open an
 * hour and a quarter later, until it is closed at noon.
 */
export function overdueAt(h) {
  return inRange(h, 11.25, 12) ? ['binary_sensor.sejour_fenetre'] : [];
}

/**
 * A machine of the house at hour `h`: what it says it is doing, how far it has got and the time it has left, from
 * the hour it starts and the hour it is done (`sensor.<name>_etat`, `_progression` when it has one, `_restant`).
 */
function machine(h, name, from, to, working) {
  const run = inRange(h, from, to);
  const done = inRange(h, to, to + 0.5); // the machine says it is over for half an hour, then goes quiet
  const part = run ? (h - from) / (to - from) : 0;
  const out = {
    [`sensor.${name}_etat`]: { state: run ? working : done ? 'complete' : 'off' },
    [`sensor.${name}_restant`]: { state: String(Math.max(0, Math.round((to - h) * 60))) },
  };
  if (name === 'imprimante_3d') out[`sensor.${name}_progression`] = { state: String(Math.round(part * 100)) };
  return out;
}

/** When the car of the garage leaves in the morning and when it is back: the hours its door opens. */
export const CAR_AWAY = [8.6, 17.9];

/**
 * The car of the garage at hour `h`: gone for the day, its lights on while it drives out and in, unlocked while
 * someone is about. Its tank goes down on the road, under the level that raises the sign by the afternoon, and a
 * message waits on its dashboard after dinner.
 */
function carAt(h) {
  const [leaves, back] = CAR_AWAY;
  const away = inRange(h, leaves, back);
  const road = away ? (h - leaves) / (back - leaves) : h >= back ? 1 : 0;
  return {
    'device_tracker.voiture': { state: away ? 'not_home' : 'home' },
    'sensor.voiture_carburant': { state: String(Math.round(18 - 6 * road)) },
    'sensor.voiture_messages': { state: inRange(h, 19.5, 20.25) ? '1' : '0' },
    'sensor.voiture_portes': { state: inRange(h, leaves - 0.1, leaves) || inRange(h, back, back + 0.1) ? 'UNLOCKED' : 'SECURED' },
    'binary_sensor.voiture_feux': { state: inRange(h, leaves - 0.05, leaves) || inRange(h, back, back + 0.05) ? 'on' : 'off' },
  };
}

/** States the scenario wants at hour `h` (0..24): { entity_id: { state, attributes? } } for the entities it drives. */
export function scenarioAt(h) {
  const out = {};
  const on = (id, v) => (out[id] = { state: v ? 'on' : 'off' });
  // lights: mornings and evenings in the living rooms, bedtime upstairs, the garden in the evening
  for (const id of ['light.sejour', 'light.cuisine']) on(id, inRange(h, 6.5, 8) || inRange(h, 19, 23));
  for (const id of ['light.chambre_1', 'light.chambre_2', 'light.chambre_3']) on(id, inRange(h, 6.5, 7.5) || inRange(h, 21, 22.5));
  on('light.chambre_parentale', inRange(h, 6.75, 7.5) || inRange(h, 22, 23.5));
  on('light.salle_de_bain', inRange(h, 6.75, 7.25) || inRange(h, 22.5, 23));
  on('light.bureau', inRange(h, 18, 20));
  on('light.entree', inRange(h, 18, 18.25));
  on('light.terrasse', inRange(h, 20, 23));
  on('light.piscine', inRange(h, 19.5, 23.5)); // the lamps of the pool, once the sun is down
  // shutters: open in the morning, the bedrooms close in the evening, everything at night; the bay half closed at noon
  const shutters = DEMO_ENTITIES.filter(([id]) => id.startsWith('cover.') && id !== POOL_COVER).map(([id]) => id);
  for (const id of shutters) {
    let pos = inRange(h, 7, 21.5) ? 100 : 0;
    if (/chambre/.test(id) && inRange(h, 20.5, 21.5)) pos = 0;
    if (id === 'cover.sejour_volet_baie' && inRange(h, 12.5, 14.5)) pos = 40;
    out[id] = { position: pos };
  }
  // windows aired in the morning, the bay open in the afternoon, doors when leaving and coming back
  on('binary_sensor.chambre_1_fenetre', inRange(h, 7.5, 8.5));
  on('binary_sensor.cuisine_fenetre', inRange(h, 8, 9));
  on('binary_sensor.sejour_baie', inRange(h, 15, 17));
  on('binary_sensor.sejour_fenetre', inRange(h, 10, 12));
  on('binary_sensor.entree_porte', inRange(h, 8.4, 8.5) || inRange(h, 18, 18.1));
  on('binary_sensor.garage_porte', inRange(h, 8.5, 8.75) || inRange(h, 17.75, 18));
  out['alarm_control_panel.maison'] = { state: inRange(h, 9, 17.75) ? 'armed_away' : inRange(h, 23.5, 6.5) ? 'armed_night' : 'disarmed' };
  // a water leak in the laundry before dinner
  on('binary_sensor.buanderie_fuite', inRange(h, 18.5, 19.25));
  // watering at dawn and in the evening
  on('switch.arrosage_pelouse', inRange(h, 5.5, 6.25));
  on('switch.arrosage_potager', inRange(h, 6.25, 6.75));
  on('switch.arrosage_haie', inRange(h, 21, 21.5));
  // robots: the vacuum while the house is empty, the pool robot in the afternoon
  out['vacuum.robot'] = { state: inRange(h, 10, 11.5) ? 'cleaning' : inRange(h, 11.5, 11.75) ? 'returning' : 'docked' };
  on('switch.pompe_piscine', inRange(h, 9, 18));
  on('binary_sensor.robot_piscine', inRange(h, 14, 16));
  // the roller cover of the pool: rolled back for the day, over the water for the night
  out[POOL_COVER] = { position: inRange(h, 10, 19.5) ? 100 : 0 };
  out['media_player.salon'] = { state: inRange(h, 20, 22) ? 'playing' : 'off' };
  // temperatures: the day outside, a little heating inside
  const day = Math.sin(((h - 9) / 24) * 2 * Math.PI);
  const t = (v) => ({ state: (Math.round(v * 10) / 10).toFixed(1) });
  out['sensor.exterieur_temperature'] = t(13 + 7 * day);
  out['sensor.sejour_temperature'] = t(21 + 0.8 * day);
  out['sensor.chambre_parentale_temperature'] = t(19.5 + 0.6 * day);
  out['sensor.sejour_co2'] = { state: String(Math.round(inRange(h, 19, 23) ? 900 + 200 * Math.sin(h) : 520 + 40 * day)) };
  // solar panels: the south field follows the sun of the day, the west one picks up as it goes down
  const bell = (peak, width) => Math.max(0, Math.cos(((h - peak) / width) * Math.PI));
  const sud = 3600 * bell(13.5, 9);
  out['sensor.pv_sud_production'] = { state: String(Math.round(sud)) };
  // panel by panel, with one in the shade of the chimney to show a field that is not even
  for (let i = 1; i <= 10; i++) {
    const share = i === 7 ? 0.45 : 1;
    out[`sensor.pv_sud_p${i}`] = { state: String(Math.round((sud / 10) * share)) };
    // what it has given since midnight: the bell of the day, added up to this hour
    const dayWh = 360 * Math.max(0, Math.sin((Math.PI * (h - 5)) / 15)) ** 2 * 9 * share;
    out[`sensor.pv_sud_p${i}_jour`] = { state: String(Math.round(dayWh)) };
  }
  out['sensor.pv_ouest_production'] = { state: String(Math.round(1500 * bell(16, 8))) };
  // the 3D printer of the garage prints in the afternoon, the washing machine in the morning, the dishwasher at night
  Object.assign(out, machine(h, 'imprimante_3d', 14, 17.5, 'printing'));
  Object.assign(out, machine(h, 'lave_linge', 8, 9.5, 'running'));
  Object.assign(out, machine(h, 'lave_vaisselle', 13.25, 15, 'running'));
  on('binary_sensor.imprimante_3d_anomalie', false);
  Object.assign(out, carAt(h));
  on('binary_sensor.entree_personne', inRange(h, 18, 18.1) || inRange(h, 8.1, 8.2));
  Object.assign(out, peopleAt(h));
  // the power of the house: a little all day, the machines when they run, the cooking at dinner; the grid takes
  // what the sun does not give, and the rest of the sun goes to it
  const machines = (inRange(h, 8, 9.5) ? 1900 : 0) + (inRange(h, 13.25, 15) ? 1300 : 0) + (inRange(h, 14, 17.5) ? 250 : 0);
  const house = 320 + machines + (inRange(h, 19, 20.25) ? 2200 : 0) + (inRange(h, 19, 23) ? 180 : 0);
  const pv = Math.round(sud + 1500 * bell(16, 8));
  out['sensor.pv_production'] = { state: String(pv) };
  out['sensor.maison_puissance'] = { state: String(house) };
  out['sensor.reseau_puissance'] = { state: String(house - pv) };
  // a blue Tempo day: off-peak at night
  out['sensor.prix_electricite'] = { state: h >= 6 && h < 22 ? '0.1609' : '0.1296' };
  return out;
}

/**
 * The people of the demo at hour `h`: Léa works at home in the office, Hugo takes the car for the day; the sensor of
 * each phone says the room it is in (the name of its area), or not_home while the person is away.
 */
function peopleAt(h) {
  const [leaves, back] = CAR_AWAY;
  const lea = inRange(h, 12.5, 13.75)
    ? null
    : inRange(h, 7, 8)
      ? 'Cuisine'
      : inRange(h, 8, 18)
        ? 'Bureau'
        : inRange(h, 18, 19)
          ? 'Jardin'
          : inRange(h, 19, 22.5)
            ? 'Séjour'
            : 'Chambre parentale';
  const hugo = inRange(h, leaves, back)
    ? null
    : inRange(h, 6.75, leaves)
      ? 'Cuisine'
      : inRange(h, back, 19)
        ? 'Garage'
        : inRange(h, 19, 23)
          ? 'Séjour'
          : 'Chambre parentale';
  return {
    'person.lea': { state: lea ? 'home' : 'not_home' },
    'sensor.telephone_lea_area': { state: lea || 'not_home' },
    'person.hugo': { state: hugo ? 'home' : 'not_home' },
    'sensor.telephone_hugo_area': { state: hugo || 'not_home' },
  };
}

export class DemoSim {
  constructor() {
    this.states = {};
    this.registry = {};
    this.manual = new Map(); // entity id -> scenario value when it was changed by hand
    this.auto = true; // the scenario drives the entities
    this.covers = {}; // cover id -> target position
    this.forgotten = new Set(); // windows opened by the "forgotten window" event, until they are closed
    this._v = 0; // version: bumped on each change
    const now = new Date().toISOString();
    for (const [id, area, state, attributes] of DEMO_ENTITIES) {
      this.states[id] = {
        entity_id: id,
        state,
        attributes: { friendly_name: pretty(id), ...attributes },
        last_changed: now,
        last_updated: now,
        context: { id: '' },
      };
      // the cat went by the camera of the entrance a little while ago (pets.js)
      if (attributes.ago) {
        const then = new Date(Date.now() - attributes.ago * 60000).toISOString();
        Object.assign(this.states[id], { last_changed: then, last_updated: then });
        delete this.states[id].attributes.ago;
      }
      this.registry[id] = {
        entity_id: id,
        area_id: area,
        device_id: null,
        platform: 'house_view_demo',
        hidden: false,
        entity_category: null,
      };
      if (id.startsWith('cover.')) this.covers[id] = attributes.current_position ?? 100;
    }
    this.areas = Object.fromEntries(
      DEMO_AREAS.map(([area_id, name]) => [area_id, { area_id, name, floor_id: null, icon: null, picture: null }]),
    );
  }

  has(id) {
    return id in this.states;
  }

  /** New state object for `id` (HA states are immutable: a change gives a new object). */
  _set(id, state, attrs = null) {
    const old = this.states[id];
    const attributes = attrs ? { ...old.attributes, ...attrs } : old.attributes;
    if (old.state === state && (!attrs || Object.entries(attrs).every(([k, v]) => same(old.attributes[k], v)))) return false;
    const now = new Date().toISOString();
    this.states[id] = { ...old, state, attributes, last_updated: now, last_changed: old.state === state ? old.last_changed : now };
    this._v++;
    return true;
  }

  /** Move the scenario to hour `h`; `dt`: real seconds since the last call (shutters move at their own pace). */
  tick(h, dt) {
    const v0 = this._v;
    this.hour = h;
    if (this.auto) {
      const want = scenarioAt(h);
      for (const [id, w] of Object.entries(want)) {
        const key = JSON.stringify(w);
        if (this.manual.has(id)) {
          if (this.manual.get(id) === key) continue; // changed by hand: kept until the scenario moves it
          this.manual.delete(id);
        }
        if ('position' in w) this.covers[id] = w.position;
        else this._set(id, w.state);
      }
    }
    // shutters travel toward their target
    for (const [id, target] of Object.entries(this.covers)) {
      const st = this.states[id];
      const pos = st.attributes.current_position;
      if (pos === target) {
        this._set(id, target > 0 ? 'open' : 'closed', { current_position: target });
        continue;
      }
      const step = Math.sign(target - pos) * Math.min(Math.abs(target - pos), COVER_SPEED * dt);
      const next = Math.round((pos + step) * 10) / 10;
      this._set(id, next === target ? (target > 0 ? 'open' : 'closed') : step > 0 ? 'opening' : 'closing', { current_position: next });
    }
    this._airing(h);
    return this._v !== v0;
  }

  /**
   * The simulated Window Airing: each room sensor counts its open windows and names the ones to close — those the
   * day left open for too long, and the one forgotten on purpose. Closing a window ends its alert.
   */
  _airing(h) {
    const overdue = this.auto ? overdueAt(h) : [];
    for (const [sensor, , contacts] of DEMO_AIRING) {
      const open = contacts.filter((id) => this.states[id].state === 'on');
      for (const id of contacts) if (!open.includes(id)) this.forgotten.delete(id);
      const late = open.filter((id) => this.forgotten.has(id) || overdue.includes(id));
      this._set(sensor, this.states[sensor].state, { windows_open: open.length, airing: late.length > 0, airing_windows: late });
    }
  }

  /** A service called by the card on a demo entity. */
  call(domain, service, data = {}, target = {}) {
    const raw = data.entity_id ?? target.entity_id ?? [];
    const ids = (Array.isArray(raw) ? raw : [raw]).filter((id) => this.has(id));
    const want = scenarioAt(this.hour ?? 12);
    for (const id of ids) {
      const dom = id.split('.')[0];
      const st = this.states[id];
      this.manual.set(id, JSON.stringify(want[id] || null));
      if (dom === 'cover') {
        const pos =
          service === 'open_cover'
            ? 100
            : service === 'close_cover'
              ? 0
              : service === 'set_cover_position'
                ? data.position
                : service === 'stop_cover'
                  ? st.attributes.current_position
                  : st.attributes.current_position > 0
                    ? 0
                    : 100;
        this.covers[id] = Math.max(0, Math.min(100, pos ?? 100));
      } else if (dom === 'vacuum') {
        const map = {
          start: 'cleaning',
          clean_area: 'cleaning',
          clean_spot: 'cleaning',
          pause: 'paused',
          stop: 'idle',
          return_to_base: 'returning',
        };
        this._set(id, map[service] || st.state);
      } else if (dom === 'alarm_control_panel') {
        this._set(id, service.startsWith('alarm_arm_') ? `armed_${service.slice(10)}` : 'disarmed');
      } else if (TOGGLE.includes(dom)) {
        const next =
          service === 'turn_on' ? 'on' : service === 'turn_off' ? 'off' : st.state === 'on' || st.state === 'playing' ? 'off' : 'on';
        this._set(id, dom === 'media_player' && next === 'on' ? 'playing' : next);
      }
    }
    return ids.length > 0;
  }

  /** Events offered by the demo panel, played on the spot (until the scenario moves the entities again). */
  play(event) {
    const set = (id, state) => {
      this.manual.set(id, JSON.stringify(scenarioAt(this.hour ?? 12)[id] || null));
      this._set(id, state);
    };
    const shutters = Object.keys(this.covers);
    if (event === 'leak') set('binary_sensor.buanderie_fuite', this.states['binary_sensor.buanderie_fuite'].state === 'on' ? 'off' : 'on');
    else if (event === 'smoke')
      set('binary_sensor.cuisine_fumee', this.states['binary_sensor.cuisine_fumee'].state === 'on' ? 'off' : 'on');
    else if (event === 'shutters') {
      const close = shutters.some((id) => this.covers[id] > 0);
      this.call('cover', close ? 'close_cover' : 'open_cover', { entity_id: shutters });
    } else if (event === 'vacuum')
      this.call('vacuum', this.states['vacuum.robot'].state === 'cleaning' ? 'return_to_base' : 'start', { entity_id: 'vacuum.robot' });
    else if (event === 'watering') {
      const ids = ['switch.arrosage_pelouse', 'switch.arrosage_potager', 'switch.arrosage_haie'];
      const off = ids.some((id) => this.states[id].state === 'on');
      this.call('switch', off ? 'turn_off' : 'turn_on', { entity_id: ids });
    } else if (event === 'pool') {
      const id = 'binary_sensor.robot_piscine';
      set(id, this.states[id].state === 'on' ? 'off' : 'on');
    } else if (event === 'lights') {
      const ids = Object.keys(this.states).filter((id) => id.startsWith('light.'));
      const off = ids.some((id) => this.states[id].state === 'on');
      this.call('light', off ? 'turn_off' : 'turn_on', { entity_id: ids });
    } else if (event === 'airing') {
      // a window left open: Window Airing says to close it, and it flashes; played again, it is closed
      const closing = this.forgotten.has(FORGOTTEN);
      set(FORGOTTEN, closing ? 'off' : 'on');
      if (!closing) this.forgotten.add(FORGOTTEN);
      this._airing(this.hour ?? 12);
    }
  }

  /**
   * The hass object seen by the card in the demo: only the demo areas and entities (nothing of the real home shows),
   * their services handled here; everything else (user, language, websocket for the aquariums) is the real one.
   */
  /**
   * What the recorder of Home Assistant would have kept of the demo home between `start` and `end` (ms), the day
   * played again from its scenario so that `end` is the hour shown now: the answer of
   * `history/history_during_period` in its compressed form ({ id: [{ s, a, lc }] }), for going back in time.
   */
  history(start, end, hourNow = this.hour || 12) {
    const sim = new DemoSim();
    const out = {};
    const STEP = 300000; // a reading every 5 minutes
    const hourOf = (t) => (((hourNow - (end - t) / 3600000) % 24) + 24) % 24;
    const push = (t) => {
      for (const [id, st] of Object.entries(sim.states)) {
        const rows = (out[id] ||= []);
        const last = rows[rows.length - 1];
        const pos = st.attributes.current_position;
        if (last && last.s === st.state && last.a.current_position === pos) continue;
        rows.push({ s: st.state, a: { ...st.attributes }, lc: t / 1000 });
      }
    };
    sim.tick(hourOf(start), 3600);
    push(start);
    for (let t = start + STEP; t <= end; t += STEP) {
      sim.tick(hourOf(t), STEP / 1000);
      push(t);
    }
    return out;
  }

  hassFor(real, onCall) {
    const h = Object.create(real);
    // going back in time works in the demo too: its day is played again from the scenario
    h.callWS = async (msg) =>
      msg && msg.type === 'history/history_during_period'
        ? this.history(Date.parse(msg.start_time), Date.parse(msg.end_time))
        : real.callWS
          ? real.callWS(msg)
          : null;
    h.states = { ...this.states };
    h.entities = this.registry;
    h.areas = this.areas;
    h.devices = {};
    h.callService = async (domain, service, data, target) => {
      if (this.call(domain, service, data, target)) onCall();
    };
    return h;
  }
}

export const DEMO_EVENTS = ['shutters', 'lights', 'vacuum', 'watering', 'pool', 'leak', 'smoke', 'airing'];
