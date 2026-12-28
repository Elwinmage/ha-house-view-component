// 3D engine of the card: one instance per card (several cards can show the same house).
// Pure rendering: it receives { scene, terrain, edits } plus live data (time, weather, lights) and knows nothing of HA.
import * as THREE from 'three';
import { GroundControls } from './engine/ground-controls.js';
import { TILT_SLACK, TWIST_SLACK, afterSlack, bearing, spread, tilted, together, turnAround, turnOf } from './engine/gestures.js';
import { normalizeScene, sameView, migrateViews, newViewId } from './engine/scene-model.js';
import { buildLevelWalls, buildFloor, buildRoof, buildSite } from './engine/geometry.js';
import {
  buildFurniture,
  buildBoxFurnitureMesh,
  buildFixture,
  catalogTreeFor,
  createVegetation,
  setCatalog,
  setClimate,
  seasonBlend,
  catalogFish,
  catalogObjects,
  SPECIES,
} from './engine/catalog.js';
import { buildPlacedObjects } from './engine/objects-3d.js';
import { normalizePlaced } from './objects.js';
import { normalizeEdits, outdoorEdit, shiftLevels, isDsmRemoved } from './engine/edits.js';
import { LightSystem } from './engine/lighting.js';
import { Environment, WEATHER_PRESETS } from './engine/environment.js';
import { buildTerrain, correctedTerrain, terrainSign, treesFromDsm, gridToPlan, planToGrid } from './engine/terrain.js';
import { buildFence, normalizeFence } from './fences.js';
import { buildIrrigation } from './irrigation.js';
import { buildBeds } from './flowerbeds.js';
import { buildRoofs, normalizeRoof, topWalls, uncoveredRoof } from './roofs.js';
import { buildPaths } from './paths.js';
import { buildLeds, ledColour } from './leds.js';
import { buildTerraces, walkLevel } from './terraces.js';
import { buildGates, gatesOf, cutFence } from './gates.js';
import { buildRobot, buildDock } from './vacuum.js';
import { rectCorners, rectSamples, facesEye, onFloor, pickFurniture } from './zones.js';
import { OpeningsFx } from './engine/openings-3d.js';
import { GARAGE_KINDS } from './openings.js';
import { buildPools } from './engine/pools-3d.js';
import { buildSolar } from './engine/solar-3d.js';
import { buildAppliances } from './engine/appliances-3d.js';
import { metricColor } from './heatmap.js';
import { ORBIT_SPEED } from './kiosk.js';
import { buildCameraRigs } from './engine/cameras-3d.js';
import { buildPeople } from './engine/people-3d.js';
import { buildNetwork } from './engine/network-3d.js';
import { normalizeAppliance } from './appliances.js';
import { buildVehicles } from './engine/vehicles-3d.js';
import { normalizeVehicle } from './vehicles.js';
import { normalizeField } from './solar.js';
import { buildSea, activeSea, seaWaves, swellDirection } from './engine/sea-3d.js';
import { tideLevel, simMs } from './engine/tide.js';
import { SeaSound } from './engine/sea-sound.js';
import { poolValid, islandsOf, poolRoomsOf, roomFocus, aeratorsOf } from './pools.js';
import { pondFish, fishActivity } from './fish.js';
import { isWaterPlant } from './catalog-lib.js';
import { QUALITY, MotionScale, RestScale, cameraMoved, capStep, castersSign, qualityOf } from './engine/pace.js';
import { NO_PROBE, Probe, sceneCensus } from './engine/probe.js';
import { GpuTimer } from './engine/gpu-timer.js';
import { liteRenderers } from './engine/lite.js';
import { buildFestive } from './engine/festive-3d.js';
import { Bangs, Fireworks } from './engine/fireworks.js';
import { BACK, BOTH, FRONT, anyHit, rayIndex } from './engine/ray-index.js';

