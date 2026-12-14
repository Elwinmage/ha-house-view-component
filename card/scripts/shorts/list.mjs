// What every short shows: the title over the card, how the demo home is set up, what moves during the film (the
// camera, the season, the weather, the entities) and the captions. `setup` and `play` run in the browser (see
// scripts/shorts.mjs): `play` leaves in `window.__short.frame(t)` what is done at each picture (t: seconds since the
// start of the film); `captions`: [from, to, text]. The coordinates are those of the plan of the demo house.

/** Tools of the shorts in the page, put in after the card is up (window.reel). */
export const HELPERS = () => {
  const $ = (id) => document.getElementById(id);
  const card = window.card;
  const eng = card._engine;
  eng.controls.enableDamping = false; // the camera goes exactly where the film puts it
  const reel = {
    title(text) {
      $('title').textContent = text;
    },
    caption(text) {
      const c = $('caption');
      if (c.textContent !== text) c.textContent = text;
      c.classList.toggle('on', !!text);
    },
    end(on) {
      $('end').classList.toggle('on', on);
    },
    ease: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
    mix: (a, b, k) => a + (b - a) * k,
    /** 0 before `a`, 1 after `b`, eased in between. */
    span(t, a, b) {
      return reel.ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
    },
    /** The ground of the plan at (x, z): where to aim the camera at. */
    ground(x, z) {
      return eng.world && eng.world.groundAt ? eng.world.groundAt(x, z) : 0;
    },
    /** The camera of the view at its first view (what a dashboard shows at first): its target and zoom. */
    home: null,
    /**
     * Put the camera: `target` [x, y, z] (left alone when not given), `az` degrees around it (0 looks from the
     * south), `polar` degrees from straight above, `zoom` times the zoom of the first view.
     */
    cam({ target, az = 0, polar = 55, zoom = 1, rise = 0 }) {
      eng.tween = null;
      const t = target ? { x: target[0], y: target[1], z: target[2] } : reel.home.target;
      eng.controls.target.set(t.x, t.y, t.z);
      const d = reel.home.dist;
      const a = (az * Math.PI) / 180;
      const p = (polar * Math.PI) / 180;
      eng.camera.position.set(t.x + d * Math.sin(p) * Math.sin(a), t.y + d * Math.cos(p), t.z + d * Math.sin(p) * Math.cos(a));
      eng.camera.lookAt(t.x, t.y, t.z);
      eng.camera.zoom = reel.home.zoom * zoom;
      eng.camera.updateProjectionMatrix();
      // `rise`: the target shown that share of the view higher than its middle (the editor covers the bottom)
      if (rise) {
        eng.camera.updateMatrixWorld();
        const e = eng.camera.matrixWorld.elements;
        const d = ((eng.camera.top - eng.camera.bottom) / eng.camera.zoom) * rise;
        eng.camera.position.set(eng.camera.position.x - e[4] * d, eng.camera.position.y - e[5] * d, eng.camera.position.z - e[6] * d);
        eng.controls.target.set(t.x - e[4] * d, t.y - e[5] * d, t.z - e[6] * d);
      }
      eng.controls.update();
    },
    /**
     * Put a demo entity in a state (and attributes), held there until the film moves it again: as if Home Assistant
     * had told it.
     */
    set(id, state, attrs = null) {
      const demo = card._demo;
      if (!demo || !demo.states[id]) return;
      // (a call marks the entity as changed by hand: the scenario of the demo day leaves it alone until it moves on)
      demo.call(id.split('.')[0], 'noop', { entity_id: id });
      demo._set(id, state, attrs);
      card._demoChanged();
    },
    /** A detector of the demo off, and off for an hour: no camera takes it for something just seen. */
    quiet(id) {
      reel.set(id, 'off');
      const st = card._demo && card._demo.states[id];
      if (st) st.last_changed = new Date(Date.now() - 3600000).toISOString();
      card._demoChanged();
    },
    /** Show or hide the parts of the world named (level-level1, roof, vegetation, mns, vectors...). */
    show(name, on) {
      eng.world.root.traverse((o) => {
        if (o.name === name) o.visible = on;
      });
    },
    // ---- the pointer of the editing films (page pixels): it glides to where the next click lands
    pointer: null,
    /** Start the glide of the pointer to (x, y), from film time `t` for `dur` seconds. */
    pointTo(x, y, t, dur = 0.45) {
      const el = $('cursor');
      const from = reel.pointer ? reel.pointer.at : [x + 60, y + 90];
      reel.pointer = { from, to: [x, y], t0: t, dur, at: from, ring: reel.pointer ? reel.pointer.ring : null };
      el.classList.add('on');
    },
    /** A click there: a ring opens and fades. */
    ring(x, y, t) {
      if (!reel.pointer) reel.pointTo(x, y, t, 0);
      reel.pointer.ring = { x, y, t0: t };
    },
    /** Place the pointer and its ring for film time `t` (called at every picture). */
    tickPointer(t) {
      const pulse = reel.pulsed;
      if (pulse && !reel.pointer) {
        const ring = $('ring');
        const r = (t - pulse.t0) / 0.6;
        ring.style.left = `${pulse.x}px`;
        ring.style.top = `${pulse.y}px`;
        ring.style.opacity = r >= 0 && r < 1 ? String(1 - r) : '0';
        ring.style.transform = `scale(${1.6 + r * 2.4})`;
      }
      const p = reel.pointer;
      if (!p) return;
      const k = p.dur > 0 ? reel.ease(Math.min(1, Math.max(0, (t - p.t0) / p.dur))) : 1;
      p.at = [reel.mix(p.from[0], p.to[0], k), reel.mix(p.from[1], p.to[1], k)];
      const el = $('cursor');
      el.style.transform = `translate(${p.at[0] - 3}px, ${p.at[1] - 2}px)`;
      const ring = $('ring');
      if (p.ring && t - p.ring.t0 < 0.5) {
        const r = (t - p.ring.t0) / 0.5;
        ring.style.left = `${p.ring.x}px`;
        ring.style.top = `${p.ring.y}px`;
        ring.style.opacity = String(1 - r);
        ring.style.transform = `scale(${0.6 + r * 1.2})`;
      } else ring.style.opacity = '0';
    },
    /** The fingers of a film about the touch screen: a disc where each one presses ([[x, y], ...], page pixels). */
    fingers(list) {
      for (let i = 0; i < 2; i++) {
        const el = $(`finger${i}`);
        el.classList.toggle('on', !!list[i]);
        if (list[i]) el.style.transform = `translate(${list[i][0]}px, ${list[i][1]}px)`;
      }
    },
    /** A ring opens and fades at (x, y), without the pointer of the editing films (a long press that is taken). */
    pulse(x, y, t) {
      reel.pulsed = { x, y, t0: t };
    },
    /** Draw the pictures, or not: the recorder skips those it does not keep (SHORTS_STILLS). */
    draw(on) {
      if (!reel.render) reel.render = eng.renderer.render.bind(eng.renderer);
      eng.renderer.render = on ? reel.render : () => {};
    },
    /** Where a point of the world is on the page (x, y in page pixels), or null when off the view. */
    screen(x, y, z) {
      const canvas = card.renderRoot.querySelector('canvas');
      const box = canvas.getBoundingClientRect();
      const p = eng.project(x, y, z);
      return p ? [box.x + p[0], box.y + p[1]] : null;
    },
    /**
     * The middle of a button of the card on the page: `key` an i18n key (its text holds it) or `text`, the n-th
     * one found (counted from the end when negative). Null when it is not there.
     */
    button({ key, text, title, sel, match, n = 0 }) {
      const want = text || (key ? card._t(key) : null);
      const all = [...card.renderRoot.querySelectorAll(sel || 'button')].filter((b) => b.offsetParent !== null);
      const found = all.filter((b) => {
        if (match) return (b.getAttribute('title') || b.textContent).toLowerCase().includes(match);
        if (title) return b.getAttribute('title') === title;
        return !want || b.textContent.replace(/\s+/g, ' ').trim().includes(want);
      });
      const b = found[n < 0 ? found.length + n : n];
      if (!b) return null;
      b.scrollIntoView({ block: 'nearest' });
      const r = b.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    },
    /** Where the marker of the tree nearest (x, z) is drawn (tree editor, delete or move), on the page. */
    marker(x, z) {
      const w = eng.world;
      let best = null;
      w.veg.group.children.forEach((g, i) => {
        const d = Math.hypot(g.position.x - x, g.position.z - z);
        if (!best || d < best.d) best = { d, g, i };
      });
      if (!best) return null;
      const sp = w.trees[best.i];
      const h = (sp && sp.h) || 5;
      return reel.screen(best.g.position.x, best.g.position.y + h * 0.8 * best.g.scale.y, best.g.position.z);
    },
    /** Open the editor on one of its sections. */
    editor(section) {
      if (card._panel !== 'edit') card._togglePanel('edit');
      card._onSection(section, true);
      card.requestUpdate();
    },
    /** A point of the plan with the ground under it, for `cam`. */
    at(x, z, up = 0) {
      return [x, reel.ground(x, z) + up, z];
    },
  };
  window.reel = reel;
  // The demo shades one solar panel on purpose (a field that is not even): in the films it reads as a fault. Its
  // car is out during the day: at home in the films, but in the one about it. Both kept so after every tick of the
  // demo day.
  const demo = card._demo;
  const opts = window.HARNESS || {};
  if (demo) {
    const tick = demo.tick.bind(demo);
    demo.tick = (...args) => {
      let changed = tick(...args);
      const p6 = demo.states['sensor.pv_sud_p6'];
      const p7 = demo.states['sensor.pv_sud_p7'];
      if (!opts.keepShade && p6 && p7 && p7.state !== p6.state) {
        demo.states['sensor.pv_sud_p7'] = { ...p7, state: p6.state };
        changed = true;
      }
      const car = demo.states['device_tracker.voiture'];
      if (!opts.keepCar && car && car.state !== 'home') {
        demo.states['device_tracker.voiture'] = { ...car, state: 'home' };
        changed = true;
      }
      return changed;
    };
    demo.tick(card._sim.hour, 1);
    card._demoChanged();
  }
  // the view alone: no panel, the day of the demo held still (each short moves it itself)
  card._togglePlay(false);
  card._panel = null;
  card._section = null;
  card._menuOpen = false;
  eng.goToView(0, true);
  const t = eng.controls.target;
  reel.home = {
    target: { x: t.x, y: t.y, z: t.z },
    zoom: eng.camera.zoom,
    dist: Math.max(40, eng.camera.position.distanceTo(t)),
  };
  card.requestUpdate();
};

