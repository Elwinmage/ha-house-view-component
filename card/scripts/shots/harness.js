// Harness of the screenshots of the documentation: the card, the demo home and a Home Assistant of make-believe,
// in a plain page. Only `npm run shots` uses it (Chrome without a window drives it); nothing of it is shipped.
import { importSh3d } from '../../src/engine/sh3d-import.js';
import '../../src/house-view-card.js';

const ICONS = await (await fetch('./icons.json')).json();

// ---------------------------------------------------------------- the few Home Assistant elements the card draws

const iconSvg = (name) => {
  const path = ICONS[String(name || '').replace(/^mdi:/, '')] || ICONS['help-circle'];
  return `<svg viewBox="0 0 24 24" style="width:100%;height:100%;fill:currentColor"><path d="${path}"></path></svg>`;
};

class HaIcon extends HTMLElement {
  static get observedAttributes() {
    return ['icon'];
  }
  constructor() {
    super();
    // a shadow root like the Home Assistant elements have: what lit puts in the page is left alone
    this.attachShadow({ mode: 'open' });
  }
  connectedCallback() {
    this.render();
  }
  attributeChangedCallback() {
    this.render();
  }
  set icon(v) {
    this.setAttribute('icon', v || '');
  }
  get icon() {
    return this.getAttribute('icon');
  }
  render() {
    this.style.display = 'inline-block';
    this.style.width = this.style.width || '24px';
    this.style.height = this.style.height || '24px';
    this.shadowRoot.innerHTML = iconSvg(this.getAttribute('icon'));
  }
}
customElements.define('ha-icon', HaIcon);

class HaStateIcon extends HaIcon {
  set stateObj(st) {
    const icon = (st && st.attributes && st.attributes.icon) || guessIcon(st);
    this.setAttribute('icon', icon);
  }
}
customElements.define('ha-state-icon', HaStateIcon);

const guessIcon = (st) => {
  const id = (st && st.entity_id) || '';
  const cls = (st && st.attributes && st.attributes.device_class) || '';
  if (cls === 'temperature') return 'mdi:thermometer';
  if (cls === 'humidity') return 'mdi:water-percent';
  if (id.startsWith('light.')) return 'mdi:lightbulb';
  if (id.startsWith('cover.')) return 'mdi:window-shutter';
  if (id.startsWith('switch.')) return 'mdi:toggle-switch-variant';
  if (id.startsWith('camera.')) return 'mdi:cctv';
  return 'mdi:eye';
};

class HaCard extends HTMLElement {
  connectedCallback() {
    this.style.display = 'block';
    this.style.height = '100%';
    this.style.background = 'var(--card-background-color, #1c1f26)';
    this.style.borderRadius = '12px';
    this.style.overflow = 'hidden';
  }
}
customElements.define('ha-card', HaCard);

// the pickers are only ever shown folded in these shots: a plain field with the value is enough
class HaPicker extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }
  set value(v) {
    this._v = v;
    this.render();
  }
  get value() {
    return this._v || '';
  }
  connectedCallback() {
    this.render();
  }
  render() {
    this.style.display = 'block';
    this.shadowRoot.innerHTML = `<input style="width:100%;box-sizing:border-box" value="${this._v || ''}" readonly>`;
  }
}
customElements.define('ha-entity-picker', HaPicker);
customElements.define('ha-icon-picker', class extends HaPicker {});

// ---------------------------------------------------------------- the home of make-believe behind the card

const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const docs = {};

async function loadDemo() {
  const [terrain, edits, house] = await Promise.all([
    fetch('./demo/demo-terrain.json').then((r) => r.json()),
    fetch('./demo/demo-edits.json').then((r) => r.json()),
    fetch('./demo/demo-maison.sh3d').then((r) => r.blob()),
  ]);
  const { scene } = await importSh3d(house);
  Object.assign(docs, { terrain, edits, scene });
  // the shorts change the demo for a film (a waterfall in the pond, no neighbouring houses...): their own code
  for (const code of OPTIONS.tweaks || []) new Function('docs', `(${code})(docs);`)(docs);
}