const VIEW_H = 30; // world height visible at zoom 1
const SHADOW_EVERY = 1000; // ms: the shadows are drawn again at least this often (safety net of _watchShadows)
const SHADOW_MIN = 100; // ms: and at most this often while something keeps moving (a robot at work, a gate, the sun)
const HOLD_MS = 500; // ms a press is held still before it counts as a long press (as the Lovelace cards do)
const HOLD_SLOP = 6; // px a press may wander and still be held (a finger never stands perfectly still)
const EGG_REACH = 16; // px around an egg of the hunt a tap still finds it in
const HOT_EVERY = 100; // ms between two hit tests of the doors and windows under the pointer (hover cursor)

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Terrain registration stored in the edits file ({ base, rot, dx, dz, ... }) -> config used by the builders. */
export function terrainConfig(terrainData, edits, sd, ortho = null) {
  if (!terrainData) return null;
  const r = edits.registration || {};
  const defBase = sd.levels.length > 1 ? Math.round(sd.levels[1].elevation * 50) / 100 : 0;
  return {
    data: terrainData,
    name: 'terrain',
    base: r.base ?? defBase,
    rot: r.rot ?? 0,
    dx: r.dx ?? 0,
    dz: r.dz ?? 0,
    showMns: r.showMns ?? false,
    showVec: r.showVec ?? false,
    showTrees: r.showTrees ?? true,
    showRoads: r.showRoads ?? true,
    ortho: ortho && r.showPhoto !== false ? ortho : null,
  };
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const OCC_EVERY = 150; // ms: what the house hides is asked again at most this often while the camera moves
const OCC_BUDGET = 1; // ms of a frame given to asking it again (one label at least)

export class HouseEngine {
  /**
   * @param {HTMLElement} container
   * @param {{movable?: boolean, fpsCap?: number, onRoomClick?: (roomId: string, ev: PointerEvent) => void,
   *          onHover?: (info: object|null, ev: PointerEvent) => void}} opts
   */
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = { movable: true, fpsCap: 0, ...opts };
    // quality of the picture (pace.js): what cannot change on a live renderer is settled here
    const q = QUALITY[qualityOf(this.opts.quality)];
    this.quality = q;
    this.renderer = new THREE.WebGLRenderer({ antialias: q.antialias, powerPreference: 'high-performance' });
    if (q.lite) liteRenderers.add(this.renderer); // (the simple light of the low quality, lite.js)
    // the still picture follows what the display can draw (option adaptive_resolution), except in high quality
    this.restScale = new RestScale(this._restRatio(), this.opts.adaptive !== false && q.move !== null);
    this.pace = new MotionScale(this.restScale.ratio, q.move);
    this.renderer.setPixelRatio(this.pace.rest);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    // the shadows only depend on the sun and on what casts them, not on the camera: drawn again on demand (_frame)
    this.renderer.shadowMap.autoUpdate = false;
    this._shadowSign = null;
    this._shadowAt = 0;
    this._cam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), zoom: 0 };
    this.lost = 0; // when the graphics context was lost (ms, performance.now()), 0 while the view can be drawn
    this.onContext = null; // (lost: boolean) => void: the graphics context was lost, or given back
    // what the view costs is measured on demand (option show_fps of the card, see setProbe): nothing otherwise
    this.probe = NO_PROBE;
    this._gpu = null; // timer of the graphics processor (gpu-timer.js), while the probe is on and where it exists
    this._gpuName = '';
    this._gpuDone = (ms, tag) => this.probe.gpu(ms, !!(tag & 1), !!(tag & 2));
    if (this.opts.probe) this.setProbe(true);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-15, 15, 10, -10, 0.1, 600);
    // (the picture follows the pointer and the fingers: a slide moves it as far as they went, a zoom holds what is
    // under them, see ground-controls.js)
    this.controls = new GroundControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.1;
    this.controls.glide = 0.1; // (the same glide at the usual 30 frames a second, and as long a one at any other pace)
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.minZoom = 0.2;
    this.controls.maxZoom = 9;
    this._fingers = new Map(); // the fingers on the view: pointer id -> [x, y] on the page
    this._two = null; // what two fingers are doing (their spread, their bearing...), see _fingerMove
    this.setGestures(this.opts.gestures);
    this.picker = null; // editor click handler: takes over the clicks (and keeps the orbit controls usable)
    this.pickerWheel = null; // editor wheel handler, with the picker: returns true when it used the event
    // handles of the move tool of an editor, dragged on the ground: { pick(ev), y(h), start(h, x, z), move(h, x,
    // z), tap(h), end(h) }. A press that misses every handle is left alone (the camera turns as usual).
    this.moveGrab = null;
    this.vehicleDrag = null;
    this.objectDrag = null; // objects of the catalog taken with the pointer (ui-objects.js)
    this.treeMode = 'off'; // 'delete' and 'move' show crown markers in the world
    this.layer = 'none'; // 'none' | a measure of heatmap.js: 'temp' | 'humidity' | 'co2'
    this.onLoaded = null; // called after every (re)build of the world
    this._hovered = null;
    this.setMovable(this.opts.movable);
    this.controls.addEventListener('start', () => (this.tween = null));
    this.focus = null; // room id the camera is zoomed on
    this.highlight = null;
    this.onFrame = null;
    this.irrigState = {}; // { [line or circuit id]: { on, since } }
    this.irrigOpts = {};
    this.roomFx = null; // { [roomId]: { color, mix, glow, blink } } (vacuum: room being cleaned, done, in error)
    this._robot = null;
    this._robotMap = null;
    this._zones = null; // clickable zones (media players, aquariums): see setZones
    this.env = new Environment(this.scene, this.renderer, {
      latitude: 43.6,
      northOffsetDeg: 0,
      center: [10, 0, 4],
      plot: { x0: -8, z0: -8, x1: 24, z1: 16 },
    });
    this.env.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this._feast = null; // the feasts of the moment and what was chosen for them (setFestive)
    this._decor = null; // their decorations, as built on the world (festive-3d.js)
    this._eggs = { laid: new Set(), gone: new Set() }; // the eggs hidden and found: kept when the view is built again
    this.fireworks = null; // made at the first show
    this._bangs = null;
    this.spillTex = radialTexture();
    this.black = new THREE.Color(0, 0, 0);
    this.world = null;
    this.visibility = { roof: true, levels: {} };
    this._terrainKept = null; // the ground kept from one rebuild to the next: { sign, terrain, looks, uses }
    this._catalogRev = 0;
    this.views = [];
    this.tween = null;
    this.running = false;
    this.disposed = false;
    this._last = 0;
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(container);
    this._down = null;
    this._holdT = null; // timer of the long press (see _pointerDown)
    this._held = false; // a long press was taken: the camera waits for the pointer to be let go
    this._hotAt = 0; // when the door or window under the pointer was last looked for, and what was found
    this._hotWas = false;
    const el = this.renderer.domElement;
    // zones dragged on their surface in the editor: before the orbit controls (capture), which then stay still
    el.addEventListener('pointerdown', (ev) => this._zoneDown(ev), true);
    el.addEventListener('pointermove', (ev) => this._zoneMove(ev), true);
    el.addEventListener('pointerup', (ev) => this._zoneUp(ev), true);
    // fields of solar panels dragged on the roof, the grabbed panel under the pointer (ui-solar.js installs
    // `solarDrag`): before the orbit controls too
    el.addEventListener('pointerdown', (ev) => this._solarDown(ev), true);
    el.addEventListener('pointermove', (ev) => this._solarMove(ev), true);
    el.addEventListener('pointerup', (ev) => this._solarUp(ev), true);
    // the cars of the home dragged to another place while their section is open (ui-vehicles.js installs
    // `vehicleDrag`): the car follows the pointer on the floor or the ground under it
    // (and so are the objects of the catalog while theirs is open: ui-objects.js installs `objectDrag`)
    el.addEventListener('pointerdown', (ev) => this._vehDown(ev), true);
    el.addEventListener('pointermove', (ev) => this._vehMove(ev), true);
    el.addEventListener('pointerup', (ev) => this._vehUp(ev), true);
    // handles of the move tool, dragged the same way (editors.js installs `moveGrab`)
    el.addEventListener('pointerdown', (ev) => this._grabDown(ev), true);
    el.addEventListener('pointermove', (ev) => this._grabMove(ev), true);
    el.addEventListener('pointerup', (ev) => this._grabUp(ev), true);
    // the fingers on the view are followed here as well as by the controls: a pinch holds the picture between
    // them, and the two fingers of the `map` gestures zoom, turn and tilt the view (setGestures)
    el.addEventListener('pointerdown', (ev) => this._fingerDown(ev), true);
    el.addEventListener('pointermove', (ev) => this._fingerMove(ev), true);
    el.addEventListener('pointerup', (ev) => this._fingerUp(ev), true);
    el.addEventListener('pointercancel', (ev) => this._fingerUp(ev), true);
    el.addEventListener('pointerdown', (ev) => this._pointerDown(ev));
    el.addEventListener('pointerup', (ev) => {
      this._holdDone();
      const t0 = this.probe.now();
      this._click(ev);
      this.probe.since('click', t0); // (what is under the pointer is looked for, and what the click does starts)
    });
    el.addEventListener('pointercancel', () => this._holdDone());
    el.addEventListener('pointermove', (ev) => {
      this._holdWatch(ev);
      const t0 = this.probe.now();
      this._hover(ev);
      this.probe.since('hover', t0);
    });
    el.addEventListener('pointerleave', (ev) => {
      this._holdDone();
      this._hover(ev, true);
    });
    // The graphics context may be taken back by the browser (memory of the graphics processor, driver restarted).
    // three.js sets its own state up again when the context comes back; the drawing stops meanwhile, and whoever
    // shows the view is told (the card starts a new scene when the context does not come back).
    el.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault(); // without it the browser never gives the context back
      if (this.disposed) return;
      this.lost = performance.now();
      if (this._gpu) this._gpu.drop();
      if (this.onContext) this.onContext(true);
    });
    el.addEventListener('webglcontextrestored', () => {
      if (this.disposed) return;
      this.lost = 0;
      this._shadowSign = null; // the shadow map went with the context
      this.renderer.shadowMap.needsUpdate = true;
      if (this.probe.on) this._timeGpu(); // (and so did the queries of the timer, and its extension)
      this._last = performance.now();
      if (this.onContext) this.onContext(false);
    });
    // a tool of the editor may take the wheel (shift + wheel sizes the ground brush): captured on the container, so
    // the event never reaches the orbit controls on the canvas and the view does not zoom at the same time
    container.addEventListener(
      'wheel',
      (ev) => {
        this.controls.anchor = this._viewAt(ev.clientX, ev.clientY); // the wheel zooms where the pointer is
        if (!this.picker || !this.pickerWheel || !this.pickerWheel(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
      },
      true,
    );
    this._frame = this._frame.bind(this);
    this.resize();
  }

  /**
   * Most pixels of the still picture per pixel of the screen: those of the screen, up to what the quality allows and
   * to the cap of the card (`max_pixel_ratio`, e.g. 0.75 on a wall tablet).
   */
  _restRatio() {
    const cap = Number(this.opts.maxRatio) > 0 ? Number(this.opts.maxRatio) : Infinity;
    return Math.min(window.devicePixelRatio || 1, this.quality.ratio, cap);
  }

  /** Change the resolution options on the living view: `adaptive` (measure the frame rate) and `maxRatio`. */
  setResolution({ adaptive, maxRatio } = {}) {
    const adapt = adaptive !== false && this.quality.move !== null;
    this.opts.adaptive = adaptive;
    this.opts.maxRatio = maxRatio;
    if (this.restScale.adapt !== adapt) {
      const fps = this.fps;
      this.restScale = new RestScale(this._restRatio(), adapt);
      this.restScale.fps = fps;
    } else this.restScale.setTop(this._restRatio());
    this.pace.setRest(this.restScale.ratio);
  }

  /** Frames drawn per second, measured over the last ones (0 before the first). */
  get fps() {
    return this.restScale ? this.restScale.fps : 0;
  }

  /** Pixels per pixel of the screen of the last frame drawn. */
  get pixelRatio() {
    return this.renderer.getPixelRatio();
  }

  /**
   * Measure what the view costs (probe.js), or stop measuring. While it is measured the draw calls of a frame are
   * counted with those of its shadows (three.js forgets the latter otherwise), and the graphics processor is timed
   * where the browser allows it.
   */
  setProbe(on) {
    if (!!on === this.probe.on) return;
    this.probe = on ? new Probe() : NO_PROBE;
    this.renderer.info.autoReset = !on; // _frame resets the counts itself, before the shadows are drawn
    if (this._gpu) this._gpu.dispose();
    this._gpu = null;
    if (!on) return;
    this._timeGpu();
    const gl = this.renderer.getContext();
    const named = gl.getExtension('WEBGL_debug_renderer_info');
    this._gpuName = String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  }

  /** The timer of the graphics processor, where the browser has one (a new one when the context comes back). */
  _timeGpu() {
    const timer = new GpuTimer(this.renderer.getContext());
    this._gpu = timer.ok ? timer : null;
  }

  /**
   * The programs of the graphics processor the scene will need when the sun rises or sets, made now. A material is
   * drawn with other programs by day (the sun lights it and casts shadows) than by night: those of the other half of
   * the day were made the first time the sun crossed the horizon (or a preview of noon was asked), and a small device
   * stopped for seconds then (3.4 s on a Raspberry Pi 4). They are asked for here, while the home loads: by day those
   * of the night (where the browser can make them aside, KHR_parallel_shader_compile, they are made meanwhile); by
   * night those of the day and of the shadow map, drawn once on one pixel. The programs already made (the
   * same kinds of materials, from a load to the next) are found again at no cost.
   */
  _warmPrograms() {
    const r = this.renderer;
    if (!r.compile || this.lost) return;
    const sun = this.env.sun;
    const was = [sun.visible, sun.castShadow];
    const up = was[0] && was[1];
    try {
      sun.visible = !up;
      sun.castShadow = !up;
      if (up) {
        // by day, the programs of the night, made with the lights as they are now (compile(), not compileAsync(): its
        // wait for the programs would go on after a rebuild, over materials let go, and throw)
        r.compile(this.scene, this.camera);
      } else {
        // by night, those of the day and those that draw the shadow map (compile() leaves these out): a real frame
        // with the sun up, on one pixel of the view, which the next frame draws over
        const size = r.getSize(new THREE.Vector2());
        r.setScissorTest(true);
        r.setViewport(0, 0, 1, 1);
        r.setScissor(0, 0, 1, 1);
        r.shadowMap.needsUpdate = true;
        try {
          r.render(this.scene, this.camera);
        } finally {
          r.setScissorTest(false);
          r.setViewport(0, 0, size.x, size.y);
          r.setScissor(0, 0, size.x, size.y);
        }
      }
    } catch {
      // (a context lost meanwhile: the programs will be made when needed, as before)
    } finally {
      [sun.visible, sun.castShadow] = was;
      r.shadowMap.needsUpdate = true; // (the shadow map of the light as it is)
    }
  }

  /**
   * What a frame costs the graphics processor, measured the blunt way: the frame is drawn and one of its pixels is
   * read back, which holds the browser until the graphics processor is done with it (finish() does not: browsers
   * make it a mere flush), a few times over. No timer is needed, and the small devices have none — the ones where
   * it matters most. The same frame is then drawn with a quarter of its pixels; without the shadows; in a simple
   * light (one plain matte material, lit and shadowed: no reflections, no texture); in plain colours (no light, no
   * shadow, no texture); in plain colours with a quarter of its pixels. What each saves tells what weighs: the
   * pixels, the shadows, the lighting of the materials, or the shapes themselves. The view stands still meanwhile (a moment on a computer, seconds on a small
   * device). Kept by the probe for its report; null while nothing is measured.
   */
  gpuBench(rounds = 3) {
    if (!this.probe.on || !this.world || this.lost) return null;
    const r = this.renderer;
    const gl = r.getContext();
    const size = r.getSize(new THREE.Vector2());
    const plain = new THREE.MeshBasicMaterial({ color: 0x8a9099 });
    const matte = new THREE.MeshLambertMaterial({ color: 0x8a9099 });
    const sun = this.env.sun;
    const casts = sun.castShadow;
    const pixel = new Uint8Array(4);
    const drawn = () => {
      r.render(this.scene, this.camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    };
    const timed = (share, material = null, shadows = true) => {
      this.scene.overrideMaterial = material;
      sun.castShadow = casts && shadows;
      r.setViewport(0, 0, size.x * share, size.y * share);
      r.setScissor(0, 0, size.x * share, size.y * share);
      r.setScissorTest(share < 1);
      drawn(); // (the first one compiles what it needs: not counted)
      const t0 = performance.now();
      for (let i = 0; i < rounds; i++) drawn();
      return (performance.now() - t0) / rounds;
    };
    let out = null;
    try {
      const el = r.domElement;
      out = {
        full: timed(1),
        quarter: timed(0.5),
        unshadowed: casts ? timed(1, null, false) : null,
        matte: timed(1, matte),
        flat: timed(1, plain),
        both: timed(0.5, plain),
      };
      Object.assign(out, { width: el.width, height: el.height, rounds });
    } finally {
      this.scene.overrideMaterial = null;
      sun.castShadow = casts;
      r.setScissorTest(false);
      r.setViewport(0, 0, size.x, size.y);
      r.setScissor(0, 0, size.x, size.y);
      plain.dispose();
      matte.dispose();
      r.render(this.scene, this.camera); // (the picture of the view again)
      this._last = performance.now();
      this.probe.held();
    }
    this.probe.bench = out;
    return out;
  }

  /**
   * What the probe measured (its snapshot), with what the scene holds and what draws it: `view`, `gl`, `scene`.
   * Null while nothing is measured.
   */
  perf() {
    if (!this.probe.on) return null;
    const r = this.renderer;
    const el = r.domElement;
    const info = r.info;
    return {
      ...this.probe.snapshot(),
      view: {
        width: el.width,
        height: el.height,
        ratio: r.getPixelRatio(),
        screen: window.devicePixelRatio || 1,
        top: this._restRatio(),
        quality: qualityOf(this.opts.quality),
        fpsCap: this.opts.fpsCap || 0,
        antialias: this.quality.antialias,
        lite: !!this.quality.lite,
        shadowMap: this.env.sun.shadow.mapSize.x,
        soft: this.quality.soft,
      },
      gl: {
        name: this._gpuName,
        timer: !!this._gpu,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        programs: info.programs ? info.programs.length : 0,
      },
      scene: sceneCensus(this.scene),
    };
  }

  resize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    // the window may have moved to another screen, or the page been zoomed
    this.restScale.setTop(this._restRatio());
    this.pace.setRest(this.restScale.ratio);
    this.renderer.setSize(w, h);
    const aspect = w / h;
    const c = this.camera;
    c.left = (-VIEW_H * aspect) / 2;
    c.right = (VIEW_H * aspect) / 2;
    c.top = VIEW_H / 2;
    c.bottom = -VIEW_H / 2;
    c.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ world

  _disposeWorld(w) {
    w.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m !== null) m.dispose();
    });
    this.scene.remove(w.root);
  }

  /** What buildTerrain() is given for a world: the registration and layers of the terrain, and what the edits add. */
  _groundCfg(terr, edits) {
    return { ...terr, ops: edits.terrain, pools: edits.pools, terraces: edits.terraces, paths: edits.paths, sea: activeSea(edits.sea) };
  }

  /**
   * The ground of a world. It is the long part of a rebuild (about a second on a garden with pools and retaining
   * walls) and most edits do not touch it: it is kept from one rebuild to the next, and built again only when what
   * it is made from changed (terrainSign). load() takes the kept one out of the old world before that one is disposed.
   */
  _ground(sd, terr, edits) {
    if (!terr) {
      this._terrainKept = null;
      return null;
    }
    const cfg = this._groundCfg(terr, edits);
    const sign = terrainSign(terr.data, sd, cfg, this._catalogRev);
    const kept = this._terrainKept;
    if (kept && kept.sign === sign) {
      // (the weather tints its materials: back to their own colours, which the new world takes as the plain ones)
      for (const look of kept.looks) {
        look.material.color.copy(look.color);
        if (look.emissive) look.material.emissive.copy(look.emissive);
      }
      kept.uses++;
      return kept.terrain;
    }
    const terrain = buildTerrain(terr.data, sd, cfg);
    const looks = [terrain.material, terrain.roadMaterial]
      .filter(Boolean)
      .map((material) => ({ material, color: material.color.clone(), emissive: material.emissive ? material.emissive.clone() : null }));
    this._terrainKept = { sign, terrain, looks, uses: 0 };
    return terrain;
  }

  /**
   * The terrain document with the ground as the view shows it (corrections applied, see correctedTerrain), to be
   * saved as a file; null without a terrain.
   */
  correctedTerrain() {
    const w = this.world;
    return w && w.terrain && this.terrainData && this.terrainCfg ? correctedTerrain(this.terrainData, this.terrainCfg, w.terrain) : null;
  }

  _buildWorld(sd, terr, edits, lightsOverride = null) {
    const { scene, spillTex, black, probe } = this; // (the probe times each stage of the rebuild, see load())
    const root = new THREE.Group();
    root.name = 'world';
    scene.add(root);
    const surfaces = [];
    // furniture drawn with the models of the plan, unless switched off in the setup
    const models = edits.registration && edits.registration.showModels === false ? null : sd.models || null;
    const w = {
      root,
      sd,
      levelGroups: {},
      floors: [],
      fixtures: [],
      spills: [],
      glassByRoom: new Map(),
      lightSystem: new LightSystem(),
      // kept lights (rebuild after an edit): their live state is carried over by id, new ones start off
      lights: sd.lights.map((l) => {
        const k = lightsOverride && lightsOverride.find((x) => x.id === l.id);
        return k ? { ...l, on: k.on, color: k.color, brightness: k.brightness } : { ...l };
      }),
      terrain: this._ground(sd, terr, edits),
      levelsById: {},
      roof: null,
      site: null,
      veg: null,
      surfaces,
      walls: [], // { mesh, level }: wall picking (wall-mounted labels) and label occlusion
      openings: new OpeningsFx(), // moving parts of the doors and windows
    };
    probe.stage(this._terrainKept && this._terrainKept.uses ? 'ground (kept)' : 'ground');

    const mats = {
      exterior: new THREE.MeshStandardMaterial({ color: '#e8dccb', roughness: 0.95 }),
      interior: new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.95 }),
      frame: new THREE.MeshStandardMaterial({ color: '#f7f7f7', roughness: 0.6 }),
    };
    const roofMat = new THREE.MeshStandardMaterial({ color: '#b5563c', roughness: 0.85, side: THREE.DoubleSide });
    const gableMat = new THREE.MeshStandardMaterial({ color: '#e8dccb', roughness: 0.95, side: THREE.DoubleSide });
    surfaces.push({ material: roofMat, key: 'roof', snow: 0.92, wet: 0.25 });

    const glassFor = (roomId) => {
      const k = roomId || '_';
      if (!w.glassByRoom.has(k)) {
        w.glassByRoom.set(
          k,
          new THREE.MeshStandardMaterial({
            color: '#bfe3f2',
            transparent: true,
            opacity: 0.3,
            roughness: 0.05,
            metalness: 0.1,
            emissive: '#000000',
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
      }
      return w.glassByRoom.get(k);
    };

    const levelOfRoom = {};
    const groundLevel = sd.levels[0];

    for (const level of sd.levels) {
      w.levelsById[level.id] = level;
      const g = new THREE.Group();
      g.name = `level-${level.id}`;
      w.levelGroups[level.id] = g;
      root.add(g);

      const walls = buildLevelWalls(level, sd.openings, mats);
      for (const m of [walls.exterior, walls.interior, walls.frames]) if (m) g.add(m);
      for (const m of [walls.exterior, walls.interior]) if (m) w.walls.push({ mesh: m, level });

      for (const room of level.rooms) {
        levelOfRoom[room.id] = level.id;
        if (!room.noFloor) {
          const mat = new THREE.MeshStandardMaterial({ color: room.floor, roughness: 0.7, emissive: '#000000' });
          const floor = buildFloor(room, level.elevation, level.floorThickness, mat);
          g.add(floor);
          w.floors.push({ mesh: floor, room, level });
        }
        w.lightSystem.addRoom(room, level, sd.openings);
        g.add(w.lightSystem.volumes.get(room.id).mesh);
      }

      const boxes = [];
      for (const item of sd.furniture.filter((f) => f.level === level.id)) {
        if (item.kind === 'box') boxes.push(item);
        else {
          const f = buildFurniture(item);
          f.position.y = level.elevation;
          g.add(f);
        }
      }
      const boxMesh = buildBoxFurnitureMesh(boxes, level.elevation, models);
      if (boxMesh) g.add(boxMesh);

      for (const m of walls.metas) w.openings.register(m, g);
      for (const p of walls.panes) {
        if (p.kind === 'glass') {
          w.openings.glass(p.key, glassFor(p.room));
          if (level === groundLevel && p.exterior && p.room) {
            const sm = new THREE.MeshBasicMaterial({
              map: spillTex,
              color: '#ffffff',
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            });
            const spill = new THREE.Mesh(new THREE.PlaneGeometry(p.width * 2.2 + 0.8, 3.2), sm);
            spill.rotation.order = 'YXZ';
            spill.rotation.set(-Math.PI / 2, p.rotY, 0);
            const sx = p.center[0] + p.out[0] * 1.5;
            const sz = p.center[2] + p.out[1] * 1.5;
            spill.position.set(sx, (w.terrain ? w.terrain.heightAt(sx, sz) : 0) + (p.type === 'patio' && sd.site.deck ? 0.112 : 0.016), sz);
            spill.renderOrder = 6;
            g.add(spill);
            w.spills.push({ room: p.room, mesh: spill });
          }
        } else if (p.kind === 'garage')
          w.openings.garage(p.key, GARAGE_KINDS[0]); // the choice of the user follows
        else w.openings.leaf(p.key);
      }
    }
    probe.stage('levels');

    w.openings.set(this._openingStates);
    w.roof = buildRoof(sd.roof, roofMat, gableMat);
    if (w.roof) root.add(w.roof);
    probe.stage('roof');

    sd.site.poolDy = edits.pool.dy;
    // pools and ponds drawn in the editor: dug in the terrain (rim height from it), or in the flat ground
    const pools = edits.pools || [];
    const digs = w.terrain
      ? w.terrain.digs
      : pools
          .filter((p) => poolValid(p) && p.frame === 'plan')
          .map((p) => ({ id: p.id, poly: p.pts, islands: islandsOf(p).map((i) => i.pts), rim: 0, flat: true }));
    sd.site.holes = w.terrain ? [] : digs.map((d) => d.poly);
    w.site = buildSite(sd.site, surfaces, w.terrain);
    root.add(w.site.group);
    probe.stage('site');
    // (the aerators are stored in the frame of their basin, as its outline is: brought to the plan like it)
    const poolG2p = w.terrain && terr ? gridToPlan(terr.data, terr) : null;
    w.pools = buildPools(
      digs.map((d) => {
        const p = pools.find((x) => x.id === d.id);
        const toPlan = p && p.frame !== 'plan' && poolG2p ? poolG2p : (x, z) => [x, z];
        const aerators = aeratorsOf(p).map((a) => ({ ...a, at: a.at ? toPlan(a.at[0], a.at[1]) : null }));
        return { ...p, ...d, aerators, fishList: p && p.kind === 'pond' ? pondFish(p.fish, catalogFish()) : [] };
      }),
    );
    w.pools.setRobots(this._poolRobots);
    w.pools.setLights(this._poolLights, this._poolGlow());
    w.pools.setCovers(this._poolCovers, true); // a cover already closed shows closed, it does not travel on loading
    w.pools.setFalls(this._poolFalls);
    w.pools.setAerators(this._poolAerators);
    w.pools.setIce(this.env.ice, true); // a pond already frozen shows frozen, the ice does not creep in on loading
    root.add(w.pools.group);
    probe.stage('pools');
    // the appliances standing on the floors: a printer, a washing machine, a dishwasher
    w.appliances = buildAppliances((edits.appliances || []).map(normalizeAppliance));
    w.appliances.setState(this._appState);
    root.add(w.appliances.group);
    // the cameras: their model and their field of view (where they stand is worked out by the card, setCameraRigs)
    w.cameraRigs = buildCameraRigs(this._rigSpec || []);
    w.cameraRigs.setAlerts(this._camAlerts);
    root.add(w.cameraRigs.group);
    // the people of the home, in the rooms they are in (setPeople)
    w.people = buildPeople(this._peopleSpec || []);
    root.add(w.people.group);
    // the network of the home, when it is shown (setNetwork)
    this._netSig = null;
    w.network = null;
    // solar panels stuck on the roofs: they go with the roof, shown and hidden with it
    w.solar = buildSolar((edits.solar || []).map(normalizeField));
    w.solar.setState(this._solarState);
    root.add(w.solar.group);
    probe.stage('devices');
    // the sea: a water plane at its level around the terrain
    const seaCfg = activeSea(edits.sea);
    w.sea = seaCfg && w.terrain ? buildSea(w.terrain, w.terrain.seaY, seaCfg) : null;
    if (w.sea) root.add(w.sea.group);
    this._seaSound(!!(w.sea && seaCfg.sound));
    probe.stage('sea');

    // detached objects (shed, gate...) : anchored to the terrain, whatever level they were drawn on in SH3D
    w.outdoor = [];
    const og = new THREE.Group();
    og.name = 'outdoor';
    for (const it of sd.outdoor) {
      const e = outdoorEdit(edits, it.id);
      const x = it.at[0] + e.dx;
      const z = it.at[1] + e.dz;
      const rot = it.rot + (e.rot * Math.PI) / 180;
      // lowest ground point under the footprint: on a slope the high side is buried, the low side never floats
      let ground = 0;
      if (w.terrain) {
        const [bw, , bd] = it.size;
        const c = Math.cos(rot);
        const sn = Math.sin(rot);
        ground = Infinity;
        for (const [u, v] of [
          [0, 0],
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const lx = (u * bw) / 2;
          const lz = (v * bd) / 2;
          ground = Math.min(ground, w.terrain.heightAt(x + lx * c + lz * sn, z - lx * sn + lz * c));
        }
      }
      w.outdoor.push({ id: it.id, name: it.name, sh3dLevel: it.sh3dLevel, ground, ...e });
      if (e.hidden) continue;
      const mesh = buildBoxFurnitureMesh([{ ...it, at: [x, z], rot }], ground + e.dy, models);
      if (mesh) og.add(mesh);
    }
    root.add(og);
    probe.stage('outdoor');

    // garden objects anchored to the ground: stored in the terrain grid frame (or in the plan frame without terrain)
    const g2p = w.terrain && terr ? gridToPlan(terr.data, terr) : null;
    const ident = (x, z) => [x, z];
    w.anchor = (o) => (o.frame === 'plan' || !g2p ? ident : g2p);
    w.groundAt = w.terrain ? w.terrain.heightAt : () => 0;
    // the vehicles of the home: in the garage they stand on its floor, on the drive on the ground
    w.vehicles = buildVehicles((edits.vehicles || []).map(normalizeVehicle), w.groundAt);
    w.vehicles.setState(this._vehState);
    root.add(w.vehicles.group);
    probe.stage('vehicles');
    // the objects of the catalog placed by hand: on the floor they were put on, or on the ground outside
    w.objects = buildPlacedObjects((edits.objects || []).map(normalizePlaced), catalogObjects(), w.groundAt);
    w.objects.setState(this._objState);
    root.add(w.objects.group);
    probe.stage('objects');
    const fg = new THREE.Group();
    fg.name = 'fences';
    const fences = edits.fences || [];
    const placed = gatesOf(edits.gates, fences, normalizeFence); // the fences are opened under their gates
    fences.forEach((f, k) => {
      if (f.hidden || !(f.frame === 'plan' || g2p)) return;
      const cuts = placed.filter((x) => x.f === k).map((x) => ({ i: x.i, t: x.t, w: x.g.w }));
      fg.add(buildFence(cutFence(normalizeFence(f), cuts), w.anchor(f), w.groundAt));
    });
    root.add(fg);
    // gates set in the openings of the fences, and flower beds (the bloom follows the season, see setLive)
    w.gates = buildGates(edits.gates || [], fences, w.anchor, w.groundAt, normalizeFence);
    root.add(w.gates.group);
    w.beds = buildBeds(edits.beds || [], w.anchor, w.groundAt);
    root.add(w.beds.group);
    probe.stage('fences');
    // what one walks on: the top of a terrace, else the ground (a flight of steps starts and arrives there)
    const altToY = w.terrain && terr ? (alt) => alt - w.terrain.zRef + terr.base : null;
    w.walkAt = walkLevel(edits.terraces || [], w.anchor, w.groundAt, { altToY });
    // drives and paths draped on the ground: snow and rain on them like on the roads
    w.paths = buildPaths(edits.paths || [], w.anchor, w.groundAt, { levelAt: w.walkAt, wallAt: w.terrain ? w.terrain.wallAt : null });
    root.add(w.paths.group);
    for (const material of w.paths.materials) surfaces.push({ material, key: 'road', snow: 0.75, wet: 0.6 });
    probe.stage('paths');
    // terraces: flat over the ground levelled for them, cut out around the pools that lie in them
    const planPool = sd.site.pool;
    w.terraces = buildTerraces(edits.terraces || [], w.anchor, w.groundAt, {
      altToY,
      holes: [
        ...digs.map((d) => d.poly),
        ...(planPool
          ? [
              [
                [planPool.x0, planPool.z0],
                [planPool.x1, planPool.z0],
                [planPool.x1, planPool.z1],
                [planPool.x0, planPool.z1],
              ],
            ]
          : []),
      ],
    });
    root.add(w.terraces.group);
    for (const material of w.terraces.materials) surfaces.push({ material, key: 'deck', snow: 0.95, wet: 0.35 });
    probe.stage('terraces');
    // LED strips: a line of light in the house or in the garden, its colour and its brightness from a light
    // entity. Each carries a few light sources of the scene, so that it lights what is around it.
    w.leds = buildLeds(edits.leds || [], w.anchor, w.walkAt || w.groundAt, {
      levelY: (id) => (w.levelsById[id] ? w.levelsById[id].elevation : 0),
    });
    root.add(w.leds.group);
    for (const { led, pos } of w.leds.lamps)
      w.lights.push({
        id: `led:${led.id}:${pos.map((v) => Math.round(v * 100)).join(':')}`,
        entity: led.entity,
        name: led.name || led.entity,
        room: led.room || 'outdoor',
        level: led.level || null,
        kind: 'led',
        pos,
        color: led.c,
        brightness: 0.9,
        radius: led.glow,
        on: false,
      });
    probe.stage('leds');
    // roofs read from the surface model of the terrain, and roofs drawn where none can be read — an annex under
    // the trees, a home without a terrain (roofs.js): part of the roof, shown and hidden with it
    w.roofsRead = null;
    const surveyed = !!(w.terrain && terr && Array.isArray(terr.data.s));
    if ((edits.roofs || []).length && (surveyed || edits.roofs.some((r) => normalizeRoof(r).shape))) {
      const same = (x, z) => [x, z];
      const p2g = w.terrain && terr ? planToGrid(terr.data, terr) : same;
      const tinted = new Map();
      const material = (r) => {
        if (!r.c) return roofMat;
        if (!tinted.has(r.c)) {
          const m = roofMat.clone();
          m.color.set(r.c);
          tinted.set(r.c, m);
          surfaces.push({ material: m, key: 'roof', snow: 0.92, wet: 0.25 });
        }
        return tinted.get(r.c);
      };
      w.roofsRead = buildRoofs(edits.roofs, surveyed ? terr.data : null, {
        toGrid: (r) => (r.frame === 'plan' ? p2g : same),
        toPlan: g2p || same,
        altToY: altToY || ((y) => y),
        groundAt: w.groundAt,
        walls: topWalls(sd.levels),
        material,
        edgeMaterial: gableMat,
      });
      // the roof of the plan gives way under them: what is left of it is built again
      if (w.roof && w.roofsRead.outlines.length) {
        root.remove(w.roof);
        w.roof = buildRoof(uncoveredRoof(sd.roof, w.roofsRead.outlines), roofMat, gableMat);
        if (w.roof) root.add(w.roof);
      }
      if (!w.roof) {
        w.roof = new THREE.Group();
        w.roof.name = 'roof';
        root.add(w.roof);
      }
      w.roof.add(w.roofsRead.group);
    }
    probe.stage('roofs');

    // watering: drip lines and sprinklers (animated in _frame from the valve states)
    w.irrigation = buildIrrigation(edits.irrigation || {}, w.anchor, w.groundAt);
    root.add(w.irrigation.group);
    probe.stage('irrigation');

    // docks of the robot vacuums (each robot its own; the single robot of the first versions in `vacuum`)
    const robots = edits.vacuums && edits.vacuums.length ? edits.vacuums : [edits.vacuum || {}];
    for (const vac of robots) {
      if (vac.hidden || !vac.dock || !vac.dock.at) continue;
      const dock = buildDock();
      dock.position.set(vac.dock.at[0], (vac.dock.base ?? 0) + 0.005, vac.dock.at[1]);
      dock.rotation.y = Math.PI / 2 - ((vac.dock.dir ?? 90) * Math.PI) / 180; // model front is +x; dir is a compass angle
      dock.scale.setScalar(vac.size || 1.4);
      (vac.dock.level && w.levelGroups[vac.dock.level] ? w.levelGroups[vac.dock.level] : root).add(dock);
    }

    const b = sd.bbox;
    const outdoorExtras = [];
    if (sd.site.deck) {
      const [x0, z0, x1, z1] = sd.site.deck.rect;
      outdoorExtras.push({
        rect: [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ],
        y: 0.106,
        color: '#a07a4f',
      });
    }
    if (sd.site.path) {
      const [x0, z0, x1, z1] = sd.site.path.rect;
      outdoorExtras.push({
        rect: [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ],
        y: 0.042,
        color: '#c3b9a4',
      });
    }
    w.lightSystem.addOutdoor(sd.site.plot, { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 }, outdoorExtras);
    root.add(w.lightSystem.volumes.get('outdoor').mesh);
    probe.stage('docks');

    // trees = plan vegetation + trees deduced from the DSM + trees added by hand, minus the ones deleted by hand.
    // `_src` tells the tree editor where each one comes from (veg.group.children[i] <-> w.trees[i]).
    const dsmTrees = terr && terr.showTrees !== false ? treesFromDsm(terr.data, terr, sd, (gx, gz) => isDsmRemoved(edits, gx, gz)) : [];
    w.trees = [
      // a plant of the plan named after a tree of the catalog ("Cerisier") is drawn as that tree
      ...sd.vegetation
        .map((p, i) => ({ ...p, species: catalogTreeFor(p.name) || p.species, _src: { kind: 'sd', idx: i } }))
        .filter((p) => SPECIES[p.species] && !edits.trees.removed.sd.includes(p._src.idx)),
      ...dsmTrees,
      ...edits.trees.added
        .filter((a) => SPECIES[a.species])
        .map((a, i) => ({
          species: a.species,
          at: a.at,
          scale: a.h / SPECIES[a.species].height,
          color: a.color, // of its blossom, when one was chosen for this plant
          _src: { kind: 'added', idx: i },
        })),
    ];
    w.veg = createVegetation(w.trees, surfaces);
    w.veg.preview = !!this._plantPreview; // (applied with the day of the year, once the world is built)
    w.veg.group.children.forEach((g, i) => {
      // a tree stands on the ground; a plant of the water lies on the basin it was put in (`y`: where the editor
      // takes hold of it)
      const tree = w.trees[i];
      const sp = SPECIES[tree.species];
      const water = sp.kind === 'catalog' && isWaterPlant(sp.tree) ? w.pools.surfaceAt(g.position.x, g.position.z) : null;
      tree.y = water === null ? w.groundAt(g.position.x, g.position.z) : water + 0.008; // (clear of the ripples)
      g.position.y = tree.y;
    });
    root.add(w.veg.group, w.veg.drawn);
    w.veg.sync(); // (what is drawn of the plants: one instanced mesh for each kind of part, catalog.js)
    probe.stage('trees');

    if (this.treeMode === 'delete' || this.treeMode === 'move') {
      // markers on the crowns: click one to delete that tree (red), or take it to move it (green)
      const mk = new THREE.MeshBasicMaterial({
        color: this.treeMode === 'move' ? '#4cd964' : '#ff3b30',
        depthTest: false,
        transparent: true,
        opacity: 0.9,
      });
      const geo = new THREE.SphereGeometry(0.4, 10, 8);
      w.veg.group.children.forEach((g, i) => {
        const m = new THREE.Mesh(geo, mk);
        m.position.set(0, SPECIES[w.trees[i].species].height * 0.8, 0); // local frame: the tree group is scaled
        m.scale.setScalar(1 / g.scale.x);
        m.renderOrder = 999;
        m.userData.marker = true;
        g.add(m);
      });
    }

    for (const l of w.lights) {
      if (l.kind === 'pool' || l.kind === 'led') continue; // (a strip is its own fixture: the ribbon drawn for it)
      l.level ??= levelOfRoom[l.room] ?? null;
      const lvl = l.level ? w.levelsById[l.level] : null;
      const fx = buildFixture(l, lvl ? lvl.elevation : 0);
      (lvl ? w.levelGroups[lvl.id] : root).add(fx.group);
      w.fixtures.push({ light: l, material: fx.material });
    }
    probe.stage('fixtures');
    return w;
  }

  _applyVisibility() {
    const world = this.world;
    const vis = this.visibility;
    for (const lv of world.sd.levels) world.levelGroups[lv.id].visible = vis.levels[lv.id] !== false;
    if (world.roof) world.roof.visible = vis.roof;
    if (world.solar) world.solar.group.visible = vis.roof;
    if (world.appliances) for (const it of world.appliances.items) it.group.visible = vis.levels[it.app.level] !== false;
    // a camera on the roof shows with the roof; the others with their level (one outside belongs to none)
    if (world.cameraRigs)
      for (const it of world.cameraRigs.items) it.group.visible = it.roof ? vis.roof : !it.level || vis.levels[it.level] !== false;
    if (world.people) for (const it of world.people.items) it.group.visible = !it.level || vis.levels[it.level] !== false;
    // (a car on the drive belongs to no level: it always shows)
    if (world.vehicles) for (const it of world.vehicles.items) it.group.visible = !it.v.level || vis.levels[it.v.level] !== false;
    // (an object put outside, like a car, belongs to no level)
    // (and one made for a feast is only up while the feast is on, or while the objects are being put in place)
    const feast = this._feast;
    const up = (f) => !f || (!!feast && (feast.all || feast.feasts.includes(f)));
    if (world.objects)
      for (const it of world.objects.items) it.group.visible = up(it.festive) && (!it.o.level || vis.levels[it.o.level] !== false);
    world.lightSystem.updateVisibility(vis.levels);
    const ov = world.lightSystem.volumes.get('outdoor');
    if (world.terrain && ov) ov.mesh.visible = false; // flat outdoor light volume does not follow a sloped ground
    const groundId = world.sd.levels[0].id;
    if (this._decor) this._decor.onRoof.visible = vis.roof;
    for (const s of world.spills) s.mesh.visible = vis.levels[groundId] !== false && s.mesh.material.opacity > 0.002;
  }

  /** Strips and lines of spots (leds.js) lit as if their entity were on, to be seen while they are drawn. */
  setLedTest(ids) {
    this._ledTest = new Set(ids || []);
    if (this.world) this._refreshLights();
  }

  _refreshLights() {
    const w = this.world;
    const env = this.env;
    const black = this.black;
    // (a strip under test is lit before the volumes are computed: its light falls on the room like any other)
    for (const s of w.leds.strips) {
      if (!this._ledTest || !this._ledTest.has(s.led.id)) continue;
      for (const l of w.lights)
        if (l.kind === 'led' && l.id.startsWith(`led:${s.led.id}:`)) Object.assign(l, { on: true, color: s.led.c, brightness: 1 });
    }
    const rs = w.lightSystem.setLights(this._allLights());
    w.lightSystem.setGlow(env.glow);
    for (const f of w.fixtures) {
      f.material.emissive.copy(f.light.on ? new THREE.Color(f.light.color) : black);
      f.material.emissiveIntensity = f.light.on ? 0.6 + f.light.brightness * 1.4 : 0;
    }
    for (const s of w.leds.strips) {
      const { colour, glow } = ledColour(
        s,
        w.lights.find((l) => l.kind === 'led' && l.id.startsWith(`led:${s.led.id}:`)),
      );
      s.material.color.copy(colour);
      s.halo.color.copy(colour);
      s.halo.opacity = glow;
      if (!s.cone) continue;
      // the beam in the air: while the strip is tested in the editor, and in the view when it was asked for
      const show = (this._ledTest && this._ledTest.has(s.led.id)) || (s.led.cone && glow > 0);
      s.cone.visible = !!show;
      s.beam.color.copy(colour);
      s.beam.opacity = show ? 0.14 : 0;
    }
    for (const [roomId, gm] of w.glassByRoom) {
      const st = rs.get(roomId);
      const on = st && st.level > 0;
      gm.emissive.copy(on ? st.color : black);
      gm.emissiveIntensity = on ? Math.min(st.level, 1.3) * (0.25 + 0.75 * env.glow) * 1.1 : 0;
    }
    for (const s of w.spills) {
      const st = rs.get(s.room);
      const a = st ? st.level : 0;
      s.mesh.material.opacity = Math.min(a * env.glow * 0.6, 0.9);
      if (st) s.mesh.material.color.copy(st.color);
    }
    if (w.site.waterMat) {
      const pool = w.lights.find((l) => l.room === 'pool');
      w.site.waterMat.emissive.copy(
        pool && pool.on ? new THREE.Color(pool.color).multiplyScalar(0.5 * pool.brightness * (0.3 + 0.7 * env.night)) : black,
      );
    }
    if (w.pools) w.pools.setLights(this._poolLights, this._poolGlow());
    this._applyVisibility();
  }

  /**
   * (Re)build the world.
   * @param {{scene: object, terrain?: object|null, edits?: object|null}} data  scene = generic scene format (see scene-model.js)
   * @param {{keepLights?: boolean}} [opts]
   */
  load(data, opts = {}) {
    if (this.disposed) return this; // a document read after the scene was released
    const probe = this.probe;
    probe.buildStart(opts.keepLights ? 'commit' : 'load');
    // commit() passes the edits object back: keep it (the card and the editors hold a reference to it)
    const edits = data.edits && data.edits === this.edits ? this.edits : normalizeEdits(data.edits);
    this.edits = edits;
    // an annex of the plan put back on the terrain by hand (edits.levels) moves before anything is read from the plan
    const sd = normalizeScene(shiftLevels(structuredClone(data.scene), edits.levels));
    // (the roof invented over the top storey is turned off as a whole: a roof the plan itself carries is kept)
    if (sd.roof && sd.roof.auto && edits.planRoof === false) sd.roof = null;
    if (edits.registration && Number.isFinite(edits.registration.northOffsetDeg))
      sd.site.northOffsetDeg = edits.registration.northOffsetDeg;
    // light entities placed on the plan become light sources of their own (position chosen in the editor)
    for (const e of edits.entities) {
      if (!e.at || !e.entity || !e.entity.startsWith('light.') || e.kind === 'off') continue;
      sd.lights.push({
        id: `ent:${e.id}`,
        entity: e.entity,
        name: e.label || e.entity,
        room: e.room || 'outdoor',
        level: e.level || null,
        kind: e.kind || 'spot',
        // wall mount: wall lamp at the clicked height, 30 cm inside the room; otherwise lightY above the floor
        pos: e.mount === 'wall' && e.wall ? [e.at[0], e.wall.p[1], e.at[1]] : [e.at[0], (e.base ?? 0) + (e.lightY ?? 2.3), e.at[1]],
        color: '#ffd9a0',
        brightness: 0.9,
        radius: e.radius || 4.5,
        on: false,
      });
    }
    const keptLights = opts.keepLights && this.world ? this.world.lights : null;
    const keptVis = opts.keepLights && this.world ? { roof: this.visibility.roof, levels: { ...this.visibility.levels } } : null;
    this.orthoData = data.ortho || null;
    const terr = terrainConfig(data.terrain, edits, sd, this._orthoTexture(this.orthoData));
    // the ground that will serve again is taken out of the old world, which is about to be disposed of
    const kept = this._terrainKept;
    if (kept && terr && kept.sign === terrainSign(terr.data, sd, this._groundCfg(terr, edits), this._catalogRev))
      kept.terrain.group.removeFromParent();
    probe.stage('prepare');
    if (this.world) this._disposeWorld(this.world);
    probe.stage('dispose');
    this.tween = null;
    this.env.setSite(sd.site);
    setClimate(sd.site.latitude ?? 43.6);
    this.sceneData = data.scene;
    this.terrainData = data.terrain || null;
    this.terrainCfg = terr;
    this._decor = null; // (gone with the old world, put up again below)
    this.world = this._buildWorld(sd, terr, edits, keptLights);
    for (const e of this.world.surfaces) this.env.registerSurface(e);
    this.env.applyState();
    this.world.veg.apply(this.env.state.doy);
    this._applyBeds();
    if (this._gateStates) this.world.gates.set(this._gateStates);
    this.visibility.roof = true;
    this.visibility.levels = Object.fromEntries(sd.levels.map((l) => [l.id, true]));
    if (keptVis) Object.assign(this.visibility, keptVis);
    // views saved before they had ids are given theirs back, so that each can be told from the plan's own
    if (edits.views && edits.views.length) edits.views = migrateViews(edits.views, sd.views, sd.levels);
    this.views = edits.views && edits.views.length ? edits.views : sd.views;
    if (!keptVis) this.layer = 'none';
    this._refreshLights();
    this.applyLayer();
    if (!keptVis) {
      this.focus = null;
      this.goToView(0, true);
    }
    this._dressUp();
    probe.stage('feasts');
    this._shadowSign = null; // new world, and a new shadow map (env.setSite)
    this.renderer.shadowMap.needsUpdate = true;
    probe.stage('apply');
    this._warmPrograms();
    probe.stage('programs');
    if (this.onLoaded) this.onLoaded();
    probe.stage('loaded');
    probe.buildEnd();
    return this;
  }

  /** Rebuild after an edit (edits object mutated in place): lights, visibility and camera are kept. */
  commit() {
    return this.load({ scene: this.sceneData, terrain: this.terrainData, ortho: this.orthoData, edits: this.edits }, { keepLights: true });
  }

  /**
   * Entries of the house catalog ({ trees: { id: descriptor }, objects: { id: descriptor } }, names in `lang`): the
   * trees become species to plant, and both are drawn where the plan names them. The view is drawn again with them.
   */
  setCatalog(catalog, lang = 'en') {
    setCatalog(catalog, lang);
    this._catalogRev++; // (the facings of the retaining walls, the thickness of the terraces: the ground is built again)
    if (this.world && this.sceneData) this.commit();
  }

  /** Aerial photo document { bbox, lat, lon, north, mime, data (base64) } -> cached texture + its geo-reference. */
  _orthoTexture(doc) {
    if (!doc || !doc.data) return null;
    if (!this._ortho || this._ortho.doc !== doc) {
      if (this._ortho) this._ortho.texture.dispose();
      const tex = new THREE.TextureLoader().load(`data:${doc.mime || 'image/jpeg'};base64,${doc.data}`);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this._ortho = { doc, texture: tex };
    }
    return { texture: this._ortho.texture, bbox: doc.bbox, lat: doc.lat, lon: doc.lon, north: doc.north || 0 };
  }

  get rooms() {
    if (!this.world) return [];
    const rooms = this.world.sd.levels.flatMap((l) => l.rooms.map((r) => ({ id: r.id, name: r.name, level: l.id })));
    return [...rooms, ...this.poolRooms().map((r) => ({ id: r.id, name: r.name, level: r.level, pool: true }))];
  }

  /**
   * Pools and ponds seen as rooms (id `pool:<id>`, on the ground level): they can be zoomed on, hold entities and links,
   * and be mapped to an HA area like a room of the plan. { id, name, level, poly, pool, floor }
   */
  poolRooms() {
    const w = this.world;
    if (!w || !w.pools || !w.sd.levels.length) return [];
    const level = w.sd.levels[0].id;
    const label = this.opts.poolName || ((kind) => (kind === 'pond' ? 'Pond' : 'Pool'));
    return poolRoomsOf(w.pools.items, this.edits.pools, level, label);
  }

  get lights() {
    return this.world ? this.world.lights : [];
  }

  // ------------------------------------------------------------ live data

  /**
   * Live state from Home Assistant. Every field is optional.
   * @param {{hour?: number, doy?: number, latitude?: number, weather?: string, cloud?: number, precip?: number,
   *          precipType?: string, wind?: number, windBearing?: number, temp?: number, snowCover?: number, ice?: number}} s
   *   wind: 0 (calm) .. 1 (60 km/h and more); windBearing: where it comes from, degrees clockwise from north;
   *   ice: how frozen the basins are, 0 (open water) .. 1 (frozen over), see iceLevel in frost.js
   */
  setLive(s) {
    if (!this.world) return;
    const env = this.env;
    if (s.latitude !== undefined && Math.abs(s.latitude - env.site.latitude) > 1e-6) {
      env.site.latitude = s.latitude;
      // the seasons of the vegetation and of the grass follow the climate of the latitude
      setClimate(s.latitude);
      this.world.veg.apply(env.state.doy);
      this._applyBeds();
    }
    const prevDoy = env.state.doy;
    const { weather, snowCover, ice, latitude, ...rest } = s;
    if (weather && WEATHER_PRESETS[weather]) env.setWeather(weather);
    env.setState(rest);
    if (snowCover !== undefined) env.snowCover = snowCover;
    if (ice !== undefined) {
      env.ice = Math.min(Math.max(Number(ice) || 0, 0), 1);
      this.world.pools.setIce(env.ice);
    }
    if (env.state.doy !== prevDoy) {
      this.world.veg.apply(env.state.doy);
      this._applyBeds();
    }
    this._refreshLights();
  }

  /**
   * Light state per room: { [roomId]: { on, color?, brightness? } }. Rooms absent from the map are switched off.
   */
  setRoomLights(map) {
    if (!this.world) return;
    for (const l of this.world.lights) {
      if (l.entity) continue; // placed light: driven by its own entity (setEntityLights)
      const st = map[l.room];
      l.on = !!(st && st.on);
      if (st && st.on) {
        if (st.color) l.color = st.color;
        if (st.brightness !== undefined) l.brightness = st.brightness;
      }
    }
    this._refreshLights();
  }

  /** Placed light entities: { [entityId]: { on, color?, brightness? } }. */
  setEntityLights(map) {
    if (!this.world) return;
    for (const l of this.world.lights) {
      if (!l.entity) continue;
      const st = map[l.entity];
      l.on = !!(st && st.on);
      if (st && st.on) {
        if (st.color) l.color = st.color;
        if (st.brightness !== undefined) l.brightness = st.brightness;
      }
    }
    this._refreshLights();
  }

  // ------------------------------------------------------------ feasts

  /**
   * The feasts the view is dressed up for (festive.js). spec: { feasts (a list, empty: none), settings
   * (normalizeFestive), seed (the year), lights (null: from dusk, else on or off), paused (an alarm is up: nothing
   * moves), gone (Set of the eggs already found) }.
   */
  setFestive(spec) {
    const sign = spec ? JSON.stringify([spec.feasts, spec.seed, spec.feasts.map((f) => spec.settings[f])]) : '';
    if (spec && this._feast && this._feast.seed !== spec.seed) this._eggs.laid.clear(); // (another year: other places)
    if (spec) {
      this._eggs.gone.clear();
      for (const i of spec.gone || []) this._eggs.gone.add(i);
    }
    const same = this._feastSign === sign;
    this._feast = spec;
    this._feastSign = sign;
    if (!same) this._dressUp();
    // the objects of the catalog made for a feast come and go with it
    const shown = spec ? `${spec.feasts}|${!!spec.all}` : '';
    if (shown !== this._feastShown && this.world) this._applyVisibility();
    this._feastShown = shown;
  }

  /** The decorations put on the world as it is now (built again with it, or when a feast comes, goes or changes). */
  _dressUp() {
    if (this._decor) this._decor.dispose();
    this._decor = null;
    const f = this._feast;
    if (!this.world || !f || !f.feasts.length) return;
    if (!f.feasts.includes('easter')) this._eggs.laid.clear();
    try {
      this._decor = buildFestive(this.world, this.edits, f.feasts, {
        settings: f.settings,
        seed: f.seed,
        memory: this._eggs,
        lite: !!this.quality.lite,
        eye: this._firstEye(),
      });
      this.world.root.add(this._decor.group);
      this._decor.onRoof.visible = this.visibility.roof;
    } catch (err) {
      console.warn('house-view-card: the decorations could not be put up', err); // the home itself is shown all the same
    }
  }

  /** From the home toward the camera of its first view, on the plan: [x, z], null for a view from above. */
  _firstEye() {
    const v = this.views[0];
    if (!v || !v.pos || !v.target) return null;
    const eye = [v.pos[0] - v.target[0], v.pos[2] - v.target[2]];
    return Math.hypot(...eye) > 1 ? eye : null;
  }

  /** Fireworks over the home for `seconds`, in these colours; `sound`: with their bangs. */
  playFireworks(seconds, colors, sound = false) {
    if (this.disposed || !this.world) return;
    if (!this.fireworks) {
      this.fireworks = new Fireworks({ lite: !!this.quality.lite });
      this.scene.add(this.fireworks.group);
      this.fireworks.onBang = (k) => this._bangs && this._bangs.bang(k);
    }
    if (sound) {
      this._bangs ||= new Bangs();
      this._bangs.start(this.renderer.domElement);
    } else if (this._bangs) {
      this._bangs.dispose();
      this._bangs = null;
    }
    this.fireworks.setWater(this._mirrors());
    this.fireworks.play(seconds, colors);
  }

  stopFireworks() {
    if (this.fireworks) this.fireworks.stop();
  }

  /** The open water of the home, that mirrors the fireworks: its surfaces, and the middle of each. */
  _mirrors() {
    const w = this.world;
    const flat = (poly, holes, y) => {
      const path = (p, P) => new P(p.map(([x, z]) => new THREE.Vector2(x, -z)));
      const shape = path(poly, THREE.Shape);
      shape.holes = holes.map((h) => path(h, THREE.Path));
      const [x, z] = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
      return { shape: new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), at: [x, y, z] };
    };
    const out = w.pools.items
      .filter((p) => !((w.pools.coverAt(p.id) || 0) > 0.5 || (w.pools.sheetAt(p.id) || 0) > 0.5 || w.pools.frozen(p.id)))
      .map((p) => flat(p.poly, p.islands, p.surface + 0.02));
    const { pool, poolDy } = w.sd.site;
    if (pool) {
      const { x0, z0, x1, z1 } = pool;
      const y = w.groundAt((x0 + x1) / 2, (z0 + z1) / 2) + (poolDy || 0) - 0.1;
      out.push(flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [], y)); // prettier-ignore
    }
    return out;
  }

  /** The egg of the hunt under the pointer: its number, or null. */
  pickEgg(ev) {
    const eggs = this._decor && this._decor.eggs;
    if (!eggs || !this._feast.settings.easter.hunt) return null;
    const box = this.renderer.domElement.getBoundingClientRect();
    const scale = box.height / this._viewH;
    let best = null;
    let near = Math.max(EGG_REACH, 0.2 * scale);
    for (const { i, pos } of eggs.list()) {
      const p = this.project(...pos);
      if (!p) continue;
      const d = Math.hypot(p[0] - (ev.clientX - box.left), p[1] - (ev.clientY - box.top));
      if (d < near && !this._occluded(pos)) {
        near = d;
        best = i;
      }
    }
    return best;
  }

  /** An egg found: it goes in a handful of sparks. */
  takeEgg(i) {
    const eggs = this._decor && this._decor.eggs;
    if (!eggs) return;
    const egg = eggs.list().find((e) => e.i === i);
    this._eggs.gone.add(i);
    eggs.draw();
    if (!egg) return;
    if (!this.fireworks) this.playFireworks(0, null);
    this.fireworks.pop(egg.pos, [eggs.colorOf(i), '#ffffff', '#ffd24d'], Math.min(3, Math.max(0.6, this._viewH * 0.05)));
  }

  /** How many eggs are hidden in all, 0 without a hunt. */
  get eggCount() {
    return this._decor && this._decor.eggs ? this._decor.eggs.count : 0;
  }

  /** Height of the world the picture shows (m). */
  get _viewH() {
    return (this.camera.top - this.camera.bottom) / this.camera.zoom;
  }

  /** The decorations and the fireworks, one frame later. */
  _tickFestive(dt, t) {
    const { env, camera } = this;
    const pixels = this.renderer.domElement.height;
    if (this._decor) {
      const f = this._feast;
      const eye = camera.getWorldDirection(new THREE.Vector3()).negate();
      this._decor.tick(t, dt, {
        night: env.night,
        px: pixels / this._viewH,
        snowCover: env.snowCover,
        temp: env.state.temp,
        paused: !!f.paused,
        lights: f.lights ?? null,
        eye,
        shown: (level) => !level || this.visibility.levels[level] !== false,
      });
    }
    if (this.fireworks) {
      const { center } = this.world.sd.site;
      env.party = this.fireworks.tick(dt, camera, {
        groundY: this.world.groundAt(center[0], center[2]),
        viewH: this._viewH,
        pixels,
        day: 1 - env.night,
      });
    }
  }

  // ------------------------------------------------------------ views

  goToView(ref, instant = false) {
    const i = typeof ref === 'number' ? ref : this.views.findIndex((v) => v.id === ref);
    const v = this.views[i];
    if (!v) return;
    this.focus = null;
    this._beforeFocus = null;
    for (const lv of this.world.sd.levels) this.visibility.levels[lv.id] = v.levels[lv.id] !== false;
    this.visibility.roof = v.roof;
    this._refreshLights();
    const to = { pos: new THREE.Vector3(...v.pos), target: new THREE.Vector3(...v.target), zoom: v.zoom };
    if (instant) {
      this.camera.position.copy(to.pos);
      this.controls.target.copy(to.target);
      this.camera.zoom = to.zoom;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.tween = null;
      return;
    }
    this.tween = {
      t: 0,
      dur: 0.9,
      from: { pos: this.camera.position.clone(), target: this.controls.target.clone(), zoom: this.camera.zoom },
      to,
    };
  }

  /** Camera, visible levels and roof as they stand: what a view, general or of a room, is made of. */
  _cameraView() {
    const r = (n) => Math.round(n * 100) / 100;
    return {
      pos: this.camera.position.toArray().map(r),
      target: this.controls.target.toArray().map(r),
      zoom: r(this.camera.zoom),
      levels: { ...this.visibility.levels },
      roof: this.visibility.roof,
    };
  }

  /** The list of views becomes the one of the edits (a copy of the plan's own), so that it can be written to. */
  _ownViews() {
    if (!this.edits.views.length) this.edits.views = this.views.map((v) => ({ ...v, levels: { ...v.levels } }));
    this.views = this.edits.views;
  }

  saveView(label) {
    this._ownViews();
    const id = newViewId(new Set(this.edits.views.map((v) => v.id)));
    this.edits.views.push({ id, label: label || '', ...this._cameraView() });
    return this.views.length - 1;
  }

  /** Name its owner gives a view, or none at all, which brings back the name the plan gives it. */
  setViewLabel(i, label) {
    this._ownViews();
    const v = this.edits.views[i];
    if (!v) return false;
    v.label = String(label || '').trim();
    return true;
  }

  /** View of the list set to what the camera shows now; its name stays. */
  setView(i) {
    this._ownViews();
    const v = this.edits.views[i];
    if (!v) return false;
    Object.assign(v, this._cameraView());
    return true;
  }

  /** The view the plan gives under the same id, which a general view of the plan can always be brought back to. */
  originalView(i) {
    const v = this.views[i];
    const own = (this.world && this.world.sd.views) || [];
    return (v && own.find((o) => o.id === v.id)) || null;
  }

  /** Does this view of the list stand somewhere else than the plan puts it? (nothing to put back if not) */
  viewChanged(i) {
    const o = this.originalView(i);
    const ids = this.world.sd.levels.map((l) => l.id);
    return !!o && !sameView(this.views[i], o, ids);
  }

  /** View of the list put back where the plan puts it, its own name kept; false when the plan knows nothing of it. */
  restoreView(i) {
    const o = this.originalView(i);
    if (!o) return false;
    this._ownViews();
    this.edits.views[i] = { ...o, levels: { ...o.levels }, label: this.edits.views[i].label || '' };
    return true;
  }

  deleteView(i) {
    this._ownViews();
    this.edits.views.splice(i, 1);
    this.views = this.edits.views.length ? this.edits.views : this.world.sd.views;
  }

  // ------------------------------------------------------------ room focus

  _roomInfo(roomId) {
    for (const lv of this.world.sd.levels) {
      const r = lv.rooms.find((x) => x.id === roomId);
      if (r) return { room: r, level: lv };
    }
    const pr = this.poolRooms().find((x) => x.id === roomId);
    return pr ? { room: pr, level: this.world.levelsById[pr.level] } : null;
  }

  /** Zoom on a room: hide the roof and the levels above it, keep the viewing direction. */
  focusRoom(roomId) {
    const info = this.world && this._roomInfo(roomId);
    if (!info) return false;
    if (!this.focus) {
      this._beforeFocus = {
        pos: this.camera.position.clone(),
        target: this.controls.target.clone(),
        zoom: this.camera.zoom,
        vis: { roof: this.visibility.roof, levels: { ...this.visibility.levels } },
      };
    }
    this.focus = roomId;
    const saved = this.edits.room_views && this.edits.room_views[roomId];
    if (saved) {
      // view chosen for this room in the editor
      for (const lv of this.world.sd.levels) this.visibility.levels[lv.id] = saved.levels[lv.id] !== false;
      this.visibility.roof = !!saved.roof;
      this._refreshLights();
      this._tweenTo({ pos: new THREE.Vector3(...saved.pos), target: new THREE.Vector3(...saved.target), zoom: saved.zoom });
      return true;
    }
    const look = roomFocus(info.room, info.level.elevation);
    const target = new THREE.Vector3(...look.target);
    for (const lv of this.world.sd.levels) this.visibility.levels[lv.id] = lv.elevation <= info.level.elevation;
    this.visibility.roof = false;
    this._refreshLights();
    const c = this.camera;
    const aspect = (c.right - c.left) / (c.top - c.bottom);
    const { span } = look; // the room fills most of the view
    const zoom = Math.min(Math.max(Math.min(VIEW_H / span, (VIEW_H * aspect) / span), this.controls.minZoom), this.controls.maxZoom);
    const dir = c.position.clone().sub(this.controls.target);
    this._tweenTo({ pos: target.clone().add(dir), target, zoom });
    return true;
  }

  /** Store the current camera + visible levels as the view of a room (used by focusRoom). */
  saveRoomView(roomId) {
    this.edits.room_views[roomId] = this._cameraView();
  }

  deleteRoomView(roomId) {
    delete this.edits.room_views[roomId];
  }

  unfocus() {
    const b = this._beforeFocus;
    this.focus = null;
    this._beforeFocus = null;
    if (!b || !this.world) return;
    Object.assign(this.visibility, { roof: b.vis.roof, levels: b.vis.levels });
    this._refreshLights();
    this._tweenTo({ pos: b.pos, target: b.target, zoom: b.zoom });
  }

  _tweenTo(to) {
    this.tween = {
      t: 0,
      dur: 0.8,
      from: { pos: this.camera.position.clone(), target: this.controls.target.clone(), zoom: this.camera.zoom },
      to,
    };
  }

  /** The screensaver of a wall tablet: the camera turns slowly around what it looks at (kiosk.js). */
  setOrbit(on) {
    this._orbit = !!on;
  }

  _orbitStep(dt) {
    if (this.tween) return;
    const c = this.camera;
    const t = this.controls.target;
    const a = ORBIT_SPEED * dt;
    const [x, z] = [c.position.x - t.x, c.position.z - t.z];
    c.position.x = t.x + x * Math.cos(a) - z * Math.sin(a);
    c.position.z = t.z + x * Math.sin(a) + z * Math.cos(a);
    c.lookAt(t);
  }

  /** Rooms highlighted in blue (vacuum selection): Set of room ids. */
  setHighlight(ids) {
    this.highlight = ids;
    this.applyLayer();
  }

  // ------------------------------------------------------------ anchors (HTML overlays: placed sensors)

  /** Screen position (px, relative to the canvas) of a world point; null when outside the view. */
  project(x, y, z) {
    const v = this._pv || (this._pv = new THREE.Vector3());
    v.set(x, y, z).project(this.camera);
    if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) return null;
    const el = this.renderer.domElement;
    return [((v.x + 1) / 2) * el.clientWidth, ((1 - v.y) / 2) * el.clientHeight];
  }

  /** Highest visible level id (the floor "seen from above" when the levels over it are hidden). */
  get topVisibleLevel() {
    if (!this.world) return null;
    const vis = this.world.sd.levels.filter((l) => this.visibility.levels[l.id] !== false);
    return vis.length ? vis.reduce((a, b) => (b.elevation > a.elevation ? b : a)).id : null;
  }

  /** Room of a level containing a plan point (null outside). */
  roomAt(levelId, x, z) {
    const lv = this.world.levelsById[levelId];
    const r = lv && lv.rooms.find((rm) => pointInPoly(x, z, rm.poly));
    if (r) return r.id;
    // the water of a pool or a pond is a room of the ground level
    const pr = lv && this.poolRooms().find((rm) => rm.level === levelId && pointInPoly(x, z, rm.poly));
    return pr ? pr.id : null;
  }

  /**
   * Point under the pointer: { point, room, level, floorY, normal? }. With `wall`, the walls of the visible levels are
   * tried first (normal = horizontal [nx, nz] of the wall face, turned towards the camera); then room floors, then the ground.
   */
  /**
   * Where something put down by hand lands: on the top of a placed object under the pointer (a desk, a table, a
   * shelf), else on a floor or on the ground (pickPoint). `exclude`: ids of the placed objects that cannot carry it
   * (itself and what stands on it). Adds `object` (the id of the object it stands on) when it lands on one.
   */
  pickSurface(ev, exclude = null) {
    const below = this.pickPoint(ev, false);
    const w = this.world;
    if (!w || !w.objects || !w.objects.count) return below;
    const ray = this.rayAt(ev);
    const skip = exclude instanceof Set ? exclude : new Set(exclude || []);
    const meshes = w.objects.pickables.filter((m) => !skip.has(m.userData.object) && m.visible && m.parent.visible);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || !hit.face) return below;
    // the ground or a floor nearer to the eye than the object: what is under the pointer is not on it
    if (below && below.point.distanceTo(ray.ray.origin) < hit.distance - 1e-3) return below;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.y < 0.7) return below; // a side: it does not carry anything
    const it = w.objects.items.find((x) => x.id === hit.object.userData.object);
    return { point: hit.point, floorY: hit.point.y, level: it.o.level || null, room: it.o.room || null, object: it.id, mesh: hit.object };
  }

  pickPoint(ev, wall = false) {
    const ray = this.rayAt(ev);
    if (wall) {
      const cand = this.world.walls.filter((x) => this.visibility.levels[x.level.id] !== false);
      const wh = ray.intersectObjects(
        cand.map((x) => x.mesh),
        false,
      )[0];
      if (wh && wh.face) {
        const n = wh.face.normal.clone().transformDirection(wh.object.matrixWorld);
        n.y = 0;
        if (n.lengthSq() > 1e-6) {
          n.normalize();
          if (n.dot(ray.ray.direction) > 0) n.negate(); // the face seen by the camera
          const lv = cand.find((x) => x.mesh === wh.object).level;
          const inside = [wh.point.x + n.x * 0.3, wh.point.z + n.z * 0.3];
          return {
            point: wh.point,
            normal: [n.x, n.z],
            level: lv.id,
            room: this.roomAt(lv.id, ...inside),
            floorY: lv.elevation,
            mesh: wh.object,
          };
        }
      }
    }
    const hit = ray.intersectObjects(this._roomMeshes(), false)[0];
    if (hit) {
      const f = this._roomOfMesh(hit.object);
      return { point: hit.point, room: f.room.id, level: f.level.id, floorY: hit.point.y, mesh: hit.object };
    }
    let p = null;
    if (this.world.terrain) {
      const th = ray.intersectObject(this.world.terrain.ground, false)[0];
      if (th) p = th.point;
    }
    if (!p) {
      p = new THREE.Vector3();
      if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    }
    return { point: p, room: null, level: null, floorY: p.y };
  }

  /**
   * Point of the roof under the pointer: { point, normal: [nx, ny, nz] (of the face, turned towards the camera),
   * floorY }, or null when the ray misses it. The roof of the plan and the roofs read from the LiDAR are both in
   * `world.roof`. Used by what is stuck to a slope: a label put on the roof, and the solar panels.
   */
  pickRoof(ev) {
    const w = this.world;
    if (!w || !w.roof || !this.visibility.roof) return null;
    const ray = this.rayAt(ev);
    const hit = ray.intersectObject(w.roof, true)[0];
    if (!hit || !hit.face) return null;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
    if (n.dot(ray.ray.direction) > 0) n.negate(); // the face the camera sees (the roof is drawn double-sided)
    return { point: hit.point, normal: [n.x, n.y, n.z], level: null, room: null, floorY: hit.point.y, mesh: hit.object };
  }

  /**
   * Screen position of a label anchored at `pos` ([x, y, z]), or null when hidden: outside the view, on a wall seen
   * from behind (`normal` [nx, nz]), or behind a wall / roof / upper floor. Occlusion is recomputed only when the
   * camera or the visible levels change.
   */
  anchorScreen(id, pos, normal = null, levelId = null) {
    const c = this.camera;
    const dir = this._dir || (this._dir = new THREE.Vector3());
    c.getWorldDirection(dir);
    if (normal && normal[0] * dir.x + normal[1] * dir.z > -0.05) return null; // back of the wall
    const scr = this.project(pos[0], pos[1], pos[2]);
    if (!scr) return null;
    const k = `${id}|${pos.map((v) => v.toFixed(2)).join(',')}`;
    return this._hiddenAt(k, () => this._occluded(pos, levelId)) ? null : scr;
  }

  /**
   * Is the label `k` hidden by the house (`test` tells it, with raycasts against the walls: not free, and dozens of
   * labels are placed after every frame). The answers are kept for the view they were given in; when the view
   * changes (at most ~7 times a second while the camera moves) a new answer is due for each. One never asked yet is
   * given at once; the others are given again by _refreshHidden() before the next frames, the oldest first, within a
   * budget of time: on a small processor a turn of the camera no longer costs all the labels at once in one frame,
   * a label showing what the house hid a few frames before meanwhile. Outside a frame they are all given at once.
   */
  _hiddenAt(k, test) {
    const now = performance.now();
    const vis = this._visSig();
    // another world, a level or the roof shown or hidden: nothing kept holds
    if (!this._occ || vis !== this._occVis) {
      this._occ = new Map();
      this._occVis = vis;
      this._occGen = 0;
      this._occSig = this._viewSig();
      this._occT = now;
    } else if (now - this._occT > OCC_EVERY) {
      const sig = this._viewSig();
      if (sig !== this._occSig) {
        this._occGen++;
        this._occSig = sig;
        this._occT = now;
      }
    }
    let e = this._occ.get(k);
    if (!e) this._occ.set(k, (e = { gen: this._occGen, hidden: test() }));
    else if (e.gen !== this._occGen && !this._inFrame) {
      e.gen = this._occGen;
      e.hidden = test();
    }
    e.test = test;
    e.seen = this._occGen;
    return e.hidden;
  }

  /** Give again, within `budget` ms (one at least), the answers of _hiddenAt() kept from an older view; forget the unused. */
  _refreshHidden(budget = OCC_BUDGET) {
    const occ = this._occ;
    if (!occ) return;
    const gen = this._occGen;
    const stale = [];
    for (const [k, e] of occ) {
      if (e.seen < gen - 2)
        occ.delete(k); // (a label gone, or moved: its key changed)
      else if (e.gen !== gen) stale.push(e);
    }
    if (!stale.length) return;
    stale.sort((a, b) => a.gen - b.gen);
    const end = performance.now() + budget;
    for (let i = 0; i < stale.length; i++) {
      if (i && performance.now() > end) break;
      stale[i].gen = gen;
      stale[i].hidden = stale[i].test();
    }
  }

  /**
   * Screen position of the centre of a rectangle of a zone (zones.js), or null when it is hidden. A floor rectangle is
   * hidden like a label (anchorScreen). A rectangle on a wall is stricter: hidden when its wall is seen from behind
   * (direction taken from the camera to the rectangle), or when the walls (those of its own level too, which hide
   * a wall seen from another room or from outside), upper floors or the roof hide most of it: it is tested at its centre
   * and near its four corners (at least 3 points of 5 must be seen).
   */
  rectScreen(id, rect, levelId = null) {
    if (onFloor(rect)) return this.anchorScreen(id, rect.c, null, levelId);
    const c = this.camera;
    const eye = c.isPerspectiveCamera ? c.getWorldPosition(this._eye || (this._eye = new THREE.Vector3())).toArray() : null;
    if (eye) {
      if (!facesEye(rect, eye)) return null; // back of the wall
    } else {
      // orthographic camera: every ray is parallel to its axis
      const dir = this._dir || (this._dir = new THREE.Vector3());
      c.getWorldDirection(dir);
      if (rect.n[0] * dir.x + rect.n[2] * dir.z > -0.05) return null;
    }
    const scr = this.project(rect.c[0], rect.c[1], rect.c[2]);
    if (!scr) return null;
    const k = `${id}|rect|${rect.c.map((v) => v.toFixed(2)).join(',')}|${rect.w.toFixed(2)}x${rect.h.toFixed(2)}`;
    const hidden = this._hiddenAt(k, () => rectSamples(rect).filter((p) => !this._occluded(p, levelId, true)).length < 3);
    return hidden ? null : scr;
  }

  /**
   * What tells one view from another for what the house hides: where the camera stands and what is shown. Written
   * once for all the labels placed after a frame (they are dozens, at every frame), and each time elsewhere.
   */
  _viewSig() {
    if (this._inFrame && this._sigNow) return this._sigNow;
    const c = this.camera;
    const sig = `${c.matrixWorld.elements.map((v) => v.toFixed(3)).join(',')}|${c.zoom.toFixed(3)}|${this._visSig()}`;
    if (this._inFrame) this._sigNow = sig;
    return sig;
  }

  _visSig() {
    const v = this.visibility;
    return `${v.roof}${Object.values(v.levels).join('')}${this.world ? this.world.root.uuid : ''}`;
  }

  /**
   * Hidden by the house? Inside the house only what is ABOVE the label's level hides it (upper floors, their walls,
   * the roof): the walls of its own level would hide most floor labels in a cut-away view. Outside, every wall counts.
   */
  _occluded(pos, levelId = null, strict = false) {
    const w = this.world;
    const p = new THREE.Vector3(...pos);
    const v = p.clone().project(this.camera);
    const ray = this._raycaster;
    this._ndc.set(v.x, v.y);
    ray.setFromCamera(this._ndc, this.camera);
    const dist = ray.ray.origin.distanceTo(p);
    const own = levelId ? w.levelsById[levelId] : null;
    const vis = (lv) => this.visibility.levels[lv.id] !== false && (!own || lv.elevation > own.elevation + 0.01);
    // strict: the walls of its own level hide it too (the wall that carries it is not hit before it: it is 2 cm off)
    const visWall = (lv) => (strict ? this.visibility.levels[lv.id] !== false : vis(lv));
    const occ = [
      ...w.walls.filter((x) => visWall(x.level)).map((x) => x.mesh),
      ...w.floors.filter((f) => vis(f.level)).map((f) => f.mesh),
      ...(w.roof && this.visibility.roof ? [w.roof] : []),
    ];
    // (the triangles of each mesh by blocks, kept: ray-index.js)
    const { origin: o, direction: d } = ray.ray;
    const from = [o.x, o.y, o.z];
    const way = [d.x, d.y, d.z];
    const far = dist - 0.12;
    for (const root of occ) {
      let hit = false;
      root.traverse((m) => {
        if (hit || !m.isMesh) return;
        if (m.isInstancedMesh || m.isSkinnedMesh || m.morphTargetInfluences) {
          hit = ray.intersectObject(m, false).some((h) => h.distance < far); // (three.js knows these)
          return;
        }
        const ix = this._rayIndexOf(m);
        hit = ix ? anyHit(ix.ix, from, way, far, ix.side) : ray.intersectObject(m, false).some((h) => h.distance < far);
      });
      if (hit) return true;
    }
    return false;
  }

  /**
   * The triangles of a mesh in world space, by blocks (ray-index.js), kept while its geometry and its place stay
   * what they were. Null where three.js is better left to answer: no plain positions, or a raycast of its own.
   */
  _rayIndexOf(mesh) {
    const keep = this._rayIx || (this._rayIx = new WeakMap());
    const g = mesh.geometry;
    const pos = g && g.attributes && g.attributes.position;
    if (!pos || pos.isInterleavedBufferAttribute || pos.itemSize !== 3 || mesh.raycast !== THREE.Mesh.prototype.raycast) return null;
    mesh.updateWorldMatrix(true, false);
    const e = mesh.matrixWorld.elements;
    let k = keep.get(mesh);
    if (k && k.geometry === g && k.version === pos.version && k.matrix.every((v, i) => v === e[i])) return k;
    const mat = Array.isArray(mesh.material) ? null : mesh.material;
    const side = !mat || mat.side === THREE.DoubleSide ? BOTH : mat.side === THREE.BackSide ? BACK : FRONT;
    const r = g.drawRange;
    const ix = rayIndex(pos.array, g.index ? g.index.array : null, e, r.start / 3, r.count / 3);
    k = { geometry: g, version: pos.version, matrix: [...e], side, ix };
    keep.set(mesh, k);
    return k;
  }

  // ------------------------------------------------------------ display options

  /**
   * The plants are being edited or not: while they are, those of the water are drawn at their best whatever the
   * season (see createVegetation), so that they can be placed, sized and coloured in winter as well.
   */
  setPlantPreview(on) {
    if (this._plantPreview === !!on) return;
    this._plantPreview = !!on;
    if (this.world && this.world.veg) this.world.veg.setPreview(this._plantPreview);
  }

  setMovable(on) {
    this.movable = !!on;
    this._updateControls();
  }

  _updateControls() {
    this.controls.enabled = this.movable || !!this.picker;
  }

  /**
   * What the fingers do on a touch screen (option `touch_gestures` of the card); the mouse does the same in both:
   * - 'orbit': one finger turns the view, two fingers move it and zoom it (the pinch);
   * - 'map': one finger moves it, as on a map; two fingers zoom it, turn it (they turn around each other) and
   *   tilt it (they slide up or down together).
   * In both the ground goes as far as the fingers do and the zoom holds what is between them.
   */
  setGestures(mode) {
    this.gestures = mode === 'map' ? 'map' : 'orbit';
    // (the two fingers of the map gestures are followed by _fingerMove: the controls leave them alone)
    this.controls.touches =
      this.gestures === 'map' ? { ONE: THREE.TOUCH.PAN, TWO: null } : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  }

  /** A point of the page in the view: [x, y] from -1 to 1 across it (up is positive). */
  _viewAt(x, y) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return [((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1];
  }

  /**
   * The point at the level of the camera target that is under a point of the page, [x, z]; the target itself in a
   * view that skims the ground (the point under a finger is then far away).
   */
  _levelUnder(x, y) {
    const t = this.controls.target;
    this.camera.updateMatrixWorld();
    const { origin, direction } = this.rayAt({ clientX: x, clientY: y }).ray;
    if (direction.y > -0.2) return [t.x, t.z];
    const k = (t.y - origin.y) / direction.y;
    return [origin.x + direction.x * k, origin.z + direction.z * k];
  }

  _fingerDown(ev) {
    if (ev.pointerType !== 'touch') {
      this.controls.anchor = null; // (a zoom made by dragging the mouse holds the middle of the view)
      return;
    }
    this._fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    this._twoFingers();
  }

  _fingerUp(ev) {
    if (this._fingers.delete(ev.pointerId)) this._twoFingers();
  }

  /** Two fingers are on the view, or no longer: what they do starts from where they are. */
  _twoFingers() {
    if (this._fingers.size !== 2) {
      this._two = null;
      this.controls.anchor = null;
      return;
    }
    const [a, b] = [...this._fingers.values()];
    this._two = {
      ids: [...this._fingers.keys()],
      spread: spread(a, b),
      bearing: bearing(a, b),
      twist: afterSlack(TWIST_SLACK),
      tilt: afterSlack(TILT_SLACK),
      slid: [
        [0, 0],
        [0, 0],
      ], // what each finger slid that the other has not followed yet: sideways, upwards
    };
    this.controls.anchor = this._viewAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }

  _fingerMove(ev) {
    const was = this._fingers.get(ev.pointerId);
    if (!was) return;
    const at = [ev.clientX, ev.clientY];
    this._fingers.set(ev.pointerId, at);
    const two = this._two;
    if (!two) return;
    const [a, b] = two.ids.map((id) => this._fingers.get(id));
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const c = this.controls;
    c.anchor = this._viewAt(mid[0], mid[1]); // a pinch holds the picture between the fingers
    if (this.gestures !== 'map' || !c.enabled) return;
    // the map gestures: two fingers zoom the view, turn it and tilt it
    const cam = this.camera;
    this.tween = null;
    const wide = spread(a, b);
    if (two.spread > 1 && wide > 1) c.zoomTo((cam.zoom * wide) / two.spread, c.anchor);
    two.spread = wide;
    // (clockwise fingers turn the picture clockwise: the camera goes the other way round, seen from above)
    const dir = bearing(a, b);
    const turn = two.twist(turnOf(two.bearing, dir));
    two.bearing = dir;
    if (turn) {
      const pivot = this._levelUnder(mid[0], mid[1]);
      cam.position.fromArray(turnAround(cam.position.toArray(), pivot, turn));
      c.target.fromArray(turnAround(c.target.toArray(), pivot, turn));
    }
    // what both fingers slide the same way: sideways the view goes with them, upwards it tilts (as a finger that
    // turns the view does: sliding up brings the camera down towards the ground)
    const el = this.renderer.domElement;
    const finger = two.ids.indexOf(ev.pointerId);
    const aside = together(two.slid[0], finger, at[0] - was[0]);
    if (aside) c.slide((-aside * (cam.right - cam.left)) / cam.zoom / el.clientWidth, 0);
    const up = two.tilt(together(two.slid[1], finger, at[1] - was[1]));
    if (up) {
      const angle = (-Math.PI * up) / el.clientHeight; // (the whole tilt in half the height of the view)
      cam.position.fromArray(tilted(cam.position.toArray(), c.target.toArray(), angle, c.minPolarAngle, c.maxPolarAngle));
    }
    c.update();
  }

  /** The point of the view under a long press glides to its middle: the camera keeps its angle and its zoom. */
  _recentre(at) {
    const move = new THREE.Vector3(...this.controls.centreMove(this._viewAt(at.clientX, at.clientY)));
    this._tweenTo({ pos: this.camera.position.clone().add(move), target: this.controls.target.clone().add(move), zoom: this.camera.zoom });
  }

  setLevel(id, on) {
    this.visibility.levels[id] = on;
    this._applyVisibility();
  }

  setRoof(on) {
    this.visibility.roof = on;
    this._applyVisibility();
  }

  setLayer(l) {
    this.layer = l;
    this.applyLayer();
  }

  /** Temperatures per room id (from HA area sensors), used by the 'temp' layer. */
  setRoomTemps(map) {
    this.setRoomMetrics({ ...(this._metrics || {}), temp: map || {} });
  }

  /**
   * What the sensors of each room measure, for the maps of the rooms (heatmap.js): { temp: { roomId: value },
   * humidity: {…}, co2: {…} }. A map that has nothing left to show is left for the plain floors.
   */
  setRoomMetrics(metrics) {
    if (!this.world) return;
    this._metrics = metrics || {};
    const temps = this._metrics.temp || {};
    for (const lv of this.world.sd.levels) for (const r of lv.rooms) r.temp = temps[r.id] ?? null;
    if (this.layer !== 'none' && !Object.keys(this._metrics[this.layer] || {}).length) this.layer = 'none';
    this.applyLayer();
  }

  /** The measures of the rooms last given (setRoomMetrics). */
  get metrics() {
    return this._metrics || {};
  }

  get hasTemps() {
    return !!this.world && this.world.sd.levels.some((lv) => lv.rooms.some((r) => r.temp != null));
  }

  applyLayer() {
    if (!this.world) return;
    const values = this.layer !== 'none' ? (this._metrics || {})[this.layer] || {} : {};
    for (const f of this.world.floors) {
      const base = new THREE.Color(f.room.floor);
      const shade = metricColor(this.layer, values[f.room.id]);
      if (this.highlight && this.highlight.has(f.room.id)) base.lerp(new THREE.Color('#2f80ed'), 0.75);
      else if (shade) base.lerp(new THREE.Color(shade), 0.8);
      const fx = this.roomFx && this.roomFx[f.room.id];
      if (fx && fx.mix) base.lerp(new THREE.Color(fx.color), fx.mix);
      f.mesh.material.color.copy(base);
    }
  }

  // ------------------------------------------------------------ watering / robot vacuum

  /** Valve states of the drip lines and sprinkler circuits; opts: { soil, editing }. */
  setIrrigation(states, opts = {}) {
    this.irrigState = states || {};
    this.irrigOpts = opts;
  }

  /**
   * Per-room effects: { [roomId]: { color, mix (0..1 tint), glow (0..1 shimmer), blink (red alarm) } }; null to clear.
   * `key`: who sets them (each robot its own); the rooms show all of them.
   */
  setRoomFx(fx, key = '') {
    this._fxBy = this._fxBy || new Map();
    if (fx && Object.keys(fx).length) this._fxBy.set(key, fx);
    else this._fxBy.delete(key);
    const all = Object.assign({}, ...this._fxBy.values());
    this.roomFx = Object.keys(all).length ? all : null;
    this._fxDirty = true;
    this.applyLayer();
  }

  /**
   * The robot `key` (its vacuum entity): an object with the robot methods of the engine (setRobot, robotPos,
   * setTrail, setRobotMap, setRoomFx) acting on its own robot, trail and map; everything else is the engine's.
   */
  robotSlot(key) {
    this._slots = this._slots || new Map();
    let s = this._slots.get(key);
    if (!s) {
      s = Object.create(this);
      s._robot = null;
      s._trail = null;
      s._robotMap = null;
      s.setRoomFx = (fx) => this.setRoomFx(fx, key);
      this._slots.set(key, s);
    }
    return s;
  }

  /** A robot gone (no longer shown): its robot, trail, map and room effects are removed. */
  dropRobotSlot(key) {
    const s = this._slots && this._slots.get(key);
    if (!s) return;
    if (s._robot) this.scene.remove(s._robot.g);
    s.setTrail(null);
    s.setRobotMap(null);
    s.setRoomFx(null);
    this._slots.delete(key);
  }

  _animateFx(t) {
    for (const f of this.world.floors) {
      const fx = this.roomFx && this.roomFx[f.room.id];
      const e = f.mesh.material.emissive;
      if (fx && fx.blink) e.set('#ff2a1f').multiplyScalar(Math.sin(t * 7) > 0 ? 0.75 : 0.08);
      else if (fx && fx.glow) e.set('#fff2b0').multiplyScalar(fx.glow * (0.3 + 0.22 * Math.sin(t * 5 + f.mesh.id)));
      else if (f._fx) e.setScalar(this._hovered === f ? 0.12 : 0);
      f._fx = !!(fx && (fx.blink || fx.glow));
    }
    this._fxDirty = !!this.roomFx; // one more pass after the effects are cleared, to reset the floors
  }

  /**
   * Robot vacuum. null removes it; otherwise { x, z, y (floor), level, color, size, error, period, snap, heading }
   * (heading: compass direction faced once arrived, e.g. on the dock).
   * The robot glides to each new position in about `period` seconds (time between two known positions).
   */
  setRobot(r) {
    if (!r) {
      if (this._robot) this._robot.g.visible = false;
      if (this._robot) this._robot.state = null;
      return;
    }
    let R = this._robot;
    if (!R || R.color !== r.color) {
      if (R) this.scene.remove(R.g);
      R = this._robot = { g: buildRobot(r.color), color: r.color, target: new THREE.Vector3(), heading: 0, placed: false, speed: 0.3 };
      this.scene.add(R.g);
    }
    R.state = r;
    R.g.scale.setScalar(r.size || 1.4);
    R.target.set(r.x, r.y + 0.005, r.z);
    const d = R.g.position.distanceTo(R.target);
    if (r.snap || !R.placed || d > 12) {
      R.g.position.copy(R.target);
      R.placed = true;
    } else R.speed = Math.min(Math.max(d / Math.max((r.period || 1) * 0.9, 0.2), 0.05), 4);
  }

  /** Current (animated) position of the robot, or null. */
  get robotPos() {
    return this._robot && this._robot.state ? this._robot.g.position : null;
  }

  /** Path already cleaned: [[x, z], ...] at floor height y; null removes it. */
  setTrail(pts, y = 0, color = '#2f80ed', level = null) {
    if (this._trail) {
      this.scene.remove(this._trail);
      this._trail.geometry.dispose();
      this._trail = null;
    }
    if (!pts || pts.length < 2) return;
    const g = new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x, y + 0.03, z)));
    this._trail = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.65 }));
    this._trail.userData.level = level;
    this.scene.add(this._trail);
  }

  /**
   * Picture of the robot's own map laid on a floor, to line it up with the plan (settings of the vacuum):
   * { image, corners: [[x, z] x 4] for its top-left, top-right, bottom-right and bottom-left pixels, y, level,
   * opacity }, or null to remove it.
   */
  setRobotMap(m) {
    let M = this._robotMap;
    if (M && (!m || M.image !== m.image)) {
      this.scene.remove(M.mesh);
      M.mesh.geometry.dispose();
      M.mesh.material.map.dispose();
      M.mesh.material.dispose();
      M = this._robotMap = null;
    }
    if (!m) return;
    if (!M) {
      const tex = new THREE.Texture(m.image);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
      geo.setIndex([0, 3, 2, 0, 2, 1]);
      // seen from both sides: a mirrored map turns its triangles over
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      M = this._robotMap = { image: m.image, mesh: new THREE.Mesh(geo, mat) };
      M.mesh.name = 'robot-map';
      M.mesh.renderOrder = 5;
      M.mesh.raycast = () => {}; // taps go through it, to the floor
      this.scene.add(M.mesh);
    }
    const pos = M.mesh.geometry.attributes.position;
    m.corners.forEach(([x, z], i) => pos.setXYZ(i, x, (m.y || 0) + 0.04, z));
    pos.needsUpdate = true;
    M.mesh.geometry.computeBoundingSphere();
    M.mesh.material.opacity = m.opacity ?? 0.6;
    M.mesh.userData.level = m.level || null;
  }

  // ------------------------------------------------------------ clickable zones

  /**
   * Zones a tap opens (media players, aquariums): `list` of zones (see zones.js). Drawn only while editing
   * (`show`), in the colour of their kind, the selected one brighter; otherwise invisible but still tapped.
   */
  setZones(list, { show = false, sel = null } = {}) {
    if (this._zones) {
      this.scene.remove(this._zones);
      this._zones.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    const g = (this._zones = new THREE.Group());
    g.name = 'zones';
    for (const z of list || []) {
      let geo = null;
      if (z.shape === 'box' && z.box) {
        const [w, h, d] = z.box.size;
        // a hair larger than the piece, so that it is tapped (and drawn) over it
        geo = new THREE.BoxGeometry(w + 0.04, h + 0.04, d + 0.04);
        geo.applyMatrix4(
          new THREE.Matrix4()
            .makeTranslation(z.box.at[0], z.box.y0 + h / 2, z.box.at[1])
            .multiply(new THREE.Matrix4().makeRotationY(-(z.box.rot || 0))),
        );
      } else if (z.rect) {
        const c = rectCorners(z.rect);
        geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.flat()), 3));
        geo.setIndex([0, 3, 2, 0, 2, 1]);
      }
      if (!geo) continue;
      const color = z.kind === 'aquarium' ? '#29d3e8' : z.kind === 'link' ? '#ffb347' : '#b47cff';
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: z.id === sel ? 0.55 : 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
        visible: show,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 6;
      mesh.userData = { zone: z.id, level: z.level || null };
      g.add(mesh);
    }
    this.scene.add(g);
    this._applyZoneLevels();
  }

  _applyZoneLevels() {
    if (!this._zones) return;
    for (const m of this._zones.children) m.visible = !m.userData.level || this.visibility.levels[m.userData.level] !== false;
  }

  /**
   * Surface a click is about to use, lit in yellow: { hit } of pickPoint (the face of the wall, or the floor of the
   * room), { box } (a piece of furniture), plus `rect` (rectangle of the zone, drawn on it); null to remove it.
   */
  setTarget(spec) {
    const old = this._hl;
    if (old) {
      this.scene.remove(old);
      old.traverse((o) => {
        if (o.geometry && !o.userData.shared) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this._hl = null;
    }
    if (!spec) return;
    const g = (this._hl = new THREE.Group());
    g.name = 'highlight';
    const mat = (color, opacity) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
    const hit = spec.hit;
    if (hit && hit.mesh) {
      let surface = null;
      if (hit.normal) {
        const geo = this._wallFace(hit);
        if (geo) surface = new THREE.Mesh(geo, mat('#ffe14d', 0.55));
      } else {
        // the floor of the room: its own geometry, shared (not disposed here)
        surface = new THREE.Mesh(hit.mesh.geometry, mat('#ffe14d', 0.45));
        surface.matrixAutoUpdate = false;
        surface.matrix.copy(hit.mesh.matrixWorld);
        surface.userData.shared = true;
      }
      if (surface) {
        surface.renderOrder = 7;
        g.add(surface);
      }
    }
    if (spec.box) {
      const [w, h, d] = spec.box.size;
      const geo = new THREE.BoxGeometry(w + 0.06, h + 0.06, d + 0.06);
      geo.applyMatrix4(
        new THREE.Matrix4()
          .makeTranslation(spec.box.at[0], spec.box.y0 + h / 2, spec.box.at[1])
          .multiply(new THREE.Matrix4().makeRotationY(-(spec.box.rot || 0))),
      );
      const m = new THREE.Mesh(geo, mat('#ffe14d', 0.45));
      m.renderOrder = 7;
      g.add(m);
    }
    if (spec.rect) {
      const c = rectCorners(spec.rect);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.flat()), 3));
      geo.setIndex([0, 3, 2, 0, 2, 1]);
      const m = new THREE.Mesh(geo, mat(spec.color || '#29d3e8', 0.6));
      m.renderOrder = 8;
      g.add(m);
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(c.map((p) => new THREE.Vector3(...p))),
        new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false }),
      );
      edge.renderOrder = 9;
      g.add(edge);
    }
    this.scene.add(g);
  }

  /** Triangles of a wall mesh in the plane of the face hit, near the hit: the face of that wall (kept for reuse). */
  _wallFace(hit) {
    const mesh = hit.mesh;
    const n = new THREE.Vector3(hit.normal[0], 0, hit.normal[1]);
    const d = n.dot(hit.point);
    const key = `${mesh.uuid}|${n.x.toFixed(3)},${n.z.toFixed(3)}|${d.toFixed(2)}`;
    this._faces = this._faces || new Map();
    if (this._faces.has(key)) return this._faces.get(key).clone();
    const pos = mesh.geometry.attributes.position;
    const idx = mesh.geometry.index;
    const count = idx ? idx.count : pos.count;
    const m = mesh.matrixWorld;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const out = [];
    const at = (i, v) => v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m);
    const tn = new THREE.Vector3();
    for (let i = 0; i + 2 < count; i += 3) {
      at(i, a);
      at(i + 1, b);
      at(i + 2, c);
      tn.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
      if (tn.lengthSq() < 1e-10) continue;
      tn.normalize();
      if (Math.abs(Math.abs(tn.dot(n)) - 1) > 1e-3) continue; // not parallel to the face
      if (Math.abs(n.dot(a) - d) > 0.01) continue; // another plane
      // the same plane can run through the whole house: keep what is around the hit
      const cx = (a.x + b.x + c.x) / 3;
      const cz = (a.z + b.z + c.z) / 3;
      if (Math.hypot(cx - hit.point.x, cz - hit.point.z) > 8) continue;
      out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
    if (!out.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    if (this._faces.size > 50) this._faces.clear();
    this._faces.set(key, geo);
    return geo.clone();
  }

  _zoneDown(ev) {
    if (!this.zoneDrag || this.picker || ev.button !== 0 || !this.world) return;
    const id = this.pickZone(ev);
    const plane = id && this.zoneDrag.start(id);
    if (!plane) return;
    const P = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...plane.normal), new THREE.Vector3(...plane.point));
    const hit = this.rayAt(ev).ray.intersectPlane(P, new THREE.Vector3());
    if (!hit) return;
    this._zd = { id, plane: P, offset: new THREE.Vector3(...plane.point).sub(hit) };
    this.controls.enabled = false;
    this.renderer.domElement.setPointerCapture(ev.pointerId);
    ev.stopImmediatePropagation();
  }

  _zoneMove(ev) {
    if (!this._zd) return;
    ev.stopImmediatePropagation();
    const hit = this.rayAt(ev).ray.intersectPlane(this._zd.plane, new THREE.Vector3());
    if (hit) this.zoneDrag.move(this._zd.id, hit.add(this._zd.offset).toArray());
  }

  _zoneUp(ev) {
    if (!this._zd) return;
    ev.stopImmediatePropagation();
    const { id } = this._zd;
    this._zd = null;
    this._down = null; // not a click
    this._updateControls();
    this.zoneDrag.end(id);
  }

  /** Pointer in the coordinates of `project` (pixels in the canvas). */
  pointerAt(ev) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  }

  /**
   * A handle of the move tool taken under the pointer: it then travels on the horizontal plane it was taken on,
   * the orbit controls held back until it is dropped. A press that does not move is a tap: the handle stays taken
   * and the next click drops it (touch screens, and fine adjustments).
   */
  _grabDown(ev) {
    if (!this.moveGrab || ev.button !== 0 || !this.world) return;
    const h = this.moveGrab.pick(ev);
    if (!h) return;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.moveGrab.y(h));
    const hit = this.rayAt(ev).ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit) return;
    this._mg = { h, plane, down: [ev.clientX, ev.clientY] };
    this.controls.enabled = false;
    this.renderer.domElement.setPointerCapture(ev.pointerId);
    ev.stopImmediatePropagation();
    this.moveGrab.start(h, hit.x, hit.z);
  }

  _grabMove(ev) {
    if (!this._mg || !this.moveGrab) return;
    ev.stopImmediatePropagation();
    const hit = this.rayAt(ev).ray.intersectPlane(this._mg.plane, new THREE.Vector3());
    if (hit) this.moveGrab.move(this._mg.h, hit.x, hit.z);
  }

  _grabUp(ev) {
    if (!this._mg) return;
    if (!this.moveGrab) return void (this._mg = null); // the tool was left mid-drag
    ev.stopImmediatePropagation();
    const { h, down } = this._mg;
    this._mg = null;
    if (this.renderer.domElement.hasPointerCapture(ev.pointerId)) this.renderer.domElement.releasePointerCapture(ev.pointerId);
    this._updateControls();
    if (Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) <= 4) return this.moveGrab.tap(h, ev);
    this._down = null; // a drag, not a click: the click handlers are left out of it
    this.moveGrab.end(h);
  }

  /** Doors and windows: { openingKey: { open: 0..1, shutter: closed fraction or null } }; they move to it. */
  setOpenings(map) {
    this._openingStates = map || null;
    if (this.world) this.world.openings.set(this._openingStates);
  }

  /** Gates of the fences: { gateId: 0..1 } target opening of each one; they move to it. */
  setGates(map) {
    this._gateStates = map || null;
    if (this.world) this.world.gates.set(this._gateStates);
  }

  /** Flower beds: the share of flowers in bloom follows the season of the day. */
  _applyBeds() {
    const w = this.world;
    if (w && w.beds && w.beds.count) w.beds.apply(seasonBlend(this.env.state.doy));
  }

  /** Cleaning robots of the drawn pools: { poolId: running }. */
  setPoolRobots(map) {
    this._poolRobots = map || null;
    if (this.world) this.world.pools.setRobots(this._poolRobots);
  }

  /**
   * How much a lamp of the water shows: nothing in full daylight, all of it at night (as the lights of the house).
   * A preview of the editor shows them whole, whatever the hour: it is there to be looked at.
   */
  _poolGlow() {
    return this._poolPreview ? 1 : 0.3 + 0.7 * (this.env ? this.env.night : 1);
  }

  /**
   * Lamps of the drawn pools: { poolId: { on, color, level, lamps } } (see poolLight in pools.js). With `preview`,
   * they shine as at night (the editor lights them to show where they are).
   */
  setPoolLights(map, preview = false) {
    this._poolLights = map || null;
    this._poolPreview = preview;
    if (this.world) this.world.pools.setLights(this._poolLights, this._poolGlow());
  }

  /**
   * The cameras drawn in the scene (engine/cameras-3d.js): [{ id, pos, yaw, tilt, hfov, vfov, range, entry, cone,
   * level, roof }]. Built again only when something of them changed.
   */
  setCameraRigs(rigs) {
    const sig = JSON.stringify((rigs || []).map((r) => ({ ...r, entry: r.entry ? r.entryId || true : null })));
    this._rigSpec = rigs || [];
    const w = this.world;
    if (!w || sig === this._rigSig) return;
    this._rigSig = sig;
    if (w.cameraRigs) {
      w.root.remove(w.cameraRigs.group);
      w.cameraRigs.dispose();
    }
    w.cameraRigs = buildCameraRigs(this._rigSpec);
    w.cameraRigs.setAlerts(this._camAlerts);
    w.root.add(w.cameraRigs.group);
    this._applyVisibility();
  }

  /** The cameras that see something: { id: true }; their field of view turns red. */
  setCameraAlerts(map) {
    this._camAlerts = map || {};
    if (this.world && this.world.cameraRigs) this.world.cameraRigs.setAlerts(this._camAlerts);
  }

  /**
   * The people of the home in the rooms they are in (engine/people-3d.js): [{ id, name, color, pos: [x, y, z],
   * level }]. Built again only when one of them came, went or changed room.
   */
  setPeople(list) {
    const sig = JSON.stringify(list || []);
    this._peopleSpec = list || [];
    const w = this.world;
    if (!w || sig === this._peopleSig) return;
    this._peopleSig = sig;
    if (w.people) {
      w.root.remove(w.people.group);
      w.people.dispose();
    }
    w.people = buildPeople(this._peopleSpec);
    w.root.add(w.people.group);
    this._applyVisibility();
  }

  /**
   * The network of the home over the plan (engine/network-3d.js): { links: [{ a, b, color }], marks: [{ pos, color,
   * pulse }] }, or null to take it away. Built again only when it changed.
   */
  setNetwork(spec) {
    const sig = JSON.stringify(spec || null);
    this._netSpec = spec || null;
    const w = this.world;
    if (!w || sig === this._netSig) return;
    this._netSig = sig;
    if (w.network) {
      w.root.remove(w.network.group);
      w.network.dispose();
      w.network = null;
    }
    if (spec) {
      w.network = buildNetwork(spec);
      w.root.add(w.network.group);
    }
  }

  /** What every appliance is doing: { id: { on, running, done, problem, progress } } (appliances.js). */
  setApplianceState(map) {
    this._appState = map || null;
    if (this.world && this.world.appliances) this.world.appliances.setState(this._appState);
  }

  /** The appliances built again (the editor moves one, or changes its kind, without touching the rest). */
  refreshAppliances(list) {
    const w = this.world;
    if (!w) return;
    if (w.appliances) {
      w.root.remove(w.appliances.group);
      w.appliances.dispose();
    }
    w.appliances = buildAppliances((list || []).map(normalizeAppliance));
    w.appliances.setState(this._appState);
    w.root.add(w.appliances.group);
    this._applyVisibility();
  }

  /** The appliance under the pointer: { appliance, part: 'body' | 'piece' } or null. */
  pickAppliance(ev) {
    const w = this.world;
    if (!w || !w.appliances || !w.appliances.count) return null;
    const hit = this.rayAt(ev).intersectObjects(w.appliances.pickables, false)[0];
    return hit && hit.object.visible && hit.object.parent.visible ? { ...hit.object.userData } : null;
  }

  /** What every vehicle is doing: { id: { away, problem, low, kind, lights, roofOpen, paint } } (vehicles.js). */
  setVehicleState(map) {
    this._vehState = map || null;
    if (this.world && this.world.vehicles) this.world.vehicles.setState(this._vehState);
  }

  /** The vehicles built again (the editor moves one, or changes its silhouette, without touching the rest). */
  refreshVehicles(list) {
    const w = this.world;
    if (!w) return;
    if (w.vehicles) {
      w.root.remove(w.vehicles.group);
      w.vehicles.dispose();
    }
    w.vehicles = buildVehicles((list || []).map(normalizeVehicle), w.groundAt);
    w.vehicles.setState(this._vehState);
    w.root.add(w.vehicles.group);
    this._applyVisibility();
  }

  /** The vehicle under the pointer: { vehicle } or null. */
  pickVehicle(ev) {
    const w = this.world;
    if (!w || !w.vehicles || !w.vehicles.count) return null;
    const hit = this.rayAt(ev).intersectObjects(w.vehicles.pickables, false)[0];
    if (!hit) return null;
    // the body at home, the shell away: each one answers only while it is the one drawn
    for (let o = hit.object; o && o !== w.vehicles.group; o = o.parent) if (!o.visible) return null;
    return { ...hit.object.userData };
  }

  /** What the pointer can take in the editor: the cars, the placed objects — each one while its section is open. */
  _takeable(ev) {
    const w = this.world;
    const car = this.vehicleDrag && this.pickVehicle(ev);
    const it = car && w.vehicles.items.find((x) => x.id === car.vehicle);
    if (it) return { kind: 'vehicle', ctl: this.vehicleDrag, it };
    const obj = this.objectDrag && this.pickObject(ev);
    const ob = obj && w.objects.items.find((x) => x.id === obj.object);
    return ob ? { kind: 'object', ctl: this.objectDrag, it: ob } : null;
  }

  /** The controller of a kind of thing taken, as it is now (its section may have been left mid-drag). */
  _takeCtl(kind) {
    return kind === 'vehicle' ? this.vehicleDrag : this.objectDrag;
  }

  /**
   * A car or an object taken under the pointer (vehicleDrag, objectDrag): it then follows the pointer over the
   * floors and the ground — the point it was taken by stays under the pointer — the orbit controls held back until
   * it is dropped. A press that does not move is a tap on it.
   */
  _vehDown(ev) {
    if ((!this.vehicleDrag && !this.objectDrag) || this.picker || ev.button !== 0 || !this.world) return;
    const taken = this._takeable(ev);
    const under = taken && (taken.ctl.pick ? taken.ctl.pick(ev, taken.it.id) : this.pickPoint(ev, false));
    if (!under || !taken.ctl.start(taken.it.id)) return;
    const it = taken.it;
    this._vd = {
      id: it.id,
      kind: taken.kind,
      off: [it.group.position.x - under.point.x, it.group.position.z - under.point.z],
      down: [ev.clientX, ev.clientY],
      moved: false,
    };
    this.controls.enabled = false;
    this.renderer.domElement.setPointerCapture(ev.pointerId);
    this.renderer.domElement.style.cursor = 'grabbing';
    ev.stopImmediatePropagation();
  }

  _vehMove(ev) {
    const d = this._vd;
    if (!d) return;
    ev.stopImmediatePropagation();
    if (!d.moved && Math.hypot(ev.clientX - d.down[0], ev.clientY - d.down[1]) <= 4) return; // not a drag yet
    d.moved = true;
    // off every floor and off the ground (the sky over the horizon), it stays where it was
    const ctl = this._takeCtl(d.kind);
    const under = ctl && (ctl.pick ? ctl.pick(ev, d.id) : this.pickPoint(ev, false));
    if (!under) return;
    ctl.move(d.id, {
      x: under.point.x + d.off[0],
      z: under.point.z + d.off[1],
      y: under.floorY ?? under.point.y,
      level: under.level || null,
      room: under.room || null,
      on: under.object || '',
    });
  }

  _vehUp(ev) {
    const d = this._vd;
    if (!d) return;
    ev.stopImmediatePropagation();
    this._vd = null;
    this._down = null; // not a click of the view: it was taken
    if (this.renderer.domElement.hasPointerCapture(ev.pointerId)) this.renderer.domElement.releasePointerCapture(ev.pointerId);
    this.renderer.domElement.style.cursor = '';
    this._updateControls();
    const ctl = this._takeCtl(d.kind);
    if (!ctl) return; // the section was left mid-drag
    if (d.moved) ctl.end(d.id);
    else ctl.tap(d.id);
  }

  /** What every placed object shows (objectStates of objects.js): its screen, its lights, the light it throws. */
  setObjectState(map) {
    this._objState = map || null;
    if (this.world && this.world.objects) {
      this.world.objects.setState(this._objState);
      this._objectLights();
    }
  }

  /** The lights of the plan, and those the placed objects throw in their rooms (a television, a lamp). */
  _allLights() {
    const w = this.world;
    return w.objects ? [...w.lights, ...w.objects.lights()] : w.lights;
  }

  /** The rooms lit again after the light of an object changed (the rest of the lights is left as it is). */
  _objectLights() {
    const w = this.world;
    if (!w || !w.lightSystem) return;
    w.lightSystem.setLights(this._allLights());
    w.lightSystem.setGlow(this.env.glow);
    w.lightSystem.updateVisibility(this.visibility.levels);
  }

  /** The placed objects built again (the editor adds one, or changes its entry, size or colour). */
  refreshObjects(list) {
    const w = this.world;
    if (!w) return;
    if (w.objects) {
      w.root.remove(w.objects.group);
      w.objects.dispose();
    }
    w.objects = buildPlacedObjects((list || []).map(normalizePlaced), catalogObjects(), w.groundAt);
    w.objects.setState(this._objState);
    w.root.add(w.objects.group);
    this._applyVisibility();
    this._objectLights();
  }

  /** The placed object under the pointer: { object } (its id) or null. */
  pickObject(ev) {
    const w = this.world;
    if (!w || !w.objects || !w.objects.count) return null;
    const hit = this.rayAt(ev).intersectObjects(w.objects.pickables, false)[0];
    if (!hit) return null;
    for (let o = hit.object; o && o !== w.objects.group; o = o.parent) if (!o.visible) return null;
    return { ...hit.object.userData };
  }

  /** An object set where it is being dragged to, without building it again: `o` as it now is. */
  moveObject(id, o) {
    const w = this.world;
    return !!(w && w.objects) && w.objects.place(id, normalizePlaced(o));
  }

  /** A car set where it is being dragged to, without building it again: `v` its vehicle as it now is. */
  moveVehicle(id, v) {
    const w = this.world;
    return !!(w && w.vehicles) && w.vehicles.place(id, normalizeVehicle(v));
  }

  /**
   * Where a compass bearing (degrees, 0 = north, clockwise) points on the screen, seen from a point of the plan:
   * a unit [dx, dy] in pixels (y down), or null when it cannot be told (the camera looks along it).
   */
  bearingOnScreen(bearing, at = [0, 0, 0]) {
    if (!this.world || !Number.isFinite(bearing)) return null;
    const a = ((bearing + (this.env.site.northOffsetDeg || 0)) * Math.PI) / 180;
    const el = this.renderer.domElement;
    const from = new THREE.Vector3(at[0], at[1], at[2]).project(this.camera);
    const to = new THREE.Vector3(at[0] + Math.sin(a) * 2, at[1], at[2] - Math.cos(a) * 2).project(this.camera);
    const dx = (to.x - from.x) * el.clientWidth;
    const dy = (from.y - to.y) * el.clientHeight;
    const len = Math.hypot(dx, dy);
    return len > 1e-6 && Number.isFinite(len) ? [dx / len, dy / len] : null;
  }

  /**
   * The fields of panels built again from `fields` (the editor changes a grid, a model or a place without
   * rebuilding the whole world: the panels hang on nothing else).
   */
  refreshSolar(fields) {
    const w = this.world;
    if (!w) return;
    if (w.solar) {
      w.root.remove(w.solar.group);
      w.solar.dispose();
    }
    w.solar = buildSolar((fields || []).map(normalizeField));
    w.solar.setState(this._solarState);
    w.solar.group.visible = this.visibility.roof;
    w.root.add(w.solar.group);
  }

  /** What every solar panel gives: { 'fieldId:r,c': { ratio, fault } } (fieldState of solar.js). */
  setSolarState(map) {
    this._solarState = map || null;
    if (this.world && this.world.solar) this.world.solar.setState(this._solarState);
  }

  _solarDown(ev) {
    if (!this.solarDrag || this.picker || ev.button !== 0 || !this.world) return;
    const hit = this.pickSolarPanel(ev);
    if (!hit || !this.solarDrag.start(hit.field)) return;
    this._sd = hit;
    this.controls.enabled = false;
    this.renderer.domElement.setPointerCapture(ev.pointerId);
    ev.stopImmediatePropagation();
  }

  _solarMove(ev) {
    if (!this._sd) return;
    ev.stopImmediatePropagation();
    const roof = this.pickRoof(ev);
    // outside the roof the field stays where it was: a field only lies on a roof
    if (roof) this.solarDrag.move(this._sd.field, [roof.point.x, roof.point.y, roof.point.z], roof.normal, this._sd);
  }

  _solarUp(ev) {
    if (!this._sd) return;
    ev.stopImmediatePropagation();
    const { field } = this._sd;
    this._sd = null;
    this._down = null; // not a click: the panel was dragged
    this._updateControls();
    this.solarDrag.end(field);
  }

  /** Solar panel under the pointer: { field, r, c } or null. */
  pickSolarPanel(ev) {
    const w = this.world;
    if (!w || !w.solar || !w.solar.count || !this.visibility.roof) return null;
    const hit = this.rayAt(ev).intersectObjects(w.solar.pickables, false)[0];
    return hit ? { ...hit.object.userData } : null;
  }

  /** Roller covers of the drawn pools: { poolId: { closed, moving } } (see coverClosed in pools.js). */
  setPoolCovers(map) {
    this._poolCovers = map || null;
    if (this.world) this.world.pools.setCovers(this._poolCovers);
  }

  /** Waterfalls of the drawn pools: { poolId: { fallId: pouring } } (see fallRunning in pools.js). */
  setPoolFalls(map) {
    this._poolFalls = map || null;
    if (this.world) this.world.pools.setFalls(this._poolFalls);
  }

  /** Aerators of the drawn pools: { poolId: { aeratorId: bubbling } } (see aeratorRunning in pools.js). */
  setPoolAerators(map) {
    this._poolAerators = map || null;
    if (this.world) this.world.pools.setAerators(this._poolAerators);
  }

  /** Aerator of a pool under the pointer (the zone it bubbles in): { pool, aerator } or null. */
  pickPoolAerator(ev) {
    const list = this._poolPickable();
    if (!list) return null;
    const zones = list.aeratorMeshes();
    if (!zones.length) return null;
    const hit = this.rayAt(ev).intersectObjects(
      zones.map((a) => a.mesh),
      false,
    )[0];
    const found = hit && zones.find((a) => a.mesh === hit.object);
    return found ? { pool: found.pool, aerator: found.aerator } : null;
  }

  /** How far the cover of a pool is drawn over the water (0..1), or null: what the editor watches while it tests. */
  poolCoverAt(id) {
    return this.world && this.world.pools ? this.world.pools.coverAt(id) : null;
  }

  /** Lamp of a pool under the pointer: { pool, lamp } or null. */
  pickPoolLamp(ev) {
    const list = this._poolPickable();
    if (!list) return null;
    const lamps = list.lampMeshes();
    if (!lamps.length) return null;
    const hit = this.rayAt(ev).intersectObjects(
      lamps.map((l) => l.mesh),
      false,
    )[0];
    const found = hit && lamps.find((l) => l.mesh === hit.object);
    return found ? { pool: found.pool, lamp: found.lamp } : null;
  }

  /** The drawn pools, when they can be clicked at all (ground level shown), or null. */
  _poolPickable() {
    const w = this.world;
    if (!w || !w.pools) return null;
    const ground = w.sd.levels[0];
    return ground && this.visibility.levels[ground.id] !== false ? w.pools : null;
  }

  /**
   * What a click points at in the drawn pools: { pool, lamp } for a lamp, { pool, cover: true } for a cover,
   * { pool, aerator } for an aerator, or { pool } for the water. The editor uses it to open what was clicked.
   */
  pickPoolPart(ev) {
    const lamp = this.pickPoolLamp(ev);
    if (lamp) return lamp;
    const cover = this.pickPoolCover(ev);
    if (cover) return { pool: cover, cover: true };
    const aerator = this.pickPoolAerator(ev);
    if (aerator) return aerator;
    const f = this._pickRoom(ev);
    const id = f && typeof f.room.id === 'string' && f.room.id.startsWith('pool:') ? f.room.id.slice(5) : null;
    return id ? { pool: id } : null;
  }

  /** Pool whose roller cover lies under the pointer, or null (the sheet of the cover, on the ground level). */
  pickPoolCover(ev) {
    const pools = this._poolPickable();
    if (!pools) return null;
    const covers = pools.coverMeshes();
    if (!covers.length) return null;
    const hit = this.rayAt(ev).intersectObjects(
      covers.map((c) => c.mesh),
      false,
    )[0];
    return hit ? hit.object.userData.pool : null;
  }

  /** Key of the door or window under the pointer (not behind a wall), or null. */
  pickOpening(ev) {
    if (!this.world) return null;
    const rc = this.rayAt(ev);
    const shown = (lv) => this.visibility.levels[lv] !== false;
    const wall = rc.intersectObjects(
      this.world.walls.filter((x) => shown(x.level.id)).map((x) => x.mesh),
      false,
    )[0];
    return this.world.openings.pick(rc.ray, shown, wall ? wall.distance + 0.4 : Infinity);
  }

  /** Lit frame around an opening (editor), null to remove it. */
  setOpeningTarget(key) {
    if (this._opHl) {
      this._opHl.parent.remove(this._opHl);
      this._opHl.geometry.dispose();
      this._opHl.material.dispose();
      this._opHl = null;
    }
    const it = key && this.world && this.world.openings.items.get(key);
    if (!it) return;
    const m = it.meta;
    const geo = new THREE.BoxGeometry(m.width + 0.08, m.height + 0.08, m.thickness + 0.1);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.45, depthWrite: false }),
    );
    mesh.position.set(...m.center);
    mesh.rotation.y = m.rotY;
    mesh.renderOrder = 8;
    it.group.add(mesh);
    this._opHl = mesh;
  }

  /** Id of the zone under the pointer, or null. */
  pickZone(ev) {
    if (!this._zones || !this._zones.children.length) return null;
    const hit = this.rayAt(ev).intersectObjects(
      this._zones.children.filter((m) => m.visible),
      false,
    )[0];
    return hit ? hit.object.userData.zone : null;
  }

  /** Piece of furniture of a visible level under the pointer: { item, box, level } or null. */
  pickFurnitureAt(ev) {
    if (!this.world) return null;
    const ray = this.rayAt(ev).ray;
    const items = this.world.sd.furniture
      .filter((f) => f.kind === 'box' && this.visibility.levels[f.level] !== false && this.world.levelsById[f.level])
      .map((item) => ({ item, base: this.world.levelsById[item.level].elevation }));
    const p = pickFurniture(ray.origin.toArray(), ray.direction.toArray(), items);
    return p ? { item: p.item, box: p.box, level: p.item.level } : null;
  }

  /** Screen position of a point even outside of the view (a corner of a picture partly off screen); null behind the camera. */
  projectAny(x, y, z) {
    const v = this._pa || (this._pa = new THREE.Vector3());
    v.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    if (this.camera.isPerspectiveCamera && v.z > -this.camera.near) return null;
    v.applyMatrix4(this.camera.projectionMatrix);
    const el = this.renderer.domElement;
    return [((v.x + 1) / 2) * el.clientWidth, ((1 - v.y) / 2) * el.clientHeight];
  }

  _turnRobot(to, dt) {
    const R = this._robot;
    const da = Math.atan2(Math.sin(to - R.heading), Math.cos(to - R.heading));
    R.heading += da * Math.min(1, dt * 5);
    R.g.rotation.y = R.heading;
  }

  _animateRobot(dt, t) {
    const R = this._robot;
    const shown = (lv) => !lv || this.visibility.levels[lv] !== false;
    if (this._trail) this._trail.visible = shown(this._trail.userData.level);
    if (this._robotMap) this._robotMap.mesh.visible = shown(this._robotMap.mesh.userData.level);
    this._applyZoneLevels();
    if (!R || !R.state) return;
    const g = R.g;
    g.visible = shown(R.state.level);
    const dx = R.target.x - g.position.x;
    const dz = R.target.z - g.position.z;
    const L = Math.hypot(dx, dz);
    if (L > 0.004) {
      const step = Math.min(L, R.speed * dt);
      g.position.x += (dx / L) * step;
      g.position.z += (dz / L) * step;
      if (L > 0.05) this._turnRobot(Math.atan2(-dz, dx), dt);
    } else if (Number.isFinite(R.state.heading)) this._turnRobot(Math.PI / 2 - (R.state.heading * Math.PI) / 180, dt); // at rest: asked direction
    g.position.y = R.target.y;
    const em = g.userData.body.emissive;
    if (R.state.error) em.set('#ff2a1f').multiplyScalar(Math.sin(t * 7) > 0 ? 0.9 : 0.1);
    else em.setScalar(0);
  }

  // ------------------------------------------------------------ picking

  /** Install (or remove with null) an editor click handler; it receives the pointer event and this engine. */
  setPicker(fn, cursor = 'crosshair') {
    this.picker = fn;
    this.renderer.domElement.style.cursor = fn ? cursor : '';
    this._updateControls();
  }

  /** Raycaster through a pointer event. */
  rayAt(ev) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    this._raycaster.setFromCamera(this._ndc, this.camera);
    return this._raycaster;
  }

  /** Meshes that stand for a room under the pointer: floors of the visible levels, water of the pools (ground level). */
  _roomMeshes() {
    const w = this.world;
    const meshes = w.floors.filter((f) => this.visibility.levels[f.level.id] !== false).map((f) => f.mesh);
    const ground = w.sd.levels[0];
    if (w.pools && ground && this.visibility.levels[ground.id] !== false) for (const it of w.pools.items) meshes.push(it.water);
    return meshes;
  }

  /** { room, level, mesh } of a mesh given by _roomMeshes. */
  _roomOfMesh(mesh) {
    const f = this.world.floors.find((x) => x.mesh === mesh);
    if (f) return f;
    const it = this.world.pools.items.find((x) => x.water === mesh);
    const room = this.poolRooms().find((r) => r.pool === it.id);
    return { mesh, room, level: this.world.levelsById[room.level] };
  }

  _pickRoom(ev) {
    const hit = this.rayAt(ev).intersectObjects(this._roomMeshes(), false)[0];
    return hit ? this._roomOfMesh(hit.object) : null;
  }

  /**
   * Press on the view: where it started (a move of more than a few pixels makes it a drag, not a click), and the
   * timer of the long press. Only the main button, and never while a tool of the editor has the clicks.
   */
  _pointerDown(ev) {
    this._down = [ev.clientX, ev.clientY];
    this._holdCancel();
    // (a finger held on the view brings the point under it to the middle, see _holdFire)
    const finger = ev.pointerType === 'touch' || ev.pointerType === 'pen';
    const holds = this.opts.onOpeningHold || this.opts.onSolarHold || (finger && this.movable);
    if (ev.button !== 0 || ev.isPrimary === false || this.picker || !this.world || !holds) return;
    const at = { clientX: ev.clientX, clientY: ev.clientY, finger }; // all the hit test needs, and the event is not kept
    this._holdT = setTimeout(() => this._holdFire(at), HOLD_MS);
  }

  /** A press that wanders is a drag: the long press is dropped (the camera is being moved). */
  _holdWatch(ev) {
    if (!this._holdT || !this._down) return;
    if (Math.hypot(ev.clientX - this._down[0], ev.clientY - this._down[1]) > HOLD_SLOP) this._holdCancel();
  }

  _holdCancel() {
    if (this._holdT) clearTimeout(this._holdT);
    this._holdT = null;
  }

  /** The pointer is let go (or lost): the long press is over and the camera answers again. */
  _holdDone() {
    this._holdCancel();
    if (!this._held) return;
    this._held = false;
    this._updateControls();
  }

  /**
   * Press held still long enough: what is under it is handed over — a field of panels (what is written on it
   * changes), else a door or window (its dialog opens). Anywhere else a finger brings the point it holds to the
   * middle of the view. Taken, the press is no longer a click, so letting go changes nothing more; refused, the
   * click goes on as usual.
   */
  _holdFire(at) {
    this._holdT = null;
    if (this.disposed || !this.world || this.picker) return;
    const panel = this.opts.onSolarHold ? this.pickSolarPanel(at) : null;
    if (panel && this.opts.onSolarHold(panel, at)) return this._holdTaken();
    const key = this.opts.onOpeningHold ? this.pickOpening(at) : null;
    if (key && this.opts.onOpeningHold(key, at)) return this._holdTaken();
    if (!at.finger || !this.movable || this._fingers.size > 1) return;
    this._recentre(at);
    this._holdTaken();
  }

  /** A long press was taken: letting go is no longer a click, and the camera stands still under what it opened. */
  _holdTaken() {
    this._down = null;
    this._held = true;
    this.controls.enabled = false;
  }

  /**
   * Is the door or window under the pointer one a tap works? Looked for ten times a second at most: the hit test
   * goes through every wall of the visible levels, and the pointer moves far more often than that.
   */
  _openingHot(ev) {
    if (!this.opts.openingActive) return false;
    const now = performance.now();
    if (now - this._hotAt < HOT_EVERY) return this._hotWas;
    this._hotAt = now;
    const key = this.pickOpening(ev);
    this._hotWas = !!key && !!this.opts.openingActive(key);
    return this._hotWas;
  }

  /** Does a tap on the placed object under the pointer do something (opts.objectTappable)? */
  _objectHot(ev) {
    if (!this.opts.objectTappable) return false;
    const obj = this.pickObject(ev);
    return !!obj && !!this.opts.objectTappable(obj);
  }

  _hover(ev, leave = false) {
    if (!this.world) return;
    if (this.picker && this.pickerMove) this.pickerMove(leave ? null : ev); // the tool of the editor shows its target
    // a car that can be taken shows the hand that takes it
    if (!this.picker && (this.vehicleDrag || this.objectDrag) && !leave && !ev.buttons && this._takeable(ev))
      this.renderer.domElement.style.cursor = 'grab';
    else if (!this.picker)
      this.renderer.domElement.style.cursor =
        !leave &&
        !ev.buttons &&
        (this.pickZone(ev) ||
          (this.opts.onApplianceClick && this.pickAppliance(ev)) ||
          (this.opts.onVehicleClick && this.pickVehicle(ev)) ||
          this._objectHot(ev) ||
          (this.opts.onEggClick && this.pickEgg(ev) !== null) ||
          (this.opts.onSolarClick && this.pickSolarPanel(ev)) ||
          (this.opts.onPoolLampClick && this.pickPoolLamp(ev)) ||
          (this.opts.onPoolCoverClick && this.pickPoolCover(ev)) ||
          (this.opts.onPoolAeratorClick && this.pickPoolAerator(ev)) ||
          this._openingHot(ev))
          ? 'pointer'
          : '';
    const f = leave || ev.buttons || this.picker ? null : this._pickRoom(ev);
    if (this._hovered && (!f || f.mesh !== this._hovered.mesh)) this._hovered.mesh.material.emissive.setScalar(0);
    if (f === this._hovered) return;
    this._hovered = f;
    if (f) f.mesh.material.emissive.setScalar(0.12);
    if (this.opts.onHover)
      this.opts.onHover(f ? { room: f.room, lights: this.world.lights.filter((l) => l.room === f.room.id) } : null, ev);
  }

  _click(ev) {
    if (!this._down || !this.world) return;
    if (Math.hypot(ev.clientX - this._down[0], ev.clientY - this._down[1]) > 4) return;
    if (this.picker) return this.picker(ev, this);
    const egg = this.opts.onEggClick ? this.pickEgg(ev) : null;
    if (egg !== null) return this.opts.onEggClick(egg, ev);
    const zone = this.opts.onZoneClick ? this.pickZone(ev) : null;
    if (zone) return this.opts.onZoneClick(zone, ev);
    // a lamp of a pool, the sheet of a roller cover, or where an aerator bubbles: clicked, each one switches what
    // it is linked to (the cover first: closed over the water, it lies over the aerators)
    const lamp = this.opts.onPoolLampClick ? this.pickPoolLamp(ev) : null;
    if (lamp) return this.opts.onPoolLampClick(lamp.pool, lamp.lamp, ev);
    const covered = this.opts.onPoolCoverClick ? this.pickPoolCover(ev) : null;
    if (covered) return this.opts.onPoolCoverClick(covered, ev);
    const aerator = this.opts.onPoolAeratorClick ? this.pickPoolAerator(ev) : null;
    if (aerator) return this.opts.onPoolAeratorClick(aerator.pool, aerator.aerator, ev);
    const panel = this.opts.onSolarClick ? this.pickSolarPanel(ev) : null;
    if (panel) return this.opts.onSolarClick(panel, ev);
    const machine = this.opts.onApplianceClick ? this.pickAppliance(ev) : null;
    if (machine) return this.opts.onApplianceClick(machine, ev);
    const car = this.opts.onVehicleClick ? this.pickVehicle(ev) : null;
    if (car) return this.opts.onVehicleClick(car, ev);
    // an object linked to an entity: what a tap on it does (one that does nothing leaves the click to its room)
    const obj = this.opts.onObjectClick ? this.pickObject(ev) : null;
    if (obj && this.opts.onObjectClick(obj, ev)) return;
    // a door or a window linked to a cover: clicked, it opens or closes; anything else is left to the room behind it
    const opening = this.opts.onOpeningClick ? this.pickOpening(ev) : null;
    if (opening && this.opts.onOpeningClick(opening, ev)) return;
    if (!this.opts.onRoomClick) return;
    const f = this._pickRoom(ev);
    if (f) this.opts.onRoomClick(f.room.id, ev);
  }

  // ------------------------------------------------------------ loop

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this._last = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
  }

  _frame(now) {
    if (!this.running || this.disposed) return;
    requestAnimationFrame(this._frame);
    this.probe.tick(now); // (every frame the browser offers, drawn or left to keep to the cap)
    const minDt = this.opts.fpsCap ? 1000 / this.opts.fpsCap : 0;
    const next = capStep(now, this._next || 0, minDt); // (the cap, kept on average: pace.js)
    if (next === null) return;
    this._next = next;
    const sinceMs = now - this._last;
    const realDt = Math.min(sinceMs / 1000, 1.5); // the robot keeps its real speed on a slow display
    const dt = Math.min(sinceMs / 1000, 0.1);
    this._last = now;
    if (!this.world || this.lost) return;
    const wanted = minDt || 1000 / 60;
    // what the frame costs is measured part by part while the probe is on (probe.js): each mark() takes the time
    // since the previous one
    const probe = this.probe;
    probe.begin(sinceMs, wanted);
    const tw = this.tween;
    if (tw) {
      tw.t += Math.min(realDt, 0.3) / tw.dur; // real time: a camera move does not drag on a slow display
      const k = Math.min(tw.t, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.camera.position.lerpVectors(tw.from.pos, tw.to.pos, e);
      this.controls.target.lerpVectors(tw.from.target, tw.to.target, e);
      this.camera.zoom = tw.from.zoom + (tw.to.zoom - tw.from.zoom) * e;
      this.camera.updateProjectionMatrix();
      if (k >= 1) this.tween = null;
    }
    this.env.update(dt, this.camera, this.renderer.domElement.height);
    if (this.world.site.waterMat) this.world.site.waterMat.opacity = 0.76 + 0.03 * Math.sin(this.env.time * 1.3);
    probe.mark('env');
    if (this.world.irrigation.count) this.world.irrigation.update(this.irrigState, Date.now(), this.irrigOpts);
    probe.mark('irrigation');
    if (this.roomFx || this._fxDirty) this._animateFx(now / 1000);
    probe.mark('fx');
    if (this.world.openings.busy) this.world.openings.tick(realDt);
    if (this.world.gates.count) this.world.gates.tick(realDt);
    probe.mark('openings');
    if (this.world.sea) this._tickSea(now / 1000);
    probe.mark('sea');
    // the fish of the ponds are as lively as the season and the air of the day let them
    if (this.world.pools.items.length)
      this.world.pools.tick(realDt, now / 1000, fishActivity(seasonBlend(this.env.state.doy), this.env.state.temp));
    probe.mark('pools');
    if (this.world.solar.count && this.visibility.roof) this.world.solar.tick(now / 1000, this.env.sunDir, this.camera);
    probe.mark('solar');
    if (this.world.appliances.count) this.world.appliances.tick(now / 1000, realDt);
    probe.mark('appliances');
    if (this.world.cameraRigs && this.world.cameraRigs.animated) this.world.cameraRigs.tick(now / 1000);
    probe.mark('cameras');
    if (this.world.people && this.world.people.count) this.world.people.tick(now / 1000);
    probe.mark('people');
    if (this.world.network && this.world.network.animated) this.world.network.tick(now / 1000);
    probe.mark('network');
    if (this._decor || (this.fireworks && this.fireworks.group.visible)) this._tickFestive(dt, now / 1000);
    probe.mark('feasts');
    if (this._orbit) this._orbitStep(realDt);
    if (this.world.vehicles.count) this.world.vehicles.tick(now / 1000);
    probe.mark('vehicles');
    if (this.world.objects && this.world.objects.animated && this.world.objects.tick(now / 1000, realDt)) this._objectLights();
    probe.mark('objects');
    this._animateRobot(realDt, now / 1000);
    if (this._slots) for (const s of this._slots.values()) this._animateRobot.call(s, realDt, now / 1000);
    probe.mark('robots');
    this.controls.update(realDt);
    // a lighter picture while the camera moves, the full one as soon as it rests (pace.js)
    const moved = this._cameraMoved();
    const moving = moved || now < this.pace.until;
    const rest = this.restScale.next(now, moving, sinceMs, wanted);
    if (rest !== this.pace.rest) this.pace.setRest(rest);
    const ratio = this.pace.next(now, moved, sinceMs, wanted);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    probe.mark('camera');
    const shadowMap = this.renderer.shadowMap;
    const due = shadowMap.needsUpdate;
    const gpu = this._gpu;
    if (gpu) {
      gpu.poll(this._gpuDone);
      gpu.begin();
    }
    if (probe.on) this.renderer.info.reset(); // (setProbe: the draw calls of the shadows are counted with the others)
    this.renderer.render(this.scene, this.camera);
    const shadows = due && !shadowMap.needsUpdate; // the shadow map was drawn again in this frame
    if (gpu) gpu.end((moving ? 1 : 0) | (shadows ? 2 : 0));
    probe.mark('render');
    this._watchShadows(now);
    probe.mark('shadow watch');
    // (the labels are placed with the camera of this frame: it is told apart once for them all, _viewSig; what the
    // house hides is worked out again for a few of them, within a budget, _refreshHidden)
    this._sigNow = null;
    this._refreshHidden();
    probe.mark('labels hidden');
    this._inFrame = true;
    try {
      if (this.onFrame) this.onFrame();
    } finally {
      this._inFrame = false;
    }
    probe.mark('overlays');
    if (probe.on) probe.end(moving, shadows, this.renderer.info.render.calls, this.renderer.info.render.triangles);
  }

  /**
   * Did the camera move since the previous frame (dragged, zoomed, still gliding, or led to a view)? A glide that
   * no longer moves the picture by a tenth of a pixel is over (pace.js).
   */
  _cameraMoved() {
    const c = this.camera;
    const k = this._cam;
    const el = this.renderer.domElement;
    const height = el.clientHeight || 1;
    const moved = cameraMoved(k, c, (c.top - c.bottom) / c.zoom / height, Math.hypot(el.clientWidth, height) / 2);
    if (moved) {
      k.pos.copy(c.position);
      k.quat.copy(c.quaternion);
      k.zoom = c.zoom;
    }
    return moved;
  }

  /**
   * Shadows on demand: the shadow map is drawn again at the next frame when the sun or something that casts a shadow
   * has changed since it was drawn (ten times a second at most while it keeps moving), and once in a while as a
   * safety net (a change this watch would not see). Turning or zooming the view never needs it. Called after a frame
   * is drawn: the world matrices are up to date.
   */
  _watchShadows(now) {
    const sun = this.env.sun;
    const p = sun.position;
    const sign = sun.castShadow ? castersSign(this.scene) + p.x * 31.7 + p.y * 57.3 + p.z * 91.1 : 0;
    const since = now - this._shadowAt;
    if (sign === this._shadowSign ? since < SHADOW_EVERY : this._shadowSign !== null && since < SHADOW_MIN) return;
    this._shadowSign = sign;
    this._shadowAt = now;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Waves, glint and tide of the sea: the tide follows the moon (two high waters a day), the wind raises and steers the swell. */
  _tickSea(t) {
    const { sea } = this.world;
    const cfg = activeSea(this.edits.sea);
    const st = this.env.state;
    const day = Math.min(1, Math.max(0.15, this.env.sunDir.y * 2 + 0.3));
    if (cfg.tide) sea.setTide((cfg.tide / 2) * tideLevel(simMs(st.doy, st.hour), cfg.tideRef));
    const waves = seaWaves(cfg.waves, st.wind ?? 0.15);
    sea.tick(t, this.env.sunDir, this.camera, day, {
      waves,
      dir: swellDirection((st.windBearing ?? 270) + (this.env.site.northOffsetDeg || 0)),
    });
    if (this.seaSound) this.seaSound.setLevel(waves);
  }

  /** The sound of the surf, on or off (it needs a first tap on the view before the browser lets it play). */
  _seaSound(on) {
    if (on) {
      if (!this.seaSound) this.seaSound = new SeaSound();
      this.seaSound.start(this.renderer.domElement);
    } else if (this.seaSound) this.seaSound.stop();
  }

  /**
   * The end of the scene: nothing is drawn any more and the memory of the graphics processor is given back right away
   * (the browser would otherwise only free it when it cleans up, which a small device may not survive).
   */
  dispose() {
    if (this.disposed) return;
    this._holdCancel();
    this._held = false;
    if (this.seaSound) this.seaSound.dispose();
    if (this._bangs) this._bangs.dispose();
    if (this.fireworks) this.fireworks.dispose();
    this.fireworks = null;
    this._decor = null;
    this.disposed = true;
    this.running = false;
    this._ro.disconnect();
    if (this.world) this._disposeWorld(this.world);
    this.world = null;
    this._terrainKept = null;
    if (this._gpu) this._gpu.dispose();
    this._gpu = null;
    if (this._ortho) this._ortho.texture.dispose();
    this._ortho = null;
    this.controls.dispose();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
