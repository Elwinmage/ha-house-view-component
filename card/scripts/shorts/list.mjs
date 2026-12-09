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
    cam({ target, az = 0, polar = 55, zoom = 1 }) {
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
      eng.controls.update();
    },
    /** A point of the plan with the ground under it, for `cam`. */
    at(x, z, up = 0) {
      return [x, reel.ground(x, z) + up, z];
    },
  };
  window.reel = reel;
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

export const SHORTS = [
  {
    file: '01-terrain-lidar',
    title: 'Your garden in 3D, drawn by nobody',
    seconds: 13,
    setup: () => {
      const card = window.card;
      card._setSim({ hour: 10.5, doy: 160, weather: 'clear' });
      window.card._engine.world.root.scale.y = 0.03;
    },
    play: () => {
      const eng = window.card._engine;
      const r = window.reel;
      window.__short = {
        frame(t) {
          eng.world.root.scale.y = r.mix(0.03, 1, r.span(t, 0.8, 4.5));
          const k = t / 13;
          r.cam({ az: r.mix(-35, 40, k), polar: r.mix(64, 50, k), zoom: r.mix(0.32, 0.7, k) });
        },
      };
    },
    captions: [
      [0.3, 4.6, 'Public LiDAR elevation data…'],
      [4.6, 8.8, '…becomes your terrain, automatically'],
      [8.8, 13, 'Then your house is set on top'],
    ],
  },
  {
    file: '02-year-in-15s',
    title: 'One year of your garden in 15 seconds',
    seconds: 15,
    config: { year_seconds: 15 },
    setup: () => {
      window.card._setSim({ hour: 12.5, doy: 60, weather: 'clear' });
    },
    play: () => {
      const r = window.reel;
      window.card._toggleYear();
      window.__short = {
        frame(t) {
          const k = t / 15;
          r.cam({ az: r.mix(10, 60, k), polar: r.mix(56, 48, k), zoom: r.mix(0.55, 0.75, k) });
        },
      };
    },
    captions: [
      [0.2, 3.7, 'Spring: the trees blossom'],
      [3.7, 7.5, 'Summer: full leaves, short shadows'],
      [7.5, 11.2, 'Autumn: the leaves turn and fall'],
      [11.2, 15, 'Winter: low sun, long shadows'],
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
    title: 'Real koi swimming in your pond',
    seconds: 13,
    setup: () => {
      window.card._setSim({ hour: 11, doy: 175, weather: 'clear' });
    },
    play: () => {
      const r = window.reel;
      const target = r.at(26, 33.8);
      window.__short = {
        frame(t) {
          const k = t / 13;
          r.cam({ target, az: r.mix(-10, 45, k), polar: r.mix(36, 26, k), zoom: r.mix(2.9, 3.7, k) });
        },
      };
    },
    captions: [
      [0.3, 4.5, 'Pick the varieties and how many'],
      [4.5, 8.8, 'Islands, depth, colour of the water'],
      [8.8, 13, 'They slow down when the water gets cold'],
    ],
  },
  {
    file: '05-irrigation',
    title: 'Watch your sprinklers at work',
    seconds: 14,
    setup: () => {
      window.card._setSim({ hour: 8, doy: 190, weather: 'clear' });
    },
    play: () => {
      const card = window.card;
      const r = window.reel;
      let on = false;
      const lawn = r.at(12, 33);
      const veg = r.at(-13, 30);
      window.__short = {
        frame(t) {
          if (!on && t >= 0.6) {
            card._demo.play('watering');
            card._demoChanged();
            on = true;
          }
          const k = r.span(t, 6, 8);
          const target = lawn.map((v, i) => r.mix(v, veg[i], k));
          r.cam({ target, az: r.mix(-15, 15, t / 14), polar: 46, zoom: r.mix(1.1, 1.6, k) });
        },
      };
    },
    captions: [
      [0.8, 6, 'Hunter heads sweep their real arc'],
      [6, 10.5, 'Drip lines: the wet band grows'],
      [10.5, 14, 'One circuit = one switch in Home Assistant'],
    ],
  },
];