const INFO = {
  version: '0.0.0',
  latitude: 43.46,
  longitude: 1.35,
  elevation: 180,
  country: 'FR',
  has_scene: true,
  has_terrain: true,
  has_edits: true,
  has_ortho: false,
  github: null,
  github_sync: null,
  locked: false,
  demo: true,
  hide_demo: false,
  fetch: null,
  updated: {},
};

// what the Enphase import gives in the demo: two arrays, as Enlighten draws them
const ENPHASE = {
  system_id: '1234567',
  arrays: [
    { label: 'Sud', azimuth: 180, tilt: 30, modules: grid(5, 3, 'SUD') },
    { label: 'Ouest', azimuth: 270, tilt: 30, modules: grid(3, 2, 'OUEST') },
  ],
};
function grid(cols, rows, tag) {
  const out = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out.push({
        serial: `${tag}${String(r * cols + c + 1).padStart(2, '0')}`,
        x: (c - (cols - 1) / 2) * 100,
        y: (r - (rows - 1) / 2) * 200,
        w: 100,
        h: 200,
      });
  return out;
}

function fetchWithAuth(url, init = {}) {
  const path = String(url).split('?')[0].replace('/api/house_view/', '');
  const method = (init.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    if (path === 'enphase') return Promise.resolve(json(ENPHASE));
    return Promise.resolve(json({ ok: true }));
  }
  if (path === 'info') return Promise.resolve(json(INFO));
  if (path === 'unlock') return Promise.resolve(json({ locked: false, unlocked: true, ttl: 600 }));
  if (docs[path]) return Promise.resolve(json(docs[path]));
  return Promise.resolve(new Response('', { status: 404 }));
}

// the shorts (scripts/shorts.mjs) set the language and options of the card before the harness runs
const OPTIONS = window.HARNESS || {};
const CATALOG = OPTIONS.catalog ? await (await fetch('./catalog.json')).json() : {};

const hass = {
  language: OPTIONS.language || 'fr',
  user: { is_admin: true, name: 'Demo' },
  config: { latitude: 43.46, longitude: 1.35, elevation: 180, country: 'FR', unit_system: { temperature: '°C' } },
  states: {},
  areas: {},
  devices: {},
  entities: {},
  hassUrl: (p = '') => p,
  fetchWithAuth,
  callService: async () => {},
  // the house catalog (trees, fish, sprinklers...) when the page is given one (the shorts: the built-in catalog)
  // a dashboard a link of the card may open (the shorts: one made up, drawn by the stand-in of `hui-view`)
  panels: OPTIONS.dashboard
    ? { [OPTIONS.dashboard.url_path]: { component_name: 'lovelace', config: { mode: 'storage' }, ...OPTIONS.dashboard } }
    : {},
  callWS: async (msg) => {
    if (msg && msg.type === 'house_view/catalog') return { data: { items: CATALOG[msg.section] || {} } };
    if (msg && msg.type === 'lovelace/config' && OPTIONS.dashboard) return OPTIONS.dashboard.lovelace;
    return [];
  },
  formatEntityState: (st) =>
    `${st.state}${st.attributes && st.attributes.unit_of_measurement ? ` ${st.attributes.unit_of_measurement}` : ''}`,
};

// ---------------------------------------------------------------- the card, as a dashboard would hold it

await loadDemo();
const shell = document.createElement('house-view-card');
shell.setConfig({ type: 'custom:house-view-card', height: '100%', quality: 'low', ...(OPTIONS.config || {}) });
shell.hass = hass;
document.getElementById('app').append(shell);
// Home Assistant holds a shell around the card itself (card-shell.js): the shots drive the card inside it
const wait = setInterval(() => {
  if (!shell._scene) return;
  clearInterval(wait);
  window.card = shell._scene;
}, 50);
window.shell = shell;
window.hass = hass;
window.docs = docs;

