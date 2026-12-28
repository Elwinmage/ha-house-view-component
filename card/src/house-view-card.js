import { LitElement, html, css, nothing } from 'lit';
import { HouseEngine } from './engine.js';
import { HouseViewApi, errorReason, githubState, saveCleared, saveFailure } from './api.js';
import { defineCard } from './card-shell.js';
import { configForBrowser } from './browser-profile.js';
import { sameStamps, stampsOf } from './scene-reserve.js';
import { History, listSizes, resizedLists, syncInto, typingIn, undoKey } from './history.js';
import { RELOAD_KEY, buildOf, isOtherBuild, shouldReload } from './card-update.js';
import { WorldEditors, drawSection, onWater } from './editors.js';
import {
  FenceTools,
  GateTools,
  BedTools,
  RoofTools,
  PathTools,
  TerraceTools,
  IrrigationTools,
  LedTools,
  VacuumTools,
} from './garden-tools.js';
import { VacuumController } from './vacuum-ctl.js';
import { irrigationStates } from './irrigation.js';
import {
  renderFences,
  renderGates,
  renderBeds,
  renderRoofs,
  renderPaths,
  renderLeds,
  renderRooms,
  renderVacuumSetup,
  renderIrrigation,
} from './ui-sections.js';
import { renderTerraces, renderWallFacing } from './ui-terraces.js';
import {
  cycleLabels,
  openSolarPanel,
  pushSolar,
  pushSolarEdit,
  renderSolarDialog,
  renderSolarEditor,
  solarTags,
  solarWatched,
} from './ui-solar.js';
import { isCamera } from './cameras.js';
import { isRadar } from './radar.js';
import { renderSimulationEditor } from './ui-simulation.js';
import { guestForced, guestHass, guestHidesTool, guestOn, renderGuestNotice, toggleGuest } from './ui-guest.js';
import { renderRadarAnchor, renderRadarsEditor, radarsOf } from './ui-radar.js';
import {
  cameraWatched,
  camerasOf,
  pushCameraRigs,
  renderCameraAnchor,
  renderCameraDialog,
  renderCamerasEditor,
  scheduleCameraTick,
} from './ui-cameras.js';
import {
  applianceTags,
  applianceWatched,
  appliancesOf,
  openAppliance,
  pushAppliances,
  renderApplianceDialog,
  renderAppliancesEditor,
} from './ui-appliances.js';
import {
  openVehicle,
  placeVehicleChips,
  pushVehicles,
  renderVehicleChips,
  renderVehicleDialog,
  renderVehiclesEditor,
  stopVehicleTick,
  vehicleTags,
  vehicleWatched,
  vehiclesOf,
} from './ui-vehicles.js';
import {
  objectAction,
  objectWatched,
  objectsOf,
  placeColdPins,
  pushObjects,
  renderColdPins,
  renderObjectsEditor,
  tapObject,
} from './ui-objects.js';
import { treeThumb } from './tree-art.js';
import {
  renderGeneral,
  renderGeneralEditor,
  renderAlarmBadge,
  renderAlarmList,
  renderAlarmBanner,
  renderRoomAlarms,
  renderWindowAlerts,
  renderAlarmsEditor,
  alarmsOf,
  loadAquariums,
  pushZones,
  openZone,
  renderAquariumDialog,
  renderLinkDialog,
  renderZoneThumbs,
  placeZones,
  renderZonesEditor,
} from './ui-general.js';
import { openLinkTarget, linkIcon, renderLinkFields, linkCardGone, linkCardBack, pushLinkHass } from './ui-links.js';
import {
  weatherLive,
  windSensors,
  tempSensor,
  rainSensor,
  applyRain,
  solarClock,
  mapRoomsToAreas,
  roomLights,
  areaOfEntity,
  entityLight,
} from './ha-bridge.js';
import { loadHaForm } from './card-editor.js';
import { importSh3d } from './engine/sh3d-import.js';
import { normalizeScene, viewLabel, legacyViewName } from './engine/scene-model.js';
import { autoCalibrate, parseTerrain } from './engine/terrain.js';
import { normalizeEdits, emptyEdits, levelEdit } from './engine/edits.js';
import { WEATHER_PRESETS } from './engine/environment.js';
import { SPECIES, catalogObjects } from './engine/catalog.js';
import { exportNeonplan, exportNeonplanSimple, importNeonplan, mergeNeonplanEdits, neonplanKind } from './engine/neonplan.js';
import { climateFor, seasonsOf, seasonKey, seasonDay, doyToDate, dateToDoy } from './climate.js';
import { houseParcel } from './engine/terrain.js';
import { compassIndex } from './wind.js';
import { makeT } from './i18n.js';
import './pickers.js';
import pkg from '../package.json';
import { autoOpeningLinks, openingContacts, openingStates, openingLinks, openingTapEntity, openingHoldEntity } from './openings.js';
import { airingAlerts } from './airing.js';
import { gatesOf, gateOpenness } from './gates.js';
import { normalizeFence } from './fences.js';
import { renderOpenings, renderRoomOpenings, renderRoomOpeningWindow } from './ui-openings.js';
import { renderSea } from './ui-sea.js';
import { poolHandles, renderPools } from './ui-pools.js';
import {
  POOL_ROOM,
  editTarget,
  robotRunning,
  poolLight,
  coverClosed,
  fallsOf,
  fallRunning,
  aeratorsOf,
  aeratorRunning,
  aeratorSwitched,
  detectCovers,
  detectEntitiesOf,
  detectedCover,
} from './pools.js';
import { pushFrost } from './frost-watch.js';
import { flowerColor, flowering, matchEntry, searchSpecies } from './catalog-lib.js';
import { HUD, isHud, hudAt, hudCss, hudStyle, hudDrag } from './hud.js';
import { renderBuilder } from './ui-builder.js';
import {
  addRoom,
  builderFromLevels,
  builderReport,
  builderScene,
  emptyBuilder,
  normalizeBuilder,
  sceneFromLevels,
} from './plan-builder.js';
import { importIfc } from './engine/ifc-import.js';
import { parseSvgRooms, svgLevels } from './engine/svg-import.js';
import { robotMapsWithRooms, robotPlanRooms } from './robot-plan.js';
import { DemoSim, DEMO_EVENTS } from './demo.js';
import { roomMetrics } from './heatmap.js';
import { featureStyles } from './features-css.js';
import { renderRoomPanel } from './ui-room-panel.js';
import { renderKioskVeil, startKiosk, stopKiosk } from './ui-kiosk.js';
import { ensureFrigate, renderCalibration, stopFrigate } from './ui-frigate.js';
import { ensureBle, renderBleEditor, stopBle } from './ui-ble.js';
import { peopleOf, peopleWatched, petsOf, pushPeople, renderPeopleEditor, renderPeopleLabels, renderPetsEditor } from './ui-people.js';
import { placeFeatures } from './ui-features.js';
import { hassAt } from './replay.js';
import { StateIndex, idsOf } from './state-index.js';
import { renderReplayBar, stopReplay, toggleReplay } from './ui-replay.js';
import { energyAvailable, energyWatched, renderEnergy, renderEnergyEditor, toggleEnergy } from './ui-energy.js';
import { findPerson, renderFind, renderFindPulse, renderFindsEditor, toggleFind } from './ui-find.js';
import { renderVoice, toggleVoice } from './ui-voice.js';
import { renderSummary, toggleSummary } from './ui-summary.js';
import {
  eggFound,
  feastPreview,
  pushFestive,
  renderEggHunt,
  renderFeastChips,
  renderFestiveEditor,
  unwatchFestive,
  watchFestive,
} from './ui-festive.js';
import { pushNetwork, renderNetwork, toggleNetwork } from './ui-network.js';
import { renderLayerChip, renderLayerLegend, roomMeasures } from './ui-heatmap.js';
import { renderPerf, tickPerf } from './ui-perf.js';
import { NO_PROBE } from './engine/probe.js';

/** Room whose layer an entity belongs to (set while zoomed on it), else the room it stands in. */
const entityRoom = (s) => s.layer || s.room;
/** A label of the general view shown over the roof (the temperature of a room seen from afar). */
const overRoof = (s) => !!s.overRoof || s.scope === 'far';

console.info(
  `%c 🏠 HOUSE VIEW %c v${pkg.version} `,
  'color:#fff;background:#3b6ea5;font-weight:700;padding:2px 4px;border-radius:3px 0 0 3px',
  'color:#3b6ea5;background:#e8eef6;font-weight:700;padding:2px 4px;border-radius:0 3px 3px 0',
);

// picture of the card (served by the integration next to the bundle): shown in the card picker, and behind the message
// of a home without a plan
const PREVIEW_IMG = new URL('./preview.jpg', import.meta.url).href;
const TICK_MS = 30000; // live clock refresh
const TAG_ROOM = 34; // px between two panels of a field under which what they give is not written on them
const LED_TEST_MS = 60000; // a strip lit by the editor goes out on its own after this
const CATALOG_WAIT_MS = 250; // the sections of the catalog report one after the other: read once they all have
const CONTEXT_WAIT_MS = 4000; // a lost graphics context is given this long to come back before a new scene is started
// The build this bundle was loaded as (the loader of the integration puts it in its address): compared with the one
// the integration holds now, to offer a reload when the card was updated (card-update.js)
const MY_BUILD = buildOf(import.meta.url);
const SAVE_DELAY = 600; // edits are saved this long after the last change
const PREVIEW_MS = 180000; // a forced season / weather preview returns to live after 3 min
const PREVIEW = {
  weather: ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'],
  hour: { morning: 8.5, noon: 13, dusk: 19.2, night: 22.5 },
};
const VACUUM_ACTIVE = new Set(['cleaning', 'returning']);
/** Hint shown while the place of a label is being chosen, by the surface it is to be stuck to. */
const PLACE_HINT = { wall: 'entity_place_wall', roof: 'entity_place_roof' };
/** Icons of the sections in the menu of the editor. */
const SECTION_ICONS = {
  entities: 'mdi:map-marker-radius',
  general: 'mdi:view-sequential',
  alarms: 'mdi:bell-ring-outline',
  zones: 'mdi:gesture-tap-box',
  solar: 'mdi:solar-panel',
  cameras: 'mdi:cctv',
  people: 'mdi:cellphone-marker',
  pets: 'mdi:paw',
  radars: 'mdi:radar',
  ble: 'mdi:bluetooth',
  simulation: 'mdi:home-switch-outline',
  festive: 'mdi:party-popper',
  finds: 'mdi:map-marker-question',
  energy: 'mdi:transmission-tower',
  appliances: 'mdi:washing-machine',
  vehicles: 'mdi:car',
  objects: 'mdi:sofa-single-outline',
  rooms: 'mdi:floor-plan',
  openings: 'mdi:window-closed-variant',
  pools: 'mdi:pool',
  sea: 'mdi:waves',
  vacuum: 'mdi:robot-vacuum',
  irrigation: 'mdi:sprinkler-variant',
  fences: 'mdi:fence',
  gates: 'mdi:gate',
  beds: 'mdi:flower',
  paths: 'mdi:road-variant',
  terraces: 'mdi:texture-box',
  outdoor: 'mdi:home-group',
  trees: 'mdi:pine-tree',
  ground: 'mdi:terrain',
  views: 'mdi:camera-outline',
};
const TOOLS = ['off', 'select', 'wall', 'terrace', 'brush-set', 'brush-add', 'brush-smooth', 'section'];
/** Sections of the house catalog the card draws from (house-catalog). */
const CATALOG_SECTIONS = [
  'trees',
  'objects',
  'pond_fish',
  'paths',
  'terraces',
  'walls',
  'copings',
  'fences',
  'sprinklers',
  'lights',
  'solar',
  'vehicles',
  'materials',
];
const OP_FIELDS = {
  wall: [
    ['hi', 'op_hi', 0.05],
    ['lo', 'op_lo', 0.05],
    ['flat', 'op_flat', 0.5],
    ['feather', 'op_feather', 0.5],
  ],
  // a wall whose top and foot differ from its first point (A) to its last one (B)
  wall_ends: [
    ['hi', 'op_hi_a', 0.05],
    ['hi2', 'op_hi_b', 0.05],
    ['lo', 'op_lo_a', 0.05],
    ['lo2', 'op_lo_b', 0.05],
    ['flat', 'op_flat', 0.5],
    ['feather', 'op_feather', 0.5],
  ],
  terrace: [
    ['alt', 'op_alt', 0.05],
    ['feather', 'op_feather', 0.5],
  ],
  brush: [
    ['r', 'op_r', 0.5],
    ['value', 'op_value', 0.05],
  ],
};