/** Change made to the demo documents of every short before the card loads them (runs in the page): none for now. */
export const TWEAK = null;

/**
 * Two fingers that turn around `mid` (page pixels), `r` pixels from it: the paths of both, from `from` degrees
 * (0: one to the right, the other to the left) and over `turn` degrees, clockwise.
 */
function twist(mid, r, from, turn) {
  const path = (side) =>
    Array.from({ length: 13 }, (_, i) => {
      const a = ((from + side + (turn * i) / 12) * Math.PI) / 180;
      return [mid[0] + r * Math.cos(a), mid[1] + r * Math.sin(a)];
    });
  return [path(0), path(180)];
}

export const SHORTS = [
  {
    file: '01-terrain-lidar',
    title: 'Your garden in 3D, drawn by nobody',
    seconds: 16,
    // the layers of the survey shown, as the setup of the terrain offers them
    docs: (docs) => {
      Object.assign(docs.edits.registration, { showMns: true, showVec: true });
    },
    setup: () => {
      window.card._setSim({ hour: 10.5, doy: 160, weather: 'clear' });
      window.card._engine.world.root.scale.y = 0.03;
    },
    play: () => {
      const eng = window.card._engine;
      const r = window.reel;
      const house = ['level-level0', 'level-level1', 'level-level2', 'roof', 'vegetation', 'fences', 'pools'];
      let stage = -1;
      window.__short = {
        frame(t) {
          eng.world.root.scale.y = r.mix(0.03, 1, r.span(t, 0.6, 3.5));
          // 0: the ground and the surface model (orange: trees and roofs); 1: + land registry, roads, footprints;
          // 2: what the view makes of it all
          const next = t < 5.5 ? 0 : t < 10 ? 1 : 2;
          if (next !== stage) {
            stage = next;
            for (const name of house) r.show(name, stage === 2);
            r.show('mns', stage < 2);
            r.show('vectors', stage === 1);
          }
          const k = t / 16;
          r.cam({ target: r.at(8, 8), az: r.mix(-35, 40, k), polar: r.mix(62, 48, k), zoom: r.mix(0.5, 0.75, k) });
        },
      };
    },
    captions: [
      [0.3, 5.5, 'Public LiDAR: the ground, every tree, every roof'],
      [5.5, 10, 'Land registry parcels, roads and buildings'],
      [10, 16, 'Your terrain, trees and roof, built automatically'],
    ],
  },
  {
    file: '02-year-in-15s',
    title: 'One year of your garden in 15 seconds',
    seconds: 15,
    config: { year_seconds: 15 },
    // a few fruit trees in front of the house: their blossom, fruits and bare branches tell the season
    docs: (docs) => {
      const trees = docs.edits.trees || (docs.edits.trees = { removed: { dsm: [], sd: [] }, added: [] });
      trees.added = [
        ...(trees.added || []),
        { species: 'japanese-cherry', at: [3, 18], h: 5 },
        { species: 'cherry-tree', at: [9, 19], h: 5.5 },
        { species: 'apple-tree', at: [15, 18], h: 4.5 },
        { species: 'japanese-cherry', at: [21, 19], h: 5 },
      ];
    },
    setup: () => {
      window.card._setSim({ hour: 12.5, doy: 60, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      card._toggleYear();
      let season = '';
      const weather = {
        spring: { weather: 'clear', snowCover: 0, ice: 0, temp: 16 },
        summer: { weather: 'clear', snowCover: 0, ice: 0, temp: 26 },
        autumn: { weather: 'rain', precip: 0.7, wind: 0.35, snowCover: 0, ice: 0, temp: 10 },
        winter: { weather: 'snow', precip: 0.6, wind: 0.2, temp: -3, ice: 0 },
      };
      window.__short = {
        frame(t) {
          // the year starts on the 1st of March: a season every 3.75 s
          const next = t < 3.75 ? 'spring' : t < 7.5 ? 'summer' : t < 11.25 ? 'autumn' : 'winter';
          if (next !== season) {
            season = next;
            card._setSim({ precip: undefined, wind: undefined, ...weather[season] });
          }
          // the snow settles and the pond freezes as the winter goes on
          if (season === 'winter') card._setSim({ snowCover: r.span(t, 11.4, 13.4), ice: r.span(t, 11.8, 14) });
          const k = t / 15;
          r.cam({ target: r.at(12, 15), az: r.mix(5, 40, k), polar: r.mix(58, 50, k), zoom: r.mix(0.85, 1.05, k) });
        },
      };
    },
    captions: [
      [0.2, 3.75, 'Spring: the trees blossom'],
      [3.75, 7.5, 'Summer: full leaves and fruits'],
      [7.5, 11.25, 'Autumn: rain and falling leaves'],
      [11.25, 15, 'Winter: snow and bare branches'],
    ],
  },
  {
    file: '03-rain-wind',
    title: 'The rain follows your wind sensor',
    seconds: 14,
    setup: () => {
      window.card._setSim({ hour: 14.5, doy: 290, weather: 'rain', precip: 0.25, wind: 0.15, windBearing: 270 });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      let phase = 0;
      window.__short = {
        frame(t) {
          if (t < 4) card._setSim({ precip: r.mix(0.25, 0.85, r.span(t, 0, 3.5)) });
          else if (t < 9)
            card._setSim({ wind: r.mix(0.15, 0.85, r.span(t, 4, 6)), windBearing: Math.round(r.mix(270, 90, r.span(t, 4.5, 8.5))) });
          else if (t < 11.5) {
            if (phase < 1) card._setSim({ weather: 'storm', precip: 1, wind: 0.9, windBearing: 90 });
            phase = 1;
          } else if (phase < 2) {
            card._setSim({ weather: 'snow', precip: 0.6, wind: 0.25, temp: -2, windBearing: 90 });
            phase = 2;
          }
          const k = t / 14;
          r.cam({ az: r.mix(-20, 25, k), polar: r.mix(64, 58, k), zoom: r.mix(0.85, 1.05, k) });
        },
      };
    },
    captions: [
      [0.2, 4, 'Rain from your weather entity'],
      [4, 9, 'Wind speed and bearing tilt every drop'],
      [9, 11.5, 'Storms…'],
      [11.5, 14, '…and snow'],
    ],
  },
  {
    file: '04-koi-pond',
    title: 'A living pond: koi, waterfall, ice',
    seconds: 19,
    // a waterfall and an aerator (on a pump of its own) in the pond of the demo
    docs: (docs) => {
      const pond = (docs.edits.pools || []).find((p) => p.id === 'pond1');
      if (!pond) return;
      pond.falls = [{ id: 'f1', side: 12, t: 0.5, length: 1, height: 0.8, entity: '' }];
      pond.aerators = [{ id: 'a1', entity: 'switch.bassin_bulleur', at: [23.6, 33.4], size: 0.9 }];
    },
    setup: () => {
      const card = window.card;
      const demo = card._demo;
      // the pump of the aerator: a switch of the demo, on
      demo.states['switch.bassin_bulleur'] = {
        entity_id: 'switch.bassin_bulleur',
        state: 'on',
        attributes: { friendly_name: 'Aerator' },
        last_changed: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      };
      card._demoChanged();
      card._setSim({ hour: 11, doy: 175, weather: 'clear', temp: 24, ice: 0, snowCover: 0 });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      const target = r.at(26, 33.6);
      let winter = false;
      window.__short = {
        frame(t) {
          // summer, then the days get cold: snow, and the ice closes over the water but where the aerator bubbles
          if (!winter && t >= 9) {
            winter = true;
            card._setSim({ doy: 15, weather: 'snow', precip: 0.35, wind: 0.1, temp: -4 });
          }
          if (winter) card._setSim({ snowCover: r.span(t, 9, 12) * 0.8, ice: r.span(t, 9.5, 12.5) });
          const k = t / 19;
          r.cam({ target, az: r.mix(-10, 50, k), polar: r.mix(38, 28, k), zoom: r.mix(2.6, 3.4, k) });
        },
      };
    },
    captions: [
      [0.3, 4.6, 'Koi: pick the varieties and how many'],
      [4.6, 9, 'A waterfall, an aerator on its own pump'],
      [9, 13.5, 'Winter: the pond freezes over'],
      [13.5, 19, 'The aerator keeps a hole open, the koi rest deep'],
    ],
  },
  {
    file: '05-irrigation',
    title: 'Watch your sprinklers at work',
    seconds: 17,
    setup: () => {
      window.card._setSim({ hour: 8, doy: 190, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      let on = false;
      const lawn = r.at(12, 32);
      const head = r.at(14, 30);
      const veg = r.at(-13, 30);
      window.__short = {
        frame(t) {
          if (!on && t >= 3) {
            card._demo.play('watering');
            card._demoChanged();
            on = true;
          }
          // the strip of wet soil grows with the minutes the valve stays open: here half an hour in a few seconds
          for (const id of ['l1', 'l2']) {
            const st = eng.irrigState[id];
            if (st && st.on) st.since = Date.now() - r.span(t, 9.5, 15) * 40 * 60000;
          }
          const a = r.span(t, 4, 6); // closer to a head
          const b = r.span(t, 8.5, 10); // over to the drip lines of the kitchen garden
          const target = [0, 1, 2].map((i) => r.mix(r.mix(lawn[i], head[i], a), veg[i], b));
          const zoom = r.mix(r.mix(1.1, 1.9, a), 1.6, b);
          r.cam({ target, az: r.mix(-15, 15, t / 17), polar: 46, zoom });
        },
      };
    },
    captions: [
      [0.2, 3, 'Watering off'],
      [3, 8.5, 'On: each Hunter head sweeps its real arc'],
      [8.5, 13, 'Drip lines: the wet strip grows'],
      [13, 17, 'One circuit = one switch in Home Assistant'],
    ],
  },
  {
    file: '06-lights-colour',
    title: 'Your lights, room by room, in colour',
    seconds: 15,
    setup: () => {
      const card = window.card;
      card._setSim({ hour: 21.6, doy: 320, weather: 'clear' });
      for (const id of Object.keys(card._demo.states).filter((x) => x.startsWith('light.'))) window.reel.set(id, 'off');
    },
    play: () => {
      const r = window.reel;
      const eng = window.card._engine;
      const order = [
        'light.terrasse',
        'light.sejour',
        'light.cuisine',
        'light.chambre_1',
        'light.chambre_2',
        'light.chambre_parentale',
        'light.salle_de_bain',
        'light.garage',
      ];
      const colours = [
        [255, 120, 40],
        [255, 40, 120],
        [120, 60, 255],
        [40, 200, 255],
        [255, 210, 120],
      ];
      const done = new Set();
      let shown = -1;
      window.__short = {
        frame(t) {
          // one room after the other, then the living room changes colour
          order.forEach((id, i) => {
            if (t >= 0.8 + i * 0.6 && !done.has(id)) {
              done.add(id);
              r.set(id, 'on');
            }
          });
          if (t >= 7) {
            const c = Math.min(colours.length - 1, Math.floor((t - 7) / 1.4));
            if (c !== shown) {
              shown = c;
              r.set('light.sejour', 'on', { rgb_color: colours[c], color_mode: 'rgb', supported_color_modes: ['rgb'], brightness: 240 });
            }
          }
          // the upper floor and the roof lifted off while the living room plays with its colours
          // the upper floor and the roof lifted off: the rooms light up one after the other
          eng.setRoof(false);
          eng.setLevel('level1', false);
          const k = t / 15;
          r.cam({ target: r.at(9, 6), az: r.mix(-20, 25, k), polar: r.mix(52, 45, k), zoom: r.mix(1.45, 1.75, k) });
        },
      };
    },
    captions: [
      [0.5, 6.6, 'Each light where it really is'],
      [6.6, 15, 'Colour lights show their colour'],
    ],
  },
  {
    file: '07-shutters-doors',
    title: 'Shutters, windows, garage doors',
    seconds: 21,
    setup: () => {
      window.card._setSim({ hour: 11, doy: 120, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const garage = (kind) => {
        // the way the garage door opens, as chosen in the editor of the openings
        const key = Object.keys(card._data.edits.openings).find(
          (k) => card._data.edits.openings[k].contact === 'binary_sensor.garage_porte',
        );
        card._data.edits.openings[key].kind = kind;
        card._pushOpenings();
      };
      const steps = [
        [0.8, () => card._demo.play('shutters')],
        [3.8, () => card._demo.play('shutters')],
        [6.5, () => r.set('binary_sensor.cuisine_fenetre', 'on')],
        [6.9, () => r.set('binary_sensor.chambre_1_fenetre', 'on')],
        [7.3, () => r.set('binary_sensor.sejour_baie', 'on')],
        [10.3, () => r.set('binary_sensor.garage_porte', 'on')],
        [12.4, () => r.set('binary_sensor.garage_porte', 'off')],
        [14.2, () => garage('tilt')],
        [14.3, () => r.set('binary_sensor.garage_porte', 'on')],
        [16.4, () => r.set('binary_sensor.garage_porte', 'off')],
        [18.1, () => garage('swing')],
        [18.2, () => r.set('binary_sensor.garage_porte', 'on')],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            card._demoChanged();
            next++;
          }
          // the doors and windows move three times as fast as in the card: a garage door takes 11 s
          if (eng.world.openings) eng.world.openings.tick(2 / 30);
          // the whole facade, closer to the windows of the kitchen and the bedroom, then over to the garage
          const w = r.span(t, 5.6, 6.6);
          const k = r.span(t, 9.5, 10.5);
          const target = [r.mix(r.mix(8, 7, w), 17.5, k), r.ground(8, 9) + r.mix(1.6, 2.6, w * (1 - k)), 10];
          r.cam({ target, az: r.mix(-12, 8, t / 21), polar: 72, zoom: r.mix(r.mix(1.35, 2.1, w), 2.3, k) });
        },
      };
    },
    captions: [
      [0.5, 6.4, 'The shutters follow their covers'],
      [6.4, 10.2, 'Windows open with their contacts'],
      [10.2, 14.1, 'Sectional garage door…'],
      [14.1, 18, '…up-and-over…'],
      [18, 21, '…side-hinged, roller, sliding, folding'],
    ],
  },
  {
    file: '08-vacuum',
    title: 'Follow your robot vacuum',
    seconds: 18,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 10, doy: 120, weather: 'clear' });
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      let started = false;
      window.__short = {
        frame(t) {
          // the run the editor offers to try the animation, made to last the film: it stalls in the middle
          if (!started && t >= 0.8) {
            started = true;
            const ctl = [...(card._vacs || new Map()).values()][0];
            if (ctl && ctl.startDemo(true)) ctl.demo.dur = 16000;
            card.requestUpdate();
          }
          eng.setRoof(false);
          eng.setLevel('level1', false);
          r.cam({ target: r.at(9.5, 7, 0), az: r.mix(-10, 20, t / 18), polar: 42, zoom: 2.4 });
        },
      };
    },
    captions: [
      [0.5, 8, 'It cleans room by room, the room glows'],
      [8, 10.5, 'Stuck? It flashes red'],
      [10.5, 18, 'Then it goes on, and back to its dock'],
    ],
  },
  {
    file: '09-pool',
    title: 'Pool robot, cover and lights',
    seconds: 16,
    setup: () => {
      window.card._setSim({ hour: 17, doy: 200, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      // the robot waits in the middle of the pool, where it can be seen setting off (it parks by a corner)
      const pool = card._engine.world.pools.items.find((it) => it.id === 'pool1');
      if (pool && pool.robot) {
        pool.robot.s = { x: 5, z: 31, h: 0 };
        pool.robot.g.position.x = 5;
        pool.robot.g.position.z = 31;
      }
      const cover = (service) => card._demo.call('cover', service, { entity_id: 'cover.volet_piscine' });
      const steps = [
        [0.8, () => cover('close_cover')],
        [4.5, () => cover('open_cover')],
        [6.5, () => r.set('binary_sensor.robot_piscine', 'on')],
        [10.5, () => card._setSim({ hour: 21.8 })],
        [11, () => r.set('light.piscine', 'on', { rgb_color: [40, 190, 255] })],
        [13.5, () => r.set('light.piscine', 'on', { rgb_color: [255, 60, 200] })],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            card._demoChanged();
            next++;
          }
          r.cam({ target: r.at(5, 31), az: r.mix(-20, 25, t / 16), polar: 46, zoom: 3.4 });
        },
      };
    },
    captions: [
      [0.5, 6.5, 'The roller cover follows its motor'],
      [6.5, 10.5, 'The robot cleans when its plug is on'],
      [10.5, 16, 'At night, the lights and their colour'],
    ],
  },
  {
    file: '10-solar',
    title: 'Every solar panel, live',
    seconds: 16,
    keepShade: true,
    setup: () => {
      window.card._setSim({ hour: 8, doy: 170, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      const f = card._data.edits.solar[0];
      const target = [f.anchor.p[0] + 2.5, f.anchor.p[1], f.anchor.p[2]];
      let labels = false;
      window.__short = {
        frame(t) {
          // the day goes by: the panels light up with what each one gives
          if (t < 9) card._setSim({ hour: r.mix(8, 13.5, r.span(t, 0, 8)) });
          if (!labels && t >= 11.5) {
            labels = true;
            card._solarLabels = { s1: 'today' };
            card.requestUpdate();
          }
          r.cam({ target, az: r.mix(5, 30, t / 16), polar: r.mix(50, 40, t / 16), zoom: 2.6 });
        },
      };
    },
    captions: [
      [0.5, 5, 'What each panel gives, from your Enphase'],
      [5, 11.5, 'One in the shade lags behind: it is flagged'],
      [11.5, 16, 'Or what each one has made today'],
    ],
  },
  {
    file: '11-car',
    keepCar: true,
    title: 'Where is the car?',
    seconds: 16,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 12, doy: 140, weather: 'clear' });
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const v = card._data.edits.vehicles[0];
      let gone = false;
      let back = false;
      window.__short = {
        frame(t) {
          if (!gone && t >= 0.8) {
            gone = true;
            window.shots.carGone(204);
          }
          if (!back && t >= 8.5) {
            back = true;
            card._setSim({ hour: 19.8 });
          }
          eng.setRoof(false);
          eng.setLevel('level1', false);
          r.cam({ target: [v.at[0], (v.base || 0) + 0.6, v.at[1]], az: r.mix(15, 40, t / 16), polar: 50, zoom: 2.4 });
        },
      };
    },
    captions: [
      [0.5, 8.5, 'Gone: its outline stays, and how far it is'],
      [8.5, 12.5, 'Back home in the evening'],
      [12.5, 16, 'A warning on the dash, a low tank: you see it'],
    ],
  },
  {
    file: '12-window-alert',
    title: 'The window left open',
    seconds: 13,
    setup: () => {
      window.card._setSim({ hour: 16, doy: 20, weather: 'cloudy', temp: 4 });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      let open = false;
      let shut = false;
      window.__short = {
        frame(t) {
          if (!open && t >= 1) {
            open = true;
            card._demo.play('airing');
            card._demoChanged();
          }
          if (!shut && t >= 10) {
            shut = true;
            card._demo.play('airing');
            card._demoChanged();
          }
          r.cam({ target: r.at(11, 9, 1.5), az: r.mix(-5, 25, t / 13), polar: 60, zoom: 1.9 });
        },
      };
    },
    captions: [
      [0.5, 6, 'Cold outside, a window open too long'],
      [6, 10, 'It flashes red (Window Airing)'],
      [10, 13, 'Closed: back to normal'],
    ],
  },
  {
    file: '13-tap-room',
    title: 'Tap a room, see what is inside',
    seconds: 15,
    setup: () => {
      window.card._setSim({ hour: 15, doy: 120, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const steps = [
        [1.5, () => card._focusRoom('r8')],
        [6, () => card._focusRoom('r7')],
        [10.2, () => card._focusRoom('r6')],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            card.requestUpdate();
            next++;
          }
          // the camera glides by itself to the room tapped (as in the card): only the first view is set here
          if (t < 1.5) r.cam({ target: r.at(9, 6), az: 10, polar: 52, zoom: 0.95 });
        },
      };
    },
    captions: [
      [0.3, 6, 'Tap the garage: it opens up'],
      [6, 10, 'The kitchen, with what it holds'],
      [10, 15, 'Every room has its own view'],
    ],
  },
  {
    file: '14-leak-smoke',
    title: 'Leak or smoke: you see where',
    seconds: 14,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 14, doy: 120, weather: 'clear' });
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const steps = [
        [1, () => card._demo.play('leak')],
        [7, () => card._demo.play('smoke')],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            card._demoChanged();
            next++;
          }
          eng.setRoof(false);
          eng.setLevel('level1', false);
          const k = r.span(t, 6, 7.5);
          const target = [r.mix(12.5, 11, k), 0.5, r.mix(3.8, 7, k)];
          r.cam({ target, az: r.mix(-10, 15, t / 14), polar: 45, zoom: 2.4 });
        },
      };
    },
    captions: [
      [0.5, 7, 'Water under the washing machine'],
      [7, 14, 'Smoke in the kitchen: the room turns red'],
    ],
  },
  {
    file: '15-plan-to-3d',
    title: 'From your plan to 3D',
    seconds: 14,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 12, doy: 150, weather: 'clear' });
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const eng = window.card._engine;
      const r = window.reel;
      window.__short = {
        frame(t) {
          // seen from straight above: the plan; then the camera tilts, the floor above and the roof come back
          eng.setLevel('level1', t >= 7);
          eng.setRoof(t >= 9.5);
          const k = r.span(t, 3, 12);
          r.cam({ target: r.at(10, 6), az: r.mix(0, 30, k), polar: r.mix(1, 55, k), zoom: r.mix(1.5, 1.05, k) });
        },
      };
    },
    captions: [
      [0.3, 3.5, 'Sweet Home 3D, IFC, SVG or the built-in editor'],
      [3.5, 9.5, 'Rooms, walls, doors and windows in 3D'],
      [9.5, 14, 'Floors and roof on top'],
    ],
  },
  {
    file: '16-retaining-wall',
    title: 'The LiDAR saw a slope? Draw your wall',
    seconds: 14,
    setup: () => {
      window.card._setSim({ hour: 11, doy: 150, weather: 'clear' });
    },
    play: () => {
      const eng = window.card._engine;
      const r = window.reel;
      let built = false;
      window.__short = {
        frame(t) {
          if (!built && t >= 6.5) {
            built = true;
            // the retaining wall west of the house: the upper plateau held at its level, a stone face down to the house
            eng.edits.terrain.push({
              type: 'wall',
              pts: [
                [-16, 0.2],
                [-0.4, 0.2],
              ],
              hi: 104.5,
              lo: 102,
              side: -1,
              flat: 1.5,
              feather: 2,
            });
            eng.commit();
            r.show('mns', false);
            r.show('vectors', false);
          }
          r.cam({ target: r.at(-6, 2), az: r.mix(-70, -40, t / 14), polar: 64, zoom: 1.9 });
        },
      };
    },
    captions: [
      [0.3, 6.5, 'The survey smooths a wall into a slope'],
      [6.5, 14, 'Draw it once: the ground follows'],
    ],
  },
  {
    file: '17-lidar-roof',
    title: 'A roof too hard to draw? Read it',
    seconds: 14,
    docs: (docs) => {
      Object.assign(docs.edits.registration, { showMns: true });
    },
    setup: () => {
      window.card._setSim({ hour: 15, doy: 150, weather: 'clear' });
    },
    play: () => {
      const r = window.reel;
      let stage = -1;
      window.__short = {
        frame(t) {
          const next = t < 5 ? 0 : 1;
          if (next !== stage) {
            stage = next;
            r.show('roof', stage === 1);
            r.show('mns', stage === 0);
          }
          r.cam({ target: r.at(11, 6, 4), az: r.mix(-40, 30, t / 14), polar: 50, zoom: 1.35 });
        },
      };
    },
    captions: [
      [0.3, 5, 'The LiDAR survey sees your roof'],
      [5, 14, 'Its slopes, hips and valleys are read from it'],
    ],
  },
  {
    file: '18-day-in-15s',
    keepCar: true,
    title: 'A day at home in 15 seconds',
    seconds: 15,
    setup: () => {
      window.card._setSim({ hour: 6, doy: 300, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      window.__short = {
        frame(t) {
          // the demo plays its day: shutters, lights, the car, the machines, the watering, the robot...
          card._setSim({ hour: 6 + (t / 15) * 18 });
          r.cam({ target: r.at(9, 12), az: r.mix(-30, 30, t / 15), polar: 52, zoom: 0.8 });
        },
      };
    },
    captions: [
      [0.3, 5, 'Try it with the demo home'],
      [5, 10, 'Shutters, lights, car, robots: a whole day'],
      [10, 15, 'Then switch to your own house'],
    ],
  },
  // ---------------------------------------------------------------- editing: how things are made in the editor
  {
    file: '19-edit-pool',
    title: 'Editor: add a pool in a few clicks',
    seconds: 18,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 13, doy: 170, weather: 'clear' });
      window.reel.editor('pools');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(29.5, 8.5), az: 0, polar: 50, zoom: 1.8, rise: 0.22 }) };
    },
    actions: [
      { t: 1.5, button: { key: 'pool_pool' } },
      { t: 3.2, ground: [26, 5.5] },
      { t: 4.6, ground: [33, 11] },
      {
        t: 7,
        button: { sel: 'input[type=color]', n: 0 },
        page: () => {
          const card = window.card;
          const p = card._data.edits.pools[card._data.edits.pools.length - 1];
          p.color = '#19c3b4';
          card._edited(true);
          card._editors.commit();
          card.requestUpdate();
        },
      },
      { t: 9.5, button: { key: 'pool_cover' } },
      {
        t: 12,
        page: () => {
          // the cover linked to its motor, then closed: it rolls out over the water
          const card = window.card;
          const p = card._data.edits.pools[card._data.edits.pools.length - 1];
          p.cover = { ...(p.cover || {}), entity: 'cover.volet_piscine' };
          card._edited(true);
          card._editors.commit();
          card._demo.call('cover', 'close_cover', { entity_id: 'cover.volet_piscine' });
          card._demoChanged();
          card.requestUpdate();
        },
      },
    ],
    captions: [
      [0.3, 3, 'Pools and ponds: + Pool'],
      [3, 6.8, 'Two corners on the ground: dug and filled'],
      [6.8, 9.3, 'The colour of its water'],
      [9.3, 18, 'A roller cover, linked to its motor'],
    ],
  },
  {
    file: '20-edit-pond',
    title: 'Editor: draw a pond, add koi',
    seconds: 17,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 12, doy: 170, weather: 'clear' });
      window.reel.editor('pools');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(33, 39), az: 0, polar: 45, zoom: 2.1, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'pool_pond' } },
      { t: 2.6, button: { key: 'pool_shape_free' } },
      ...[
        [30, 37],
        [32.5, 35.5],
        [35.5, 36],
        [36.5, 39],
        [35, 42],
        [32, 42.5],
        [29.8, 40.5],
      ].map((p, i) => ({ t: 3.8 + i * 0.75, ground: p, glide: 0.4 })),
      { t: 9.5, button: { key: 'pool_finish' } },
      { t: 11.5, button: { key: 'fish_add' } },
      { t: 13, button: { key: 'fish_add' } },
    ],
    captions: [
      [0.3, 3.4, 'Pools and ponds: + Pond, free shape'],
      [3.4, 9.8, 'Point by point, any shape, Finish'],
      [9.8, 17, 'Then koi from the catalogue'],
    ],
  },
  {
    file: '21-edit-path',
    title: 'Editor: a path and its steps',
    seconds: 20,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 12, doy: 170, weather: 'clear' });
      window.reel.editor('paths');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(5, 18), az: -25, polar: 58, zoom: 1.6, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'path_draw' } },
      ...[
        [5.2, 11],
        [4, 14.5],
        [5, 17.6],
      ].map((p, i) => ({ t: 2.6 + i * 0.8, ground: p, glide: 0.45 })),
      { t: 5.6, button: { key: 'finish' } },
      { t: 7, button: { sel: '.pathpick button', n: 3 } },
      { t: 9, button: { key: 'path_draw' } },
      ...[
        [5, 17.8],
        [5, 23.2],
      ].map((p, i) => ({ t: 10.2 + i * 0.9, ground: p, glide: 0.45 })),
      { t: 12.3, button: { key: 'finish' } },
      { t: 13.8, button: { sel: '.pathpick button', n: 7 } },
      { t: 15.5, button: { sel: 'label.chk', match: 'flight' } },
    ],
    captions: [
      [0.3, 2.4, 'Drives and paths: draw'],
      [2.4, 7, 'Click along the way, Finish, a surface'],
      [7, 15.3, 'Another one down the slope…'],
      [15.3, 20, '…as a flight of steps'],
    ],
  },
  {
    file: '22-edit-trees',
    title: 'Editor: plant and remove trees',
    seconds: 16,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 12, doy: 110, weather: 'clear' });
      window.reel.editor('trees');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(-13, 14), az: 0, polar: 50, zoom: 1.6, rise: 0.22 }) };
    },
    actions: [
      {
        t: 1,
        page: () => {
          window.card._editors.setTreeMode('add');
          window.card._rev++;
          window.card.requestUpdate();
        },
      },
      { t: 2.6, button: { sel: '.treepick button', match: 'japanese' } },
      { t: 4, ground: [-14, 14.5] },
      { t: 5, ground: [-10, 16] },
      { t: 6, ground: [-6, 14.5] },
      {
        t: 8.5,
        page: () => {
          window.card._editors.setTreeMode('delete');
          window.card._rev++;
          window.card.requestUpdate();
        },
      },
      { t: 10.8, marker: [-10, 16] },
    ],
    captions: [
      [0.3, 3.8, 'Trees: add, pick a species'],
      [3.8, 8.4, 'Tap the ground: planted'],
      [8.4, 16, 'Delete: tap the red marker of the one gone'],
    ],
  },
  {
    file: '23-edit-led',
    title: 'Editor: an LED strip on the facade',
    seconds: 15,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 21.6, doy: 230, weather: 'clear' });
      window.reel.editor('leds');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(8.5, 11, 1.5), az: 0, polar: 66, zoom: 1.9, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'led_draw' } },
      ...[
        [3, 10.3],
        [13.8, 10.3],
      ].map((p, i) => ({ t: 2.6 + i * 1, ground: p, glide: 0.55 })),
      { t: 5, button: { key: 'finish' } },
      {
        t: 7,
        page: () => {
          // up under the windows of the upper floor, a wider profile, linked to the light of the terrace
          const card = window.card;
          const lt = card._ledTools;
          lt.edit(lt.leds.length - 1, { y: 2.55, w: 0.06, glow: 3, entity: 'light.terrasse', c: '#ff4fd8' });
          card.requestUpdate();
        },
      },
      {
        t: 9,
        page: () =>
          window.reel.set('light.terrasse', 'on', { rgb_color: [255, 79, 216], color_mode: 'rgb', supported_color_modes: ['rgb'] }),
      },
      {
        t: 12,
        page: () =>
          window.reel.set('light.terrasse', 'on', { rgb_color: [60, 180, 255], color_mode: 'rgb', supported_color_modes: ['rgb'] }),
      },
    ],
    captions: [
      [0.3, 2.4, 'Strips and spots: draw'],
      [2.4, 6.8, 'Along the facade, Finish'],
      [6.8, 9, 'Its height, its light'],
      [9, 15, 'On: it glows in the colour of the light'],
    ],
  },
  {
    file: '24-edit-camera',
    title: 'Editor: place a camera',
    seconds: 21,
    chrome: true,
    config: { show_entities: true },
    setup: () => {
      window.card._setSim({ hour: 19.4, doy: 300, weather: 'clear' });
      window.reel.editor('cameras');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(20, 6.5), az: 35, polar: 60, zoom: 2.7, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'cameras_add' } },
      { t: 3, ground: [22.05, 7], up: 2.2 },
      {
        t: 5.5,
        page: () => {
          const card = window.card;
          const cam = card._data.edits.entities.find((e) => e.id === card._camSel);
          card._editors.editEntity(cam.id, {
            entity: 'camera.entree',
            person: 'binary_sensor.entree_personne',
            light: 'light.garage',
            lightAuto: true,
          });
          card._edited(true);
          card.requestUpdate();
        },
      },
      { t: 7.5, page: () => window.reel.set('binary_sensor.entree_personne', 'on') },
      {
        t: 10.6,
        page: () => {
          window.card._togglePanel('edit');
          window.card.requestUpdate();
        },
      },
      { t: 12, button: { sel: '.anchor.cam' } },
    ],
    captions: [
      [0.3, 2.8, 'Cameras: add one'],
      [2.8, 5.4, 'Tap the wall it hangs on'],
      [5.4, 7.5, 'Its stream, its person sensor, a light'],
      [7.5, 10.6, 'Someone there: it turns red, the light comes on'],
      [10.6, 12.2, 'In the view, tap the camera'],
      [12.2, 21, 'Its live stream opens'],
    ],
  },
  {
    file: '25-edit-printer',
    title: 'Editor: your 3D printer on its desk',
    seconds: 18,
    chrome: true,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 15, doy: 150, weather: 'clear' });
      window.reel.editor('appliances');
      eng.setRoof(false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      window.__short = {
        frame: (t) => {
          eng.setRoof(false);
          // the print goes on, faster than in life (the demo prints from 14:00 to 17:30): the piece grows, then is done
          if (t >= 6.5) card._setSim({ hour: r.mix(15, 17.6, r.span(t, 6.5, 12)) });
          r.cam({ target: [9.1, 3.4, 6.2], az: -20, polar: 40, zoom: 4.6, rise: 0.22 });
        },
      };
    },
    actions: [
      { t: 1.2, button: { key: 'appliances_add_printer3d' } },
      { t: 3, ground: [9.15, 6.0], up: 3.59 },
      {
        t: 5.4,
        page: () => {
          const card = window.card;
          const app = card._data.edits.appliances.find((a) => a.id === card._appSel);
          Object.assign(app, {
            name: 'Office printer',
            state: 'sensor.imprimante_3d_etat',
            progress: 'sensor.imprimante_3d_progression',
            remaining: 'sensor.imprimante_3d_restant',
            problem: 'binary_sensor.imprimante_3d_anomalie',
          });
          card._edited(true);
          card._engine.refreshAppliances(card._data.edits.appliances);
          card.requestUpdate();
        },
      },
    ],
    captions: [
      [0.3, 2.8, 'Appliances: add a 3D printer'],
      [2.8, 5.3, 'Tap the desk: it stands on top'],
      [5.3, 12, 'Its sensors: the piece grows as it prints'],
      [12, 18, 'Done: the finished piece turns green'],
    ],
  },
  {
    file: '26-edit-flowerbed',
    title: 'Editor: a flower bed',
    seconds: 15,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 11, doy: 140, weather: 'clear' });
      window.reel.editor('beds');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(4, 39), az: 0, polar: 48, zoom: 2.4, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'bed_draw' } },
      ...[
        [0.5, 37],
        [6, 36.5],
        [7.5, 39.5],
        [4, 41.5],
        [0.5, 40.5],
      ].map((p, i) => ({ t: 2.6 + i * 0.7, ground: p, glide: 0.4 })),
      { t: 6.6, button: { key: 'finish' } },
      { t: 9, button: { key: 'bed_add_color' } },
      { t: 11, button: { key: 'bed_reseed' } },
    ],
    captions: [
      [0.3, 2.4, 'Flower beds: draw'],
      [2.4, 7.5, 'Its outline, Finish: it flowers'],
      [7.5, 15, 'Its colours, how many flowers, plant again'],
    ],
  },
  {
    file: '27-room-view',
    title: 'Editor: the view a room opens on',
    seconds: 19,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 11, doy: 160, weather: 'clear' });
      window.reel.editor('views');
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      // where the camera stands now, as `cam` takes it: the camera is turned from there by hand
      const pose = () => {
        const tg = eng.controls.target;
        const v = eng.camera.position.clone().sub(tg);
        const d = v.length();
        return {
          target: [tg.x, tg.y, tg.z],
          az: (Math.atan2(v.x, v.z) * 180) / Math.PI,
          polar: (Math.acos(v.y / d) * 180) / Math.PI,
          zoom: eng.camera.zoom / r.home.zoom,
        };
      };
      const to = { target: [4.4, 0.6, 7], az: 62, polar: 46, zoom: 2.7 };
      let from = null;
      window.__short = {
        frame(t) {
          if (t < 1.6) r.cam({ target: r.at(7, 5, 2), az: 20, polar: 50, zoom: 1.0, rise: 0.22 });
          else if (t >= 3.6 && t < 7.2) {
            from = from || pose();
            const k = r.ease(r.span(t, 3.6, 6.8));
            r.cam({
              target: from.target.map((v, i) => r.mix(v, to.target[i], k)),
              az: r.mix(from.az, to.az, k),
              polar: r.mix(from.polar, to.polar, k),
              zoom: r.mix(from.zoom, to.zoom, k),
            });
          }
        },
      };
    },
    actions: [
      { t: 1.6, button: { text: 'Séjour' } },
      { t: 7.6, button: { match: 'default', n: -1 } },
      {
        t: 9.6,
        page: () => {
          const card = window.card;
          card._togglePanel('edit');
          card._unfocus();
          card.requestUpdate();
        },
      },
      {
        t: 12.4,
        ground: [4, 7],
        up: 6,
        page: () => {
          window.card._focusRoom('r6');
          window.card.requestUpdate();
        },
      },
    ],
    captions: [
      [0.3, 3.6, 'Views: pick a room, the card zooms on it'],
      [3.6, 7.4, 'Turn the camera the way you like'],
      [7.4, 9.6, '📷 keeps it as the view of the room'],
      [9.6, 12.2, 'Back to the house…'],
      [12.2, 19, 'Tap the room: it opens on your view'],
    ],
  },
  {
    file: '28-edit-fence',
    title: 'Editor: fence the pool',
    seconds: 16,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 12, doy: 170, weather: 'clear' });
      window.reel.editor('fences');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(5.5, 31), az: 20, polar: 52, zoom: 1.6, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'fence_draw' } },
      { t: 2.8, button: { sel: '.pathpick button', match: 'wrought' } },
      ...[
        [-1, 26.5],
        [12, 26.5],
        [12, 35.5],
        [-1, 35.5],
      ].map((p, i) => ({ t: 4.2 + i * 0.8, ground: p, glide: 0.5 })),
      { t: 8, button: { key: 'fence_close' } },
    ],
    captions: [
      [0.3, 2.6, 'Fences: draw one'],
      [2.6, 4, 'Pick its kind: wrought iron'],
      [4, 7.8, 'Tap its corners on the ground'],
      [7.8, 16, 'Close the loop: the pool is fenced'],
    ],
  },
  {
    file: '29-edit-gate',
    title: 'Editor: a gate in the fence',
    seconds: 24,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 16, doy: 120, weather: 'clear' });
      window.reel.editor('gates');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(30, 46.5, 0.6), az: 25, polar: 58, zoom: 3.2, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'gate_add' } },
      // past the end of the hedge that lines the wall on the garden side, so that the leaves can open
      { t: 3, ground: [30, 47.5], up: 0.6 },
      { t: 5.6, button: { key: 'gate_try' } },
      { t: 8.6, button: { sel: 'label', match: 'other side' } },
      { t: 11.6, button: { key: 'gate_open_swing1' } },
      { t: 14.2, button: { key: 'gate_mirror_swing' } },
      { t: 16.8, button: { key: 'gate_open_slide1' } },
      { t: 19.6, button: { key: 'gate_mirror_slide' } },
    ],
    captions: [
      [0.3, 2.8, 'Gates: add one'],
      [2.8, 5.4, 'Tap the fence: the gate cuts its way in'],
      [5.4, 8.4, 'Try it: the leaves swing open'],
      [8.4, 11.4, 'Flip it: they open the other way'],
      [11.4, 16.6, 'One leaf: hinged left or right'],
      [16.6, 24, 'Sliding: pick the side it runs to'],
    ],
  },
  {
    file: '30-vacuum-rooms',
    title: 'Send the robot to the rooms you tap',
    seconds: 20,
    toolbar: true,
    captionTop: true,
    config: { vacuum_rate: 420 },
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 14, doy: 120, weather: 'clear' }); // the robot of the demo is on its dock
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      let last = 0;
      window.__short = {
        frame(t) {
          // the estimated run lasts at least half a minute in the card: three times faster here, so that the two
          // rooms fit in the film
          const ctl = card._vac;
          if (ctl && ctl.tracker && ctl.tracker.running && ctl.tracker.startedAt) ctl.tracker.startedAt -= (t - last) * 2000;
          last = t;
          eng.setRoof(false);
          eng.setLevel('level1', false);
          r.cam({ target: r.at(8, 7, 0), az: r.mix(-8, 12, t / 20), polar: 42, zoom: 2.6 });
        },
      };
    },
    actions: [
      { t: 1.4, button: { sel: 'button.tb.vac' } },
      {
        t: 3.4,
        ground: [4, 7],
        up: 0.1,
        page: () => {
          window.card._roomClick('r6');
          window.card.requestUpdate();
        },
      },
      {
        t: 4.8,
        ground: [11, 7.5],
        up: 0.1,
        page: () => {
          window.card._roomClick('r7');
          window.card.requestUpdate();
        },
      },
      { t: 6.6, button: { key: 'vac_clean' } },
      {
        t: 17,
        page: () => window.card._hass.callService('vacuum', 'return_to_base', {}, { entity_id: 'vacuum.robot' }),
      },
    ],
    captions: [
      [0.3, 3, 'Tap the robot'],
      [3, 6.4, 'Then the rooms to clean'],
      [6.4, 17, 'Clean: off it goes, room by room'],
      [17, 20, 'Done: back to its dock'],
    ],
  },
  {
    file: '31-edit-terrace',
    title: 'Editor: build a terrace',
    seconds: 16,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 17, doy: 180, weather: 'clear' });
      window.reel.editor('terraces');
    },
    play: () => {
      const r = window.reel;
      window.__short = { frame: () => r.cam({ target: r.at(8, 12), az: 30, polar: 50, zoom: 2.1, rise: 0.22 }) };
    },
    actions: [
      { t: 1.2, button: { key: 'pool_shape_rect' } },
      { t: 2.8, ground: [2.8, 10.3] },
      { t: 4.2, ground: [13.8, 14] },
      { t: 7, button: { sel: '.pathpick button', match: 'wooden' } },
      { t: 10, button: { sel: '.pathpick button', match: 'porcelain' } },
    ],
    captions: [
      [0.3, 2.6, 'Terraces: draw a rectangle'],
      [2.6, 6.6, 'Two corners: it is laid'],
      [6.6, 9.8, 'Wooden decking…'],
      [9.8, 16, '…or tiles, stone, concrete'],
    ],
  },
  {
    file: '32-zone-dashboard',
    title: 'Editor: a wall that opens a dashboard',
    seconds: 21,
    chrome: true,
    dashboard: {
      url_path: 'dashboard-home',
      title: 'Home',
      icon: 'mdi:home',
      lovelace: {
        title: 'Home',
        views: [
          {
            title: 'Living room',
            path: 'living',
            cards: [
              { type: 'gauge', entity: 'sensor.pv_sud_production', name: 'Solar now', max: 3000 },
              { type: 'tile', entity: 'light.sejour', name: 'Ceiling light', icon: 'mdi:ceiling-light' },
              { type: 'tile', entity: 'sensor.sejour_temperature', name: 'Temperature', icon: 'mdi:thermometer' },
              { type: 'tile', entity: 'sensor.sejour_humidite', name: 'Humidity', icon: 'mdi:water-percent' },
              { type: 'tile', entity: 'sensor.sejour_co2', name: 'CO2', icon: 'mdi:molecule-co2' },
              { type: 'tile', entity: 'cover.sejour_volet_baie', name: 'Bay shutter', icon: 'mdi:window-shutter' },
              { type: 'tile', entity: 'alarm_control_panel.maison', name: 'Alarm', icon: 'mdi:shield-home' },
            ],
          },
        ],
      },
    },
    setup: () => {
      const card = window.card;
      card._setSim({ hour: 13, doy: 160, weather: 'clear' });
      card._engine.setRoof(false);
      card._engine.setLevel('level1', false);
      window.__dashHass = () => card._hass;
      window.reel.editor('zones');
    },
    play: () => {
      const eng = window.card._engine;
      const r = window.reel;
      window.__short = {
        frame(t) {
          eng.setRoof(false);
          eng.setLevel('level1', false);
          // the sheet of the editor gone, the view comes back to the middle of the screen
          r.cam({ target: r.at(5.5, 6.5, 1.2), az: -62, polar: 52, zoom: 2.9, rise: r.mix(0.22, 0, r.ease(r.span(t, 9.2, 10.2))) });
        },
      };
    },
    actions: [
      { t: 1.2, button: { key: 'zone_add_link' } },
      { t: 2.8, button: { key: 'zone_draw' } },
      { t: 4.4, ground: [7.93, 5.5], up: 1.45 }, // on the wall, clear of the doorway to the kitchen
      {
        t: 6.6,
        button: { sel: 'select', n: 1 },
        page: () => {
          const card = window.card;
          const z = card._data.edits.zones.find((x) => x.id === card._zoneSel);
          Object.assign(z, {
            link: 'dashboard',
            dashboard: 'dashboard-home',
            view: '',
            path: '',
            name: 'Living room',
            icon: 'mdi:tablet-dashboard',
          });
          card._edited(true);
          card.requestUpdate();
        },
      },
      {
        t: 9.2,
        page: () => {
          window.card._togglePanel('edit');
          window.card.requestUpdate();
        },
      },
      { t: 10.8, button: { sel: '.zthumb.zlink' } },
      { t: 14.5, page: () => window.reel.set('light.sejour', 'on', { brightness: 200 }) },
      { t: 17, page: () => window.reel.set('cover.sejour_volet_baie', 'closed') },
    ],
    captions: [
      [0.3, 2.6, 'Zones: add a link'],
      [2.6, 6.4, 'Tap the wall: a tile hangs there'],
      [6.4, 9, 'Choose the dashboard it opens'],
      [9, 11, 'In the view, tap it…'],
      [11, 21, '…your dashboard, live, right there'],
    ],
  },
  {
    file: '33-critical-banner',
    title: 'Only what matters gets the red banner',
    seconds: 17,
    toolbar: true,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 18, doy: 120, weather: 'cloudy' });
      window.card._alarmAck = new Set();
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const steps = [
        [1.2, () => card._demo.play('leak')],
        [
          8.5,
          () => {
            card._demo.play('leak');
            card._setSim({ hour: 18, doy: 120, weather: 'rain', precip: 0.7 });
            card._raining = true;
            r.set('binary_sensor.cuisine_fenetre', 'on');
          },
        ],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            card._demoChanged();
            next++;
          }
          card._raining = t >= 8.5;
          if (t < 4.6 || t >= 8.5) {
            eng.setRoof(false);
            eng.setLevel('level1', false);
          }
          if (t < 4.6) r.cam({ target: r.at(10, 5, 0.5), az: r.mix(-10, 5, t / 4.6), polar: 50, zoom: 1.5 });
          if (t >= 8.5) r.cam({ target: r.at(11, 8, 0.5), az: r.mix(-5, 20, (t - 8.5) / 8.5), polar: 52, zoom: 1.8 });
        },
      };
    },
    actions: [{ t: 4.6, button: { sel: '.alarm-banner .go' } }],
    captions: [
      [0.3, 4.4, 'A leak in the laundry: critical, the banner says so'],
      [4.4, 8.4, 'One tap: there it is'],
      [8.4, 13, 'Rain, and the kitchen window is open…'],
      [13, 17, 'Smoke, gas, CO₂, a fridge left open: same banner'],
    ],
  },
  {
    file: '34-intruder',
    title: 'Someone at the door while you are away',
    seconds: 15,
    toolbar: true,
    setup: () => {
      const r = window.reel;
      window.card._setSim({ hour: 21.5, doy: 300, weather: 'clear' });
      window.card._alarmAck = new Set();
      r.set('person.lea', 'not_home');
      r.set('person.hugo', 'not_home');
      r.set('alarm_control_panel.maison', 'armed_away');
      // nobody at the entrance for a while: the camera stays quiet until someone comes
      r.quiet('binary_sensor.entree_personne');
    },
    play: () => {
      const r = window.reel;
      let seen = false;
      window.__short = {
        frame(t) {
          if (!seen && t >= 3.5) {
            seen = true;
            r.set('binary_sensor.entree_personne', 'on');
          }
          r.cam({ target: r.at(9, -4, 0.5), az: r.mix(195, 165, t / 15), polar: 56, zoom: r.mix(1.6, 2.2, r.span(t, 0, 6)) });
        },
      };
    },
    captions: [
      [0.3, 3.4, 'Nobody home, the alarm is armed'],
      [3.4, 9, 'The camera sees someone: its field of view turns red'],
      [9, 15, 'Critical alarm: the banner tells you right away'],
    ],
  },
  {
    file: '35-room-maps',
    title: 'Temperature, humidity, CO₂: room by room',
    seconds: 15,
    left: true,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 12, doy: 30, weather: 'cloudy', temp: 6 });
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      let layer = '';
      window.__short = {
        frame(t) {
          const want = t < 1 ? 'none' : t < 5.5 ? 'temp' : t < 10 ? 'humidity' : 'co2';
          if (want !== layer) {
            layer = want;
            eng.setLayer(want);
            card._rev++;
            card.requestUpdate();
          }
          eng.setRoof(false);
          eng.setLevel('level1', false);
          r.cam({ target: r.at(7.5, 5.5, 0), az: r.mix(-15, 15, t / 15), polar: 32, zoom: 2.3 });
        },
      };
    },
    captions: [
      [0.3, 5.5, 'Each room in the colour of its temperature'],
      [5.5, 10, 'Humidity'],
      [10, 15, 'CO₂: time to air the living room'],
    ],
  },
  {
    file: '36-room-panel',
    title: 'Zoom on a room, switch it all',
    seconds: 15,
    left: true,
    setup: () => {
      window.card._setSim({ hour: 20.5, doy: 300, weather: 'clear' });
      window.card._rpOpen = new Set(['light', 'cover']);
    },
    play: () => {
      const r = window.reel;
      window.__short = {
        frame(t) {
          if (t < 1.5) r.cam({ target: r.at(8, 6), az: 10, polar: 52, zoom: 0.95 });
        },
      };
    },
    actions: [
      {
        t: 1.5,
        ground: [3.7, 7.1],
        up: 3,
        page: () => {
          window.card._goToRoom('r6');
          window.card.requestUpdate();
        },
      },
      { t: 6.5, button: { sel: '.rp-power' } },
      { t: 10.5, button: { sel: '.rp-power' } },
    ],
    captions: [
      [0.3, 5.5, 'Tap the living room: its panel opens'],
      [5.5, 6.4, 'Its lights, its shutters, its sensors…'],
      [6.4, 10.4, 'One button: the whole room goes dark'],
      [10.4, 15, '…and lights up again'],
    ],
  },
  {
    file: '37-fridge-alarm',
    title: 'The fridge door left open',
    seconds: 15,
    toolbar: true,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 13, doy: 200, weather: 'clear' });
      window.card._alarmAck = new Set();
      eng.setRoof(false);
      eng.setLevel('level1', false);
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const steps = [
        [1.5, () => r.set('binary_sensor.frigo_porte', 'on')],
        [9, () => r.set('sensor.frigo_temperature', '9.6')],
        [12.5, () => (r.set('binary_sensor.frigo_porte', 'off'), r.set('sensor.frigo_temperature', '4.1'))],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            next++;
          }
          // the delay of the door is 20 s in the demo: the film makes it shorter by moving the clock of the door
          const st = card._demo.states['binary_sensor.frigo_porte'];
          if (st.state === 'on' && t >= 3.5 && !st._aged) {
            st.last_changed = new Date(Date.now() - 60000).toISOString();
            st._aged = true;
            card._now = Date.now();
            card._objSig = null;
            card._demoChanged();
          }
          eng.setRoof(false);
          eng.setLevel('level1', false);
          r.cam({ target: r.at(13.2, 6.0, 0.9), az: r.mix(-75, -50, t / 15), polar: 55, zoom: 5.2 });
        },
      };
    },
    captions: [
      [0.3, 3.4, 'The fridge door opens…'],
      [3.4, 9, '…and stays open: it flashes red'],
      [9, 12.4, 'Too warm inside: same alarm'],
      [12.4, 15, 'Closed, cold again: all clear'],
    ],
  },
  {
    file: '38-objects-pets',
    title: 'Where is the phone? Where is the cat?',
    seconds: 16,
    setup: () => {
      const eng = window.card._engine;
      window.card._setSim({ hour: 10, doy: 140, weather: 'clear' });
      eng.setRoof(false);
      eng.setLevel('level1', false);
      const r = window.reel;
      r.set('person.lea', 'home');
      r.set('person.hugo', 'home');
      r.set('sensor.telephone_lea_area', 'bureau');
      r.set('sensor.telephone_hugo_area', 'cuisine');
    },
    play: () => {
      const card = window.card;
      const eng = card._engine;
      const r = window.reel;
      const steps = [
        [4, () => r.set('sensor.telephone_lea_area', 'sejour')],
        [9, () => r.set('binary_sensor.entree_chat', 'on')],
        [10.5, () => r.set('binary_sensor.entree_chat', 'off')],
      ];
      let next = 0;
      window.__short = {
        frame(t) {
          while (next < steps.length && t >= steps[next][0]) {
            steps[next][1]();
            next++;
          }
          if (t < 8.5) {
            eng.setRoof(false);
            eng.setLevel('level1', false);
            r.cam({ target: r.at(7, 5, 0.5), az: r.mix(-10, 10, t / 8.5), polar: 45, zoom: 1.6 });
          } else {
            const k = r.span(t, 8.5, 10);
            if (k > 0.5) {
              eng.setRoof(true);
              eng.setLevel('level1', true);
            }
            r.cam({ target: r.at(9, -3, 0.5), az: r.mix(200, 175, (t - 8.5) / 7.5), polar: 52, zoom: r.mix(1.6, 2.2, k) });
          }
          card._now = Date.now();
        },
      };
    },
    captions: [
      [0.3, 4, 'A phone, keys with a tag: marked where they are'],
      [4, 8.5, 'Léa’s phone moves to the living room'],
      [8.5, 12, 'The camera sees the cat…'],
      [12, 16, '…the view keeps where and when'],
    ],
  },
  {
    file: '39-back-in-time',
    title: 'Back in time: replay your day',
    seconds: 18,
    toolbar: true,
    setup: () => {
      // nobody at the entrance for a while: the camera stays quiet (its field of view hidden)
      window.reel.quiet('binary_sensor.entree_personne');
      window.card._setSim({ hour: 21, doy: 170, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      let opened = false;
      window.__short = {
        frame(t) {
          if (!opened && t >= 1) {
            opened = true;
            card
              ._toolItems(true)
              .find((i) => i.key === 'replay')
              .action();
          }
          // the history of the demo is ready at once: played faster than the card does, a day in 15 s
          const rp = card._replay;
          if (rp && rp.timeline && t >= 2) {
            if (rp.playing) {
              clearInterval(card._replayTimer);
              rp.playing = false;
            }
            rp.t = r.mix(rp.start + 6 * 3600000, rp.end, r.span(t, 2, 16.5));
            card.hass = card._realHass;
            card._pushTime(true);
            card.requestUpdate();
          }
          r.cam({ target: r.at(9, 5, 0), az: r.mix(-25, 25, t / 18), polar: 50, zoom: 1.05 });
        },
      };
    },
    captions: [
      [0.3, 2, '🕘 in the menu: the last 24 hours'],
      [2, 9, 'Shutters, lights, doors as they were'],
      [9, 14, 'Who came and went, what went off'],
      [14, 18, 'From what Home Assistant recorded'],
    ],
  },
  {
    file: '40-energy-flow',
    title: 'Where your energy goes, live',
    seconds: 15,
    captionTop: true,
    setup: () => {
      // nobody at the entrance for a while: the camera stays quiet (its field of view hidden)
      window.reel.quiet('binary_sensor.entree_personne');
      window.card._setSim({ hour: 7, doy: 170, weather: 'clear' });
      window.card._energyShown = true;
      window.card.requestUpdate();
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      let last = -1;
      window.__short = {
        frame(t) {
          const hour = r.mix(7, 13.5, r.span(t, 0.5, 14));
          if (Math.abs(hour - last) > 0.05) {
            last = hour;
            card._setSim({ hour, doy: 170, weather: 'clear' });
            card._demo.tick(hour, 1);
            card._demoChanged();
          }
          r.cam({ target: r.at(10, 6, 0), az: r.mix(-30, 10, t / 15), polar: 48, zoom: 1.1 });
        },
      };
    },
    captions: [
      [0.3, 5, 'Morning: the house buys from the grid'],
      [5, 10, 'The sun rises over the panels…'],
      [10, 15, 'Noon: the surplus goes back to the grid'],
    ],
  },
  {
    file: '41-where-is-the-phone',
    title: 'Where is Léa’s phone?',
    seconds: 14,
    toolbar: true,
    setup: () => {
      // nobody at the entrance for a while: the camera stays quiet (its field of view hidden)
      window.reel.quiet('binary_sensor.entree_personne');
      window.card._setSim({ hour: 10.5, doy: 140, weather: 'clear' });
      window.reel.set('person.lea', 'home');
      window.reel.set('sensor.telephone_lea_area', 'bureau');
      // no microphone in the film: the sentence is typed
      window.SpeechRecognition = undefined;
      window.webkitSpeechRecognition = undefined;
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      const say = 'where is Léa’s phone?';
      let opened = false;
      window.__short = {
        frame(t) {
          if (!opened && t >= 1) {
            opened = true;
            card
              ._toolItems(true)
              .find((i) => i.key === 'voice')
              .action();
          }
          if (card._voice && t >= 2 && t < 5) {
            const n = Math.min(say.length, Math.floor((t - 2) / 0.12) + 1);
            card._voice.text = say.slice(0, n);
            const input = card.renderRoot.querySelector('.voice-box input');
            if (input) input.value = card._voice.text;
          }
          if (t < 5.4) r.cam({ target: r.at(9, 5), az: 0, polar: 52, zoom: 0.95 });
        },
      };
    },
    actions: [{ t: 5.4, button: { sel: '.vb-send' } }],
    captions: [
      [0.3, 2, 'Ask the view (or type)'],
      [2, 5.4, 'Where is the phone? The keys?'],
      [5.4, 10, 'There: in the office, a ring shows the spot'],
      [10, 14, 'It can even make it ring'],
    ],
  },
  {
    file: '42-camera-models',
    title: 'Your real camera, its real field of view',
    seconds: 18,
    chrome: true,
    setup: () => {
      window.card._setSim({ hour: 16, doy: 120, weather: 'clear' });
      window.reel.quiet('binary_sensor.entree_personne');
      window.reel.quiet('binary_sensor.entree_chat');
      window.reel.editor('cameras');
    },
    play: () => {
      const r = window.reel;
      window.__short = {
        frame: (t) => r.cam({ target: r.at(9, -4, 0.5), az: r.mix(200, 170, t / 18), polar: 50, zoom: 1.25, rise: 0.22 }),
      };
    },
    actions: [
      { t: 1.2, button: { sel: '.ent-head' } },
      {
        t: 3.5,
        page: () => {
          const card = window.card;
          const cam = card._data.edits.entities.find((e) => e.kind === 'camera');
          card._editors.editEntity(cam.id, { model: 'reolink-rlc-510a', fov: 0, range: 0 });
          card._edited(true);
          card.requestUpdate();
        },
      },
      {
        t: 7.5,
        page: () => {
          const card = window.card;
          const cam = card._data.edits.entities.find((e) => e.kind === 'camera');
          card._editors.editEntity(cam.id, { model: 'reolink-duo-2-poe' });
          card._edited(true);
          card.requestUpdate();
        },
      },
      {
        t: 11.5,
        page: () => {
          window.card._togglePanel('edit');
          window.card.requestUpdate();
        },
      },
      { t: 13.5, page: () => window.reel.set('binary_sensor.entree_personne', 'on') },
    ],
    captions: [
      [0.3, 3.4, 'Cameras: pick the model'],
      [3.4, 7.4, 'A Reolink RLC-510A: 80°, 30 m'],
      [7.4, 11.4, 'A Duo 2: two lenses, 180°'],
      [11.4, 13.4, 'Outside the editor, it hides…'],
      [13.4, 18, '…until it sees someone'],
    ],
  },
  {
    file: '43-wall-tablet',
    title: 'A wall tablet that looks after itself',
    seconds: 16,
    config: { kiosk_idle: 3, kiosk_orbit: true, night_dim: 45, night_from: '00:00', night_to: '23:59' },
    setup: () => {
      window.card._setSim({ hour: 23, doy: 300, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      let at = false;
      window.__short = {
        frame(t) {
          if (!at && t >= 0.05) {
            at = true;
            // the tablet was just touched: its clock of idleness starts now (and its screensaver stops)
            if (card._kioskTouch) card._kioskTouch();
            card._goToRoom('r7');
            card.requestUpdate();
          }
        },
      };
    },
    captions: [
      [0.3, 3.5, 'Left on the kitchen…'],
      [3.5, 9, 'Nobody touches it: back to the house'],
      [9, 16, 'It turns slowly, dimmed for the night'],
    ],
  },
  {
    // the fingers are real touches on the view (`fingers`, see touch() in shorts.mjs): what is filmed is what a
    // tablet does. The first half with the gestures of the card as they come, the second with `touch_gestures: map`.
    file: '44-touch-gestures',
    title: 'Move around with your fingers',
    seconds: 22,
    setup: () => {
      window.card._setSim({ hour: 11, doy: 170, weather: 'clear' });
      window.reel.cam({ target: window.reel.at(9, 6), az: 25, polar: 52, zoom: 0.75 });
    },
    play: () => {
      const eng = window.card._engine;
      let map = false;
      window.__short = {
        frame(t) {
          if (!map && t >= 13.6) {
            map = true;
            eng.setGestures('map');
          }
        },
      };
    },
    // (the house of the demo stands around x 9, z 6 of its plan: the fingers land on it wherever it is by then)
    fingers: [
      // one finger turns the view
      {
        from: 0.9,
        to: 3.4,
        path: [
          [500, 690],
          [300, 730],
        ],
      },
      // two fingers take the house and move the view
      {
        from: 4.3,
        to: 6.9,
        anchor: [9, 6, 2],
        path: [
          [-45, -40],
          [-205, -280],
        ],
      },
      {
        from: 4.3,
        to: 6.9,
        anchor: [9, 6, 2],
        path: [
          [45, 40],
          [-115, -200],
        ],
      },
      // a pinch on the house, away from the middle of the view
      {
        from: 7.7,
        to: 10.2,
        anchor: [9, 6, 2],
        path: [
          [-45, 35],
          [-85, 66],
        ],
      },
      {
        from: 7.7,
        to: 10.2,
        anchor: [9, 6, 2],
        path: [
          [45, -35],
          [85, -66],
        ],
      },
      // a finger held on it: it comes to the middle
      { from: 11, to: 12.9, anchor: [9, 6, 2], path: [[0, 0]], pulse: 0.5 },
      // the map gestures: one finger moves the view...
      {
        from: 14.1,
        to: 16.2,
        anchor: [9, 6, 2],
        path: [
          [30, 20],
          [150, -150],
        ],
      },
      // ...two fingers turn it, around the house...
      ...twist([0, 0], 130, -25, 80).map((path) => ({ from: 16.9, to: 19.2, anchor: [9, 6, 2], path })),
      // ...and tilt it
      {
        from: 19.8,
        to: 21.6,
        path: [
          [290, 860],
          [290, 740],
        ],
      },
      {
        from: 19.8,
        to: 21.6,
        path: [
          [430, 860],
          [430, 740],
        ],
      },
    ],
    captions: [
      [0.4, 3.8, 'One finger turns the view'],
      [3.8, 7.2, 'Two fingers move it: the ground follows them'],
      [7.2, 10.6, 'Pinch: the zoom stays under your fingers'],
      [10.6, 13.6, 'Hold a finger: that point comes to the middle'],
      [13.6, 16.5, 'As on a map, if you like: one finger moves the view'],
      [16.5, 19.5, '…two fingers turn it'],
      [19.5, 22, '…and tilt it'],
    ],
  },
];