// What the list of pictures (list.mjs) uses to set each one up and to say what part of the page it keeps.
window.shots = {
  /** The whole card, as a dashboard shows it. */
  wholeCard() {
    const box = shell.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  },
  /** The window of the editor (the section open) with the menu beside it. */
  editorPanel() {
    const parts = [...window.card.renderRoot.querySelectorAll('.panel, .win')].map((el) => el.getBoundingClientRect());
    if (!parts.length) return window.shots.wholeCard();
    const x = Math.min(...parts.map((b) => b.x)) - 8;
    const y = Math.min(...parts.map((b) => b.y)) - 8;
    const x1 = Math.max(...parts.map((b) => b.x + b.width)) + 8;
    const y1 = Math.max(...parts.map((b) => b.y + b.height)) + 8;
    return { x, y, width: x1 - x, height: y1 - y };
  },
  /** The window a tap opens over the view. */
  dialogBox() {
    const el = window.card.renderRoot.querySelector('.dialog .box');
    if (!el) return window.shots.wholeCard();
    const b = el.getBoundingClientRect();
    return { x: b.x - 10, y: b.y - 10, width: b.width + 20, height: b.height + 20 };
  },
  /** A box of the view around one machine, from where it stands in the house: the picture frames it close up. */
  aroundMachine(id, width = 560, height = 420, up = 0) {
    const card = window.card;
    const app = ((card._data && card._data.edits.appliances) || []).find((a) => a.id === id);
    const canvas = card.renderRoot.querySelector('canvas');
    const box = canvas.getBoundingClientRect();
    const screen = app && card._engine.project(app.at[0], (app.base || 0) + (app.lift || 0) + 0.55, app.at[1]);
    if (!screen) return window.shots.wholeCard();
    const cx = box.x + screen[0];
    const cy = box.y + screen[1] - height * up; // a machine stood on a piece of furniture sits higher in its room
    const page = shell.getBoundingClientRect();
    const x = Math.min(Math.max(page.x, cx - width / 2), page.x + page.width - width);
    const y = Math.min(Math.max(page.y, cy - height / 2), page.y + page.height - height);
    return { x, y, width, height };
  },
  /** A box of the view around the tag of a machine (its timer), so that the picture shows the machine close up. */
  aroundTag(width = 760, height = 540) {
    const card = window.card;
    const tag = [...card.renderRoot.querySelectorAll('.rtag')].find((el) => el.textContent.trim() && el.offsetParent !== null);
    const box = shell.getBoundingClientRect();
    if (!tag) return window.shots.wholeCard();
    const t = tag.getBoundingClientRect();
    const cx = t.x + t.width / 2;
    const cy = t.y + t.height / 2 + height / 5; // the machine stands under its timer
    const x = Math.min(Math.max(box.x, cx - width / 2), box.x + box.width - width);
    const y = Math.min(Math.max(box.y, cy - height / 2), box.y + box.height - height);
    return { x, y, width, height };
  },
  /** The top of a window a tap opens: its title and the rows under it, without the room the stream would take. */
  dialogHead(height = 150) {
    const b = window.shots.dialogBox();
    return { ...b, height: Math.min(b.height, height) };
  },
  /**
   * Turn the camera around what it looks at: `az` in degrees (0 looks from the south, 90 from the east), `polar`
   * the angle from straight above. The distance and what is looked at are left alone, so a room stays framed.
   */
  lookFrom(az = 20, polar = 55) {
    const eng = window.card._engine;
    const t = eng.controls.target;
    const d = eng.camera.position.distanceTo(t) || 40;
    const a = (az * Math.PI) / 180;
    const p = (polar * Math.PI) / 180;
    eng.camera.position.set(t.x + d * Math.sin(p) * Math.sin(a), t.y + d * Math.cos(p), t.z + d * Math.sin(p) * Math.cos(a));
    eng.camera.lookAt(t);
    eng.controls.update();
  },
  /** Come closer to what the camera looks at (the camera of the view is an orthographic one). */
  zoomBy(factor) {
    const eng = window.card._engine;
    eng.camera.zoom = eng.camera.zoom * factor;
    eng.camera.updateProjectionMatrix();
  },
  /** Look at one machine: the camera turns around it, from the south and from above, and comes closer. */
  lookAtMachine(id, az = 10, polar = 34, zoom = 1.4) {
    const card = window.card;
    const app = ((card._data && card._data.edits.appliances) || []).find((a) => a.id === id);
    if (!app) return;
    card._engine.controls.target.set(app.at[0], (app.base || 0) + (app.lift || 0) + 0.4, app.at[1]);
    window.shots.lookFrom(az, polar);
    window.shots.zoomBy(zoom);
  },
  /** Look at one vehicle where it is parked: the camera turns around it and comes closer. */
  lookAtVehicle(id, az = 30, polar = 48, zoom = 2.6) {
    const card = window.card;
    const v = ((card._data && card._data.edits.vehicles) || []).find((x) => x.id === id);
    if (!v || !v.at) return;
    card._engine.controls.target.set(v.at[0], (v.base || 0) + 0.6, v.at[1]);
    window.shots.lookFrom(az, polar);
    card._engine.camera.zoom = zoom;
    card._engine.camera.updateProjectionMatrix();
  },
  /**
   * The car of the demo as a day would show it: the home where the integration says it stands (nowhere real, and
   * what a car that has left is measured from), and the car gone for `minutes` — the day of the demo is played in
   * a few seconds, so its tracker has only just changed.
   */
  carGone(minutes = 204) {
    const card = window.card;
    Object.assign(INFO, { latitude: 45.0, longitude: 2.0 });
    card._info = { ...card._info, latitude: 45.0, longitude: 2.0 };
    const sim = card._demo;
    const id = 'device_tracker.voiture';
    if (sim && sim.states[id]) sim.states[id] = { ...sim.states[id], last_changed: new Date(Date.now() - minutes * 60000).toISOString() };
    card._demoChanged();
    card.requestUpdate();
  },
  /** Look at one field of panels, close enough to read what each panel gives. */
  lookAtField(id, az = 20, polar = 42, zoom = 2.2) {
    const card = window.card;
    const f = ((card._data && card._data.edits.solar) || []).find((x) => x.id === id);
    if (!f || !f.anchor) return;
    card._engine.controls.target.set(f.anchor.p[0], f.anchor.p[1], f.anchor.p[2]);
    window.shots.lookFrom(az, polar);
    window.shots.zoomBy(zoom);
  },
  /** Stop the day of the demo (it is played at an hour per two seconds) and hold it at `hour`. */
  freeze(hour) {
    const card = window.card;
    card._togglePlay(false);
    card._setSim({ hour, play: false });
  },
  /** Look at a point of the plan from where the camera of the first view stands. */
  lookAt(x, y, z, zoom) {
    const eng = window.card._engine;
    eng.goToView(0, true);
    const from = eng.camera.position.clone().sub(eng.controls.target);
    eng.controls.target.set(x, y, z);
    eng.camera.position.copy(eng.controls.target).add(from);
    eng.camera.zoom = zoom;
    eng.camera.updateProjectionMatrix();
    eng.controls.update();
  },
  /** The demo home dressed up for a feast, the day held still; `ahead`: seconds of its animation played at once. */
  async feast(name, { snow = 0, ahead = 0 } = {}) {
    const card = window.card;
    window.shots.viewAt(12);
    // (the leak of the demo keeps the decorations still, as a real one would)
    card._config = { ...card._config, show_alarm_banner: false };
    card._setPreview('feast', name);
    card._togglePlay(false);
    card._setSim({ play: false, snowCover: snow });
    card.requestUpdate();
    await new Promise((r) => setTimeout(r, 1500));
    for (let i = 0; i < ahead * 30; i++) card._engine._tickFestive(1 / 30, i / 30);
  },
  /** Close to a rabbit that is out of its burrow. */
  lookAtRabbit(zoom) {
    const mesh = window.card._engine._decor.group.getObjectByName('rabbits');
    const m = mesh.matrixWorld.clone();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      const e = m.elements;
      if (Math.hypot(e[4], e[5], e[6]) > 1) return window.shots.lookAt(e[12], e[13], e[14], zoom);
    }
  },
  /** The view alone, at an hour of the day of the demo, with every panel and window closed. */
  viewAt(hour) {
    const card = window.card;
    card._panel = null;
    card._section = null;
    card._appOpen = null;
    card._vehOpen = null;
    card._camOpen = null;
    window.shots.freeze(hour);
    card.requestUpdate();
  },
};