const fmtHour = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const fmtDoy = (doy, lang) =>
  new Date(Date.UTC(2026, 0, doy)).toLocaleDateString(lang || 'en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const DAY_STEP = 0.1; // hours added at every tick of the day run: an hour every 2 s, a day in 48 s

/**
 * What a push of Home Assistant is passed on to, in order, each under the name its time is told by while the view
 * is measured (engine/probe.js).
 */
const PUSHES = [
  ['hass.live', (card) => card._pushLive()],
  ['hass.irrigation', (card) => card._pushIrrigation()],
  ['hass.openings', (card) => card._pushOpenings()],
  ['hass.gates', (card) => card._pushGates()],
  ['hass.pools', (card) => card._pushPools()],
  ['hass.solar', pushSolar],
  ['hass.appliances', pushAppliances],
  ['hass.vehicles', pushVehicles],
  ['hass.objects', pushObjects],
  [
    'hass.cameras',
    (card) => {
      scheduleCameraTick(card);
      pushCameraRigs(card);
    },
  ],
  ['hass.people', pushPeople],
  ['hass.vacuums', (card) => card._syncVacs()],
  ['hass.feasts', pushFestive],
];

class HouseViewCard extends LitElement {
  static properties = {
    _status: { state: true }, // 'loading' | 'ready' | 'empty' | 'error'
    _error: { state: true },
    _panel: { state: true }, // null | 'setup' | 'edit' | 'sim'
    _report: { state: true },
    _views: { state: true },
    _view: { state: true },
    _sim: { state: true },
    _msg: { state: true },
    _movable: { state: true },
    _rev: { state: true }, // bumped by the editors to refresh the panel
    _section: { state: true }, // unfolded section of the editor (one at a time)
    _focus: { state: true }, // room id the camera is zoomed on
    _preview: { state: true }, // forced { season?, weather?, hour? } in live mode
    _vacMode: { state: true },
    _vacSel: { state: true },
    _fetch: { state: true }, // terrain fetch job status
    _busy: { state: true },
    _lockDlg: { state: true }, // password dialog of the edit lock: { error, busy } while shown
    _saveErr: { state: true }, // a save the integration refused: { what, message, at, open } (see saveFailure)
    _provider: { state: true }, // terrain source chosen in the fetch form: auto | ign | world
  };

  static getStubConfig() {
    return { type: 'custom:house-view-card' };
  }

  /** Visual editor of the options (card-editor.js). */
  static async getConfigElement() {
    await loadHaForm();
    return document.createElement('house-view-card-editor');
  }

  constructor() {
    super();
    this._kinds = new StateIndex(); // (the entities of Home Assistant by kind, from a push to the next)
    this._status = 'loading';
    this._panel = null;
    this._views = [];
    this._view = 0;
    this._sim = { hour: 14, doy: 172, weather: 'clear', play: false };
    this._data = null;
    this._lastLive = '';
    this._rev = 0;
    this._outSel = '';
    this._lvSel = ''; // level of the plan whose shift is being set (outdoor section)
    this._vacBack = null; // view the map stood at before the rooms of a robot were picked
    this._viewEdit = null; // view whose name is being typed in the editor
    this._opDemo = new Set(); // openings the editor holds open to show how they move
    this._opRoomSel = null; // the opening opened from the editor of the rooms
    this._focus = null;
    this._preview = null;
    this._vacMode = false;
    this._vacSel = new Set();
    this._fetch = null;
    // what the editors changed, to go back on it (Ctrl+Z, the arrows of their panels): the corrections, the plan
    this._history = new History();
    this._planHistory = new History();
    this._typed = new WeakSet(); // fields of the panels holding a text typed and not taken yet: Ctrl+Z is theirs
    this._fit = this._fit.bind(this);
    this._onKey = this._onKey.bind(this);
  }

  setConfig(config) {
    const c = {
      mode: 'live',
      fps_cap: 30,
      show_views: true,
      show_levels: true,
      tap_action: 'zoom', // zoom | toggle_lights | none
      show_entities: true, // labels of the entities placed in the editor
      height: 'fill',
      min_height: 320,
      adaptive_resolution: true, // the still picture follows the measured frame rate
      allow_edit: true, // false: the editor and the setup are not offered, even to administrators (wall tablet)
      // the overrides of this browser (`browsers`, browser-profile.js) are laid over the options
      ...configForBrowser(config),
    };
    // `interactive` was the first name of the option
    c.movable_camera = c.movable_camera ?? c.interactive ?? true;
    this._config = c;
    this._movable = c.movable_camera;
    if (this._engine) {
      this._engine.opts.fpsCap = c.fps_cap;
      this._engine.setMovable(this._movable);
      this._engine.setGestures(c.touch_gestures);
      this._engine.setResolution({ adaptive: c.adaptive_resolution, maxRatio: c.max_pixel_ratio });
      this._engine.setProbe(!!c.show_fps);
    }
    // an editor left open on an option that now forbids it
    if (!this._canEdit && ['edit', 'setup', 'builder'].includes(this._panel)) this._togglePanel(this._panel);
    // another home chosen in the editor of the card: its plan, terrain and corrections
    if (this._api && this._api.home !== (c.home || '')) {
      this._api.home = c.home || '';
      this._reload();
    }
    this._fit();
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return { columns: 'full', min_rows: 4 };
  }

  /**
   * Is the card a tile of the card picker ("Add to dashboard")? It then shows its picture only: no plan to load, no 3D
   * scene to build for a thumbnail. (The preview beside the editor of a card is not in the picker: it stays live.)
   */
  get _inPicker() {
    if (this._picker === undefined && this.isConnected) {
      let n = this;
      let found = false;
      while (n && !found) {
        found = n.localName === 'hui-card-picker';
        n = n.parentNode || n.host || null; // up through the shadow roots
      }
      this._picker = found;
    }
    return !!this._picker;
  }

  set hass(h) {
    if (this._inPicker) {
      this._hass = h;
      return;
    }
    // (while the view is measured, a push is timed step by step: `hass`, and `hass.<step>` under it in the report)
    const probe = this._probe;
    const t0 = probe.now();
    this._realHass = h;
    pushLinkHass(this); // the dashboard a link shows full screen follows Home Assistant, not the demo
    // demo home: only the simulated areas and entities are seen, their services handled by the simulator
    if (this._demo) h = this._demo.hassFor(h, () => this._demoChanged());
    // going back in time: the states of then, and nothing can be switched
    if (this._replay && this._replay.timeline) h = hassAt(h, this._replay.timeline, this._replay.t);
    // a guest: only some kinds of things can be switched (ui-guest.js)
    h = guestHass(this, h);
    let t = probe.split('hass.given', t0);
    const first = !this._hass;
    this._hass = h;
    // the lists of the entities by kind are kept from a push to the next while no entity comes or leaves
    this._kinds.follow(h.states);
    t = probe.split('hass.kinds', t);
    if (first) this._init();
    else {
      for (const [step, push] of PUSHES) {
        push(this);
        t = probe.split(step, t);
      }
    }
    // placed sensors and the vacuum show live states: re-render only when one of them changed
    const ed = this._data && this._data.edits;
    const watched = this._watchedIds();
    t = probe.split('hass.watched', t);
    // raised alarms: the badge and its list follow them
    const alarms = ed && this._config.show_alarms !== false ? alarmsOf(this).raised.map((st) => `${st.entity_id}:${st.last_changed}`) : [];
    t = probe.split('hass.alarms', t);
    const sig = `${watched.map((id) => h.states[id] && h.states[id].last_updated).join('|')}#${alarms.join('|')}`;
    if (sig !== this._watchSig) {
      this._watchSig = sig;
      this.requestUpdate();
    }
    probe.split('hass.sign', t);
    probe.since('hass', t0); // (what a push of Home Assistant costs, and how often it comes)
  }

  /** The probe of the view (engine/probe.js): it measures while `show_fps` is on, and does nothing otherwise. */
  get _probe() {
    return this._engine ? this._engine.probe : NO_PROBE;
  }

  /** (An update of the card — its template drawn again, then updated() — is timed while the view is measured.) */
  scheduleUpdate() {
    const probe = this._probe;
    const t0 = probe.now();
    const done = super.scheduleUpdate();
    probe.since('update', t0);
    return done;
  }

  /** Every entity the view shows the state of by name (placed, in the panel, followed by a section). */
  _watchedIds() {
    const ed = this._data && this._data.edits;
    return [
      ...this._vacuumIds,
      ...((ed && ed.entities) || []).map((x) => x.entity),
      ...((ed && ed.panel) || []).map((x) => x.entity),
      ...solarWatched(this),
      ...cameraWatched(this),
      ...applianceWatched(this),
      ...vehicleWatched(this),
      ...objectWatched(this),
      ...peopleWatched(this),
      ...energyWatched(this),
    ].filter(Boolean);
  }

  /** Climate of the home (its latitude): which seasons it has and when. */
  get _climate() {
    const lat = this._info && Number.isFinite(this._info.latitude) ? this._info.latitude : this._hass && this._hass.config.latitude;
    return climateFor(lat);
  }

  get _t() {
    return makeT(this._hass && this._hass.language);
  }

  get _isAdmin() {
    return !!(this._hass && this._hass.user && this._hass.user.is_admin);
  }

  /** Can the view be changed here: an administrator, on a browser whose options allow it (`allow_edit`). */
  get _canEdit() {
    return this._isAdmin && !(this._config && this._config.allow_edit === false) && !guestOn(this);
  }

  /** Tools taken away on this browser (`hidden_tools`, or a guest): the toolbar, the ⋮ menu and their shortcuts. */
  _toolHidden(key) {
    const list = this._config && this._config.hidden_tools;
    return (Array.isArray(list) && list.includes(key)) || guestHidesTool(this, key);
  }

  connectedCallback() {
    super.connectedCallback();
    linkCardBack(this);
    this._tick = setInterval(() => {
      this._pushTime();
      pushFestive(this); // (a feast begins or ends, a show is due)
    }, TICK_MS);
    this._io = new IntersectionObserver((e) => {
      this._inView = e[0].isIntersecting;
      this._updateRunning();
    });
    this._io.observe(this);
    this._vis = () => this._updateRunning();
    document.addEventListener('visibilitychange', this._vis);
    window.addEventListener('resize', this._fit);
    window.addEventListener('keydown', this._onKey);
    startKiosk(this); // a wall tablet: back to the view of the card after a while, screensaver, veil of the night
    this._updateRunning();
    requestAnimationFrame(this._fit);
    if (this._engine) this._resume();
  }

  /**
   * Back on the page with a scene built earlier: the card was put back by Home Assistant (another view of the
   * dashboard, its edit mode), or its scene was kept in reserve while another dashboard was shown (card-shell.js).
   * What ran when it left runs again, and the scene is checked against what the integration holds now.
   */
  _resume() {
    this._watchCatalog();
    this._watchBuild();
    watchFestive(this);
    if (this._demo) this._runDemo();
    if (this._sim.play) this._togglePlay(true);
    this._pushTime(true);
    this._watchContext();
    this._checkFresh();
  }

  /** Was a document of the home written while the scene was away (another browser, a restore)? Read again if so. */
  async _checkFresh() {
    if (this._checking || !this._api || !['ready', 'empty'].includes(this._status)) return;
    this._checking = true;
    try {
      const info = await this._api.info();
      if (this.released || !info) return;
      // nothing was shown yet and a plan is there now, or a document of the scene shown was written since
      const stale = this._status === 'empty' ? info.has_scene : !sameStamps(this._api.stamps, info.updated);
      if (stale) await this._reload();
      else this._info = info;
    } catch {
      // Home Assistant cannot be reached right now: the scene stays as it is
    } finally {
      this._checking = false;
    }
  }

  /** A built scene, worth keeping in reserve when the card leaves the page. */
  get keepable() {
    return !!this._engine && !this.released;
  }

  /**
   * The end of this card (card-shell.js): nobody came back for its scene, or a new one replaces it. The graphics
   * memory is given back right away.
   */
  release() {
    this.released = true;
    clearTimeout(this._lostTimer);
    if (this._engine) this._engine.dispose();
  }

  /**
   * The graphics context was lost (the browser took it back): three.js draws again when it is given back. When it
   * does not come back while the card is shown, a new scene is started in its place.
   */
  _watchContext() {
    clearTimeout(this._lostTimer);
    const eng = this._engine;
    if (!eng || !eng.lost || !this.isConnected) return;
    this._lostTimer = setTimeout(() => {
      if (this.released || !this.isConnected || !eng.lost) return;
      const shell = this.parentNode;
      if (shell && typeof shell.renew === 'function') shell.renew();
    }, CONTEXT_WAIT_MS);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    linkCardGone(this); // a dashboard or an address shown full screen does not outlive the card
    stopKiosk(this);
    stopReplay(this);
    stopFrigate(this);
    stopBle(this);
    clearInterval(this._tick);
    clearInterval(this._playTimer);
    this._playTimer = null;
    clearInterval(this._demoTimer);
    this._demoTimer = null;
    if (this._year) cancelAnimationFrame(this._year.raf);
    this._year = null;
    clearTimeout(this._previewTimer);
    clearTimeout(this._camTimer);
    this._camTimer = null;
    stopVehicleTick(this);
    clearInterval(this._dayTimer);
    clearTimeout(this._fetchTimer);
    for (const v of (this._vacs || new Map()).values()) v.pause();
    this._irrDemoStop();
    if (this._io) this._io.disconnect();
    this._unwatchCatalog();
    this._unwatchBuild();
    unwatchFestive(this);
    clearTimeout(this._ledTimer);
    document.removeEventListener('visibilitychange', this._vis);
    window.removeEventListener('resize', this._fit);
    window.removeEventListener('keydown', this._onKey);
    clearTimeout(this._lostTimer);
    // the scene is kept: the card may be put back (dashboard edit mode, another view), or its scene taken back by
    // the card of the same dashboard when it is opened again (card-shell.js)
    if (this._engine) this._engine.stop();
  }

  firstUpdated() {
    this._fit();
    // a field of the panels holds a text of its own from the first key until its value is taken (Enter, leaving
    // it): meanwhile Ctrl+Z is the undo of the field, afterwards the one of the editor (_onKey)
    this.renderRoot.addEventListener('input', (e) => this._typed.add(e.target), true);
    this.renderRoot.addEventListener('change', (e) => this._typed.delete(e.target), true);
  }

  updated() {
    this._drawTip(); // (hidden under a panel that opened, back when it closed)
    const cv = this.renderRoot.querySelector('#section');
    if (cv && this._editors && this._editors.section) drawSection(cv, this._editors.section);
    // the points of what is being edited in the open section are dragged right away in the view
    if (this._editors) this._editors.setHandles(this._handlesOf());
    // the cars are drawn at their place while they are being parked, away or not (their section of the editor)
    pushVehicles(this);
    // the placed objects are taken with the pointer while their section is open
    pushObjects(this);
    // the cameras in the scene follow their label, their model and what they see
    pushCameraRigs(this);
    // what Frigate tracks: listened to while cameras of Frigate are placed (ui-frigate.js)
    ensureFrigate(this);
    ensureBle(this); // what the Bluetooth scanners hear of the equipment to find again (ui-ble.js)
    // the network of the home, while its filter is on (ui-network.js)
    pushNetwork(this);
    // the people at home, in the room they are in
    pushPeople(this);
    // the decorations of the feasts, and what the alarms and the panels change to them
    pushFestive(this);
    // the plants of the water are drawn at their best while the view is edited, whatever the season
    if (this._engine) this._engine.setPlantPreview(this._editing);
  }

  /**
   * The object being edited in the open section of the editor, as handles for the view (editors.js, setHandles):
   * its points are dragged without asking for the move tool. Null when the editor is closed or nothing is unfolded.
   */
  _handlesOf() {
    if (this._panel !== 'edit' || !this._editors || !this._engine || !this._engine.world) return null;
    switch (this._section) {
      case 'paths':
        return this._pathTools.handles();
      case 'leds':
        return this._ledTools.handles();
      case 'terraces':
        return this._terraceTools.handles();
      case 'fences':
        return this._fenceTools.handles();
      case 'beds':
        return this._bedTools.handles();
      case 'roofs':
        return this._roofTools.handles();
      case 'irrigation':
        return this._irrTools.handles();
      case 'pools':
        return poolHandles(this);
      case 'ground':
        return this._editors.opHandles();
      default:
        return null;
    }
  }

  /** Render only when the card is on screen and the browser tab is visible. Both conditions are tracked
   * separately: mixing them made a hidden tab look like an off-screen card, and the loop never restarted. */
  _updateRunning() {
    if (!this._engine) return;
    // (a dashboard or an address shown full screen by a link covers the view: nothing to draw under it)
    if (this._inView !== false && !document.hidden && !this._link) this._engine.start();
    else this._engine.stop();
  }

  _onKey(e) {
    if (e.key === 'Escape') {
      if (this._saveErr && this._saveErr.open) return this._saveErrOpen(false);
      if (this._editors && this._editors.tool.mode !== 'off') this._editors.cancelDraft();
      return;
    }
    // Ctrl+Z undoes the last change of the open editor, Ctrl+Y or Ctrl+Shift+Z does it again (Cmd on a Mac); in
    // a field being typed in, they stay the ones of the field
    const back = undoKey(e);
    if (back === null || !this._undoScope || typingIn(e, (el) => this.renderRoot.contains(el) && !this._typed.has(el))) return;
    e.preventDefault();
    this._step(back);
  }

  /** What undo works on: 'plan' in the plan builder, 'edits' in the editor, null when neither is open. */
  get _undoScope() {
    if (this._panel === 'builder' && this._builder) return 'plan';
    if (this._panel === 'edit' && this._editors && this._engine && this._engine.edits) return 'edits';
    return null;
  }

  /** Is there something to undo (`back`) or to do again in the open editor? */
  _canStep(back) {
    const scope = this._undoScope;
    if (!scope) return false;
    const H = scope === 'plan' ? this._planHistory : this._history;
    if (!back) return H.canRedo;
    // a shape being drawn gives its last point back first
    const ed = this._editors;
    const drawing = scope === 'edits' && ((ed.tool.mode !== 'off' && ed.tool.pts.length > 0) || !!(ed.clickTool && ed.clickTool.undo));
    return H.canUndo || drawing;
  }

  /**
   * Undo (`back`) the last change made in the open editor, or do again the one just undone. In the editor, a shape
   * being drawn loses its last point first; then the corrections are put back as they were, the view rebuilt and
   * the corrections saved. In the plan builder, the plan is put back.
   */
  _step(back) {
    const scope = this._undoScope;
    if (scope === 'plan') return this._stepPlan(back);
    if (scope !== 'edits') return;
    const ed = this._editors;
    if (back && ed.undoPoint()) return;
    const edits = this._engine.edits;
    // (what the tools changed without saying, an entry given its missing fields or a head not yet placed, is no
    // state of its own: it goes with the change being undone)
    const doc = back ? this._history.undo() : this._history.redo();
    if (!doc) return;
    const before = listSizes(edits);
    syncInto(edits, doc); // in place: the editors and their tools hold these very objects
    const lists = resizedLists(before, listSizes(edits));
    // an entry came back or went away: what was selected by its rank may be another one now
    ed.restored(lists);
    for (const tool of [
      this._fenceTools,
      this._gateTools,
      this._bedTools,
      this._roofTools,
      this._pathTools,
      this._terraceTools,
      this._ledTools,
    ])
      tool.restored(lists);
    this._irrTools.restored();
    this._engine.commit();
    this._edited(true, false);
    this.requestUpdate();
  }

  _stepPlan(back) {
    const H = this._planHistory;
    const doc = back ? H.undo() : H.redo();
    if (!doc) return;
    const b = (this._builder = normalizeBuilder(doc));
    // what was selected may be gone
    if (!b.levels.some((l) => l.id === this._bLevel)) this._bLevel = b.levels[0].id;
    if (!b.rooms.some((r) => r.id === this._bSel)) this._bSel = null;
    if (!b.openings.some((o) => o.id === this._bOpening)) this._bOpening = null;
    this._bPlace = null;
    this._bDrag = null;
    this._bBox = null;
    this._builderChanged(false, false);
  }

  /** The two arrows of an editor panel: undo and redo (the keys are for a keyboard, these for a touch screen). */
  _stepButtons() {
    const t = this._t;
    return html`<button class="x step" title=${`${t('undo')} (Ctrl+Z)`} ?disabled=${!this._canStep(true)} @click=${() => this._step(true)}>
        <ha-icon icon="mdi:undo"></ha-icon></button
      ><button class="x step" title=${`${t('redo')} (Ctrl+Y)`} ?disabled=${!this._canStep(false)} @click=${() => this._step(false)}>
        <ha-icon icon="mdi:redo"></ha-icon>
      </button>`;
  }

  /** Card height: fill the screen below the card's top (default), keep an aspect ratio, or a fixed height. */
  _fit() {
    const wrap = this.renderRoot && this.renderRoot.querySelector('.wrap');
    if (!wrap || !this._config) return;
    const hgt = this._config.height;
    if (hgt === 'aspect') {
      wrap.style.height = '';
      wrap.style.aspectRatio = '16 / 10';
      return;
    }
    wrap.style.aspectRatio = 'auto';
    if (typeof hgt === 'number') wrap.style.height = `${hgt}px`;
    else if (hgt && hgt !== 'fill')
      wrap.style.height = hgt; // any CSS length, e.g. "70vh"
    else {
      // top of the card in the viewport, at most half of the screen (the card may be scrolled into view later)
      const top = Math.min(Math.max(wrap.getBoundingClientRect().top, 0), window.innerHeight / 2);
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      wrap.style.height = `${Math.max(this._config.min_height, Math.floor(vh - top - 8))}px`;
    }
  }

  // ------------------------------------------------------------ data

  async _init() {
    this._api = new HouseViewApi(this._hass, this._config.home);
    this._api.onLocked = () => this._askUnlock(); // a write refused by the edit lock: ask the password, then retry
    this._api.lockedMessage = this._t('lock_refused');
    await this.updateComplete;
    if (this.released) return;
    this._fit();
    this._engine = new HouseEngine(this.renderRoot.querySelector('#view'), {
      movable: this._movable,
      gestures: this._config.touch_gestures,
      fpsCap: this._config.fps_cap,
      quality: this._config.quality,
      adaptive: this._config.adaptive_resolution,
      maxRatio: this._config.max_pixel_ratio,
      probe: !!this._config.show_fps,
      onRoomClick: (roomId) => this._roomClick(roomId),
      onZoneClick: (id) => openZone(this, id),
      onPoolCoverClick: (id) => this._poolCoverClick(id),
      onSolarClick: (hit) => openSolarPanel(this, hit),
      onApplianceClick: (hit) => openAppliance(this, hit),
      onVehicleClick: (hit) => openVehicle(this, hit),
      onObjectClick: (hit) => tapObject(this, hit),
      onEggClick: (i) => eggFound(this, i),
      objectTappable: (hit) => !!objectAction(this, hit.object),
      onPoolLampClick: (pool, lamp) => this._poolLampClick(pool, lamp),
      onPoolAeratorClick: (pool, aerator) => this._poolAeratorClick(pool, aerator),
      onOpeningClick: (key) => this._openingClick(key),
      onOpeningHold: (key) => this._openingHold(key),
      openingActive: (key) => this._openingActive(key),
      poolName: (kind) => this._t(`pool_${kind}`),
      onHover: (info, ev) => this._hover(info, ev),
    });
    this._engine.onFrame = () => {
      // (while the view is measured, the dearest overlays are told apart: what is left goes to `overlays`, _frame)
      const probe = this._probe;
      tickPerf(this);
      probe.mark('probe');
      this._placeAnchors();
      probe.mark('labels');
      placeZones(this);
      probe.mark('zones');
      placeVehicleChips(this);
      placeColdPins(this);
      placeFeatures(this);
    };
    this._engine.onContext = () => this._watchContext();
    this._syncVacs();
    this._updateRunning();
    this._watchCatalog();
    this._watchBuild();
    watchFestive(this);
    await Promise.all([this._loadCatalog(), this._reload()]);
    this._aquariums = await loadAquariums(this);
    this._aquariumsLoaded = true;
    this.requestUpdate();
  }

  /**
   * Trees, objects, pond fish, kinds of path, of terrace, of wall, of coping and of fence of the house catalog. The integration
   * downloads them and merges the entries saved with the catalog editor; the card only asks it (never the network)
   * and draws them. Without them (an older integration) the built-in kinds stay.
   */
  async _loadCatalog() {
    const h = this._hass;
    if (!h || !h.callWS || !this._engine) return;
    this._catalog = this._catalog || Object.fromEntries(CATALOG_SECTIONS.map((section) => [section, {}]));
    // each section on its own: one that cannot be read keeps what it had, and does not hide the other
    await Promise.all(
      Object.keys(this._catalog).map(async (section) => {
        try {
          const answer = await h.callWS({ type: 'house_view/catalog', section });
          this._catalog[section] = (answer && answer.data && answer.data.items) || {};
        } catch (err) {
          // an older integration does not know the command: nothing to report
          if (err && err.code === 'unknown_command') console.debug('house-view-card: no catalog in this integration');
          else console.warn(`house-view-card: the ${section} of the catalog could not be loaded`, err);
        }
      }),
    );
    // The world is built again with a catalog (the ground included): only when what was read differs from what is
    // drawn. The integration tells the state of every section each time the card subscribes, that is each time it
    // comes back on the page: nothing has changed then, and nothing is to be built.
    const sign = JSON.stringify([this._catalog, h.language]);
    if (sign === this._catalogSign || !this._engine) return;
    this._catalogSign = sign;
    try {
      this._engine.setCatalog(this._catalog, h.language);
    } catch (err) {
      console.warn('house-view-card: the catalog could not be drawn', err);
    }
    this.requestUpdate();
  }

  /** A new release, or an entry saved in the catalog editor: the view takes it at once. */
  _watchCatalog() {
    const h = this._hass;
    if (this._catalogUnsub || !h || !h.connection || !h.connection.subscribeMessage) return;
    this._catalogUnsub = CATALOG_SECTIONS.map((section) =>
      h.connection.subscribeMessage(() => this._catalogChanged(), { type: 'house_view/catalog/subscribe', section }).catch(() => null),
    );
  }

  /** A section of the catalog changed, or says where it stands: the sections come in a burst, read once for all. */
  _catalogChanged() {
    clearTimeout(this._catalogTimer);
    this._catalogTimer = setTimeout(() => this._loadCatalog(), CATALOG_WAIT_MS);
  }

  /**
   * The integration says which build of the card it holds, now and each time the bundle changes on the server
   * (a new release, a bundle built again): when it is not the one running, a button offers to reload the page, and
   * the page reloads by itself when nobody is using it with the option `auto_reload` (a wall display).
   */
  _watchBuild() {
    const h = this._hass;
    if (this._buildUnsub || !MY_BUILD || !h || !h.connection || !h.connection.subscribeMessage) return;
    // (an integration from before this command refuses it: nothing to compare with)
    this._buildUnsub = h.connection.subscribeMessage((ev) => this._serverBuild(ev && ev.build), { type: 'house_view/card/subscribe' });
    this._buildUnsub.catch(() => null);
    // somebody at work anywhere on the page keeps it from reloading under their fingers
    this._touched = () => {
      this._touchedAt = Date.now();
    };
    for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, this._touched, { capture: true, passive: true });
    this._touched();
  }

  _unwatchBuild() {
    clearInterval(this._reloadTimer);
    this._reloadTimer = null;
    if (this._buildUnsub) this._buildUnsub.then((unsub) => unsub && unsub()).catch(() => null);
    this._buildUnsub = null;
    if (this._touched)
      for (const type of ['pointerdown', 'keydown', 'wheel']) window.removeEventListener(type, this._touched, { capture: true });
    this._touched = null;
  }

  /** The build the integration holds: another one than this bundle, and the page is to be reloaded. */
  _serverBuild(build) {
    this._newBuild = isOtherBuild(MY_BUILD, build) ? build : null;
    clearInterval(this._reloadTimer);
    this._reloadTimer = this._newBuild && this._config.auto_reload ? setInterval(() => this._reloadWhenIdle(), 1000) : null;
    this.requestUpdate();
  }

  _reloadWhenIdle() {
    let tried = null;
    try {
      tried = sessionStorage.getItem(RELOAD_KEY);
    } catch {
      // no storage in this browser: the page reloads once per build all the same, the integration naming the new one
    }
    const busy = !!this._panel || !!this._dirty || !!this._saveErr || !!(this._fetch && this._fetch.state === 'running');
    const ask = { mine: MY_BUILD, theirs: this._newBuild, auto: this._config.auto_reload, tried, busy };
    const now = shouldReload({ ...ask, idleMs: Date.now() - (this._touchedAt || 0) });
    // (already reloaded for this build, and still the bundle of before: the button stays, the page is left alone)
    if (!now && tried !== this._newBuild) return;
    clearInterval(this._reloadTimer);
    this._reloadTimer = null;
    if (!now) return;
    try {
      sessionStorage.setItem(RELOAD_KEY, this._newBuild);
    } catch {
      // (see above)
    }
    this._reloadPage();
  }

  /** Load the page again: Home Assistant asks the loader of the card again, which names the new bundle. */
  _reloadPage() {
    window.location.reload();
  }

  _unwatchCatalog() {
    clearTimeout(this._catalogTimer);
    for (const pending of this._catalogUnsub || []) pending.then((unsub) => unsub && unsub());
    this._catalogUnsub = null;
  }

  async _reload() {
    try {
      this._status = 'loading';
      this._saveErr = null; // everything is read again: nothing pending any more
      const info = await this._api.info();
      if (!info) throw Object.assign(new Error('no_integration'), { code: 'no_integration' });
      this._info = info;
      this._setDemo(!!info.demo);
      // Only request what exists: a 404 would be logged by the browser even though the API client handles it.
      const scene = info.has_scene ? await this._api.getScene() : null;
      if (!scene) {
        this._status = 'empty';
        return;
      }
      this._info = info;
      const [terrain, edits, ortho] = await Promise.all([
        info.has_terrain ? this._api.getTerrain() : null,
        info.has_edits ? this._api.getEdits() : null,
        info.has_ortho ? this._api.getOrtho() : null,
      ]);
      if (this.released) return;
      this._data = { scene, terrain, ortho, edits: edits || emptyEdits() };
      this._api.stamps = stampsOf(info.updated); // what the scene is built from (see _checkFresh)
      this._apply();
      this._status = 'ready';
    } catch (e) {
      console.error('house-view-card', e);
      this._error = e.code === 'no_integration' ? this._t('no_integration') : e.message;
      this._status = 'error';
    }
  }

  _apply(keep = false) {
    this._engine.load(this._data, { keepLights: keep });
    this._data.edits = this._engine.edits; // the engine owns the normalized edits; the editors mutate them in place
    // documents read again, imported, or changed by the setup: nothing of before to go back to in the editor
    this._history.reset(this._data.edits);
    this._views = this._viewNames();
    this._focus = this._engine.focus;
    this._lastLive = '';
    if (!keep && this._config.view) {
      const i = this._viewByRef(this._config.view);
      if (i >= 0) {
        this._view = i;
        this._engine.goToView(i, true);
      }
    }
    this._pushTime(true);
    this._pushLive();
    this._pushIrrigation();
    this._pushOpenings();
    this._pushGates();
    this._pushPools();
    pushSolar(this);
    pushAppliances(this);
    pushVehicles(this);
    pushObjects(this);
    pushFestive(this);
    scheduleCameraTick(this);
    this._syncVacs();
    for (const v of this._vacs.values()) v.refresh();
    if (this._preview) this._applyPreview();
  }

  /**
   * Links of the doors and windows found on their own (cached: the registry and the areas seldom change, and
   * entities seldom come, leave or change kind — state-index.js).
   */
  _openingAuto() {
    const eng = this._engine;
    const hass = this._hass;
    const src = [hass.entities, this._areas, eng.world.sd, this._kinds.follow(hass.states)];
    if (!this._opAuto || this._opAuto.src.some((v, i) => v !== src[i])) {
      const auto = autoOpeningLinks(
        eng.world.sd.openings,
        hass.states,
        hass.entities,
        (room) => this._areas && this._areas[room],
        (id) => areaOfEntity(hass, id),
      );
      this._opAuto = { src, auto };
    }
    return this._opAuto.auto;
  }

  /**
   * Pools: the cleaning robot runs while its entity is on, the lamps light the water, the cover follows its entity,
   * the aerators bubble while theirs is on — and, in the editor, whatever is being previewed takes over (a lamp lit
   * on its own, a cover cycle, an aerator tried).
   */
  _pushPools() {
    const eng = this._engine;
    if (!eng || !eng.world || !this._data || !this._hass) return;
    const states = this._hass.states;
    const test = this._panel === 'edit' ? this._poolTest : null;
    const robots = {};
    const lights = {};
    const covers = {};
    const falls = {};
    const aerators = {};
    for (const p of this._data.edits.pools) {
      robots[p.id] = robotRunning(p.robot ? states[p.robot] : null);
      const mine = test && test.id === p.id ? test : null;
      const lamps = (p.lights || []).filter(Boolean);
      if (lamps.length)
        lights[p.id] = poolLight(lamps, (entity, lamp) =>
          mine && mine.lamps.has(lamp) ? { on: true, brightness: 1 } : entity ? entityLight(states[entity]) : null,
        );
      // what the camera of a linked pool_cover device sees: the covers with no entity of their own follow it
      const seen = p.detect ? detectCovers(p, detectedCover(states, detectEntitiesOf(this._hass, p.detect))) : {};
      const cover = p.cover && p.cover.entity ? coverClosed(p.cover, states[p.cover.entity], 'shutter') : seen.cover;
      if (mine && mine.cover !== null) covers[p.id] = { closed: mine.cover, moving: true };
      else if (cover) covers[p.id] = cover;
      // the sheet laid over the water (bubble or winter cover)
      const sheet = p.sheet && p.sheet.entity ? coverClosed(p.sheet, states[p.sheet.entity], p.sheet.kind) : seen.sheet;
      if (mine && mine.sheet) covers[p.id] = { ...covers[p.id], sheet: { closed: 1, kind: (p.sheet && p.sheet.kind) || 'bubble' } };
      else if (sheet) covers[p.id] = { ...covers[p.id], sheet };
      const pouring = fallsOf(p);
      if (pouring.length) falls[p.id] = Object.fromEntries(pouring.map((f) => [f.id, fallRunning(f, f.entity ? states[f.entity] : null)]));
      const air = aeratorsOf(p);
      if (air.length)
        aerators[p.id] = Object.fromEntries(
          air.map((a) => [a.id, (mine && mine.aerators.has(a.id)) || aeratorRunning(a, a.entity ? states[a.entity] : null)]),
        );
    }
    const sig = JSON.stringify([robots, lights, covers, falls, aerators]);
    if (sig === this._poolSig && eng.world === this._poolWorld) return;
    this._poolSig = sig;
    this._poolWorld = eng.world;
    eng.setPoolRobots(robots);
    eng.setPoolLights(lights, !!(test && test.lamps.size));
    eng.setPoolCovers(covers);
    eng.setPoolFalls(falls);
    eng.setPoolAerators(aerators);
  }

  /**
   * Previews of the pool editor, entities untouched: `lamp` lights one lamp on its own (whatever the hour),
   * `aerator` makes one bubble, `cover` runs a cycle — the cover closes over the water, then opens again and the
   * entity takes over — and `sheet` lays the bubble or winter sheet over the water until pressed again. The same
   * button pressed again stops the preview. `partId`: the lamp or the aerator.
   */
  _poolDemo(poolId, what, partId = null) {
    if (this._poolTest && this._poolTest.id !== poolId) this._poolDemoStop(true);
    const test = (this._poolTest = this._poolTest || {
      id: poolId,
      lamps: new Set(),
      aerators: new Set(),
      cover: null,
      sheet: false,
    });
    if (what === 'sheet') test.sheet = !test.sheet;
    else if (what === 'lamp' || what === 'aerator') {
      const set = what === 'lamp' ? test.lamps : test.aerators;
      if (!set.delete(partId)) set.add(partId);
    } else {
      clearInterval(this._poolTimer);
      this._poolTimer = null;
      if (test.cover !== null) test.cover = null;
      else {
        test.cover = 1;
        let closed = false;
        this._poolTimer = setInterval(() => {
          const at = this._engine ? this._engine.poolCoverAt(poolId) : null;
          if (at === null) return this._poolDemoStop();
          if (!closed && at > 0.99) {
            closed = true;
            test.cover = 0;
            this._pushPools();
          } else if (closed && at < 0.01) this._poolDemoStop();
        }, 250);
      }
    }
    if (!test.lamps.size && !test.aerators.size && test.cover === null && !test.sheet) this._poolTest = null;
    this._pushPools();
    this.requestUpdate();
  }

  /** End every preview of the pool editor: what the entities say comes back. */
  _poolDemoStop(quiet = false) {
    clearInterval(this._poolTimer);
    this._poolTimer = null;
    if (!this._poolTest) return;
    this._poolTest = null;
    if (quiet) return;
    this._pushPools();
    this.requestUpdate();
  }

  /**
   * A click on the sheet or the roller of a cover opens or closes it; a click on a lamp switches it. In the editor
   * the part clicked is opened instead (see _poolPick), so that it can be moved and set from the view.
   */
  _poolCoverClick(poolId) {
    if (!this._hass) return;
    if (this._editing) return this._poolPick(poolId, 'cover');
    if (this._vacMode) return this._roomClick(`${POOL_ROOM}${poolId}`);
    const pool = this._poolOf(poolId);
    const entity = pool && pool.cover && pool.cover.entity;
    if (entity) this._toggleEntity(entity);
  }

  _poolLampClick(poolId, lampId) {
    if (!this._hass) return;
    if (this._editing) return this._poolPick(poolId, `lamp:${lampId}`);
    if (this._vacMode) return this._roomClick(`${POOL_ROOM}${poolId}`);
    const pool = this._poolOf(poolId);
    const lamp = pool && (pool.lights || []).find((l) => l && l.id === lampId);
    if (lamp && lamp.entity) this._toggleEntity(lamp.entity);
  }

  /**
   * A click where an aerator bubbles switches it on or off; one that is only read (a contact, the power of its
   * plug) shows what it says, and one linked to nothing is water like the rest of the basin.
   */
  _poolAeratorClick(poolId, aeratorId) {
    if (!this._hass) return;
    if (this._editing) return this._poolPick(poolId, `aerator:${aeratorId}`);
    const pool = this._poolOf(poolId);
    const aerator = aeratorsOf(pool).find((a) => a.id === aeratorId);
    if (this._vacMode || !aerator || !aerator.entity) return this._roomClick(`${POOL_ROOM}${poolId}`);
    if (aeratorSwitched(aerator)) this._toggleEntity(aerator.entity);
    else this._moreInfo(aerator.entity);
  }

  _poolOf(id) {
    return (this._data && this._data.edits.pools ? this._data.edits.pools : []).find((p) => p.id === id) || null;
  }

  /** Switch an entity whatever its domain (a cover has a toggle of its own). */
  _toggleEntity(entity) {
    const domain = entity.split('.')[0];
    this._hass.callService(domain === 'cover' ? 'cover' : 'homeassistant', 'toggle', { entity_id: entity });
  }

  /**
   * A pool, one of its lamps, its cover or one of its aerators clicked in the editor: the pool editor opens on it
   * and the part is pointed out (`part` = 'cover', `lamp:<id>`, `aerator:<id>` or nothing for the water).
   */
  _poolPick(poolId, part = null) {
    if (this._panel !== 'edit' || this._section !== 'pools') return this._roomClick(`${POOL_ROOM}${poolId}`);
    if (this._poolSel !== poolId) this._poolDemoStop(true);
    this._poolSel = poolId;
    this._poolPart = part;
    this._poolSide = null;
    this.requestUpdate();
  }

  /** Links of a door or a window of the plan: the ones found on their own, then the ones set by hand. */
  _openingLinks(key) {
    const eng = this._engine;
    if (!eng || !eng.world || !this._data || !this._hass) return null;
    const manual = this._data.edits.openings;
    return openingLinks(this._openingAuto()[key], manual && manual[key]);
  }

  /** Does a tap on this door or window command anything? (the view then shows a pointing hand over it) */
  _openingActive(key) {
    if (this._editing || this._vacMode) return false;
    return !!openingTapEntity(this._openingLinks(key));
  }

  /**
   * A tap on a door or a window opens or closes its roller shutter, or the motor of the window or of the garage
   * door. With nothing to move, in the editor, or while the rooms to clean are being chosen, the tap is left to the
   * room behind it (which keeps zooming on it).
   */
  _openingClick(key) {
    if (!this._hass || this._editing || this._vacMode) return false;
    const entity = openingTapEntity(this._openingLinks(key));
    if (!entity) return false;
    this._toggleEntity(entity);
    return true;
  }

  /** The same press held: the dialog of that cover opens, or of the open/closed contact when nothing moves. */
  _openingHold(key) {
    if (!this._hass || this._editing || this._vacMode) return false;
    const entity = openingHoldEntity(this._openingLinks(key));
    if (!entity) return false;
    this._moreInfo(entity);
    return true;
  }

  /**
   * Windows the Window Airing integration says to close, by contact (airing.js): { contactId: { kind, source } }.
   * None when the option is off, and none of its own for a home without that integration.
   */
  _airingAlerts() {
    const hass = this._hass;
    if (this._config.show_airing === false) return {};
    const contacts = openingContacts(this._engine.world.sd.openings, this._openingAuto(), this._data.edits.openings);
    return airingAlerts(hass.states, contacts, (id) => areaOfEntity(hass, id));
  }

  /** Doors, windows and shutters follow their entities; a window in alert flashes, under its pictogram. */
  _pushOpenings() {
    const eng = this._engine;
    if (!eng || !eng.world || !this._data || !this._hass) return;
    const alerts = this._airingAlerts();
    const map = openingStates(eng.world.sd.openings, this._openingAuto(), this._data.edits.openings, this._hass.states, alerts);
    // the editor may hold one open to watch it move, whatever its entity says
    if (this._panel === 'edit') for (const key of this._opDemo) if (map[key]) map[key] = { ...map[key], open: 1 };
    const sig = JSON.stringify(map);
    if (sig === this._opSig && eng.world === this._opWorld) return;
    this._opSig = sig;
    this._opWorld = eng.world;
    eng.setOpenings(map);
    // the pictograms laid over the view (ui-general.js), drawn again only when the alerts change
    const list = [];
    for (const [key, s] of Object.entries(map)) {
      if (!s.alert) continue;
      const { contact } = this._openingLinks(key);
      list.push({ key, kind: s.alert, contact, source: alerts[contact].source });
    }
    const asig = JSON.stringify(list);
    if (asig !== this._winAlertSig) {
      this._winAlertSig = asig;
      this._winAlerts = list;
      this.requestUpdate();
    }
  }

  /** Gates of the fences follow their entity (cover or contact); the editor can show one open to try it. */
  _pushGates() {
    const eng = this._engine;
    if (!eng || !eng.world || !this._data || !this._hass) return;
    const demo = (this._gateTools && this._panel === 'edit' && this._gateTools.demo) || new Set();
    const map = {};
    for (const { key, g } of gatesOf(this._data.edits.gates, this._data.edits.fences, normalizeFence))
      map[key] = demo.has(key) ? 1 : gateOpenness(g.entity, this._hass.states);
    const sig = JSON.stringify(map);
    if (sig === this._gateSig && eng.world === this._gateWorld) return;
    this._gateSig = sig;
    this._gateWorld = eng.world;
    eng.setGates(map);
  }

  /** Valve states of the drip lines and sprinkler circuits (plus the "test" previews of the editor). */
  _pushIrrigation() {
    const eng = this._engine;
    if (!eng || !eng.world || !this._data) return;
    pushZones(this);
    this._pushGates();
    const irr = this._data.edits.irrigation;
    const it = this._irrTools;
    const now = Date.now();
    const test = it && this._panel === 'edit' ? it.demoSince(now) : null; // accelerated test of the editor
    const states = irrigationStates(irr, this._hass.states, test ? new Set(Object.keys(test)) : null, now, test || {});
    eng.setIrrigation(states, { soil: irr.soil, editing: this._panel === 'edit' && this._section === 'irrigation' });
  }

  /**
   * Accelerated watering test (valves stay closed): the given lines / circuits, or all of them, run for 30 s.
   * Calling it again for the same target stops the test.
   */
  /** Light a strip or a line of spots in the editor, whatever its entity says; it goes out on its own. */
  _ledTest(i) {
    const id = this._ledTools.toggleTest(i);
    clearTimeout(this._ledTimer);
    if (id) this._ledTimer = setTimeout(() => this._ledTest(i), LED_TEST_MS);
    if (this._engine) this._engine.setLedTest(id ? [id] : []);
    this.requestUpdate();
  }

  _irrDemo(ids = null) {
    const it = this._irrTools;
    const same = it.demo && (ids ? !it.demo.all && ids.every((id) => it.demo.ids.has(id)) : it.demo.all);
    this._irrDemoStop();
    if (same || !it.startDemo(ids)) return;
    this._irrTimer = setInterval(() => {
      if (it.demoSince(Date.now())) this._pushIrrigation();
      else this._irrDemoStop();
    }, 150);
    this._pushIrrigation();
    this.requestUpdate();
  }

  _irrDemoStop() {
    clearInterval(this._irrTimer);
    this._irrTimer = null;
    const it = this._irrTools;
    if (!it || !it.demo) return;
    it.demo = null;
    const eng = this._engine;
    if (eng && eng.world) eng.world.irrigation.reset(); // the ground wetted by the test dries at once
    this._pushIrrigation();
    this.requestUpdate();
  }

  /** Run an editor action; an error is shown in the panel instead of being lost in the console. */
  _try(fn) {
    const fail = (e) => {
      console.error('house-view-card', e);
      this._msg = `${this._t('error')}: ${e && e.message ? e.message : e}`;
      this.requestUpdate();
    };
    this._saidAt = Date.now();
    try {
      const r = fn();
      if (r && typeof r.catch === 'function') r.catch(fail);
    } catch (e) {
      fail(e);
    }
    this.requestUpdate();
  }

  /** Entity field: the Home Assistant picker when it is loaded, else a text field with suggestions. */
  /**
   * Entity picker of the editor: the entities of `area` (by default the area of the current room) grouped by device,
   * the whole house one tap away.
   */
  _entityInput(value, onPick, domains = null, area = undefined) {
    return html`<house-view-entity-picker
      .hass=${this._hass}
      .value=${value || ''}
      .area=${area === undefined ? this._currentArea() : area || ''}
      .domains=${domains}
      @value-changed=${(e) => {
        if ((e.detail.value || '') !== (value || '')) onPick(e.detail.value || '');
      }}
    ></house-view-entity-picker>`;
  }

  /** Icon picker of the editor: the icons are shown while one types. */
  _iconInput(value, onPick) {
    return html`<house-view-icon-picker
      .hass=${this._hass}
      .value=${value || ''}
      @value-changed=${(e) => onPick(e.detail.value || '')}
    ></house-view-icon-picker>`;
  }

  /** Home Assistant area of the current room: the room zoomed on, else the room of the entity chosen in the editor. */
  _currentArea() {
    const eng = this._engine;
    const room = (eng && eng.focus) || (this._entSel && (this._entities.find((x) => x.id === this._entSel) || {}).room);
    return (room && this._areas && this._areas[room]) || '';
  }

  /** One section of the editor; only one is unfolded at a time and only that one is rendered. */
  /**
   * A section of the editor: a button of the menu; the section open shows in its own window, beside the menu.
   * `icon`: its icon in the menu.
   */
  _sec(key, title, body, icon = SECTION_ICONS[key] || 'mdi:shape-outline') {
    const open = this._section === key;
    if (open) this._winSec = { key, title, body };
    return html`<button class=${`menu ${open ? 'on' : ''}`} @click=${() => this._onSection(key, !open)}>
      <ha-icon .icon=${icon}></ha-icon><span>${title}</span><span class="arrow">›</span>
    </button>`;
  }

  /**
   * Shows `content` in the item window (stacked over the window of the section) instead of in the section:
   * the editing of one item of a list. `close` closes it (the section unselects its item). Returns nothing.
   */
  _asWindow(title, content, close) {
    this._winItem = { title, content, close };
    return nothing;
  }

  /** Windows of the editor, stacked over the menu: the open section, then the item being edited over it. */
  _renderWindows() {
    if (this._panel !== 'edit') return nothing;
    const sec = this._winSec;
    const body = sec ? sec.body() : nothing; // evaluated first: it may open the item window
    // the points of what is being edited: dragged right away, and for a free line or outline one can be added on a
    // side or removed (a fence and a terrace have tools of their own for that)
    const handles = sec ? this._handlesOf() : null;
    const ptsMode = this._editors ? this._editors.pointsMode() : null;
    const drag = handles
      ? html`<div class="hint">✥ ${this._t('drag_hint')}</div>
          ${
            handles.insert
              ? html`<div class="row">
                    ${['add', 'del'].map(
                      (m) =>
                        html`<button class=${ptsMode === m ? 'on' : ''} @click=${() => this._editors.setPointsTool(m)}>
                          ${m === 'add' ? '＋' : '−'} ${this._t(`terrace_pt_${m}`)}
                        </button>`,
                    )}
                  </div>
                  ${ptsMode ? html`<div class="hint">${this._t(`pts_hint_${ptsMode}`)}</div>` : nothing}`
              : nothing
          }`
      : nothing;
    const item = this._winItem;
    // stacked over the menu: the back arrow returns to the window underneath
    const win = (cls, title, content, close) =>
      html`<div class=${`win ${cls}`} @pointerdown=${(e) => e.stopPropagation()}>
        <div class="head">
          <button class="wback" title=${this._t('back')} @click=${close}><ha-icon icon="mdi:arrow-left"></ha-icon></button><b>${title}</b>
          ${this._stepButtons()}
          <button class="x" title=${this._t('close_editor')} @click=${() => this._togglePanel('edit')}>✕</button>
        </div>
        <div class="body">${content}</div>
      </div>`;
    return html`${sec ? win('sec', sec.title, html`${drag}${body}`, () => this._onSection(sec.key, false)) : nothing}
    ${
      item
        ? win('item', item.title, item.content, () => {
            item.close();
            this.requestUpdate();
          })
        : nothing
    }`;
  }

  _onSection(key, open) {
    const next = open ? key : this._section === key ? null : this._section;
    if (next === this._section) return;
    if (this._editors && this._editors.active) this._editors.stop();
    if (next !== 'vacuum' && this._vac) this._vac.showMap(false); // the picture of the robot's map is a setting aid
    this._section = next;
    pushSolarEdit(this); // a field of panels is dragged on its roof while its section is open
    if (next === 'ground' && this._editors) this._editors.setTool('select', false); // the world is already up to date
    if (next !== 'openings' && this._engine) this._engine.setOpeningTarget(null);
    this._pushIrrigation();
    // the aquariums read again: views or sizes changed in ha-reef-card meanwhile
    if (next === 'zones')
      loadAquariums(this).then((list) => {
        this._aquariums = list;
        this.requestUpdate();
      });
  }

  // ------------------------------------------------------------ live

  _pushTime(force = false) {
    if (!this._engine || !this._engine.world || !this._hass) return;
    if (this._preview || this._year) return; // forced season / weather / hour, or a year being played
    if (this._simMode) {
      if (force) this._pushSim();
      return;
    }
    const lon = (this._info && Number.isFinite(this._info.longitude) ? this._info.longitude : this._hass.config.longitude) ?? 0;
    // going back in time: the sun of then
    const when = this._replay && this._replay.timeline ? new Date(this._replay.t) : new Date();
    this._engine.setLive({ ...solarClock(when, lon), latitude: this._climate.lat });
    pushFrost(this);
  }

  _pushSim() {
    const s = this._sim;
    // going back in time in the demo: the sun of the hour played again (its day ends at the hour of the demo)
    const r = this._replay;
    const hour = r && r.timeline && Number.isFinite(r.simHour) ? (((r.simHour - (r.end - r.t) / 3600000) % 24) + 24) % 24 : s.hour;
    const live = { hour, doy: this._year ? this._year.doy : s.doy, latitude: this._climate.lat };
    if (s.weather) live.weather = s.weather;
    for (const k of ['cloud', 'precip', 'wind', 'windBearing', 'temp', 'snowCover', 'ice']) if (s[k] !== undefined) live[k] = s[k];
    this._engine.setLive(live);
  }

  _pushLive() {
    const eng = this._engine;
    if (!eng || !eng.world || !this._hass) return;
    const h = this._hass;
    const cfg = this._config;
    const areas = mapRoomsToAreas(eng.rooms, h.areas, this._data.edits.room_areas || {});
    const placed = new Set([
      ...(this._data.edits.entities || [])
        .filter((e) => e.at && e.entity && e.entity.startsWith('light.') && e.kind !== 'off')
        .map((e) => e.entity),
      // the strips and the lines of spots are lit by their own entity too, a light or a switch (leds.js)
      ...(this._data.edits.leds || []).filter((l) => l && l.entity && !l.hidden).map((l) => l.entity),
    ]);
    const lights = roomLights(h, areas, cfg.light_entities || null, placed);
    const entLights = Object.fromEntries([...placed].map((id) => [id, entityLight(h.states[id])]));
    const metrics = roomMetrics(h, areas, (id) => areaOfEntity(h, id));
    // the weather service decides (rain, snow, storm, fog, clouds); a local rain sensor, when given, corrects the rain,
    // and wind sensors the wind (speed: slant of what falls; bearing: the way it leans)
    const st = (id) => (id ? h.states[id] : null);
    const weather = this._simMode
      ? {}
      : {
          ...applyRain(weatherLive(st(cfg.weather_entity), h.language), cfg.rain_entity ? rainSensor(st(cfg.rain_entity)) : null),
          ...windSensors(st(cfg.wind_speed_entity), st(cfg.wind_bearing_entity), h.language),
          // a thermometer in the garden tells the temperature there better than the weather service does
          ...tempSensor(st(cfg.temperature_entity)),
        };
    // a window left open in the rain is a critical alarm (critical.js)
    const wet = this._simMode ? this._sim.weather : weather.weather;
    this._raining = wet === 'rain' || wet === 'storm';
    pushFrost(this); // the ice on the basins: from the temperatures of the last days, not from the one of the moment
    const sig = JSON.stringify([lights, entLights, weather, metrics]);
    if (sig === this._lastLive) return; // nothing relevant changed: skip the rebuild of the light volumes
    this._lastLive = sig;
    this._areas = areas;
    eng.setRoomLights(lights);
    eng.setEntityLights(entLights);
    eng.setRoomMetrics(metrics);
    if (!this._simMode && !this._preview && Object.keys(weather).length) eng.setLive(weather);
    this._vacuumSync();
  }

  _roomClick(roomId) {
    if (!this._hass) return;
    if (this._vacMode) return roomId.startsWith(POOL_ROOM) ? undefined : this._vacToggleRoom(roomId); // no cleaning in the water
    // in the editor a tap on a room opens the editing of its layer of entities (zoom), whatever the tap action
    const act = this._editing ? 'zoom' : this._config.tap_action;
    if (this._editing && this._engine.focus === roomId) return;
    if (act === 'zoom' && this._engine.focus !== roomId) return this._focusRoom(roomId);
    // toggle_lights, or a second tap on the room already zoomed on
    if (act === 'none') return;
    this._toggleRoomLights(roomId);
  }

  _toggleRoomLights(roomId) {
    const area = this._areas && this._areas[roomId];
    if (!area) return;
    const ids = Object.keys(this._hass.states).filter((id) => id.startsWith('light.') && areaOfEntity(this._hass, id) === area);
    if (ids.length) this._hass.callService('light', 'toggle', { entity_id: ids });
  }

  /** Zoom on a room, as a tap on it in the view does. */
  _focusRoom(roomId) {
    if (this._engine.focus === roomId) return;
    this._engine.focusRoom(roomId);
    this._focus = roomId;
    this._setTip(null);
  }

  /** A person found by a tap on its name over its figure. */
  _findPerson(id) {
    findPerson(this, id);
  }

  /** Lead the view to a room from outside the plan (an alarm, a search, a voice command): zoomed on it, whatever the tap action. */
  _goToRoom(roomId) {
    const eng = this._engine;
    if (!eng || !eng.world || !roomId) return;
    if (this._vacMode) this._toggleVacMode();
    this._focusRoom(roomId);
    this._rev++;
  }

  _saveRoomView(roomId = this._focus) {
    this._engine.saveRoomView(roomId);
    this._msg = this._t('view_saved');
    this._edited(true);
  }

  _deleteRoomView(roomId = this._focus) {
    this._engine.deleteRoomView(roomId);
    this._edited(true);
  }

  /**
   * Names shown for the views, in order: the one its owner gave each, and failing that the name the plan gives it in
   * the language of the interface.
   */
  _viewNames() {
    const levels = this._engine.world ? this._engine.world.sd.levels : [];
    return this._engine.views.map((v, i) => viewLabel(v, this._t, levels, i));
  }

  /**
   * The view an option of the card asks for: its id, failing that the name it goes by now, failing that the name it
   * went by before the views had ids — so that a card set up back then still opens on the right view.
   */
  _viewByRef(ref) {
    const views = this._engine.views;
    const levels = this._engine.world ? this._engine.world.sd.levels : [];
    let i = views.findIndex((v) => v.id === ref);
    if (i < 0) i = this._views.indexOf(ref);
    if (i < 0) i = views.findIndex((v) => legacyViewName(v, levels) === ref);
    return i;
  }

  _setViewLabel(i, label) {
    this._engine.setViewLabel(i, label);
    this._viewEdit = null;
    this._edited(true);
  }

  /** What is on screen becomes the default placement of a general view (its name stays). */
  _setView(i) {
    this._engine.setView(i);
    this._msg = this._t('view_saved');
    this._edited(true);
  }

  _restoreView(i) {
    if (!this._engine.restoreView(i)) return;
    this._edited(true);
    this._goView(i); // shown right away, so that what was put back can be seen
  }

  _unfocus() {
    this._engine.unfocus();
    this._focus = null;
  }

  // ------------------------------------------------------------ forced preview (season / weather / hour)

  _setPreview(kind, key) {
    const cur = { ...(this._preview || {}) };
    if (cur[kind] === key) delete cur[kind];
    else cur[kind] = key;
    if (this._simMode) {
      // simulation mode: the preview simply moves the sliders
      const patch = {};
      if (kind === 'season') patch.doy = seasonDay(key, this._climate);
      if (kind === 'hour') patch.hour = PREVIEW.hour[key];
      if (kind === 'feast') Object.assign(patch, feastPreview(this, key));
      if (kind === 'weather')
        Object.assign(patch, {
          weather: key,
          cloud: undefined,
          precip: undefined,
          wind: undefined,
          temp: undefined,
          snowCover: key === 'snow' ? 0.9 : 0,
        });
      this._setSim(patch);
      return;
    }
    if (!this._preview) {
      const env = this._engine.env;
      this._beforePreview = { ...env.state, snowCover: env.snowCover, ice: env.ice };
    }
    this._preview = Object.keys(cur).length ? cur : null;
    clearTimeout(this._previewTimer);
    if (!this._preview) return this._endPreview();
    this._previewTimer = setTimeout(() => this._endPreview(), PREVIEW_MS);
    this._applyPreview();
  }

  /**
   * Day simulation of the preview: a date, and an hour that can be scrubbed or played over the 24 hours, to see
   * the house as it will be at that moment of that day. In simulation mode the sliders of the simulator are moved
   * instead, as the chips above already do — there is only one set of values there.
   */
  _setPreviewDay(patch) {
    if (this._simMode) return this._setSim('at' in patch ? { hour: patch.at } : patch);
    if (!this._preview) {
      const env = this._engine.env;
      this._beforePreview = { ...env.state, snowCover: env.snowCover, ice: env.ice };
    }
    this._preview = { ...(this._preview || {}), ...patch };
    clearTimeout(this._previewTimer);
    // the preview is plainly in use while the day runs: it starts timing out again once the run is stopped
    this._previewTimer = setTimeout(() => this._endPreview(), PREVIEW_MS);
    this._applyPreview();
    this.requestUpdate();
  }

  /** Hour the day run goes on from: the one being previewed, or the hour it is now. */
  get _previewHour() {
    if (this._simMode) return this._sim.hour;
    const p = this._preview || {};
    if (p.at != null) return p.at;
    if (p.hour) return PREVIEW.hour[p.hour];
    if (p.feast) return feastPreview(this, p.feast).hour;
    const env = this._engine && this._engine.env;
    return (env && env.state.hour) || 0;
  }

  /** Day of the calendar being previewed: the date chosen, the season of a chip, or the day it is now. */
  get _previewDoy() {
    if (this._simMode) return this._sim.doy;
    const p = this._preview || {};
    if (p.doy != null) return p.doy;
    if (p.feast) return feastPreview(this, p.feast).doy;
    if (p.season) return seasonDay(p.season, this._climate);
    const env = this._engine && this._engine.env;
    return (env && env.state.doy) || 1;
  }

  get _dayPlaying() {
    return this._simMode ? this._sim.play : !!this._dayTimer;
  }

  _togglePreviewDay(on) {
    if (this._simMode) return this._togglePlay(on);
    clearInterval(this._dayTimer);
    this._dayTimer = on ? setInterval(() => this._setPreviewDay({ at: (this._previewHour + DAY_STEP) % 24 }), 200) : null;
    this.requestUpdate();
  }

  _applyPreview() {
    const p = this._preview;
    const b = this._beforePreview || {};
    const live = { doy: b.doy, hour: b.hour, weather: b.weather };
    if (p.season) live.doy = seasonDay(p.season, this._climate);
    if (p.feast) {
      // the day of the feast, at the hour it is best seen; a cold one at Christmas (the snowman comes with the frost)
      Object.assign(live, feastPreview(this, p.feast));
      if (p.feast === 'christmas' && !p.weather) live.temp = -2;
    }
    if (this._year) live.doy = this._year.doy;
    if (p.doy != null) live.doy = p.doy; // a date chosen outright wins over the season of a chip
    if (p.hour) live.hour = PREVIEW.hour[p.hour];
    if (p.at != null) live.hour = p.at;
    if (p.weather) live.weather = p.weather;
    live.snowCover = p.weather === 'snow' ? 0.9 : p.season === 'winter' && b.snowCover > 0.3 ? b.snowCover : 0;
    live.ice = this._iceOn(live.doy, b.doy, b.ice);
    this._engine.setLive(live);
  }

  /**
   * The ice shown on the basins on another day than today's (a forced season, a year being played): the one of
   * these days as long as the day shown is today's or a winter one, none in the other seasons — a pond frozen
   * this week is not shown frozen under the water lilies of July.
   */
  _iceOn(doy, today, ice) {
    return doy === today || seasonKey(doy, this._climate) === 'winter' ? (ice ?? 0) : 0;
  }

  _endPreview() {
    clearTimeout(this._previewTimer);
    clearInterval(this._dayTimer);
    this._dayTimer = null;
    this._preview = null;
    const b = this._beforePreview;
    this._beforePreview = null;
    if (b && this._engine && this._engine.world) {
      const { snowCover, ice, ...state } = b;
      this._engine.env.setState(state);
      this._engine.setLive({ snowCover, ice });
    }
    this._lastLive = '';
    this._pushTime();
    this._pushLive();
  }

  // ------------------------------------------------------------ vacuum (generic: vacuum.clean_area on HA areas)

  /**
   * Robots shown: the one of the options (vacuum_entity) and those set up in the editor; without options, every
   * vacuum of Home Assistant. A robot set up as hidden is left out.
   */
  get _vacuumIds() {
    const h = this._hass;
    if (!h) return [];
    const set = (this._data && this._data.edits.vacuums) || [];
    const listed = set.map((v) => v.entity).filter(Boolean);
    const conf = this._demo ? null : this._config.vacuum_entity;
    const ids = conf ? [conf, ...listed] : [...listed, ...idsOf(h.states, 'vacuum')];
    const hidden = new Set(set.filter((v) => v.hidden).map((v) => v.entity));
    return [...new Set(ids)].filter((id) => h.states[id] && !hidden.has(id));
  }

  /** Robot chosen (toolbar, settings): the last one picked, else the first one. */
  get _vacuum() {
    const ids = this._vacuumIds;
    return ids.includes(this._vacCur) ? this._vacCur : ids[0] || null;
  }

  /** Controller of the robot chosen. */
  get _vac() {
    return (this._vacs && this._vacs.get(this._vacuum)) || null;
  }

  /**
   * Settings of a robot (edits.vacuums), null when none yet; `create`: made (and kept) when missing. The settings
   * of the single robot of the first versions (no entity) go to the robot of the options, else the first robot.
   */
  _vacCfg(entity, create = false) {
    if (!this._data || !entity) return null;
    const list = this._data.edits.vacuums;
    let v = list.find((x) => x.entity === entity);
    if (!v) {
      const heir = this._config.vacuum_entity || this._vacuumIds[0];
      const old = entity === heir && list.find((x) => !x.entity);
      if (old) {
        old.entity = entity;
        v = old;
      }
    }
    if (!v && create) {
      v = { entity };
      list.push(v);
    }
    return v || null;
  }

  /** One controller per robot shown: new robots get one, robots gone lose theirs (and their robot on the plan). */
  _syncVacs() {
    this._vacs = this._vacs || new Map();
    const ids = this._vacuumIds;
    for (const [id, v] of this._vacs) {
      if (ids.includes(id)) continue;
      v.pause();
      if (this._engine) this._engine.dropRobotSlot(id);
      this._vacs.delete(id);
    }
    for (const id of ids) if (!this._vacs.has(id)) this._vacs.set(id, new VacuumController(this, id));
    for (const v of this._vacs.values()) v.sync();
  }

  _vacuumSync() {
    if (!this._engine) return;
    this._engine.setHighlight(this._vacMode ? this._vacSel : null);
  }

  /**
   * Show the robot's floor from above (roof and upper floors hidden) while at least one reason holds ('pick' = rooms
   * being chosen, 'demo', 'run' = cleaning with the vacuum_show_floor option); the previous view comes back after.
   */
  _robotFloor(reason, on) {
    const eng = this._engine;
    if (!eng || !eng.world) return;
    this._floorWhy = this._floorWhy || new Set();
    if (on) this._floorWhy.add(reason);
    else this._floorWhy.delete(reason);
    const dock = (this._vacCfg(this._vacuum) || {}).dock;
    const lv = dock && eng.world.levelsById[dock.level];
    if (this._floorWhy.size && lv) {
      // (what the view showed before, kept once: moving to the view of the robot calls this again)
      if (!this._vacVis) this._vacVis = { roof: eng.visibility.roof, levels: { ...eng.visibility.levels } };
      for (const l of eng.world.sd.levels) eng.setLevel(l.id, l.elevation <= lv.elevation + 0.01);
      eng.setRoof(false);
    } else if (!this._floorWhy.size && this._vacVis) {
      for (const [id, v] of Object.entries(this._vacVis.levels)) eng.setLevel(id, v);
      eng.setRoof(this._vacVis.roof);
      this._vacVis = null;
    }
    this._rev++;
  }

  _toggleVacMode() {
    this._vacMode = !this._vacMode;
    // the rooms are chosen on the robot's floor (and from the view its owner chose); on the way back the view comes
    // first, so that the levels and the roof are left exactly as they stood
    if (this._vacMode) {
      this._robotFloor('pick', true);
      this._vacPickView();
    } else {
      this._vacPickView();
      this._robotFloor('pick', false);
    }
    this._vacSel = new Set();
    this._vacMsg = '';
    this._setTip(null);
    this._vacuumSync();
  }

  /**
   * The view its owner set this robot to pick its rooms from (from above, usually): the map goes there while they
   * are being chosen, and back where it stood — a room it was zoomed on included — once that is over.
   */
  _vacPickView() {
    if (this._vacMode) {
      const want = (this._vacCfg(this._vacuum) || {}).view;
      const i = want ? this._viewByRef(want) : -1;
      if (i < 0) return;
      this._vacBack = { view: this._view || 0, focus: this._focus };
      this._goView(i);
      this._robotFloor('pick', true); // the view shows every level: the robot's floor has the last word
      return;
    }
    const back = this._vacBack;
    this._vacBack = null;
    if (!back) return;
    if (back.focus) this._focusRoom(back.focus);
    else this._goView(Math.min(back.view, this._views.length - 1));
  }

  _vacToggleRoom(roomId) {
    if (!this._areas || !this._areas[roomId]) {
      this._vacMsg = this._t('vac_no_area');
      this.requestUpdate();
      return;
    }
    const sel = new Set(this._vacSel);
    if (sel.has(roomId)) sel.delete(roomId);
    else sel.add(roomId);
    this._vacSel = sel;
    this._vacMsg = '';
    this._vacuumSync();
  }

  async _vacCall(service, data = {}) {
    try {
      await this._hass.callService('vacuum', service, data, { entity_id: this._vacuum });
      this._vacMsg = '';
      return true;
    } catch (e) {
      this._vacMsg = e.message || String(e);
      this.requestUpdate();
      return false;
    }
  }

  async _vacClean() {
    const areas = [...new Set([...this._vacSel].map((r) => this._areas[r]).filter(Boolean))];
    if (!areas.length) return;
    // rooms asked for: shown as "to come" during the run of this robot
    this._vacPlan = { entity: this._vacuum, rooms: [...this._vacSel].filter((r) => this._areas[r]) };
    if (await this._vacCall('clean_area', { cleaning_area_id: areas })) this._toggleVacMode();
    else this._vacPlan = null;
  }

  // ------------------------------------------------------------ entities placed on the plan (HTML labels)

  get _entities() {
    return (this._data && this._data.edits.entities) || [];
  }

  /**
   * Layers of the placed entities: zoomed on a room, only the entities of that room show (those placed while zoomed
   * on it); in the other views, every entity but those of the rooms — except a room entity its owner asked to see
   * in the general view too (`inGeneral`), which shows there like a general one. An entity shown on the screen
   * (hud.js) follows the same layers; it stands on no level and under no roof.
   */
  _entityVisible(s) {
    const eng = this._engine;
    const hud = isHud(s);
    if (hud ? !hudAt(s) : !s.at) return false;
    if (eng.focus) return s.scope === 'room' && entityRoom(s) === eng.focus;
    if (s.scope === 'room' && !s.inGeneral) return false;
    if (hud) return true;
    // stuck on the roof: seen while the roof is shown, hidden with it in a cut-away view
    if (s.mount === 'roof') return eng.visibility.roof !== false;
    if (s.scope === 'level') return eng.visibility.levels[s.level] !== false && eng.topVisibleLevel === s.level && !eng.visibility.roof;
    return !s.level || eng.visibility.levels[s.level] !== false;
  }

  /**
   * 3D anchor of a label: on the floor (default), on a wall or on the roof (slightly off the surface it is stuck
   * to, so that it is drawn over it), or free at a height.
   */
  _anchorOf(s) {
    if (s.mount === 'roof' && s.surf)
      return {
        pos: [s.surf.p[0] + s.surf.n[0] * 0.08, s.surf.p[1] + s.surf.n[1] * 0.08, s.surf.p[2] + s.surf.n[2] * 0.08],
        normal: null,
      };
    if (s.mount === 'wall' && s.wall)
      return { pos: [s.wall.p[0] + s.wall.n[0] * 0.06, s.wall.p[1], s.wall.p[2] + s.wall.n[1] * 0.06], normal: s.wall.n };
    if (s.mount === 'free') return { pos: [s.at[0], (s.base ?? 0) + (s.y ?? 1), s.at[1]], normal: null };
    return { pos: [s.at[0], (s.base ?? 0) + 0.05, s.at[1]], normal: null };
  }

  _placeAnchors() {
    const root = this.renderRoot;
    const eng = this._engine;
    if (!root || !eng || !eng.world) return;
    for (const el of root.querySelectorAll('.rtag')) {
      let p = null;
      if (el.dataset.k === 'robot') {
        const slot = eng.robotSlot(el.dataset.robot);
        const rp = slot.robotPos;
        if (rp && slot._robot.g.visible) p = eng.project(rp.x, rp.y + 0.5, rp.z);
      } else {
        const g = this._tags && this._tags[+el.dataset.k];
        // under a visible roof the label is hidden like the room itself; in a cut-away view it always shows
        // (what sits on the roof goes the other way: it is written only while the roof is drawn)
        if (g && (!g.roof || eng.visibility.roof) && eng.visibility.levels[g.level] !== false)
          p = eng.visibility.roof ? eng.anchorScreen(`tag:${g.id}`, g.pos, null, g.level) : eng.project(...g.pos);
        // a label of a grid is dropped when its square is too small on the screen to hold a figure
        if (p && g.span) {
          const next = eng.project(...g.span);
          if (next && Math.hypot(next[0] - p[0], next[1] - p[1]) < TAG_ROOM) p = null;
        }
      }
      el.style.display = p ? '' : 'none';
      if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -50%)`;
    }
    const list = this._entities;
    const editing = this._editing && (this._section === 'entities' || this._section === 'cameras');
    for (const el of root.querySelectorAll('.anchor')) {
      const s = list.find((x) => x.id === el.dataset.id);
      if (isHud(s)) {
        // on the screen: its place is in its style (hud.js), only its layer shows it or not
        el.style.display = this._entityVisible(s) ? '' : 'none';
        continue;
      }
      let p = null;
      let hidden = false;
      if (s && this._entityVisible(s)) {
        const a = this._anchorOf(s);
        // the label being dragged stays visible even behind a wall; an entity seen "from afar" shows over the roof
        p = this._drag === s.id || overRoof(s) ? eng.project(...a.pos) : eng.anchorScreen(s.id, a.pos, a.normal, s.level);
        // in the editor every label shows (dimmed when the house hides it): any place can be chosen and dragged
        if (!p && editing) {
          p = eng.project(...a.pos);
          hidden = !!p;
        }
      }
      if (!p) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = '';
      el.classList.toggle('behind', hidden);
      el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -50%)`;
    }
  }

  _moreInfo(entityId) {
    if (this._demo && this._demo.has(entityId)) {
      // no dialog for a simulated entity: what can be switched is switched
      if (this._demo.call('homeassistant', 'toggle', { entity_id: entityId })) this._demoChanged();
      return;
    }
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  _stateText(st) {
    if (!st) return '—';
    if (this._hass.formatEntityState) return this._hass.formatEntityState(st);
    const u = st.attributes && st.attributes.unit_of_measurement;
    return u ? `${st.state} ${u}` : st.state;
  }

  get _editing() {
    return this._panel === 'edit' && !!this._editors;
  }

  /** Labels of the vacuum run: completion of the room being cleaned, tick on the rooms just finished, alarm on the robot. */
  _renderTags() {
    if (this._status !== 'ready' || !this._vacs) return nothing;
    const ctls = [...this._vacs.values()].filter((v) => v.tracker);
    const tags = [...ctls.flatMap((v) => v.tags()), ...applianceTags(this), ...vehicleTags(this), ...solarTags(this)];
    this._tags = tags;
    const errs = ctls.filter((v) => v.error);
    if (!tags.length && !errs.length) return nothing;
    return html`<div class="anchors">
      ${tags.map((g, i) => html`<div class=${`rtag ${g.kind}`} data-k=${i}>${g.text}</div>`)}
      ${errs.map((v) => html`<div class="rtag warn" data-k="robot" data-robot=${v.entity}><ha-icon icon="mdi:alert"></ha-icon></div>`)}
    </div>`;
  }

  _anchorDown(ev, s) {
    if (!this._editing) return; // normal mode: the click does the tap action
    this._section = 'entities';
    ev.stopPropagation();
    ev.preventDefault();
    this._entSel = s.id;
    this._drag = s.id;
    this._dragMoved = false;
    this._engine.controls.enabled = false;
    // (a label of the screen is dragged by the point it is held by)
    const held = ev.currentTarget.getBoundingClientRect();
    this._dragGrab = [ev.clientX - held.left, ev.clientY - held.top];
    ev.currentTarget.setPointerCapture(ev.pointerId);
    this.requestUpdate();
  }

  _anchorMove(ev, s) {
    if (this._drag !== s.id) return;
    this._dragMoved = true;
    if (isHud(s)) {
      // on the screen: it follows the pointer in the view, not on the plan
      const el = ev.currentTarget;
      const box = el.parentElement.getBoundingClientRect();
      const pos = hudDrag(
        [ev.clientX - box.left, ev.clientY - box.top],
        this._dragGrab,
        [el.offsetWidth, el.offsetHeight],
        [box.width, box.height],
      );
      this._editors.dragHud(s.id, pos);
      Object.assign(el.style, hudCss(pos));
      return;
    }
    this._editors.dragEntity(s.id, ev);
  }

  _anchorUp(ev, s) {
    if (this._drag !== s.id) return;
    this._drag = null;
    this._engine._updateControls();
    if (this._dragMoved) this._editors.endDrag(s.id);
  }

  _anchorClick(s) {
    if (this._editing || s.tap === 'none') return;
    // a pastille without an entity is a link: it has nothing else to open
    if (!s.entity || s.tap === 'link') {
      openLinkTarget(this, { ...s, name: s.label || '' });
      return;
    }
    if (s.tap === 'toggle') this._hass.callService('homeassistant', 'toggle', { entity_id: s.entity });
    else this._moreInfo(s.entity);
  }

  _renderAnchors() {
    const show = this._config.show_entities ?? this._config.show_sensors ?? true;
    if (!show || this._status !== 'ready' || !this._data) return nothing;
    // (placed on the plan, or on the screen: hud.js)
    const hudOf = (s) => (isHud(s) && !isCamera(s) && !isRadar(s) ? hudAt(s) : null);
    const list = this._entities.filter((s) => (s.at || hudOf(s)) && (s.entity || s.link || isCamera(s) || isRadar(s)));
    if (!list.length) return nothing;
    return html`<div class="anchors">
      ${list.map((s) => {
        if (isCamera(s)) return renderCameraAnchor(this, s); // an eye and what it has seen (ui-cameras.js)
        if (isRadar(s)) return renderRadarAnchor(this, s); // a radar: its icon, its targets are points (ui-radar.js)
        const link = !s.entity;
        const st = this._hass.states[s.entity];
        const label = s.label || (st && st.attributes.friendly_name) || s.entity;
        const hud = hudOf(s);
        const style = [s.color ? `--c:${s.color}` : '', hud ? hudStyle(hud) : ''].filter(Boolean).join(';');
        const on = st && ['on', 'open', 'unlocked', 'playing', 'home', 'heat', 'cool'].includes(st.state);
        const sel = this._editing && this._entSel === s.id;
        // a link has no state: its label alone, and the icon alone when it carries none
        const text = link ? s.display !== 'icon' && !!s.label : s.display !== 'icon';
        return html`<div
          class=${`anchor ${text ? 'badge' : 'icon'} ${on ? 'active' : ''} ${sel ? 'sel' : ''} ${this._editing ? 'edit' : ''} ${hud ? 'hud' : ''}`}
          data-id=${s.id}
          style=${style}
          title=${link ? label : `${label} : ${this._stateText(st)}`}
          @pointerdown=${(e) => this._anchorDown(e, s)}
          @pointermove=${(e) => this._anchorMove(e, s)}
          @pointerup=${(e) => this._anchorUp(e, s)}
          @click=${() => this._anchorClick(s)}
        >
          ${
            link
              ? html`<ha-icon icon=${linkIcon(s)}></ha-icon>`
              : html`<ha-state-icon .hass=${this._hass} .stateObj=${st} .icon=${s.icon || undefined}></ha-state-icon>`
          }
          ${
            !text
              ? nothing
              : link
                ? html`<span class="v">${s.label}</span>`
                : html`<span class="v">${s.label ? html`<small>${s.label}</small> ` : nothing}${this._stateText(st)}</span>`
          }
        </div>`;
      })}
    </div>`;
  }

  /** HA pickers (entity with search, icon with previews) are lazy-loaded by the frontend: load them through a card editor. */
  async _loadPickers() {
    if (customElements.get('ha-icon-picker') && customElements.get('ha-entity-picker')) return;
    try {
      const helpers = await window.loadCardHelpers();
      for (const type of ['entities', 'button']) {
        const c = await helpers.createCardElement({ type, entities: [], entity: 'sun.sun' });
        if (c && c.constructor.getConfigElement) await c.constructor.getConfigElement();
      }
    } catch (e) {
      // outside of HA (test page) or very old frontend: plain inputs are used
    }
    this.requestUpdate();
  }

  _hover(info, ev) {
    if (!info || this._vacMode) return this._setTip(null);
    const rect = this.renderRoot.querySelector('.wrap').getBoundingClientRect();
    const on = info.lights.filter((l) => l.on).length;
    this._setTip({
      x: ev.clientX - rect.left + 14,
      y: ev.clientY - rect.top + 14,
      name: info.room.name,
      lights: info.lights.length ? `${on}/${info.lights.length}` : null,
      temp: roomMeasures(this._engine.metrics, info.room.id),
      tap:
        this._config.tap_action === 'zoom' && this._focus !== info.room.id
          ? 'tip_zoom'
          : this._config.tap_action !== 'none' && this._areas && this._areas[info.room.id]
            ? 'tip_toggle'
            : null,
    });
  }

  /**
   * The tooltip of the room under the pointer (null: none). It is written straight into its element: the pointer
   * crosses rooms several times a second, and drawing the whole card again each time costs far more than a tooltip.
   */
  _setTip(tip) {
    this._tip = tip;
    this._drawTip();
  }

  _drawTip() {
    const el = this.renderRoot && this.renderRoot.querySelector('.tip');
    if (!el) return;
    const tip = this._panel ? null : this._tip; // (no tooltip under the panel of the editor)
    el.style.display = tip ? '' : 'none';
    if (!tip || tip === this._tipDrawn) return;
    this._tipDrawn = tip;
    el.style.left = `${tip.x}px`;
    el.style.top = `${tip.y}px`;
    const name = document.createElement('b');
    name.textContent = tip.name;
    const lines = [name];
    if (tip.temp) lines.push(tip.temp);
    if (tip.lights) lines.push(`${tip.lights} ${this._t('lights_on')}`);
    if (tip.tap) {
      const hint = document.createElement('i');
      hint.textContent = this._t(tip.tap);
      lines.push(hint);
    }
    el.replaceChildren(...lines.flatMap((line, i) => (i ? [document.createElement('br'), line] : [line])));
  }

  // ------------------------------------------------------------ edit lock

  /** True when a password protects the editors and this page has not given it (or not lately). */
  get _lockedNow() {
    return !!(this._info && this._info.locked && this._api && !this._api.hasToken);
  }

  /** Open or close the editor / the setup: opening first asks the edit password when one is set. */
  async _guardedPanel(p) {
    if (this._panel === p) return this._togglePanel(p);
    if ((await this._ensureUnlocked()) && this._panel !== p) this._togglePanel(p);
  }

  async _ensureUnlocked() {
    let st = null;
    try {
      st = await this._api.lockState();
    } catch (e) {
      // unreachable: let the panel open, the writes will report the problem
    }
    if (st && this._info) this._info = { ...this._info, locked: !!st.locked };
    if (!st || !st.locked || st.unlocked) return true;
    return this._askUnlock();
  }

  /** Show the password dialog: resolves true once unlocked, false when cancelled. One dialog for all the callers. */
  _askUnlock() {
    if (!this._lockAsk) {
      this._lockAsk = new Promise((resolve) => {
        this._lockResolve = resolve;
      });
      this._lockDlg = { error: '', busy: false };
      this.updateComplete.then(() => {
        const input = this.renderRoot.querySelector('.lockdlg input');
        if (input) input.focus();
      });
    }
    return this._lockAsk;
  }

  _closeUnlock(ok) {
    const resolve = this._lockResolve;
    this._lockAsk = this._lockResolve = null;
    this._lockDlg = null;
    if (ok && this._info) this._info = { ...this._info, locked: true };
    if (resolve) resolve(ok);
  }

  async _submitUnlock(ev) {
    ev.preventDefault();
    const input = ev.target.querySelector('input');
    const password = input.value;
    if (!password || this._lockDlg.busy) return;
    this._lockDlg = { error: '', busy: true };
    let error;
    try {
      const r = await this._api.unlock(password);
      if (r.ok) return this._closeUnlock(true);
      error = r.wait ? this._t('lock_wait').replace('{n}', r.wait) : this._t('lock_wrong');
    } catch (e) {
      error = e.message;
    }
    if (!this._lockDlg) return; // cancelled meanwhile
    this._lockDlg = { error, busy: false };
    await this.updateComplete;
    input.value = '';
    input.focus();
  }

  /** "Lock now" of the panels: save what is pending, forget the token, close the panel. */
  async _lockNow() {
    if (this._dirty) {
      clearTimeout(this._saveTimer);
      await this._save('edits');
    }
    await this._api.lock();
    if (this._panel === 'edit' || this._panel === 'setup') this._togglePanel(this._panel);
    this.requestUpdate();
  }

  _renderLock() {
    const t = this._t;
    const d = this._lockDlg;
    if (!d) return nothing;
    return html`<div class="lockdlg" @pointerdown=${(e) => e.stopPropagation()}>
      <form @submit=${(e) => this._submitUnlock(e)} @keydown=${(e) => e.key === 'Escape' && this._closeUnlock(false)}>
        <b>🔒 ${t('lock_title')}</b>
        <div class="hint">${t('lock_hint')}</div>
        <input type="password" autocomplete="off" placeholder=${t('lock_password')} ?disabled=${d.busy} />
        ${d.error ? html`<div class="lockerr">${d.error}</div>` : nothing}
        <div class="row">
          <button type="button" @click=${() => this._closeUnlock(false)}>${t('lock_cancel')}</button>
          <button type="submit" class="primary" ?disabled=${d.busy}>${t('lock_unlock')}</button>
        </div>
      </form>
    </div>`;
  }

  // ------------------------------------------------------------ panels / camera

  _togglePanel(p) {
    const next = this._panel === p ? null : p;
    if (this._panel === 'edit' && next !== 'edit' && this._editors) this._editors.stop();
    if (next === 'edit') this._loadPickers();
    if (next === 'edit' && !this._editors && this._engine) {
      this._editors = new WorldEditors(this._engine, {
        onChange: (persist = true) => this._edited(persist),
        opName: (op, i, ops) => this._opName(op, i, ops), // names drawn on the view, same as in the list
      });
      this._fenceTools = new FenceTools(this._editors);
      this._gateTools = new GateTools(this._editors);
      this._bedTools = new BedTools(this._editors);
      this._roofTools = new RoofTools(this._editors);
      this._pathTools = new PathTools(this._editors);
      this._ledTools = new LedTools(this._editors);
      this._terraceTools = new TerraceTools(this._editors);
      this._irrTools = new IrrigationTools(this._editors);
      this._vacTools = new VacuumTools(this._editors, () => this._vacCfg(this._vacuum, true));
    }
    if (next !== 'edit')
      for (const v of (this._vacs || new Map()).values()) {
        if (v.demo) v.stopDemo();
        v.showMap(false);
      }
    if (next !== 'edit') this._irrDemoStop();
    this._panel = next;
    if (next === 'edit' && this._editors) this._editSelected();
    if (next !== 'edit') this._poolDemoStop(); // a lamp or a cover being tried in the pool editor
    this._pushIrrigation();
    pushSolarEdit(this);
  }

  /**
   * The editor opens on what is selected in the view: the layer of entities of the room zoomed on — a pool or a
   * pond is one, and its settings are found unfolded on it in the section of the pools. Nothing selected: the
   * editor is found as it was left.
   */
  _editSelected() {
    const target = editTarget(this._focus, this._data ? this._data.edits.pools : []);
    if (!target) return;
    this._onSection(target.section, true);
    if (target.pool) {
      if (this._poolSel !== target.pool) this._poolDemoStop(true);
      this._poolSel = target.pool;
      this._poolPart = null;
      this._poolSide = null;
    }
  }

  _toggleMovable() {
    this._movable = !this._movable;
    this._engine.setMovable(this._movable);
  }

  /**
   * The editors changed something: the panel and what follows the corrections are refreshed. `persist`: the
   * corrections themselves changed and are saved a moment later; their state is kept to go back to (`note`), but
   * when the change is itself an undo or a redo.
   */
  _edited(persist, note = true) {
    this._rev++;
    this._views = this._viewNames();
    this._pushIrrigation();
    this._syncVacs(); // a robot hidden or shown again in the settings
    for (const v of (this._vacs || new Map()).values()) if (!v.demo) v.refresh();
    if (!persist) return;
    if (note) this._history.note(this._engine.edits);
    this._dirty = true;
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._save('edits'), SAVE_DELAY);
  }

  _setSim(patch) {
    this._sim = { ...this._sim, ...patch };
    this._pushSim();
  }

  _togglePlay(on) {
    this._sim = { ...this._sim, play: on };
    clearInterval(this._playTimer);
    this._playTimer = on ? setInterval(() => this._setSim({ hour: (this._sim.hour + 0.1) % 24 }), 200) : null; // 1 h / 2 s
  }

  // ------------------------------------------------------------ toolbar and its menu

  /**
   * Tools of the view, in the ⋮ menu unless the card puts them in the toolbar (`toolbar_buttons`): occasional view
   * tools (preview, a year, camera, simulation, demo), then the administration (editor, setup).
   */
  _toolItems(ready) {
    const t = this._t;
    return [
      {
        key: 'preview',
        group: 'view',
        icon: 'mdi:weather-snowy-rainy',
        label: t('preview'),
        on: this._panel === 'preview' || !!this._preview,
        action: () => this._togglePanel('preview'),
        show: ready,
      },
      {
        key: 'year',
        group: 'view',
        icon: 'mdi:calendar-sync',
        label: `${t('year_sim')} (${this._yearSeconds} s)`,
        on: !!this._year,
        action: () => this._toggleYear(),
        show: ready,
      },
      {
        key: 'camera',
        group: 'view',
        icon: this._movable ? 'mdi:axis-arrow' : 'mdi:lock',
        label: t(this._movable ? 'camera_lock' : 'camera_unlock'),
        on: !this._movable,
        action: () => this._toggleMovable(),
        show: ready,
        check: true,
      },
      {
        key: 'sim',
        group: 'view',
        icon: 'mdi:tune-variant',
        label: t('simulation'),
        on: this._panel === 'sim',
        action: () => this._togglePanel('sim'),
        show: ready && this._simMode,
      },
      {
        key: 'demo',
        group: 'view',
        icon: 'mdi:movie-open-play',
        label: t('demo'),
        on: this._panel === 'demo',
        action: () => this._togglePanel('demo'),
        show: ready && !!this._demo,
      },
      {
        key: 'find',
        group: 'view',
        icon: 'mdi:magnify',
        label: t('find_title'),
        on: !!this._findOpen,
        action: () => toggleFind(this),
        show: ready,
      },
      {
        key: 'voice',
        group: 'view',
        icon: 'mdi:microphone',
        label: t('voice_title'),
        on: !!this._voice,
        action: () => toggleVoice(this),
        show: ready && !!this._hass,
      },
      {
        key: 'energy',
        group: 'view',
        icon: 'mdi:lightning-bolt-circle',
        label: t('energy_title'),
        on: !!this._energyShown,
        action: () => toggleEnergy(this),
        show: ready && energyAvailable(this),
      },
      {
        key: 'replay',
        group: 'view',
        icon: 'mdi:history',
        label: t('replay_title'),
        on: !!this._replay,
        action: () => toggleReplay(this),
        show: ready,
      },
      {
        key: 'network',
        group: 'view',
        icon: 'mdi:lan',
        label: t('net_title'),
        on: !!this._net,
        action: () => toggleNetwork(this),
        show: ready && !!this._hass,
      },
      {
        key: 'summary',
        group: 'view',
        icon: 'mdi:text-box-outline',
        label: t('sum_title'),
        on: !!this._summary,
        action: () => toggleSummary(this),
        show: ready,
      },
      {
        key: 'guest',
        group: 'admin',
        icon: guestOn(this) ? 'mdi:account-lock' : 'mdi:account-key-outline',
        label: t(guestOn(this) ? 'guest_leave' : 'guest_enter'),
        on: guestOn(this),
        action: () => toggleGuest(this),
        show: !guestForced(this),
      },
      {
        key: 'edit',
        group: 'admin',
        icon: this._lockedNow ? 'mdi:pencil-lock' : 'mdi:pencil',
        label: t('editor'),
        on: this._panel === 'edit',
        action: () => this._guardedPanel('edit'),
        show: ready && this._canEdit,
      },
      {
        key: 'setup',
        group: 'admin',
        icon: 'mdi:cog',
        label: t('setup'),
        on: this._panel === 'setup',
        action: () => this._guardedPanel('setup'),
        show: this._canEdit,
      },
    ].map((it) => (this._toolHidden(it.key) ? { ...it, show: false } : it));
  }

  /** Tools the card puts in the toolbar itself (`toolbar_buttons`), the others go to the menu. */
  _inBar(key) {
    const list = this._config.toolbar_buttons;
    return Array.isArray(list) && list.includes(key);
  }

  /** The ⋮ menu: when it holds something, and not hidden from the users who are not administrators. */
  _menuShown(ready) {
    if (this._config.hide_menu && !this._isAdmin) return false;
    return this._toolItems(ready).some((it) => it.show && !this._inBar(it.key));
  }

  _toggleMenu() {
    this._menuOpen = !this._menuOpen;
    this.requestUpdate();
  }

  _renderMenu(ready) {
    const t = this._t;
    const items = this._toolItems(ready).filter((it) => it.show && !this._inBar(it.key));
    const group = (g) => items.filter((it) => it.group === g);
    const entry = (it) =>
      html`<button
        class=${`mi ${it.on ? 'on' : ''}`}
        @click=${() => {
          this._menuOpen = false;
          it.action();
          this.requestUpdate();
        }}
      >
        <ha-icon .icon=${it.icon}></ha-icon
        ><span>${it.label}</span>${it.check ? html`<span class="ck">${it.on ? '✓' : ''}</span>` : nothing}
      </button>`;
    return html`<div
        class="menu-back"
        @pointerdown=${() => {
          this._menuOpen = false;
          this.requestUpdate();
        }}
      ></div>
      <div class="menu-pop" @pointerdown=${(e) => e.stopPropagation()}>
        ${
          group('view').length
            ? html`<div class="mh">${t('menu_view')}</div>
                ${group('view').map(entry)}`
            : nothing
        }
        ${
          group('admin').length
            ? html`<div class="mh">${t('menu_admin')}</div>
                ${group('admin').map(entry)}`
            : nothing
        }
      </div>`;
  }

  // ------------------------------------------------------------ a year in a few seconds

  get _yearSeconds() {
    const v = Number(this._config.year_seconds);
    return Math.min(60, Math.max(5, Number.isFinite(v) && v > 0 ? v : 10));
  }

  /** Play the seasons of a whole year (from today, or the date shown) in `year_seconds`, then back to the date. */
  _toggleYear() {
    if (this._year) return this._endYear();
    const eng = this._engine;
    const from = eng.env.state.doy;
    const y = (this._year = { t0: performance.now(), dur: this._yearSeconds * 1000, from, doy: from, ice: eng.env.ice });
    const step = () => {
      if (this._year !== y) return;
      const k = (performance.now() - y.t0) / y.dur;
      if (k >= 1) return this._endYear();
      const doy = ((from - 1 + Math.round(k * 365)) % 365) + 1;
      if (doy !== y.doy) {
        y.doy = doy;
        eng.setLive({ doy, ice: this._iceOn(doy, from, y.ice) }); // (the ice of these days goes with the winter)
        this.requestUpdate();
      }
      y.raf = requestAnimationFrame(step);
    };
    step();
    this.requestUpdate();
  }

  _endYear() {
    const y = this._year;
    if (!y) return;
    cancelAnimationFrame(y.raf);
    this._year = null;
    this._engine.setLive({ ice: y.ice });
    // back to the date of before: the live one, the simulated one, or the forced preview
    if (this._simMode) this._pushSim();
    else if (this._preview) this._applyPreview();
    else this._engine.setLive({ doy: y.from });
    this._pushTime(true);
    this.requestUpdate();
  }

  // ------------------------------------------------------------ demo

  /** Simulation of the day used when the demo home is shown (and only then). */
  get _simMode() {
    return !!this._demo || this._config.mode === 'simulation';
  }

  /** True when the integration option hides the demo: no button to start it (a demo home already shown keeps its own). */
  get _demoHidden() {
    return !!(this._info && this._info.hide_demo) && !this._demo;
  }

  _setDemo(on) {
    if (on === !!this._demo) return;
    clearInterval(this._demoTimer);
    this._demoTimer = null;
    if (on) {
      this._demo = new DemoSim();
      // a fine day of early summer, the clock running (1 h every 2 s)
      this._sim = { ...this._sim, hour: 6, doy: 160, weather: 'clear', cloud: undefined, precip: undefined };
      this._togglePlay(true);
      this._runDemo();
      this._demo.tick(this._sim.hour, 10);
    } else {
      this._demo = null;
      this._togglePlay(false);
      if (this._panel === 'demo') this._panel = null;
    }
    if (this._realHass) this.hass = this._realHass;
  }

  /** The simulated home lives on: its entities change with the hour (started again when the card comes back). */
  _runDemo() {
    clearInterval(this._demoTimer);
    let last = performance.now();
    this._demoTimer = setInterval(() => {
      const now = performance.now();
      if (this._demo.tick(this._sim.hour, Math.min((now - last) / 1000, 1))) this._demoChanged();
      last = now;
    }, 200);
  }

  /** A simulated entity changed: the card sees a new hass object, as on a state change in Home Assistant. */
  _demoChanged() {
    if (this._realHass) this.hass = this._realHass;
  }

  /** Create the demo home (or put it back as shipped) and show it in this card until leaving it. */
  async _startDemo() {
    try {
      const { home } = await this._api.startDemo();
      this._api.home = home;
      this._panel = null;
      await this._reload();
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
  }

  /** The plan of the demo house, to import with "Import a .sh3d" (or to rework in Sweet Home 3D). */
  async _downloadDemoHouse() {
    try {
      const url = URL.createObjectURL(new Blob([await this._api.demoHouse()], { type: 'application/octet-stream' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'demo-maison.sh3d';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
  }

  async _leaveDemo() {
    this._api.home = this._config.home || '';
    this._panel = null;
    this._setDemo(false);
    await this._reload();
  }

  _renderDemo() {
    const t = this._t;
    const d = this._demo;
    const s = this._sim;
    return html`
      <div class="hint">${t('demo_panel_hint')}</div>
      <label class="chk"
        ><input
          type="checkbox"
          .checked=${d.auto}
          @change=${(e) => {
            d.auto = e.target.checked;
            d.manual.clear();
            this.requestUpdate();
          }}
        />
        ${t('demo_auto')}</label
      >
      <label class="chk"
        ><input type="checkbox" .checked=${s.play} @change=${(e) => this._togglePlay(e.target.checked)} /> ${t('sim_play')}</label
      >
      ${this._range(
        t('sim_hour'),
        s.hour,
        0,
        23.9,
        0.1,
        (v) => this._setSim({ hour: v }),
        (v) => `${Math.floor(v)} h ${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`,
        true,
      )}
      <label>${t('demo_events')}</label>
      <div class="chips">
        ${DEMO_EVENTS.map(
          (k) =>
            html`<button
              @click=${() => {
                d.hour = s.hour;
                d.play(k);
                this._demoChanged();
              }}
            >
              ${t(`demo_ev_${k}`)}
            </button>`,
        )}
      </div>
      <button @click=${() => this._leaveDemo()}>${t('demo_leave')}</button>
    `;
  }

  // ------------------------------------------------------------ setup (admin)

  async _save(what) {
    try {
      if (what === 'scene') await this._api.setScene(this._data.scene);
      else if (what === 'edits') {
        if (this._engine && this._engine.edits) this._data.edits = this._engine.edits;
        await this._api.setEdits(this._data.edits);
        this._dirty = false; // only once the integration holds them: a refused save stays pending
      } else if (what === 'terrain') await (this._data.terrain ? this._api.setTerrain(this._data.terrain) : this._api.clearTerrain());
      if (Date.now() - (this._saidAt || 0) > 3000) this._msg = this._t('saved'); // keep the message of the action just done
      this._saveErr = saveCleared(this._saveErr, what);
      await this._refreshInfo();
    } catch (e) {
      // a save that did not go through stays pending (it is tried again on the next change and before a GitHub
      // backup) and says so, in a window of its own: the message of the panel is hidden by the windows of the
      // editor, and what the integration never stored cannot be saved anywhere else
      this._msg = `${this._t('error')}: ${e.message}`;
      this._saidAt = Date.now();
      this._saveErr = saveFailure(this._saveErr, what, e.message, Date.now());
      if (what === 'edits') this._dirty = true;
      this.requestUpdate();
    }
  }

  // ------------------------------------------------------------ refused save

  /** Show or close the window of the refused save (its button stays in the toolbar while the save is pending). */
  _saveErrOpen(open) {
    if (this._saveErr) this._saveErr = { ...this._saveErr, open };
    this._copied = false;
  }

  /** Try the refused save again, now. */
  async _saveRetry() {
    const err = this._saveErr;
    if (!err || this._saveBusy) return;
    this._saveBusy = true;
    this.requestUpdate();
    if (err.what === 'edits') clearTimeout(this._saveTimer);
    await this._save(err.what);
    this._saveBusy = false;
    this.requestUpdate();
  }

  /**
   * Copy the text of the refused save. Without the clipboard of the browser (a page served over plain http has
   * none) the text is selected and copied the old way; it stays selected, ready to be copied by hand.
   */
  async _saveErrCopy() {
    const pre = this.renderRoot.querySelector('.savedlg pre');
    if (!pre) return;
    const text = pre.textContent;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.selectAllChildren(pre);
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
    }
    this._copied = ok;
    this.requestUpdate();
  }

  /** Window of a refused save: what was not saved, why, with a text that can be selected and copied. */
  _renderSaveError() {
    const err = this._saveErr;
    if (!err || !err.open) return nothing;
    const t = this._t;
    const label = t({ scene: 'plan', terrain: 'terrain', edits: 'edits' }[err.what] || 'edits');
    const reason = errorReason(err.message);
    const detail = `House View ${pkg.version} · ${label} · ${new Date(err.at).toLocaleString()}\n${err.message}`;
    const close = () => this._saveErrOpen(false);
    return html`<div class="savedlg" @pointerdown=${(e) => e.stopPropagation()} @click=${(e) => e.target === e.currentTarget && close()}>
      <div class="box" role="alertdialog" aria-label=${t('save_failed')}>
        <div class="head"><b>⚠ ${t('save_failed')}</b><button class="x" title=${t('close')} @click=${close}>✕</button></div>
        <div class="hint">${t('save_failed_hint')}</div>
        <div class="reason">${label} : ${reason}</div>
        <pre>${detail}</pre>
        <div class="row">
          <button @click=${() => this._saveErrCopy()}>${this._copied ? `✓ ${t('copied')}` : t('copy')}</button>
          <button class="primary" ?disabled=${!!this._saveBusy} @click=${() => this._saveRetry()}>${t('save_retry')}</button>
        </div>
      </div>
    </div>`;
  }

  /** What the integration holds (listed in the setup, saved by a backup), read again after a write. */
  async _refreshInfo() {
    try {
      this._info = (await this._api.info()) || this._info;
    } catch {
      // the list stays as it was: it is read again on the next write
    }
    this.requestUpdate();
  }

  /** First plan of the home: the documents already stored (edits restored, demo edits, terrain) are kept. */
  async _ensureData() {
    if (this._data) return;
    const info = (await this._api.info()) || {};
    const [terrain, edits, ortho] = await Promise.all([
      info.has_terrain ? this._api.getTerrain() : null,
      info.has_edits ? this._api.getEdits() : null,
      info.has_ortho ? this._api.getOrtho() : null,
    ]);
    this._data = { terrain, ortho, edits: edits || emptyEdits() };
  }

  /**
   * Opens the simple plan builder: on the builder model kept in the scene, or a new one (one room to start with).
   * A plan imported from a file is replaced only after a confirmation (`force`).
   */
  async _openBuilder(force = false, given = null, show = true) {
    const sc = this._data && this._data.scene;
    if (sc && !sc.builder && !force && !given) {
      this._replaceAsk = () => this._openBuilder(true);
      this.requestUpdate();
      return;
    }
    this._replaceAsk = null;
    await this._ensureData();
    let model = given ? normalizeBuilder(given) : sc && sc.builder ? normalizeBuilder(sc.builder) : null;
    if (!model) {
      model = emptyBuilder(this._t('b_ground'));
      const free = Object.values((this._hass && this._hass.areas) || {})[0];
      const r = addRoom(model, model.levels[0].id, free ? free.name : this._t('b_room'));
      if (free) r.area = free.area_id;
    }
    this._builder = model;
    this._planHistory.reset(model); // the plan as it is opened: nothing before it to go back to
    this._bLevel = model.levels[0].id;
    this._bSel = model.rooms[0] ? model.rooms[0].id : null;
    this._bOpening = null;
    this._bPlace = null;
    this._bBox = null;
    if (given || !sc || !sc.builder) this._builderChanged(true);
    if (show && this._panel !== 'builder') this._togglePanel('builder');
    this.requestUpdate();
  }

  /**
   * Rooms in meters from an SVG or a robot map: into the builder when they are all rectangles, otherwise a plan of
   * polygons (walls drawn around the rooms).
   */
  async _plainPlan(levels, report, show = true) {
    const model = builderFromLevels(levels, this._t('b_ground'));
    if (model) {
      await this._openBuilder(true, model, show);
      this._report = { ...builderReport(this._builder), warnings: report.warnings };
      return;
    }
    await this._ensureData();
    this._data = { ...this._data, scene: sceneFromLevels(levels, this._homePlace.latitude, this._t('b_ground')) };
    this._report = report;
    await this._save('scene');
    this._apply();
    this._status = 'ready';
  }

  /** SVG plan at a scale (SVG units per meter); the parsed drawing stays at hand to change the scale. */
  async _svgPlan(upm) {
    const sv = this._svg;
    if (!sv) return;
    sv.upm = upm;
    const levels = svgLevels(sv.parsed, upm);
    const [x0, y0, x1, y1] = sv.parsed.bbox;
    const size = `${((x1 - x0) / upm).toFixed(1)} × ${((y1 - y0) / upm).toFixed(1)} m`;
    // the setup stays open: the scale can be corrected, the builder opened from there
    await this._plainPlan(levels, { counts: {}, warnings: [this._t('svg_size').replace('{size}', size)] }, false);
  }

  /** Plan from the rooms of a robot vacuum's map entity. */
  async _robotPlan(entity, force = false) {
    if (this._data && this._data.scene && !force) {
      this._replaceAsk = () => this._robotPlan(entity, true);
      this.requestUpdate();
      return;
    }
    this._replaceAsk = null;
    const st = this._hass.states[entity];
    const rooms = robotPlanRooms(st && st.attributes, (i) => `${this._t('b_room')} ${i}`);
    if (!rooms.length) return;
    this._svg = null;
    await this._plainPlan([{ name: this._t('b_ground'), rooms }], { counts: {}, warnings: [this._t('robot_plan_note')] });
  }

  /**
   * The builder model changed: new scene now, 3D rebuilt a moment later, plan saved after a pause. Its state is
   * kept to go back to (`note`), but when the change is itself an undo or a redo.
   */
  _builderChanged(now = false, note = true) {
    if (!this._builder || !this._data) return;
    if (note) this._planHistory.note(this._builder);
    this._data.scene = builderScene(this._builder, this._homePlace.latitude);
    this._report = builderReport(this._builder);
    clearTimeout(this._bApplyTimer);
    const apply = () => {
      const first = this._status !== 'ready';
      this._apply(!first);
      this._status = 'ready';
      // the house grew or shrank: the camera frames it again (on the view in use)
      const bb = this._engine.world && this._engine.world.sd ? JSON.stringify(this._engine.world.sd.bbox) : '';
      if (first || bb !== this._bFrame) this._engine.goToView(Math.min(this._view || 0, this._views.length - 1), true);
      this._bFrame = bb;
      this.requestUpdate();
    };
    if (now) apply();
    else this._bApplyTimer = setTimeout(apply, 250);
    clearTimeout(this._bSaveTimer);
    this._bSaveTimer = setTimeout(() => this._save('scene'), now ? 0 : 1500);
    this.requestUpdate();
  }

  async _onPlan(ev) {
    const input = ev.target;
    const file = input.files[0];
    if (!file) return;
    try {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      this._svg = null;
      if (ext === 'json') {
        await this._neonplanImport(await file.text(), file.name);
        input.value = '';
        return;
      }
      if (ext === 'svg') {
        const parsed = parseSvgRooms(await file.text());
        this._svg = { parsed, upm: parsed.unitsPerMeter };
        await this._svgPlan(parsed.unitsPerMeter);
        input.value = '';
        return;
      }
      const { scene, report } = ext === 'ifc' ? await importIfc(file, this._homePlace.latitude) : await importSh3d(file);
      await this._ensureData();
      this._data = { ...this._data, scene };
      this._report = report;
      await this._save('scene');
      this._apply();
      this._status = 'ready';
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
    input.value = '';
  }

  /** NeonPlan 3D plan (beta): the house as a new plan, its Home Assistant links added to the edits. */
  async _neonplanImport(text, filename = 'NeonPlan') {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(this._t('np_not_plan'));
    }
    if (!neonplanKind(data)) throw new Error(this._t('np_not_plan'));
    const { scene, edits, report } = importNeonplan(data, {
      latitude: this._homePlace.latitude,
      catalog: catalogObjects(),
      name: filename.replace(/\.json$/i, ''),
    });
    await this._ensureData();
    mergeNeonplanEdits(this._data.edits, edits);
    this._data = { ...this._data, scene };
    this._report = { ...report, warnings: [this._t('np_import_note'), ...report.warnings] };
    await this._save('scene');
    await this._save('edits');
    this._apply(true);
    this._status = 'ready';
  }

  /** The house of the view as a NeonPlan 3D file (beta): its own plan file, or the simple import format. */
  _neonplanExport(simple) {
    try {
      const sd = this._data && this._data.scene;
      const edits = (this._data && this._data.edits) || {};
      const objects = catalogObjects();
      const reg = edits.registration || {};
      const ctx = {
        edits,
        catalog: objects,
        catalogObjectFor: (name) => (name ? matchEntry(name, objects) : null),
        areas: new Set(Object.keys((this._hass && this._hass.areas) || {})),
        north: Number.isFinite(reg.northOffsetDeg) ? reg.northOffsetDeg : undefined,
      };
      const { file, report } = simple ? exportNeonplanSimple(sd, ctx) : exportNeonplan(sd, ctx);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }));
      a.download = `house-view-neonplan${simple ? '-import' : ''}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this._msg = this._t('np_exported')
        .replace('{openings}', String(report.openings))
        .replace('{furniture}', String(report.furniture))
        .replace('{skipped}', String(report.skipped));
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
    this.requestUpdate();
  }

  async _onTerrain(ev) {
    const input = ev.target;
    const file = input.files[0];
    if (!file || !this._data) return;
    try {
      this._data.terrain = parseTerrain(await file.text());
      this._data.edits.registration = {};
      await this._save('terrain');
      await this._save('edits');
      this._apply(true);
      // (a terrain saved with "Export the corrected terrain" already holds the corrections of the edits)
      if (this._data.terrain.corrected) this._msg = this._t('terrain_corrected');
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
    input.value = '';
  }

  async _removeTerrain() {
    this._data.terrain = null;
    await this._save('terrain');
    this._apply(true);
  }

  async _calibrate() {
    try {
      const sd = normalizeScene(structuredClone(this._data.scene));
      const r = autoCalibrate(this._data.terrain, sd);
      this._data.edits.registration = {
        ...this._data.edits.registration,
        rot: r.rot,
        dx: r.dx,
        dz: r.dz,
        ...(r.base !== undefined ? { base: r.base } : {}),
        northOffsetDeg: (this._data.terrain.north || 0) + r.rot,
      };
      await this._save('edits');
      this._apply(true);
      this._msg = `${this._t('calibrate')}: ${r.rot}°, ${r.dx} / ${r.dz} m (${(r.iou * 100).toFixed(0)} %)`;
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
  }

  // ------------------------------------------------------------ terrain fetch (integration) / GitHub backup

  /** Where the home is: its own location (the demo one included), the country of Home Assistant. */
  get _homePlace() {
    const i = this._info || {};
    const cfg = this._hass.config;
    if (!Number.isFinite(i.latitude)) return cfg;
    return { latitude: i.latitude, longitude: i.longitude, country: this._demo ? null : cfg.country };
  }

  /** Same rule as the integration (sources.py): the French services in France, the worldwide ones elsewhere. */
  get _inFrance() {
    const c = this._homePlace;
    if (c.country) return ['FR', 'GP', 'MQ', 'GF', 'RE', 'YT', 'PM', 'BL', 'MF'].includes(String(c.country).toUpperCase());
    return c.latitude > 41 && c.latitude < 51.5 && c.longitude > -5.5 && c.longitude < 10; // metropolitan France
  }

  /** Provider that the fetch form describes: the one chosen, or the one "auto" will try first. */
  get _fetchSource() {
    const chosen = this._provider || 'auto';
    return chosen === 'auto' ? (this._inFrance ? 'ign' : 'world') : chosen;
  }

  async _startFetch(form) {
    const sd = normalizeScene(structuredClone(this._data.scene));
    const b = sd.bbox;
    const params = {
      lat: parseFloat(form.lat.value),
      lon: parseFloat(form.lon.value),
      center: [Math.round(((b.x0 + b.x1) / 2) * 100) / 100, Math.round(((b.z0 + b.z1) / 2) * 100) / 100],
      north: sd.site.northOffsetDeg || 0,
      size: parseFloat(form.size.value),
      provider: form.provider.value,
      // the surface model and the ground texture only exist with the French services: not in the form otherwise
      mns: form.mns ? form.mns.checked : false,
      vectors: form.vectors.checked,
      locate: form.locate.checked,
      photo: form.photo ? form.photo.value : 'none',
    };
    try {
      this._fetch = { state: 'running', step: 'start' };
      await this._api.startFetch(params);
      this._pollFetch();
    } catch (e) {
      this._fetch = { state: 'error', message: e.message };
    }
  }

  async _pollFetch() {
    clearTimeout(this._fetchTimer);
    try {
      const st = await this._api.fetchStatus();
      this._fetch = st;
      if (st && st.state === 'running') {
        this._fetchTimer = setTimeout(() => this._pollFetch(), 2000);
        return;
      }
      if (st && st.state === 'done') {
        const [terrain, ortho] = await Promise.all([this._api.getTerrain(), this._api.getOrtho()]);
        this._data.terrain = terrain;
        this._data.ortho = ortho;
        // a terrain that says how it sits on the plan (the demo) is not registered again
        this._data.edits.registration = terrain && terrain.registration ? { ...terrain.registration } : {};
        this._apply(true);
        if (terrain && !terrain.registration && (terrain.s || terrain.buildings)) await this._calibrate();
        else await this._save('edits');
        await this._refreshInfo(); // the terrain and the photo are now stored: the setup lists them
      }
    } catch (e) {
      this._fetch = { state: 'error', message: e.message };
    }
  }

  /**
   * GitHub backup, only when the user asks: backup, restore (`ref`: a backup of the history, the last one without
   * it; a second click confirms), history (the list of the backups), status (compare with GitHub now), forget
   * (`doc`: a document this home no longer holds, dropped from the repository; a second click confirms).
   */
  async _github(action, ref = undefined, doc = undefined) {
    const key = action === 'forget' ? `forget:${doc}` : ref ? `restore:${ref}` : 'restore';
    if ((action === 'restore' || action === 'forget') && this._confirm !== key) {
      this._confirm = key; // second click confirms
      this.requestUpdate();
      return;
    }
    this._confirm = null;
    this._busy = true;
    try {
      // a backup saves the documents stored by the integration: what is still pending goes there first
      if (action === 'backup' && this._dirty) {
        clearTimeout(this._saveTimer);
        await this._save('edits');
      }
      const r = await this._api.github(action, ref, doc);
      if (action === 'history') this._ghHistory = (r && r.backups) || [];
      else if (action === 'status') this._info = { ...this._info, github_sync: r && r.sync };
      else this._msg = `GitHub : ${r && r.message ? r.message : this._t('done')}`;
      if (action === 'forget') this._info = { ...this._info, github_sync: r && r.sync };
      if (action === 'restore') await this._reload();
      else if (action === 'backup') {
        this._info = (await this._api.info()) || this._info;
        if (this._ghHistory) this._ghHistory = ((await this._api.github('history')) || {}).backups || [];
      }
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
    this._busy = false;
  }

  /** The GitHub part of the backup section: each document compared with GitHub, the backups to go back to. */
  _renderGithub() {
    const t = this._t;
    const info = this._info;
    const sync = info.github_sync;
    const state = githubState(sync);
    const docs = { scene: t('plan'), terrain: t('terrain'), edits: t('edits'), ortho: t('photo_ortho') };
    const when = (d) => {
      const x = new Date(d);
      return Number.isNaN(x.getTime()) ? d : x.toLocaleString();
    };
    const hist = this._ghHistory;
    return html`<div class="hint">${t('github_hint')} ${info.github}</div>
      <div class=${`ghstate ${state || 'unknown'}`}>
        <ha-icon icon=${state === 'same' ? 'mdi:cloud-check' : state === 'differs' ? 'mdi:cloud-alert' : 'mdi:cloud-question'}></ha-icon>
        <span class="grow">${t(`github_${state || 'unknown'}`)}</span>
        <button ?disabled=${this._busy} title=${t('github_check')} @click=${() => this._github('status')}>↻</button>
      </div>
      ${
        sync
          ? Object.entries(sync)
              .filter(([, v]) => v !== 'same')
              .map(
                ([k, v]) =>
                  html`<div class="row">
                    <span class="grow">${docs[k] || k}</span>
                    <span class="badge">${t(`github_doc_${v}`)}</span>
                    ${
                      v === 'remote' || v === 'spare'
                        ? html`<button
                            ?disabled=${this._busy}
                            title=${t('github_forget')}
                            @click=${() => this._github('forget', undefined, k)}
                          >
                            ${this._confirm === `forget:${k}` ? t('github_confirm_forget') : '✕'}
                          </button>`
                        : nothing
                    }
                  </div>`,
              )
          : nothing
      }
      <div class="row">
        <button ?disabled=${this._busy} @click=${() => this._github('backup')}>${t('github_backup')}</button>
        <button ?disabled=${this._busy} @click=${() => this._github('restore')}>
          ${this._confirm === 'restore' ? t('github_confirm') : t('github_restore')}
        </button>
      </div>
      ${this._confirm && this._confirm.startsWith('restore') && state === 'differs' ? html`<div class="hint err">${t('github_restore_loses')}</div>` : nothing}
      <div class="row">
        <button ?disabled=${this._busy} @click=${() => (hist ? ((this._ghHistory = null), this.requestUpdate()) : this._github('history'))}>
          ${t(hist ? 'github_history_hide' : 'github_history')}
        </button>
      </div>
      ${
        hist
          ? hist.length
            ? html`<div class="ghlist">
                ${hist.map(
                  (b, i) =>
                    html`<div class="row">
                      <span class="grow">${when(b.date)}${i === 0 ? html` <i>(${t('github_latest')})</i>` : nothing}</span>
                      <span class="hint">${b.files} ${t('github_files')}</span>
                      <button ?disabled=${this._busy} @click=${() => this._github('restore', b.ref)}>
                        ${this._confirm === `restore:${b.ref}` ? t('github_confirm') : t('github_restore_this')}
                      </button>
                    </div>`,
                )}
              </div>`
            : html`<div class="hint">${t('github_history_none')}</div>`
          : nothing
      }`;
  }

  /**
   * What the integration holds for this home, document by document, with the day and hour of the last write. A
   * backup can only save what is listed here: a document shown as absent is one the card never managed to save.
   */
  _renderStored() {
    const t = this._t;
    const info = this._info;
    if (!info) return nothing;
    const when = (stamp) => {
      const d = stamp ? new Date(stamp) : null;
      return d && !Number.isNaN(d.getTime()) ? d.toLocaleString() : '—';
    };
    const docs = [
      ['scene', t('plan'), info.has_scene],
      ['terrain', t('terrain'), info.has_terrain],
      ['edits', t('edits'), info.has_edits],
      ['ortho', t('photo_ortho'), info.has_ortho],
    ];
    return html`<div class="sub">${t('stored')}</div>
      ${docs.map(
        ([key, label, has]) =>
          html`<div class="row">
            <span class="grow">${label}</span>
            <span class=${has ? '' : 'badge'}>${has ? when(info.updated && info.updated[key]) : t('stored_none')}</span>
          </div>`,
      )}`;
  }

  async _removeOrtho() {
    this._data.ortho = null;
    try {
      await this._api.clearOrtho();
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
    this._apply(true);
  }

  async _registration(patch) {
    this._data.edits.registration = { ...this._data.edits.registration, ...patch };
    await this._save('edits');
    this._apply(true);
  }

  _exportEdits() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(this._data.edits, null, 1)], { type: 'application/json' }));
    a.download = 'house-view-edits.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** The terrain with the ground as the view shows it (corrections applied), as a terrain file. */
  _exportTerrain() {
    const doc = this._engine ? this._engine.correctedTerrain() : null;
    if (!doc) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(doc)], { type: 'application/json' }));
    a.download = 'house-view-terrain-corrected.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async _importEdits(ev) {
    const input = ev.target;
    const file = input.files[0];
    if (!file) return;
    try {
      this._data.edits = normalizeEdits(JSON.parse(await file.text()));
      this._apply(true); // the engine adopts the imported edits before they are saved
      await this._save('edits');
    } catch (e) {
      this._msg = `${this._t('error')}: ${e.message}`;
    }
    input.value = '';
  }

  // ------------------------------------------------------------ render helpers

  _range(label, val, min, max, step, onChange, fmt = (v) => Number(v).toFixed(2), live = false) {
    const ev = (e) => onChange(parseFloat(e.target.value));
    return html`<label class="rng"
      ><span>${label} <b>${fmt(val)}</b></span
      ><input
        type="range"
        min=${min}
        max=${max}
        step=${step}
        .value=${String(val)}
        @change=${live ? nothing : ev}
        @input=${live ? ev : nothing}
    /></label>`;
  }

  _renderSetup() {
    const t = this._t;
    const reg = (this._data && this._data.edits.registration) || {};
    const eng = this._engine;
    const unmapped = this._areas && eng ? eng.rooms.filter((r) => !this._areas[r.id]).map((r) => r.name) : [];
    const terr = this._data && this._data.terrain;
    const chk = (key, label, def) =>
      html`<label class="chk"
        ><input type="checkbox" .checked=${reg[key] ?? def} @change=${(e) => this._registration({ [key]: e.target.checked })} />
        ${label}</label
      >`;
    return html`
      ${
        this._demoHidden
          ? nothing
          : html`<details ?open=${!!this._demo}>
              <summary>${t('demo')}</summary>
              <div class="hint">${t(this._demo ? 'demo_on_hint' : 'demo_hint')}</div>
              <div class="row">
                <button @click=${() => this._startDemo()}>${t(this._demo ? 'demo_reset' : 'demo_start')}</button>
                ${this._demo ? html`<button @click=${() => this._downloadDemoHouse()}>${t('demo_download')}</button>` : nothing}
                ${this._demo ? html`<button @click=${() => this._leaveDemo()}>${t('demo_leave')}</button>` : nothing}
              </div>
            </details>`
      }
      <details open>
        <summary>${t('plan')}</summary>
        <label class="file">${t('import_plan')}<input type="file" accept=".sh3d,.xml,.ifc,.svg,.json" @change=${this._onPlan} /></label>
        <div class="hint">${t('import_plan_hint')}</div>
        ${
          this._data && this._data.scene
            ? html`<div class="row">
                  <button @click=${() => this._neonplanExport(false)}>${t('np_export')}</button>
                  <button @click=${() => this._neonplanExport(true)}>${t('np_export_simple')}</button>
                </div>
                <div class="hint">${t('np_hint')}</div>`
            : html`<div class="hint">${t('np_hint')}</div>`
        }
        <div class="row">
          <button @click=${() => this._openBuilder()}>
            ${t(this._data && this._data.scene && this._data.scene.builder ? 'b_edit' : 'b_create')}
          </button>
          ${robotMapsWithRooms(this._hass && this._hass.states).map(
            (m) => html`<button title=${m.name} @click=${() => this._robotPlan(m.entity)}>${t('robot_plan')} (${m.count})</button>`,
          )}
        </div>
        ${
          this._svg
            ? html`<label class="bnum"
                >${t('svg_scale')}<input
                  type="number"
                  min="0.001"
                  step="any"
                  .value=${String(+this._svg.upm.toFixed(4))}
                  @change=${(e) => {
                    const v = parseFloat(e.target.value);
                    if (v > 0) this._svgPlan(v);
                  }}
              /></label>`
            : nothing
        }
        ${
          this._replaceAsk
            ? html`<div class="report">
                ${t('b_replace')}
                <div class="row">
                  <button @click=${() => this._replaceAsk()}>${t('b_replace_ok')}</button>
                  <button @click=${() => ((this._replaceAsk = null), this.requestUpdate())}>${t('lock_cancel')}</button>
                </div>
              </div>`
            : nothing
        }
        ${
          this._report
            ? html`<div class="report">
                ${Object.entries(this._report.counts)
                  .map(([k, v]) => `${k} : ${v}`)
                  .join(' · ')}
                <ul>
                  ${this._report.warnings.map((w) => html`<li>${w}</li>`)}
                </ul>
              </div>`
            : nothing
        }
        ${this._data && this._data.scene && this._data.scene.models ? chk('showModels', t('show_models'), true) : nothing}
        ${unmapped.length ? html`<div class="report">${t('rooms_unmapped')} : ${unmapped.join(', ')}</div>` : nothing}
      </details>
      ${
        this._data && this._data.scene
          ? html`<details ?open=${!terr}>
                <summary>${t('terrain')}</summary>
                ${this._renderFetch()}
                <label class="file"
                  >${t('import_terrain')}<input type="file" accept=".json,application/json" @change=${this._onTerrain}
                /></label>
                ${
                  terr && (terr.source || terr.attribution)
                    ? html`<div class="hint">${t('terrain_source')} : ${[terr.source, terr.attribution].filter(Boolean).join(' — ')}</div>`
                    : nothing
                }
                ${
                  terr
                    ? html`<div class="row">
                          <button @click=${this._removeTerrain}>${t('remove_terrain')}</button>
                          <button @click=${this._calibrate}>${t('calibrate')}</button>
                        </div>
                        ${terr.s ? chk('showMns', t('show_mns'), false) : nothing}
                        ${terr.s ? chk('showTrees', t('show_dsm_trees'), true) : nothing}
                        ${terr.buildings || terr.parcels || terr.roads ? chk('showVec', t('show_vec'), false) : nothing}
                        ${terr.roads ? chk('showRoads', t('show_roads'), true) : nothing}
                        ${
                          this._data.ortho
                            ? html`${chk('showPhoto', t(this._data.ortho.kind === 'plan' ? 'show_plan' : 'show_photo'), true)}
                                <button @click=${this._removeOrtho}>${t('remove_photo')}</button>`
                            : nothing
                        }
                        ${this._range(t('base'), reg.base ?? 0, -3, 12, 0.05, (v) => this._registration({ base: v }))}
                        ${this._range(
                          t('rot'),
                          reg.rot ?? 0,
                          -180,
                          180,
                          0.1,
                          (v) => this._registration({ rot: v }),
                          (v) => `${Number(v).toFixed(1)}°`,
                        )}
                        ${this._range(
                          t('dx'),
                          reg.dx ?? 0,
                          -15,
                          15,
                          0.1,
                          (v) => this._registration({ dx: v }),
                          (v) => `${Number(v).toFixed(1)} m`,
                        )}
                        ${this._range(
                          t('dz'),
                          reg.dz ?? 0,
                          -15,
                          15,
                          0.1,
                          (v) => this._registration({ dz: v }),
                          (v) => `${Number(v).toFixed(1)} m`,
                        )}`
                    : nothing
                }
              </details>
              <details ?open=${!!this._ghOpen} @toggle=${(e) => (this._ghOpen = e.target.open)}>
                <summary>
                  ${t('backup')}
                  ${githubState(this._info && this._info.github_sync) === 'differs' ? html`<span class="ghdot" title=${t('github_differs')}>●</span>` : nothing}
                </summary>
                ${this._renderStored()}
                ${this._info && this._info.github ? this._renderGithub() : html`<div class="hint">${t('github_setup')}</div>`}
              </details>
              <details>
                <summary>${t('lock_section')}</summary>
                <div class="hint">${t(this._info && this._info.locked ? 'lock_on' : 'lock_off')} ${t('lock_where')}</div>
              </details>
              <details>
                <summary>${t('edits')}</summary>
                <div class="row">
                  <button @click=${this._exportEdits}>${t('export')}</button>
                  <label class="file"
                    >${t('import')}<input type="file" accept=".json,application/json" @change=${this._importEdits}
                  /></label>
                </div>
                ${
                  this._data && this._data.terrain
                    ? html`<div class="row"><button @click=${this._exportTerrain}>${t('export_terrain')}</button></div>
                        <div class="hint">${t('export_terrain_hint')}</div>`
                    : nothing
                }
              </details>`
          : nothing
      }
    `;
  }

  _renderFetch() {
    const t = this._t;
    const c = this._homePlace;
    const f = this._fetch;
    const running = f && f.state === 'running';
    const src = this._fetchSource;
    const french = src === 'ign';
    return html`<form
      class="fetch"
      @submit=${(e) => {
        e.preventDefault();
        this._startFetch(e.target);
      }}
    >
      <div class="hint">${t(`fetch_hint_${src}`)}</div>
      <div class="grid">
        <span>${t('fetch_provider')}</span>
        <select
          name="provider"
          @change=${(e) => {
            this._provider = e.target.value;
          }}
        >
          ${['auto', 'ign', 'world'].map(
            (v) => html`<option value=${v} ?selected=${v === (this._provider || 'auto')}>${t(`fetch_provider_${v}`)}</option>`,
          )}
        </select>
        <span>${t('lat')}</span><input name="lat" class="coord" type="number" step="any" .value=${String(c.latitude)} />
        <span>${t('lon')}</span><input name="lon" class="coord" type="number" step="any" .value=${String(c.longitude)} />
        <span>${t('fetch_size')}</span>
        <select name="size">
          ${[80, 120, 200].map((v) => html`<option value=${v} ?selected=${v === 120}>${v} m</option>`)}
        </select>
        ${
          french
            ? html`<span>${t('fetch_photo')}</span>
                <select name="photo">
                  ${['ortho', 'plan', 'none'].map((v) => html`<option value=${v}>${t(`photo_${v}`)}</option>`)}
                </select>`
            : nothing
        }
      </div>
      <label class="chk"><input name="locate" type="checkbox" checked /> ${t('fetch_locate')}</label>
      ${french ? html`<label class="chk"><input name="mns" type="checkbox" checked /> ${t('fetch_mns')}</label>` : nothing}
      <label class="chk"><input name="vectors" type="checkbox" checked /> ${t(french ? 'fetch_vectors' : 'fetch_vectors_world')}</label>
      <button type="submit" ?disabled=${running}>${t('fetch_go')}</button>
      ${
        f
          ? html`<div class=${f.state === 'error' ? 'hint err' : 'hint'}>
              ${f.state === 'running' ? `${t('fetch_running')} ${f.step ? `(${f.step})` : ''}` : f.state === 'done' ? t('fetch_done') : ''}
              ${f.message || ''}
            </div>`
          : nothing
      }
    </form>`;
  }

  _renderEntities() {
    const t = this._t;
    const ed = this._editors;
    // the layer being edited: the room zoomed on, or the general view
    const layer = this._focus || null;
    const list = this._entities
      .filter((s) => !isCamera(s) && !isRadar(s)) // the cameras and the radars ride the same list, in sections of their own
      .filter((s) => (layer ? s.scope === 'room' && entityRoom(s) === layer : s.scope !== 'room'));
    const layerName = layer && (this._engine.rooms.find((r) => r.id === layer) || {}).name;
    const eng = this._engine;
    const hass = this._hass;
    const where = (s) => {
      if (isHud(s)) return t('mount_hud');
      if (!s.at) return t('entity_unplaced');
      if (s.mount === 'roof') return t('mount_roof');
      const lv = s.level && eng.world.sd.levels.find((l) => l.id === s.level);
      const room = s.room && eng.rooms.find((r) => r.id === s.room);
      return [lv && (lv.name || lv.id), room && room.name].filter(Boolean).join(' · ') || t('outside');
    };
    // a new entity goes on the plan with a click, or on the screen (hud.js) where it is then dragged
    const put = () => {
      if (layer) ed.editEntity(this._entSel, { scope: 'room', layer, room: layer });
      if (this._entHud) ed.editEntity(this._entSel, { mount: HUD });
      else ed.placeEntity(this._entSel);
    };
    const add = (id) => {
      if (!id || !hass.states[id]) return;
      this._entSel = ed.addEntity(id);
      // added while zoomed on a room: it belongs to the layer of that room, placed at once
      put();
    };
    const addLink = () => {
      this._entSel = ed.addLink();
      put();
    };
    const entityPicker = html`<house-view-entity-picker
      .hass=${hass}
      .value=${''}
      .area=${this._currentArea()}
      .label=${t('entity_add')}
      @value-changed=${(e) => add(e.detail.value)}
    ></house-view-entity-picker>`;
    // the doors and windows of the room being edited: this is where a tap on a room lands
    // (a pool or a pond has none)
    const roomOpenings = layer && !layer.startsWith(POOL_ROOM) ? renderRoomOpenings(this, layer) : nothing;
    const iconPicker = (s) => this._iconInput(s.icon, (icon) => ed.editEntity(s.id, { icon }));
    const select = (s, key, values, def) =>
      html`<select @change=${(e) => ed.editEntity(s.id, { [key]: e.target.value })}>
        ${values.map((v) => html`<option value=${v} ?selected=${(s[key] || def) === v}>${t(`${key}_${v}`)}</option>`)}
      </select>`;
    // place of a label on the screen, one field per axis: a percentage of the view (0: left or top, 100: right or bottom)
    const share = (s, i) => {
      const pos = hudAt(s) || [0.5, 0.5];
      return html`<input
        type="number"
        min="0"
        max="100"
        step="1"
        title=${i ? 'Y' : 'X'}
        .value=${String(Math.round(pos[i] * 100))}
        @change=${(e) => {
          const next = [...pos];
          next[i] = Math.min(Math.max(parseFloat(e.target.value) || 0, 0), 100) / 100;
          ed.editEntity(s.id, { hud: next });
        }}
      />`;
    };
    const num = (s, key, def, step = 0.1) =>
      html`<input
        type="number"
        step=${step}
        .value=${String(s[key] ?? def)}
        @change=${(e) => ed.editEntity(s.id, { [key]: parseFloat(e.target.value) || 0 })}
      />`;
    return html`<div class=${`layer-hint ${layer ? 'room' : ''}`}>
        ${layer ? html`<b>${t('layer_room')} : ${layerName || layer}</b><br />${t('layer_room_hint')}` : t('layer_general_hint')}
      </div>
      <div class="row">
        <span>${t('entity_new_where')}</span>
        <select
          @change=${(e) => {
            this._entHud = e.target.value === HUD;
            this.requestUpdate();
          }}
        >
          <option value="plan" ?selected=${!this._entHud}>${t('entity_new_plan')}</option>
          <option value=${HUD} ?selected=${!!this._entHud}>${t('mount_hud')}</option>
        </select>
      </div>
      ${entityPicker}
      <div class="row"><button @click=${addLink}>${t('entity_add_link')}</button></div>
      ${ed.placing ? html`<div class="hint">${t(PLACE_HINT[this._ent(ed.placing)?.mount] || 'entity_place_hint')}</div>` : nothing}
      ${
        layer
          ? html`<div class="sub">${t('openings')}</div>
              ${roomOpenings === nothing ? html`<div class="hint">${t('openings_room_none')}</div>` : roomOpenings}`
          : nothing
      }
      ${list.map((s) => {
        const open = this._entSel === s.id;
        const st = hass.states[s.entity];
        const link = !s.entity;
        const light = !link && s.entity.startsWith('light.');
        const hud = isHud(s);
        const title = s.label || (st && st.attributes.friendly_name) || s.entity || t('zone_link');
        return html`<div class=${`ent ${open ? 'open' : ''}`}>
          <div
            class="ent-head"
            @click=${() => {
              this._entSel = open ? null : s.id;
              this.requestUpdate();
            }}
          >
            ${
              link
                ? html`<ha-icon icon=${linkIcon(s)}></ha-icon>`
                : html`<ha-state-icon .hass=${hass} .stateObj=${st} .icon=${s.icon || undefined}></ha-state-icon>`
            }
            <span class="grow">${title}</span>
            <span class="hint">${where(s)}</span>
            <span>${open ? '▾' : '▸'}</span>
          </div>
          ${
            open
              ? this._asWindow(
                  title,
                  html`<div class="grid">
                      <span>${t('entity_label')}</span
                      ><input type="text" .value=${s.label || ''} @change=${(e) => ed.editEntity(s.id, { label: e.target.value })} />
                      <span>${t('entity_mount')}</span>${select(s, 'mount', ['floor', 'wall', 'free', 'roof', HUD], 'floor')}
                      ${s.mount === 'free' ? html`<span>${t('entity_y')}</span>${num(s, 'y', 1)}` : nothing}
                      ${hud ? html`<span>${t('entity_hud_pos')}</span><span class="pair">${share(s, 0)} ${share(s, 1)}</span>` : nothing}
                      <span>${t('entity_display')}</span>${select(s, 'display', ['badge', 'icon'], 'badge')}
                      ${
                        layer
                          ? html`<span>${t('entity_also_general')}</span
                              ><input
                                type="checkbox"
                                .checked=${!!s.inGeneral}
                                @change=${(e) => ed.editEntity(s.id, { inGeneral: e.target.checked })}
                              />`
                          : html`<span>${t('entity_scope')}</span>
                              <select
                                @change=${(e) =>
                                  // into the layer of its room: shown only when zoomed on it
                                  ed.editEntity(
                                    s.id,
                                    e.target.value === 'room' ? { scope: 'room', layer: s.room } : { scope: e.target.value },
                                  )}
                              >
                                ${['general', 'level', 'room'].map(
                                  (v) =>
                                    html`<option
                                      value=${v}
                                      ?selected=${(s.scope === 'far' ? 'general' : s.scope || 'general') === v}
                                      ?disabled=${(v === 'level' && !s.level) || (v === 'room' && !s.room)}
                                    >
                                      ${t(`scope_${v}`)}
                                    </option>`,
                                )}
                              </select>`
                      }
                      ${
                        hud || (layer && !s.inGeneral)
                          ? nothing
                          : html`<span>${t('entity_over_roof')}</span
                              ><input
                                type="checkbox"
                                .checked=${overRoof(s)}
                                @change=${(e) => ed.editEntity(s.id, { overRoof: e.target.checked, ...(s.scope === 'far' ? { scope: 'general' } : {}) })}
                              />`
                      }
                      ${
                        link
                          ? nothing
                          : html`<span>${t('entity_tap')}</span>${select(s, 'tap', ['more-info', 'toggle', 'link', 'none'], 'more-info')}`
                      }
                      ${link || s.tap === 'link' ? renderLinkFields(this, s, (patch) => ed.editEntity(s.id, patch)) : nothing}
                      <span>${t('color')}</span
                      ><input
                        type="color"
                        .value=${s.color || '#03a9f4'}
                        @change=${(e) => ed.editEntity(s.id, { color: e.target.value })}
                      />
                      ${
                        light && !hud
                          ? html`<span>${t('entity_kind')}</span
                              >${select(s, 'kind', ['spot', 'pendant', 'lamp', 'strip', 'none', 'off'], 'spot')}
                              ${s.mount === 'wall' ? nothing : html`<span>${t('entity_lighty')}</span>${num(s, 'lightY', 2.3)}`}
                              <span>${t('entity_radius')}</span>${num(s, 'radius', 4.5, 0.5)}`
                          : nothing
                      }
                    </div>
                    <label>${t('entity_icon')}</label>${iconPicker(s)}
                    <div class="hint">${t(hud ? 'entity_hud_hint' : light ? 'entity_light_hint' : 'entity_drag_hint')}</div>
                    <div class="row">
                      ${
                        hud
                          ? nothing
                          : html`<button
                              class=${ed.placing === s.id ? 'on' : ''}
                              @click=${() => ed.placeEntity(ed.placing === s.id ? null : s.id)}
                            >
                              ${t('entity_place')}
                            </button>`
                      }
                      <button @click=${() => ed.deleteEntity(s.id)}>${t('delete')}</button>
                    </div>`,
                  () => {
                    this._entSel = null;
                  },
                )
              : nothing
          }
        </div>`;
      })}`;
  }

  _ent(id) {
    return this._entities.find((x) => x.id === id);
  }

  _renderOutdoor() {
    const t = this._t;
    const ed = this._editors;
    const list = (this._engine.world && this._engine.world.outdoor) || [];
    if (!list.some((x) => x.id === this._outSel)) this._outSel = list.length ? list[0].id : '';
    const it = list.find((x) => x.id === this._outSel);
    const set = (patch) => ed.outdoorEdit(it.id, patch);
    const m = (v) => `${Number(v).toFixed(2)} m`;
    return html` ${
        list.length
          ? html`<select
                @change=${(e) => {
                  this._outSel = e.target.value;
                  this._rev++;
                }}
              >
                ${list.map((x) => html`<option value=${x.id} ?selected=${x.id === this._outSel}>${x.id.replace('#1', '')}</option>`)}
              </select>
              ${
                it
                  ? html`<label class="chk"
                        ><input type="checkbox" .checked=${it.hidden} @change=${(e) => set({ hidden: e.target.checked })} />
                        ${t('hide')}</label
                      >
                      ${this._range(t('out_dy'), it.dy, -3, 3, 0.05, (v) => set({ dy: v }), m)}
                      ${this._range(t('dx'), it.dx, -10, 10, 0.1, (v) => set({ dx: v }), m)}
                      ${this._range(t('dz'), it.dz, -10, 10, 0.1, (v) => set({ dz: v }), m)}
                      ${this._range(
                        t('rotation'),
                        it.rot,
                        -180,
                        180,
                        1,
                        (v) => set({ rot: v }),
                        (v) => `${Number(v).toFixed(0)}°`,
                      )}
                      <div class="hint">
                        ${t('out_ground')} : ${Number.isFinite(it.ground) ? it.ground.toFixed(2) : '0'} m · SH3D : ${it.sh3dLevel || '?'}
                      </div>
                      <button @click=${() => set({ dx: 0, dz: 0, dy: 0, rot: 0, hidden: false })}>${t('reset')}</button>`
                  : nothing
              }`
          : html`<div class="hint">${t('no_outdoor')}</div>`
      }
      ${this._range(t('pool_dy'), this._data.edits.pool.dy, -1.5, 1.5, 0.02, (v) => ed.poolDy(v), m)}
      <div class="sub">${t('levels_shift')}</div>
      <div class="hint">${t('levels_shift_hint')}</div>
      ${this._renderLevelShift()}`;
  }

  /**
   * Levels of the plan put back on the terrain one by one: an annex drawn with its own walls (a shed, a plant room)
   * rarely sits at the height and the place the terrain gives it. The ground under it and its floor are read out, so
   * that the two can be brought together.
   */
  _renderLevelShift() {
    const t = this._t;
    const ed = this._editors;
    const levels = (this._engine.world && this._engine.world.sd.levels) || [];
    if (!levels.length) return nothing;
    if (!levels.some((l) => l.id === this._lvSel)) this._lvSel = levels[0].id;
    const lv = levels.find((l) => l.id === this._lvSel);
    const e = levelEdit(this._data.edits, lv.id);
    const set = (patch) => ed.levelShift(lv.id, patch);
    const m = (v) => `${Number(v).toFixed(2)} m`;
    const ground = this._levelGround(lv);
    return html`<select
        @change=${(e2) => {
          this._lvSel = e2.target.value;
          this._rev++;
        }}
      >
        ${levels.map((l) => html`<option value=${l.id} ?selected=${l.id === this._lvSel}>${l.name || l.id}</option>`)}
      </select>
      ${this._range(t('lv_dy'), e.dy, -8, 8, 0.05, (v) => set({ dy: v }), m)}
      ${this._range(t('dx'), e.dx, -20, 20, 0.1, (v) => set({ dx: v }), m)}
      ${this._range(t('dz'), e.dz, -20, 20, 0.1, (v) => set({ dz: v }), m)}
      <div class="hint">
        ${Number.isFinite(ground) ? html`${t('lv_ground')} : ${ground.toFixed(2)} m · ` : nothing}${t('lv_floor')} :
        ${lv.elevation.toFixed(2)} m
      </div>
      <button @click=${() => set({ dx: 0, dz: 0, dy: 0 })}>${t('reset')}</button>`;
  }

  /** Lowest ground under the footprint of a level (its rooms and walls), or null without a terrain. */
  _levelGround(lv) {
    const w = this._engine.world;
    if (!w || !w.terrain) return null;
    const pts = [...(lv.rooms || []).flatMap((r) => r.poly || []), ...(lv.walls || []).flatMap((x) => [x.a, x.b])];
    let g = Infinity;
    for (const [x, z] of pts) g = Math.min(g, w.groundAt(x, z));
    return Number.isFinite(g) ? g : null;
  }

  _renderTrees() {
    const t = this._t;
    const ed = this._editors;
    const info = ed.treeInfo();
    const sp = SPECIES[ed.treeAdd.species] || {};
    // a plant of the water is sized by how wide it spreads on it, not by how high it stands
    const wet = onWater(ed.treeAdd.species);
    const wide = wet ? (2 * sp.crown) / sp.height : 1;
    const size = (h) => Math.round(h * wide * 100) / 100;
    // the blossom of a species of the catalog can take a colour of one's own, plant by plant
    const bloom = sp.kind === 'catalog' && flowering(sp.tree) ? flowerColor(sp.tree) : null;
    // the species offered, narrowed to what is typed in the search field of the list
    const found = searchSpecies(
      Object.entries(SPECIES).filter(([, v]) => !v.hidden),
      this._treeQuery,
    );
    const choose = (k, v) => {
      ed.setTreeParams({ species: k, h: v.height, color: '' });
      this._rev++;
    };
    return html` <select @change=${(e) => ed.setTreeMode(e.target.value)}>
        ${['off', 'delete', 'add', 'move'].map((m) => html`<option value=${m} ?selected=${ed.treeMode === m}>${t(`tree_${m}`)}</option>`)}
      </select>
      ${
        ed.treeMode === 'add'
          ? html`<input
                type="search"
                class="treesearch"
                placeholder=${t('tree_search')}
                .value=${this._treeQuery || ''}
                @input=${(e) => {
                  this._treeQuery = e.target.value;
                  this._rev++;
                }}
                @keydown=${(e) => {
                  // Enter takes the first species found
                  if (e.key === 'Enter' && this._treeQuery && found.length) choose(...found[0]);
                }}
              />
              <div class="treepick">
                ${found.map(
                  ([k, v]) =>
                    html`<button class=${ed.treeAdd.species === k ? 'on' : ''} title=${v.name} @click=${() => choose(k, v)}>
                      <img src=${treeThumb(v)} alt="" />
                      <span>${v.name}</span>
                    </button>`,
                )}
              </div>
              ${found.length ? nothing : html`<div class="hint">${t('tree_search_none')}</div>`}
              ${
                // the species that will be planted, when the search has taken it out of the list
                sp.name && !found.some(([k]) => k === ed.treeAdd.species)
                  ? html`<div class="hint">${t('tree_chosen')} : <b>${sp.name}</b></div>`
                  : nothing
              }
              <div class="row">
                ${wet ? html`<span>${t('tree_spread')}</span>` : nothing}
                <input
                  type="number"
                  min=${size(sp.minHeight ?? 1)}
                  max=${size(sp.maxHeight ?? 30)}
                  step=${wet ? 0.1 : 0.5}
                  .value=${String(size(ed.treeAdd.h))}
                  @change=${(e) => {
                    ed.setTreeParams({ h: (parseFloat(e.target.value) || size(sp.height || 8)) / wide });
                    this._rev++;
                  }}
                />
                m
              </div>
              ${
                bloom
                  ? html`<div class="row">
                      <label class="bnum"
                        >${t('tree_flower_color')}<input
                          type="color"
                          .value=${ed.treeAdd.color || bloom}
                          @change=${(e) => {
                            ed.setTreeParams({ color: e.target.value === bloom ? '' : e.target.value });
                            this._rev++;
                          }}
                      /></label>
                      <button
                        ?disabled=${!ed.treeAdd.color}
                        title=${t('reset')}
                        @click=${() => {
                          ed.setTreeParams({ color: '' });
                          this._rev++;
                        }}
                      >
                        ↺
                      </button>
                    </div>`
                  : nothing
              }`
          : nothing
      }
      ${
        ed.treeMode !== 'off'
          ? html`<div class="hint">${t(ed.treeMode === 'add' && wet ? 'tree_hint_water' : `tree_hint_${ed.treeMode}`)}</div>
              ${ed.treeMode === 'add' && wet ? html`<div class="hint">${t('tree_hint_best')}</div>` : nothing}`
          : nothing
      }
      <div class="row">
        <button ?disabled=${!this._canStep(true)} @click=${() => this._step(true)}>${t('undo')}</button>
        <button @click=${() => ed.treeReset()}>${t('tree_reset')}</button>
      </div>
      <div class="hint">${info.count} ${t('tree_count')} · ${info.removed} ${t('tree_removed')} · ${info.added} ${t('tree_added')}</div>`;
  }

  /** Name of a ground correction, in the list of the editor and on the view: its kind, its rank and its heights. */
  _opName(o, i, ops) {
    const t = this._t;
    const n = ops.slice(0, i + 1).filter((x) => x.type === o.type).length;
    if (o.type === 'wall') {
      // heights of its own at its last point: both ends are told
      const b = Number.isFinite(o.hi2) || Number.isFinite(o.lo2) ? ` · ${(o.lo2 ?? o.lo).toFixed(2)} → ${(o.hi2 ?? o.hi).toFixed(2)}` : '';
      return `${t('op_wall')} ${n} (${o.lo.toFixed(2)} → ${o.hi.toFixed(2)}${b} m)`;
    }
    if (o.type === 'terrace') return `${t('op_terrace')} ${n} (${o.alt.toFixed(2)} m)`;
    return `${t('op_brush')} ${n} (${t(`brush_${o.mode}`)})`;
  }

  _renderGround() {
    const t = this._t;
    const ed = this._editors;
    const tool = ed.tool;
    const ops = this._data.edits.terrain;
    // the selection of the editor is the one of the list: a correction clicked on the view shows up here
    let sel = ed.selOp;
    if (sel >= ops.length || (sel < 0 && ops.length)) sel = ops.length - 1;
    ed.selOp = sel;
    const op = ops[sel];
    // a wall given heights of its own at its last point: four altitudes instead of two
    const ends = !!op && op.type === 'wall' && (Number.isFinite(op.hi2) || Number.isFinite(op.lo2));
    const opName = (o, i) => this._opName(o, i, ops);
    if (!this._engine.terrainCfg) {
      return html` <div class="hint">${t('ground_needs_terrain')}</div>`;
    }
    const brush = tool.mode.startsWith('brush');
    // with a ground tool the corrections are drawn on the view: one kind of them can be shown alone
    const shown = tool.mode !== 'off';
    return html` <select @change=${(e) => ed.setTool(e.target.value)}>
        ${TOOLS.map((m) => html`<option value=${m} ?selected=${tool.mode === m}>${t(`tool_${m}`)}</option>`)}
      </select>
      ${
        brush
          ? html`<div class="row">
                <span>${t('op_r')}</span
                ><input
                  type="number"
                  min="0.5"
                  max="20"
                  step="0.5"
                  .value=${String(tool.r)}
                  @input=${(e) => ed.setToolParams({ r: parseFloat(e.target.value) || 3 })}
                />
                <span>${t(`brush_v_${tool.mode.slice(6)}`)}</span
                ><input
                  type="number"
                  step="0.05"
                  .value=${Number.isFinite(tool.v) ? String(tool.v) : ''}
                  @input=${(e) => ed.setToolParams({ v: parseFloat(e.target.value) })}
                />
              </div>
              <div class="hint">${t('brush_wheel')}</div>`
          : nothing
      }
      ${
        tool.mode === 'wall' || tool.mode === 'terrace'
          ? html`<div class="row">
              <button ?disabled=${tool.pts.length < (tool.mode === 'wall' ? 2 : 3)} @click=${() => ed.finishDraft()}>
                ${t('finish')} (${tool.pts.length})
              </button>
              <button @click=${() => ed.cancelDraft()}>${t('cancel')}</button>
            </div>`
          : nothing
      }
      ${tool.mode !== 'off' ? html`<div class="hint">${t(`tool_hint_${tool.mode}`)}</div>` : nothing}
      ${ed.moving(`op:${sel}`) ? html`<div class="hint">${t('move_hint')}</div>` : nothing}
      <label>${t('ops')}</label>
      ${
        ops.length
          ? html`${
                shown
                  ? html`<div class="row">
                        <span>${t('ops_show')}</span>
                        <select class="grow" @change=${(e) => ed.setShowOps(e.target.value)}>
                          ${['all', 'wall', 'terrace', 'brush'].map(
                            (k) =>
                              html`<option value=${k} ?selected=${ed.showOps === k}>
                                ${k === 'all' ? t('ops_show_all') : t(`op_${k}`)} (${ops.filter((o) => k === 'all' || o.type === k).length})
                              </option>`,
                          )}
                        </select>
                      </div>
                      ${ed.showOps !== 'all' ? html`<div class="hint">${t('ops_show_hint')}</div>` : nothing}`
                  : nothing
              }
              <select
                @change=${(e) => {
                  ed.selectOp(parseInt(e.target.value, 10));
                  this._rev++;
                }}
              >
                ${ops.map((o, i) => (!shown || ed.opShown(o, i) ? html`<option value=${i} ?selected=${i === sel}>${opName(o, i)}</option>` : nothing))}
              </select>
              ${
                op
                  ? html`${
                        op.type === 'wall'
                          ? html`${renderWallFacing(this, op, (patch) => ed.editOp(sel, patch))}
                              <label class="chk"
                                ><input
                                  type="checkbox"
                                  .checked=${ends}
                                  @change=${(e) => ed.editOp(sel, e.target.checked ? { hi2: op.hi, lo2: op.lo } : { hi2: undefined, lo2: undefined })}
                                />
                                ${t('wall_ends')}</label
                              >
                              ${ends ? html`<div class="hint">${t('wall_ends_hint')}</div>` : nothing}`
                          : nothing
                      }
                      <div class="grid">
                        ${OP_FIELDS[ends ? 'wall_ends' : op.type].map(
                          ([key, label, step]) =>
                            html`<span>${key === 'value' ? t(`brush_v_${op.mode}`) : t(label)}</span
                              ><input
                                type="number"
                                step=${step}
                                .value=${String(op[key])}
                                @change=${(e) => {
                                  const v = parseFloat(e.target.value);
                                  if (Number.isFinite(v)) ed.editOp(sel, { [key]: v });
                                }}
                              />`,
                        )}
                      </div>
                      <div class="row">
                        <button
                          class=${ed.moving(`op:${sel}`) ? 'on' : ''}
                          @click=${() => {
                            if (!ed.moving(`op:${sel}`)) return ed.startOpMove(sel);
                            ed.setMoveTool(null);
                            ed.setTool('select', false); // back to the tool that outlines the corrections
                          }}
                        >
                          ✥ ${t('move')}
                        </button>
                        <button @click=${() => ed.deleteOp(sel)}>${t('delete')}</button>
                        ${
                          op.type === 'wall'
                            ? html`<button @click=${() => ed.flipOp(sel)}>${t('flip')}</button>
                                <button @click=${() => ed.sectionOfOp(sel)}>${t('section')}</button>`
                            : nothing
                        }
                      </div>`
                  : nothing
              }`
          : html`<div class="hint">${t('no_ops')}</div>`
      }
      ${
        ed.section
          ? html`<canvas id="section" width="300" height="140"></canvas>
              <div class="hint">${t('section_legend')}</div>`
          : nothing
      }`;
  }

  /**
   * Views, general ones and those of the rooms alike: each is a row with its name to go there, a camera to make what
   * is on screen its default, and an arrow back to the view it started from. The camera of a room shows up once the
   * view is zoomed on it, since that is the only moment what is on screen is that room's view.
   */
  _renderViewsEditor() {
    const t = this._t;
    const eng = this._engine;
    const rv = this._data.edits.room_views;
    const icons = (set, restore) =>
      html`${set ? html`<button title=${t('view_set')} @click=${set}>📷</button>` : nothing}
      ${restore ? html`<button title=${t('view_restore')} @click=${restore}>↺</button>` : nothing}`;
    return html` <div class="hint">${t('views_hint')}</div>
      ${this._views.map(
        (n, i) =>
          html`<div class="row">
            ${
              this._viewEdit === eng.views[i].id
                ? html`<input
                    type="text"
                    .value=${eng.views[i].label || ''}
                    placeholder=${n}
                    @keydown=${(e) => e.key === 'Enter' && this._setViewLabel(i, e.target.value)}
                    @blur=${(e) => this._setViewLabel(i, e.target.value)}
                  />`
                : html`<button class="grow ${i === this._view && !this._focus ? 'on' : ''}" @click=${() => this._goView(i)}>${n}</button>
                    <button
                      title=${t('view_label')}
                      @click=${() => {
                        this._viewEdit = eng.views[i].id;
                        this._rev++;
                      }}
                    >
                      ✎
                    </button>`
            }
            ${icons(() => this._setView(i), eng.viewChanged(i) ? () => this._restoreView(i) : null)}
            <button
              title=${t('delete')}
              @click=${() => {
                eng.deleteView(i);
                this._edited(true);
              }}
            >
              ✕
            </button>
          </div>`,
      )}
      <div class="row">
        <input id="viewName" type="text" placeholder=${t('view_name')} />
        <button
          @click=${() => {
            const inp = this.renderRoot.querySelector('#viewName');
            this._view = this._engine.saveView(inp.value.trim());
            inp.value = '';
            this._edited(true);
          }}
        >
          ${t('save_view')}
        </button>
      </div>
      <div class="sub">${t('views_rooms')}</div>
      <div class="hint">${t('room_view_hint')}</div>
      ${eng.rooms.map(
        (r) =>
          html`<div class="row">
            <button class="grow ${this._focus === r.id ? 'on' : ''}" @click=${() => this._focusRoom(r.id)}>${r.name || r.id}</button>
            ${icons(this._focus === r.id ? () => this._saveRoomView(r.id) : null, rv[r.id] ? () => this._deleteRoomView(r.id) : null)}
          </div>`,
      )}`;
  }

  _renderEdit() {
    if (!this._editors || !this._engine.world) return nothing;
    const t = this._t;
    // entities of the layer being edited: the room zoomed on, or the general view
    const inLayer = this._entities.filter((s) => (this._focus ? s.scope === 'room' && entityRoom(s) === this._focus : s.scope !== 'room'));
    // zoomed on a room, the doors and windows of that room are the ones the panel offers
    const ops = this._engine.world.sd.openings.filter((o) => o.type !== 'opening' && (!this._focus || o.room === this._focus));
    return html`${this._sec('entities', `${t('entities')} (${inLayer.length})`, () => this._renderEntities())}
    ${this._sec('general', `${t('general')} (${this._data.edits.panel.length})`, () => renderGeneralEditor(this))}
    ${this._sec('alarms', t('alarms'), () => renderAlarmsEditor(this))}
    ${this._sec('zones', `${t('zones')} (${this._data.edits.zones.length})`, () => renderZonesEditor(this))}
    ${this._sec('cameras', `${t('cameras')} (${camerasOf(this).length})`, () => renderCamerasEditor(this))}
    ${this._sec('radars', `${t('radars')} (${radarsOf(this).length})`, () => renderRadarsEditor(this))}
    ${this._sec('ble', t('ble_title'), () => renderBleEditor(this))}
    ${this._sec('people', `${t('people')} (${peopleOf(this).length})`, () => renderPeopleEditor(this))}
    ${this._sec('pets', `${t('pets')} (${petsOf(this).length})`, () => renderPetsEditor(this))}
    ${this._sec('finds', `${t('finds')} (${(this._data.edits.finds || []).length})`, () => renderFindsEditor(this))}
    ${this._sec('energy', t('energy'), () => renderEnergyEditor(this))}
    ${this._sec('simulation', t('sim_title'), () => renderSimulationEditor(this))}
    ${this._sec('festive', t('feasts'), () => renderFestiveEditor(this))}
    ${this._sec('appliances', `${t('appliances')} (${appliancesOf(this).length})`, () => renderAppliancesEditor(this))}
    ${this._sec('vehicles', `${t('vehicles')} (${vehiclesOf(this).length})`, () => renderVehiclesEditor(this))}
    ${this._sec('objects', `${t('objects')} (${objectsOf(this).length})`, () => renderObjectsEditor(this))}
    ${this._sec('rooms', t('rooms'), () => renderRooms(this))}
    ${this._sec('roofs', `${t('roofs')} (${this._data.edits.roofs.length})`, () => renderRoofs(this))}
    ${this._sec('solar', `${t('solar')} (${(this._data.edits.solar || []).length})`, () => renderSolarEditor(this))}
    ${this._sec('openings', `${t('openings')} (${ops.length})`, () => renderOpenings(this))} ${renderRoomOpeningWindow(this)}
    ${this._sec('pools', `${t('pools')} (${this._data.edits.pools.length})`, () => renderPools(this))}
    ${this._sec('sea', t('sea'), () => renderSea(this))}
    ${this._vacuum ? this._sec('vacuum', t('vac_setup'), () => renderVacuumSetup(this)) : nothing}
    ${this._sec('irrigation', t('irrigation'), () => renderIrrigation(this))} ${this._sec('fences', t('fences'), () => renderFences(this))}
    ${this._sec('gates', `${t('gates')} (${this._data.edits.gates.length})`, () => renderGates(this))}
    ${this._sec('paths', `${t('paths')} (${this._data.edits.paths.length})`, () => renderPaths(this))}
    ${this._sec('leds', `${t('leds')} (${this._data.edits.leds.length})`, () => renderLeds(this))}
    ${this._sec('terraces', `${t('terraces')} (${this._data.edits.terraces.length})`, () => renderTerraces(this))}
    ${this._sec('beds', `${t('beds')} (${this._data.edits.beds.length})`, () => renderBeds(this))}
    ${this._sec('outdoor', t('outdoor'), () => this._renderOutdoor())} ${this._sec('trees', t('trees'), () => this._renderTrees())}
    ${this._sec('ground', t('ground'), () => this._renderGround())} ${this._sec('views', t('views'), () => this._renderViewsEditor())}`;
  }

  _renderSim() {
    const t = this._t;
    const s = this._sim;
    const env = this._engine && this._engine.env;
    const st = env ? env.state : {};
    const pct = (v) => `${Math.round(v * 100)} %`;
    return html`
      ${this._range(t('sim_hour'), s.hour, 0, 24, 0.05, (v) => this._setSim({ hour: v }), fmtHour, true)}
      <label class="chk"
        ><input type="checkbox" .checked=${s.play} @change=${(e) => this._togglePlay(e.target.checked)} /> ${t('sim_play')}</label
      >
      ${this._range(
        t('sim_date'),
        s.doy,
        1,
        365,
        1,
        (v) => this._setSim({ doy: v }),
        (v) => `${fmtDoy(v, this._hass.language)} · ${t(`season_${seasonKey(v, this._climate)}`)}`,
        true,
      )}
      <label
        >${t('sim_weather')}<select
          @change=${(e) =>
            this._setSim({
              weather: e.target.value,
              cloud: undefined,
              precip: undefined,
              wind: undefined,
              temp: undefined,
              snowCover: undefined,
            })}
        >
          ${Object.keys(WEATHER_PRESETS).map((k) => html`<option value=${k} ?selected=${k === s.weather}>${t(`weather_${k}`)}</option>`)}
        </select></label
      >
      ${this._range(t('sim_cloud'), s.cloud ?? st.cloud ?? 0, 0, 1, 0.01, (v) => this._setSim({ cloud: v }), pct, true)}
      ${this._range(t('sim_precip'), s.precip ?? st.precip ?? 0, 0, 1, 0.01, (v) => this._setSim({ precip: v }), pct, true)}
      ${this._range(t('sim_wind'), s.wind ?? st.wind ?? 0, 0, 1, 0.01, (v) => this._setSim({ wind: v }), pct, true)}
      ${this._range(
        t('sim_wind_bearing'),
        s.windBearing ?? st.windBearing ?? 270,
        0,
        355,
        5,
        (v) => this._setSim({ windBearing: v }),
        (v) => `${t('compass').split(',')[compassIndex(v)]} · ${v}°`,
        true,
      )}
      ${this._range(
        t('sim_temp'),
        s.temp ?? st.temp ?? 15,
        -10,
        35,
        1,
        (v) => this._setSim({ temp: v }),
        (v) => `${v} °C`,
        true,
      )}
      ${this._range(t('sim_snow'), s.snowCover ?? (env ? env.snowCover : 0), 0, 1, 0.01, (v) => this._setSim({ snowCover: v }), pct, true)}
      ${this._range(t('sim_ice'), s.ice ?? (env ? env.ice : 0), 0, 1, 0.01, (v) => this._setSim({ ice: v }), pct, true)}
    `;
  }

  _renderPreview() {
    const t = this._t;
    const p = this._preview || {};
    const sim = this._simMode;
    const chip = (kind, key, label) =>
      html`<button class=${!sim && p[kind] === key ? 'on' : ''} @click=${() => this._setPreview(kind, key)}>${label}</button>`;
    return html`
      <div class="hint">${t(sim ? 'preview_hint_sim' : 'preview_hint')}</div>
      <label>${t('preview_season')}</label>
      <div class="chips">${seasonsOf(this._climate).map((k) => chip('season', k, t(`season_${k}`)))}</div>
      <label>${t('preview_weather')}</label>
      <div class="chips">${PREVIEW.weather.map((k) => chip('weather', k, t(`weather_${k}`)))}</div>
      <label>${t('preview_hour')}</label>
      <div class="chips">${Object.keys(PREVIEW.hour).map((k) => chip('hour', k, t(`hour_${k}`)))}</div>
      ${renderFeastChips(this, chip)}
      <label>${t('simulation')}</label>
      <div class="row">
        <input
          type="date"
          .value=${doyToDate(this._previewDoy)}
          @change=${(e) => {
            const doy = dateToDoy(e.target.value);
            if (doy) this._setPreviewDay({ doy });
          }}
        />
        <button class=${this._dayPlaying ? 'on' : ''} @click=${() => this._togglePreviewDay(!this._dayPlaying)}>
          ${this._dayPlaying ? '⏸' : '▶'} 24 h
        </button>
      </div>
      ${this._range(t('sim_hour'), this._previewHour, 0, 24, 0.05, (v) => this._setPreviewDay({ at: v }), fmtHour, true)}
      ${this._preview ? html`<button @click=${() => this._endPreview()}>${t('preview_live')}</button>` : nothing}
    `;
  }

  _renderVacuum() {
    const t = this._t;
    const id = this._vacuum;
    if (!this._vacMode || !id) return nothing;
    const st = this._hass.states[id];
    const active = VACUUM_ACTIVE.has(st.state);
    const names = [...this._vacSel].map((r) => (this._engine.rooms.find((x) => x.id === r) || {}).name).filter(Boolean);
    const ctl = this._vac;
    const total = ctl ? ctl.total() : null;
    const room = ctl ? ctl.activeRoom() : null;
    return html`<div class="vacbar" @pointerdown=${(e) => e.stopPropagation()}>
      <div>
        <b>${st.attributes.friendly_name || id}</b> · ${this._stateText(st)}
        ${st.attributes.battery_level != null ? html` · 🔋 ${st.attributes.battery_level} %` : nothing}
      </div>
      ${
        total !== null
          ? html`<div>
              ${t('vac_progress')} ${Math.round(total * 100)} %${room ? ` · ${room.name} ${Math.round(room.pct * 100)} %` : ''}
              ${ctl.sim ? html`<span class="hint"> · ${t('vac_estimated')}</span>` : nothing}
            </div>`
          : nothing
      }
      ${ctl && ctl.error ? html`<div class="hint err">⚠ ${ctl.errorText || t('vac_error')}</div>` : nothing}
      <div class="hint">${names.length ? names.join(', ') : t('vac_pick')}</div>
      ${this._vacMsg ? html`<div class="hint err">${this._vacMsg}</div>` : nothing}
      <div class="row">
        <button class="primary" ?disabled=${!names.length} @click=${() => this._vacClean()}>${t('vac_clean')} (${names.length})</button>
        <button @click=${() => this._vacCall(active ? 'pause' : 'start')}>${t(active ? 'vac_pause' : 'vac_start')}</button>
        <button @click=${() => this._vacCall('return_to_base')}>${t('vac_dock')}</button>
        <button @click=${() => this._toggleVacMode()}>✕</button>
      </div>
    </div>`;
  }

  _goView(i) {
    this._view = i;
    this._focus = null;
    this._engine.goToView(i);
    this._rev++;
  }

  _renderLeft() {
    if (this._status !== 'ready' || !this._engine || !this._engine.world) return nothing;
    return html`<div class="left">${this._renderLevels()} ${renderGeneral(this)} ${renderRoomPanel(this)}</div>`;
  }

  _renderLevels() {
    const eng = this._engine;
    if (!this._config.show_levels || this._status !== 'ready' || !eng || !eng.world) return nothing;
    const t = this._t;
    const vis = eng.visibility;
    const chip = (label, on, cb) => html`<button class=${on ? 'on' : ''} @click=${cb}>${label}</button>`;
    return html`<div class="levels">
        ${eng.world.roof ? chip(t('roof'), vis.roof, () => (eng.setRoof(!vis.roof), this._rev++)) : nothing}
        ${
          eng.world.sd.levels.length > 1
            ? eng.world.sd.levels.map((lv) =>
                chip(lv.name || lv.id, vis.levels[lv.id] !== false, () => (eng.setLevel(lv.id, vis.levels[lv.id] === false), this._rev++)),
              )
            : nothing
        }
        ${renderLayerChip(this)}
      </div>
      ${renderLayerLegend(this)}`;
  }

  _renderPanel() {
    const t = this._t;
    if (!this._panel) return nothing;
    const title = {
      setup: t('setup'),
      edit: t('editor'),
      sim: t('simulation'),
      preview: t('preview'),
      demo: t('demo'),
      builder: t('b_title'),
    }[this._panel];
    const body = {
      setup: () => this._renderSetup(),
      edit: () => this._renderEdit(),
      sim: () => this._renderSim(),
      preview: () => this._renderPreview(),
      demo: () => this._renderDemo(),
      builder: () => renderBuilder(this),
    }[this._panel]();
    return html`<div class=${this._panel === 'builder' ? 'panel wide' : 'panel'} @pointerdown=${(e) => e.stopPropagation()}>
      <div class="head">
        <b>${title}</b>
        <span>
          ${this._undoScope ? this._stepButtons() : nothing}
          ${
            this._info && this._info.locked && ['setup', 'edit', 'builder'].includes(this._panel)
              ? html`<button class="x" title=${t('lock_now')} @click=${() => this._lockNow()}>🔒</button>`
              : nothing
          }
          <button class="x" title=${t('close')} @click=${() => this._togglePanel(this._panel)}>✕</button>
        </span>
      </div>
      <div class="pbody">
        ${body}
        ${
          this._msg && ['setup', 'edit', 'builder'].includes(this._panel)
            ? html`<div class=${this._msg.startsWith(t('error')) ? 'msg bad' : 'msg'}>${this._msg}</div>`
            : nothing
        }
      </div>
    </div>`;
  }

  render() {
    const t = this._t;
    const ready = this._status === 'ready';
    this._winSec = null;
    this._winItem = null;
    const tb = (icon, title, active, cb, show = true) =>
      show
        ? html`<button class=${`tb ${active ? 'on' : ''}`} title=${title} @click=${cb}><ha-icon .icon=${icon}></ha-icon></button>`
        : nothing;
    // one button per robot: a tap chooses it and shows its panel (again: hides it)
    const vacBtn = (vac) => {
      const ctl = this._vacs && this._vacs.get(vac);
      const vacSt = this._hass.states[vac];
      const vacTotal = ctl ? ctl.total() : null;
      const vacErr = !!(ctl && ctl.error);
      const on = this._vacMode && this._vacuum === vac;
      return html`<button
        class=${`tb vac ${on ? 'on' : ''} ${vacErr ? 'err' : ''} ${vacTotal === null && VACUUM_ACTIVE.has(vacSt.state) ? 'busy' : ''}`}
        title=${`${vacSt.attributes.friendly_name || vac} · ${this._stateText(vacSt)}${vacTotal !== null ? ` · ${Math.round(vacTotal * 100)} %` : ''}${vacErr ? ` · ${ctl.errorText}` : ''}`}
        @click=${() => {
          if (this._vacMode && this._vacuum !== vac) this._toggleVacMode(); // leave the rooms of the other robot
          this._vacCur = vac;
          this._toggleVacMode();
        }}
      >
        ${
          vacTotal !== null
            ? html`<svg class="ring" viewBox="0 0 40 40">
                <circle class="bg" cx="20" cy="20" r="18"></circle>
                <circle
                  class="fg"
                  cx="20"
                  cy="20"
                  r="18"
                  stroke-dasharray=${`${(vacTotal * 113.1).toFixed(1)} 113.1`}
                  transform="rotate(-90 20 20)"
                ></circle>
              </svg>`
            : nothing
        }
        <ha-icon icon=${vacErr ? 'mdi:alert' : 'mdi:robot-vacuum'}></ha-icon>
      </button>`;
    };
    if (this._inPicker) return html`<ha-card><img class="picture" src=${PREVIEW_IMG} alt="House View" /></ha-card>`;
    return html` <ha-card>
      <div class="wrap">
        <div id="view"></div>
        ${renderPerf(this)}
        ${this._status === 'empty' || this._status === 'error' ? html`<img class="picture back" src=${PREVIEW_IMG} alt="" />` : nothing}
        ${this._renderAnchors()} ${renderZoneThumbs(this)} ${this._renderTags()} ${renderRoomAlarms(this)} ${renderWindowAlerts(this)}
        ${renderColdPins(this)} ${renderPeopleLabels(this)} ${renderFindPulse(this)} ${renderVehicleChips(this)} ${this._renderLeft()}
        ${
          ready && this._config.show_views && this._views.length > 1
            ? html`<div class="views">
                ${this._views.map((n, i) => html`<button class=${i === this._view ? 'on' : ''} @click=${() => this._goView(i)}>${n}</button>`)}
              </div>`
            : nothing
        }
        <div class="toolbar">
          ${
            this._newBuild
              ? html`<button class="tb newer" title=${t('card_update')} @click=${() => this._reloadPage()}>
                  <ha-icon icon="mdi:update"></ha-icon>
                </button>`
              : nothing
          }
          ${
            this._saveErr
              ? html`<button class="tb unsaved" title=${t('save_failed')} @click=${() => this._saveErrOpen(!this._saveErr.open)}>
                  <ha-icon icon="mdi:content-save-alert"></ha-icon>
                </button>`
              : nothing
          }
          ${
            this._canEdit && githubState(this._info && this._info.github_sync) === 'differs'
              ? html`<button
                  class="tb ghsign"
                  title=${t('github_differs')}
                  @click=${() => {
                    this._ghOpen = true;
                    if (this._panel !== 'setup') this._guardedPanel('setup');
                  }}
                >
                  <ha-icon icon="mdi:cloud-alert"></ha-icon>
                </button>`
              : nothing
          }
          ${ready ? renderAlarmBadge(this) : nothing} ${ready ? this._vacuumIds.map(vacBtn) : nothing}
          ${this._toolItems(ready)
            .filter((it) => it.show && this._inBar(it.key))
            .map((it) => tb(it.icon, it.label, it.on, it.action))}
          ${this._menuShown(ready) ? tb('mdi:dots-vertical', t('menu'), this._menuOpen, () => this._toggleMenu()) : nothing}
        </div>
        ${this._menuOpen ? this._renderMenu(ready) : nothing}
        <div class="tip" style="display: none"></div>
        ${this._year ? html`<div class="year-chip">📅 ${fmtDoy(this._year.doy, this._hass.language)}</div>` : nothing}
        ${this._status === 'loading' ? html`<div class="overlay">${t('loading')}</div>` : nothing}
        ${this._status === 'error' ? html`<div class="overlay err">${this._error}</div>` : nothing}
        ${
          this._status === 'empty'
            ? html`<div class="overlay">
                <div>
                  ${t('empty')}<br />${this._canEdit ? t('empty_admin') : ''}
                  ${this._canEdit ? html`<br /><button class="open-setup" @click=${() => this._guardedPanel('setup')}>⚙ ${t('setup')}</button>` : nothing}
                </div>
              </div>`
            : nothing
        }
        ${
          this._editing && this._focus && ready
            ? html`<div class="layer-banner">
                ✎ ${t('layer_room')} : ${(this._engine.rooms.find((r) => r.id === this._focus) || {}).name || this._focus}
                <small>${t('layer_room_banner')}</small>
              </div>`
            : nothing
        }
        ${renderReplayBar(this)} ${renderFind(this)} ${renderVoice(this)} ${renderSummary(this)} ${renderNetwork(this)}
        ${renderEnergy(this)} ${renderKioskVeil(this)} ${this._renderPanel()} ${this._renderWindows()} ${this._renderVacuum()}
        ${this._renderSaveError()} ${this._renderLock()} ${ready ? renderAlarmList(this) : nothing} ${renderAlarmBanner(this)}
        ${renderEggHunt(this)} ${renderGuestNotice(this)} ${renderCalibration(this)} ${renderAquariumDialog(this)} ${renderLinkDialog(this)}
        ${renderCameraDialog(this)} ${renderApplianceDialog(this)} ${renderVehicleDialog(this)}
        ${
          this._focus && ready && !this._vacMode
            ? html`<div class="back-row">
                <button class="back" @click=${() => this._unfocus()}>
                  ← ${(this._engine.rooms.find((r) => r.id === this._focus) || {}).name || ''}
                </button>
              </div>`
            : nothing
        }
        ${
          this._preview && this._panel !== 'preview'
            ? html`<button class="back preview" @click=${() => this._endPreview()}>
                ${t('preview')} :
                ${[
                  this._preview.feast && t(`feast_${this._preview.feast}`),
                  this._preview.season && t(`season_${this._preview.season}`),
                  this._preview.weather && t(`weather_${this._preview.weather}`),
                  this._preview.hour && t(`hour_${this._preview.hour}`),
                ]
                  .filter(Boolean)
                  .join(', ')}
                ✕
              </button>`
            : nothing
        }
      </div>
    </ha-card>`;
  }

  static styles = css`
    ha-card {
      overflow: hidden;
    }
    .wrap {
      position: relative;
      width: 100%;
      height: 70vh;
      background: #1b2330;
    }
    #view {
      position: absolute;
      inset: 0;
    }
    #view canvas {
      display: block;
      width: 100%;
      height: 100%;
      touch-action: none;
    }
    .picture {
      display: block;
      width: 100%;
      height: auto;
    }
    .picture.back {
      position: absolute;
      inset: 0;
      height: 100%;
      object-fit: cover;
    }
    .overlay {
      pointer-events: none; /* never hide the toolbar / views buttons below */
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 16px;
      color: #dfe6f0;
      background: rgba(16, 21, 28, 0.7);
    }
    .overlay .open-setup {
      pointer-events: auto;
      margin-top: 12px;
      padding: 6px 14px;
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.3);
      background: var(--primary-color, #03a9f4);
      color: #fff;
      font: inherit;
      cursor: pointer;
    }
    .overlay.err {
      color: #ff9b9b;
    }
    .views {
      position: absolute;
      left: 8px;
      bottom: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      max-width: calc(100% - 60px);
    }
    /* left column: the level buttons, then the general sensors and actuators */
    .left {
      position: absolute;
      left: 8px;
      top: 8px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      max-width: calc(100% - 220px);
      max-height: calc(100% - 60px);
      pointer-events: none;
    }
    .left > * {
      pointer-events: auto;
    }
    .levels {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .general.room {
      border-top: 1px solid rgba(255, 255, 255, 0.25);
      padding-top: 6px;
    }
    .general .rname {
      font-size: 12px;
      font-weight: 600;
      color: #fff;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
    }
    .general {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      overflow-y: auto;
      max-height: 100%;
    }
    .gen {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(20, 26, 36, 0.72);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 14px;
      padding: 3px 10px 3px 6px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
      backdrop-filter: blur(4px);
      white-space: nowrap;
    }
    .gen ha-state-icon {
      --mdc-icon-size: 18px;
      display: flex;
    }
    .gen small {
      opacity: 0.7;
    }
    .gen.on ha-state-icon {
      color: #ffd54f;
    }
    .gen.alarm {
      background: rgba(198, 40, 40, 0.85);
    }
    .tb.alarm.ok {
      background: #2e7d32;
      border-color: transparent;
    }
    .tb.alarm.raised {
      background: #c62828;
      border-color: transparent;
      width: auto;
      padding: 0 8px;
      gap: 3px;
      border-radius: 16px;
      animation: alarm-pulse 1.6s ease-in-out infinite;
    }
    .tb.alarm .count {
      font-size: 12px;
      line-height: 1;
      font-weight: 600;
    }
    @keyframes alarm-pulse {
      50% {
        box-shadow: 0 0 0 4px rgba(198, 40, 40, 0.35);
      }
    }
    .ralarm {
      position: absolute;
      left: 0;
      top: 0;
      display: none;
      align-items: center;
      gap: 2px;
      pointer-events: auto;
      cursor: pointer;
      background: #c62828;
      color: #fff;
      border: 2px solid rgba(255, 255, 255, 0.85);
      border-radius: 14px;
      padding: 2px 7px 2px 4px;
      font: inherit;
      font-size: 12px;
      font-weight: 700;
      box-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
      animation: alarm-pulse 1.6s ease-in-out infinite;
    }
    .ralarm[style*='translate'] {
      display: inline-flex;
    }
    .ralarm ha-icon {
      --mdc-icon-size: 16px;
      display: flex;
    }
    /* a window in alert (Window Airing): a red pictogram over it, lit when the window itself is (ui-general.js) */
    .walert {
      position: absolute;
      left: 0;
      top: 0;
      display: none;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      padding: 0;
      pointer-events: auto;
      cursor: pointer;
      background: #fff;
      color: #c62828;
      border: 2px solid #c62828;
      border-radius: 50%;
      box-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
      transition:
        background 0.3s ease-in-out,
        color 0.3s ease-in-out,
        box-shadow 0.3s ease-in-out;
    }
    .walert.lit {
      background: #c62828;
      color: #fff;
      box-shadow: 0 0 0 5px rgba(198, 40, 40, 0.35);
    }
    .walert[style*='translate'] {
      display: inline-flex;
    }
    .walert ha-icon {
      --mdc-icon-size: 20px;
      display: flex;
    }
    .alarm-list .all {
      margin-left: auto;
      margin-right: 6px;
      text-decoration: underline;
      opacity: 0.85;
    }
    .alarm-list {
      position: absolute;
      right: 8px;
      top: 48px;
      z-index: 3;
      width: min(340px, calc(100% - 16px));
      /* the card may have no height of its own yet (aspect ratio, first render): the list is held by the viewport
         too, or the percentage gives way, the list is never cut off and the alarms run over one another */
      max-height: calc(100% - 60px);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: rgba(20, 26, 36, 0.94);
      color: #fff;
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 13px;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.4);
    }
    .alarm-list .body {
      overflow-y: auto;
      overscroll-behavior: contain;
      min-height: 0;
      max-height: 60vh;
    }
    .alarm-list .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex: 0 0 auto;
      margin: -8px -10px 4px;
      padding: 8px 10px 4px;
      background: #141a24;
      border-radius: 10px 10px 0 0;
    }
    .alarm-list .al {
      display: flex;
      align-items: center;
      gap: 4px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      padding: 4px 0;
    }
    .alarm-list .al.ignored {
      opacity: 0.6;
    }
    .alarm-list .ign {
      opacity: 0.55;
    }
    .alarm-list .ign.crit {
      opacity: 1;
      color: #ff5252;
    }
    .alarm-list button {
      background: none;
      border: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .alarm-list .name {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
    }
    .alarm-list .name ha-state-icon {
      color: #ff8a80;
    }
    .alarm-list .al.ignored ha-state-icon {
      color: inherit;
    }
    .alarm-list small {
      opacity: 0.7;
    }
    .alarm-list summary {
      cursor: pointer;
      margin-top: 6px;
      opacity: 0.8;
    }
    .zthumb {
      position: absolute;
      left: 0;
      top: 0;
      transform-origin: 0 0;
      pointer-events: none;
      overflow: hidden;
      border-radius: 2px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .zthumb > * {
      display: block;
      flex: none;
    }
    .zthumb.zlink {
      flex-direction: column;
      gap: 4px;
      background: rgba(255, 179, 71, 0.85);
      color: #1b1b1b;
      font-weight: 600;
      font-size: 34px;
      text-align: center;
    }
    .zthumb.zlink ha-icon {
      --mdc-icon-size: 96px;
    }
    .dialog .box.wide {
      width: min(92%, 900px);
      height: min(88%, 700px);
      display: flex;
      flex-direction: column;
    }
    .dialog {
      position: absolute;
      inset: 0;
      z-index: 5;
      background: rgba(0, 0, 0, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .dialog .box {
      width: min(1100px, calc(100% - 24px));
      max-height: calc(100% - 24px);
      overflow: auto;
      background: var(--card-background-color, #1c1f26);
      color: var(--primary-text-color, #fff);
      border-radius: 12px;
      padding: 8px;
    }
    .dialog .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex: none;
      position: sticky;
      top: -8px;
      z-index: 1;
      margin: -8px -8px 0;
      padding: 10px 12px 8px;
      background: var(--card-background-color, #1c1f26);
      border-radius: 12px 12px 0 0;
    }
    .dialog .x {
      background: none;
      border: none;
      color: inherit;
      font-size: 16px;
      cursor: pointer;
    }
    .dialog .x.on {
      color: var(--state-light-active-color, #fdd835);
    }
    .menu-back {
      position: absolute;
      inset: 0;
      z-index: 5;
    }
    .menu-pop {
      position: absolute;
      top: 46px;
      right: 8px;
      z-index: 6;
      min-width: 220px;
      background: #1a212d;
      color: #e6edf5;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 10px;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
      padding: 4px 0;
      display: flex;
      flex-direction: column;
      font-size: 13px;
    }
    .menu-pop .mh {
      padding: 6px 12px 2px;
      font-size: 11px;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .menu-pop .mi {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 7px 12px;
      background: none;
      border: none;
      color: inherit;
      text-align: left;
      cursor: pointer;
      font: inherit;
      --mdc-icon-size: 20px;
    }
    .menu-pop .mi span {
      flex: 1;
    }
    .menu-pop .mi:hover {
      background: rgba(255, 255, 255, 0.08);
    }
    .menu-pop .mi.on {
      color: var(--primary-color, #03a9f4);
    }
    .menu-pop .ck {
      flex: none !important;
    }
    .year-chip {
      position: absolute;
      top: 52px;
      right: 8px;
      z-index: 2;
      background: rgba(20, 26, 36, 0.82);
      color: #fff;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 600;
      pointer-events: none;
    }
    .layer-banner {
      position: absolute;
      top: 8px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 3;
      background: rgba(198, 40, 40, 0.92);
      color: #fff;
      padding: 5px 14px;
      border-radius: 14px;
      font-size: 13px;
      font-weight: 600;
      pointer-events: none;
      text-align: center;
    }
    .layer-banner small {
      display: block;
      font-weight: 400;
      font-size: 11px;
    }
    :is(.panel, .win) .layer-hint {
      border-left: 3px solid rgba(255, 255, 255, 0.3);
      padding: 4px 8px;
      font-size: 12px;
      opacity: 0.9;
    }
    :is(.panel, .win) .layer-hint.room {
      border-left-color: #e53935;
      background: rgba(229, 57, 53, 0.15);
    }
    :is(.panel, .win) .row-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      text-align: left;
      margin-bottom: 3px;
    }
    :is(.panel, .win) .row-btn span:first-of-type {
      flex: 1;
    }
    :is(.panel, .win) .row-btn ha-icon {
      --mdc-icon-size: 18px;
    }
    :is(.panel, .win) .swatch {
      width: 14px;
      height: 14px;
      border-radius: 3px;
      border: 1px solid rgba(255, 255, 255, 0.4);
    }
    :is(.panel, .win) button.danger {
      color: #ff8a80;
      margin-top: 8px;
    }
    :is(.panel, .win) .badge {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      border-radius: 9px;
      padding: 0 6px;
      font-size: 11px;
    }
    :is(.panel, .win) .zone {
      border-left: 2px solid rgba(255, 255, 255, 0.12);
      padding-left: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 6px;
    }
    :is(.panel, .win) .zone.open {
      border-left-color: var(--primary-color, #03a9f4);
    }
    .views button,
    .levels button,
    .tb {
      background: rgba(20, 26, 36, 0.72);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 14px;
      padding: 4px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
      backdrop-filter: blur(4px);
    }
    .views button.on,
    .levels button.on,
    .tb.on {
      background: var(--primary-color, #03a9f4);
      border-color: transparent;
    }
    .toolbar {
      position: absolute;
      right: 8px;
      top: 8px;
      z-index: 2;
      display: flex;
      gap: 6px;
    }
    .tb {
      position: relative;
      width: 32px;
      height: 32px;
      padding: 0;
      font-size: 15px;
      line-height: 0;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .tb ha-icon {
      --mdc-icon-size: 18px;
      width: 18px;
      height: 18px;
      display: block;
    }
    .tb .ring {
      position: absolute;
      inset: -5px;
      width: calc(100% + 10px);
      height: calc(100% + 10px);
      pointer-events: none;
    }
    .tb .ring circle {
      fill: none;
      stroke-width: 3;
    }
    .tb .ring .bg {
      stroke: rgba(255, 255, 255, 0.22);
    }
    .tb .ring .fg {
      stroke: var(--primary-color, #03a9f4);
      stroke-linecap: round;
      transition: stroke-dasharray 0.6s;
    }
    .tb.err {
      background: #d32f2f;
      animation: blink 0.9s steps(2) infinite;
    }
    @keyframes blink {
      50% {
        opacity: 0.45;
      }
    }
    .rtag {
      position: absolute;
      left: 0;
      top: 0;
      display: none;
      pointer-events: none;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 600;
      color: #fff;
      background: rgba(16, 21, 28, 0.78);
      white-space: nowrap;
    }
    .rtag[style*='translate'] {
      display: block;
    }
    .rtag.done {
      background: rgba(46, 160, 67, 0.9);
    }
    .rtag.warn {
      background: #d32f2f;
      padding: 3px;
      border-radius: 50%;
      line-height: 0;
      animation: blink 0.9s steps(2) infinite;
    }
    .rtag.warn ha-icon {
      --mdc-icon-size: 18px;
      display: block;
      width: 18px;
      height: 18px;
    }
    :is(.panel, .win) .sw {
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      margin-right: 5px;
      vertical-align: middle;
    }
    /* a kind without a picture in a picker: a patch of its colour in place of the picture */
    :is(.panel, .win) .sw.big {
      width: 42px;
      height: 42px;
      margin: 0;
      border-radius: 5px;
    }
    :is(.panel, .win) .pair {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    :is(.panel, .win) .pair input {
      min-width: 0;
      flex: 1;
    }
    :is(.panel, .win) .roomblk {
      margin-bottom: 8px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--divider-color, #0002);
    }
    :is(.panel, .win) .roomblk .row-btn {
      margin-left: 10px;
      width: calc(100% - 10px);
    }
    :is(.panel, .win) .ell {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    :is(.panel, .win) .grid.rooms {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    }
    :is(.panel, .win) .grid.rooms span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      cursor: default;
    }
    /* the panels of a field: one button per place of the grid */
    /* the timer of an appliance, over its model */
    .rtag.time,
    .rtag.watt,
    .rtag.done {
      font-variant-numeric: tabular-nums;
    }
    /* what a panel gives, written on it */
    .rtag.watt {
      font-size: 10px;
      padding: 1px 4px;
      color: #ffd54f;
    }
    .rtag.done {
      color: #43d17a;
    }
    /* a car that has left: over its outline how far it is, and its chip at the edge of the view, on its side */
    .rtag.away {
      border: 1px dashed rgba(255, 255, 255, 0.55);
      font-weight: 500;
      font-variant-numeric: tabular-nums;
    }
    .vchip {
      position: absolute;
      left: 0;
      top: 0;
      display: none;
      align-items: center;
      gap: 5px;
      max-width: 200px;
      box-sizing: border-box;
      pointer-events: auto;
      cursor: pointer;
      padding: 4px 10px;
      border: 1px dashed rgba(255, 255, 255, 0.55);
      border-radius: 14px;
      background: rgba(16, 21, 28, 0.78);
      color: #fff;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      backdrop-filter: blur(4px);
      --mdc-icon-size: 16px;
    }
    .vchip[style*='translate'] {
      display: inline-flex;
    }
    .vchip span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vchip small {
      font-weight: 400;
      opacity: 0.85;
    }
    .vchip.bad {
      border-color: #e53935;
    }
    .vchip .vdir {
      --mdc-icon-size: 12px;
      opacity: 0.8;
    }
    .vchip .vwarn {
      color: #e53935;
      animation: blink 0.9s steps(2) infinite;
    }
    .vchip .vlow {
      color: #fb8c00;
      animation: blink 1.2s steps(2) infinite;
    }
    /* the window of a car: its picture, then a line per thing it says */
    .box.veh {
      width: min(420px, 94vw);
    }
    .vehpic {
      align-self: center;
      max-width: 100%;
      max-height: 220px;
      border-radius: 6px;
    }
    .vehline {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 2px;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 14px;
      text-align: left;
      cursor: pointer;
    }
    .vehline[disabled] {
      cursor: default;
    }
    .vehline.bad {
      color: #e53935;
      font-weight: 600;
    }
    .vehline.low {
      color: #fb8c00;
    }
    .appbar.low i {
      background: #fb8c00;
    }
    .appbody {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px;
    }
    .approw {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }
    .appstate.run {
      color: #7fd1ff;
    }
    .appstate.bad {
      color: #e53935;
      font-weight: 600;
    }
    .appbar {
      flex: 1;
      height: 6px;
      border-radius: 3px;
      background: rgba(255, 255, 255, 0.15);
      overflow: hidden;
    }
    .appbar i {
      display: block;
      height: 100%;
      background: #7fd1ff;
    }
    .appthumb {
      align-self: center;
      max-height: 180px;
      max-width: 100%;
      border-radius: 6px;
    }
    /* a camera: the eye, then a badge per thing seen */
    .anchor.cam {
      gap: 3px;
    }
    .anchor.cam .det {
      display: inline-flex;
      align-items: center;
      gap: 1px;
      --mdc-icon-size: 13px;
    }
    .anchor.cam .det small {
      font-size: 9px;
    }
    .anchor.cam.alert {
      box-shadow: 0 0 0 1px var(--c, #e53935);
    }
    .box.cam {
      width: min(900px, 94vw);
    }
    :is(.panel, .win) .pgrid {
      display: flex;
      flex-direction: column;
      gap: 3px;
      margin: 4px 0;
      overflow-x: auto;
    }
    :is(.panel, .win) .prow {
      display: flex;
      gap: 3px;
    }
    :is(.panel, .win) .pcell {
      flex: 0 0 auto;
      width: 24px;
      height: 32px;
      padding: 0;
      font-size: 10px;
      border-radius: 3px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.25);
      color: inherit;
      cursor: pointer;
    }
    :is(.panel, .win) .pcell.serial {
      border-color: #ffb347;
    }
    :is(.panel, .win) .pcell.linked {
      background: rgba(255, 179, 71, 0.45);
      border-color: #ffb347;
    }
    :is(.panel, .win) .pcell.off {
      opacity: 0.35;
    }
    :is(.panel, .win) .pcell.sel {
      outline: 2px solid var(--primary-color, #03a9f4);
    }
    :is(.panel, .win) .ent-head ha-icon {
      --mdc-icon-size: 18px;
      display: flex;
    }
    :is(.panel, .win) .err {
      color: #ff9b9b;
    }
    .tb.busy {
      animation: pulse 1.6s infinite;
    }
    @keyframes pulse {
      50% {
        box-shadow: 0 0 0 4px rgba(3, 169, 244, 0.35);
      }
    }
    .anchors {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .anchor.behind {
      opacity: 0.55;
    }
    .anchor {
      --c: var(--primary-color, #03a9f4);
      position: absolute;
      left: 0;
      top: 0;
      display: none;
      align-items: center;
      gap: 4px;
      pointer-events: auto;
      cursor: pointer;
      color: #fff;
      font-size: 12px;
      white-space: nowrap;
      background: rgba(16, 21, 28, 0.78);
      border: 2px solid var(--c);
      backdrop-filter: blur(3px);
    }
    .anchor[style*='translate'] {
      display: flex;
    }
    .anchor.badge {
      padding: 2px 8px 2px 4px;
      border-radius: 14px;
    }
    .anchor.icon {
      padding: 3px;
      border-radius: 50%;
    }
    .anchor.active {
      background: var(--c);
    }
    .anchor :is(ha-state-icon, ha-icon) {
      --mdc-icon-size: 16px;
      color: var(--c);
      display: flex;
    }
    .anchor.edit {
      cursor: grab;
      touch-action: none;
    }
    .anchor.sel {
      outline: 2px dashed #fff;
      outline-offset: 2px;
      z-index: 1;
    }
    /* a label shown on the screen (hud.js): over those of the plan */
    .anchor.hud {
      z-index: 1;
    }
    :is(.panel, .win) .ent {
      border-left: 2px solid rgba(255, 255, 255, 0.12);
      padding-left: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    :is(.panel, .win) .ent.open {
      border-left-color: var(--primary-color, #03a9f4);
    }
    /* what the settings belong to, ringed in the same red in the view */
    :is(.panel, .win) .ent.pick {
      border-left-color: #ff3b30;
    }
    :is(.panel, .win) .ent-head {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
    :is(.panel, .win) .ent-head ha-state-icon {
      --mdc-icon-size: 18px;
      display: flex;
    }
    :is(.panel, .win) .ent-head .hint {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 40%;
    }
    :is(.panel, .win) house-view-icon-picker,
    :is(.panel, .win) house-view-entity-picker {
      display: block;
      width: 100%;
    }
    .anchor.active ha-state-icon {
      color: #fff;
    }
    .anchor small {
      opacity: 0.75;
    }
    .back {
      position: absolute;
      left: 8px;
      bottom: 46px;
      z-index: 2;
      background: rgba(20, 26, 36, 0.82);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 14px;
      padding: 5px 12px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .back-row {
      position: absolute;
      left: 8px;
      bottom: 46px;
      z-index: 2;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .back-row .back {
      position: static;
    }
    .back.preview {
      left: auto;
      right: 8px;
      bottom: 8px;
      background: rgba(3, 169, 244, 0.85);
    }
    .vacbar {
      position: absolute;
      left: 50%;
      bottom: 46px;
      transform: translateX(-50%);
      z-index: 3;
      width: min(460px, calc(100% - 16px));
      box-sizing: border-box;
      padding: 8px 12px;
      background: rgba(22, 28, 38, 0.93);
      color: #e6edf5;
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 10px;
      font-size: 13px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vacbar button,
    :is(.panel, .win) .chips button {
      padding: 5px 10px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 6px;
      cursor: pointer;
      background: rgba(255, 255, 255, 0.05);
      color: #e6edf5;
      font: inherit;
    }
    .vacbar button.primary,
    :is(.panel, .win) button.on {
      background: var(--primary-color, #03a9f4);
      border-color: transparent;
    }
    .vacbar button:disabled {
      opacity: 0.4;
    }
    .vacbar .row,
    :is(.panel, .win) .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    :is(.panel, .win) .sub {
      border-left: 2px solid rgba(255, 255, 255, 0.12);
      padding-left: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    :is(.panel, .win) .grid input[type='text'] {
      width: 100%;
    }
    :is(.panel, .win) input[type='color'] {
      width: 48px;
      height: 26px;
      border: none;
      background: none;
      padding: 0;
    }
    :is(.panel, .win) form {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .hint.err {
      color: #ff9b9b;
    }
    .tip {
      position: absolute;
      pointer-events: none;
      background: rgba(16, 21, 28, 0.88);
      color: #e6edf5;
      font-size: 12px;
      padding: 6px 9px;
      border-radius: 6px;
      max-width: 220px;
      z-index: 1;
    }
    :is(.panel, .win) .menu {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      text-align: left;
      padding: 6px 8px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    :is(.panel, .win) .menu:hover {
      background: rgba(255, 255, 255, 0.09);
    }
    :is(.panel, .win) .menu.on {
      border-color: var(--primary-color, #03a9f4);
      background: rgba(3, 169, 244, 0.15);
    }
    :is(.panel, .win) .menu span:nth-of-type(1) {
      flex: 1;
    }
    :is(.panel, .win) .menu .arrow {
      opacity: 0.6;
    }
    /* windows of the editor: stacked over the menu, each one over the previous one */
    .win {
      position: absolute;
      top: 48px;
      right: 8px;
      bottom: 8px;
      z-index: 4;
      width: min(340px, calc(100% - 16px));
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      background: #1a212d;
      color: #e6edf5;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 10px;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
      font-size: 13px;
    }
    .win.item {
      z-index: 5;
    }
    .win .head {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 6px;
      padding: 8px 12px 8px 6px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .win .head .wback {
      background: none;
      border: none;
      color: inherit;
      cursor: pointer;
      padding: 2px;
      display: flex;
      --mdc-icon-size: 20px;
    }
    .win .head b {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .win .head {
      flex: none;
    }
    .win .body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 8px 12px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .panel {
      position: absolute;
      top: 48px;
      right: 8px;
      bottom: 8px;
      z-index: 3;
      width: min(340px, calc(100% - 16px));
      box-sizing: border-box;
      background: rgba(22, 28, 38, 0.93);
      color: #e6edf5;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 10px;
      backdrop-filter: blur(6px);
      font-size: 13px;
      display: flex;
      flex-direction: column;
    }
    /* the body scrolls under the head: the title and the close cross stay in sight */
    .panel .pbody {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 8px 12px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .panel.wide {
      width: min(560px, calc(100% - 16px));
    }
    .bplan {
      width: 100%;
      aspect-ratio: 4 / 3;
      flex: none;
      background: rgba(0, 0, 0, 0.25);
      border-radius: 6px;
      touch-action: none;
      user-select: none;
    }
    .bplan .broom {
      cursor: move;
    }
    .blist {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .bbox {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 6px;
    }
    /* miniatures of the varieties of a fish: a grid of tiles (over the generic button rule of the panels) */
    .fishpick,
    .vehpick,
    .treepick {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
      gap: 4px;
    }
    .pathpick {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
      gap: 4px;
    }
    .pathpick img {
      width: 42px;
      height: 42px;
      border-radius: 5px;
      object-fit: cover;
    }
    :is(.panel, .win) :is(.fishpick, .treepick, .pathpick, .vehpick) button:not(.x) {
      display: flex;
      flex-direction: column;
      align-items: center;
      align-self: stretch;
      gap: 2px;
      min-width: 0;
      padding: 4px 2px;
      font-size: 11px;
      line-height: 1.1;
    }
    .fishpick img {
      width: 64px;
      height: 22px;
      object-fit: contain;
    }
    /* the silhouettes of the vehicles, all at one scale: a city car stays smaller than an estate */
    .vehpick {
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    }
    .vehpick img {
      width: 84px;
      height: 33px;
      object-fit: contain;
    }
    .vehthumb {
      flex: none;
      width: 52px;
      height: 21px;
      object-fit: contain;
    }
    /* (a car can be painted black or white: a pale backdrop shows either one, on the dark panel) */
    .vehpick img,
    .vehthumb {
      border-radius: 5px;
      background: linear-gradient(#e3e8ee, #b4bdc8);
    }
    /* objects of the catalog: their picture in the list, larger in their window; a family over its tiles */
    .objthumb {
      flex: none;
      width: 32px;
      height: 32px;
      object-fit: contain;
    }
    .objthumb.big {
      width: 72px;
      height: 72px;
    }
    .objmat {
      align-items: center;
    }
    .objmat .grow {
      flex: 1;
    }
    .objmats {
      margin-bottom: 6px;
    }
    .pathpick .objcat,
    .treepick .objcat {
      grid-column: 1 / -1;
      font-size: 12px;
      opacity: 0.7;
      margin-top: 4px;
    }
    .objsize label {
      display: inline-flex;
      gap: 4px;
      align-items: center;
    }
    .objsize input {
      width: 58px;
    }
    /* search of the list of the trees: the whole width, over the tiles */
    :is(.panel, .win) .treesearch {
      width: 100%;
    }
    .treepick img {
      width: 46px;
      height: 56px;
      object-fit: contain;
    }
    :is(.fishpick, .treepick, .pathpick, .vehpick) span {
      max-width: 100%;
      text-align: center;
      overflow-wrap: anywhere;
    }
    .bnum {
      display: flex;
      align-items: center;
      gap: 4px;
      flex: 1;
      font-size: 12px;
    }
    .bnum input {
      width: 64px;
    }
    .bnum.wide select {
      flex: 1;
    }
    .grow {
      flex: 1;
      min-width: 0;
    }
    .panel .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex: none;
      padding: 8px 12px 6px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    :is(.panel, .win) .x {
      border: none;
      background: none;
      color: inherit;
      cursor: pointer;
      font-size: 14px;
    }
    /* undo and redo: wide enough for a finger, dimmed when there is nothing to go back on */
    :is(.panel, .win) .x.step {
      padding: 2px 6px;
      vertical-align: middle;
      --mdc-icon-size: 20px;
    }
    :is(.panel, .win) .x.step[disabled] {
      opacity: 0.3;
      cursor: default;
    }
    :is(.panel, .win) details {
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      padding-top: 6px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    :is(.panel, .win) details[open] {
      padding-bottom: 6px;
    }
    :is(.panel, .win) details > * + * {
      margin-top: 6px;
    }
    :is(.panel, .win) summary {
      cursor: pointer;
      font-weight: 600;
    }
    :is(.panel, .win) label {
      display: block;
      color: #aab4c3;
    }
    :is(.panel, .win) .rng span {
      display: flex;
      justify-content: space-between;
    }
    :is(.panel, .win) .rng b {
      color: #e6edf5;
      font-weight: 500;
    }
    :is(.panel, .win) input[type='range'] {
      width: 100%;
    }
    :is(.panel, .win) .chk {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    :is(.panel, .win) select,
    :is(.panel, .win) input[type='number'],
    :is(.panel, .win) input[type='search'],
    :is(.panel, .win) input[type='text'] {
      background: #10151c;
      color: #e6edf5;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 6px;
      padding: 4px 6px;
      font: inherit;
      box-sizing: border-box;
    }
    :is(.panel, .win) select {
      width: 100%;
    }
    :is(.panel, .win) input[type='number'] {
      width: 72px;
    }
    /* latitude / longitude: any number of decimals (44.64789945352658), so the field is wide enough to show them */
    :is(.panel, .win) input[type='number'].coord {
      width: 150px;
    }
    :is(.panel, .win) .row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    :is(.panel, .win) .row input[type='text'],
    :is(.panel, .win) .grow {
      flex: 1;
      min-width: 0;
    }
    :is(.panel, .win) .grid {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 4px 8px;
      align-items: center;
    }
    :is(.panel, .win) .file,
    :is(.panel, .win) button:not(.x) {
      align-self: flex-start;
      padding: 5px 10px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 6px;
      cursor: pointer;
      background: rgba(255, 255, 255, 0.05);
      color: #e6edf5;
      font: inherit;
      display: inline-block;
    }
    :is(.panel, .win) button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    /* selected choice: must come after the generic button rule above, which has the same specificity */
    :is(.panel, .win) button.on:not(.x),
    :is(.panel, .win) button[aria-pressed='true'] {
      background: var(--primary-color, #03a9f4);
      border-color: #fff;
      color: #fff;
      font-weight: 600;
      box-shadow: 0 0 0 1px var(--primary-color, #03a9f4);
    }
    :is(.panel, .win) .file input {
      display: none;
    }
    :is(.panel, .win) canvas {
      width: 100%;
      background: #10151c;
      border-radius: 6px;
    }
    .hint,
    .report {
      font-size: 12px;
      color: #8b95a5;
    }
    .report ul {
      margin: 4px 0 0;
      padding-left: 18px;
    }
    .msg {
      font-size: 12px;
      color: var(--success-color, #43a047);
    }
    .msg.bad {
      color: var(--error-color, #ef5350);
    }
    /* the documents differ from the GitHub backup */
    .tb.ghsign {
      background: #ef6c00;
      border-color: transparent;
    }
    .ghdot {
      color: #ffa726;
      margin-left: 4px;
    }
    :is(.panel, .win) .ghstate {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.05);
    }
    :is(.panel, .win) .ghstate.same ha-icon {
      color: #66bb6a;
    }
    :is(.panel, .win) .ghstate.differs ha-icon {
      color: #ffa726;
    }
    :is(.panel, .win) .ghlist {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-height: 220px;
      overflow-y: auto;
    }
    /* a save the integration refused: its button in the toolbar, its window over everything else */
    .tb.unsaved {
      background: #c62828;
      border-color: transparent;
      animation: alarm-pulse 1.6s ease-in-out infinite;
    }
    /* another build of the card is on the server: reload the page */
    .tb.newer {
      background: #1976d2;
      border-color: transparent;
      animation: alarm-pulse 1.6s ease-in-out infinite;
    }
    .savedlg {
      position: absolute;
      inset: 0;
      z-index: 6;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(16, 21, 28, 0.6);
    }
    .savedlg .box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: min(460px, calc(100% - 32px));
      max-height: calc(100% - 32px);
      box-sizing: border-box;
      padding: 12px 14px 14px;
      background: rgba(22, 28, 38, 0.98);
      color: #e6edf5;
      border: 1px solid var(--error-color, #ef5350);
      border-radius: 10px;
      font-size: 13px;
    }
    .savedlg .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 14px;
    }
    .savedlg .hint {
      opacity: 0.8;
      font-size: 12px;
    }
    /* the text can be selected (long press on a phone), whatever the page around the card allows */
    .pick,
    .savedlg .reason,
    .savedlg pre {
      user-select: text;
      -webkit-user-select: text;
      -webkit-touch-callout: default;
      cursor: text;
    }
    .savedlg .reason {
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    /* an answer of a server, shown as it came: long words wrap and the whole of it can be selected */
    .pick {
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
    .savedlg pre {
      flex: 1;
      min-height: 2.6em;
      margin: 0;
      padding: 8px;
      overflow: auto;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      font:
        12px/1.35 ui-monospace,
        SFMono-Regular,
        Menlo,
        Consolas,
        monospace;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 6px;
    }
    .savedlg .row {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .savedlg button {
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .savedlg button.x {
      border: none;
      padding: 2px 6px;
      font-size: 14px;
    }
    .savedlg button.primary {
      background: var(--primary-color, #03a9f4);
      border-color: transparent;
      color: #fff;
    }
    .savedlg button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    .lockdlg {
      position: absolute;
      inset: 0;
      z-index: 6;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(16, 21, 28, 0.6);
    }
    .lockdlg form {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: min(280px, calc(100% - 32px));
      box-sizing: border-box;
      padding: 14px;
      background: rgba(22, 28, 38, 0.97);
      color: #e6edf5;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 10px;
      font-size: 13px;
    }
    .lockdlg .hint {
      opacity: 0.75;
      font-size: 12px;
    }
    .lockdlg input {
      padding: 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(0, 0, 0, 0.3);
      color: inherit;
      font-size: 16px; /* no zoom on focus on phones */
    }
    .lockdlg .row {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .lockdlg button {
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: none;
      color: inherit;
      cursor: pointer;
    }
    .lockdlg button.primary {
      background: var(--primary-color, #03a9f4);
      border-color: transparent;
      color: #fff;
    }
    .lockdlg .lockerr {
      color: var(--error-color, #ef5350);
      font-size: 12px;
    }
  `;
}

// the styles of the overlays added since (heat maps, room panel, kiosk, replay, energy, search…): features-css.js
HouseViewCard.styles = [HouseViewCard.styles, featureStyles];

// Home Assistant creates the shell (card-shell.js); the card itself lives inside it and outlives it for a while
defineCard('house-view-card', HouseViewCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'house-view-card',
  name: 'House View',
  description: 'Dynamic pseudo-3D view of your house: lights, weather and seasons.',
  // rendered with its stub configuration in the picker: shows its picture
  preview: true,
});
