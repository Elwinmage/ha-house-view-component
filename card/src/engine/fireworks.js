// Fireworks over the home: rockets that climb and open in the upper part of the picture, wherever the camera looks
// from and however close. Everything is drawn in one call: each shell has its share of a single cloud of points, moved
// by the graphics processor (vertex shader); the processor only fills the share of a shell when it is fired and when
// it opens. A flash lights the scene (Environment.party) and the bursts are mirrored in the water of the basins.
import * as THREE from 'three';

const DRAG = 1.5; // how fast the sparks lose their speed (1/s)
const FINALE = 9; // seconds of the end of a show, when everything is fired
const CLIMB = [1, 1.5]; // seconds a rocket takes to open
const GAP = [0.55, 1.7]; // seconds between two rockets
const GAP_FINALE = [0.12, 0.34];
const TRAIL = 0.24; // seconds of light a spark leaves behind it
const LOWEST = 7; // metres over the ground a shell opens at, at least
const MIRRORS = 4; // bursts mirrored in the water at once

/** Kinds of shells, with how often each one is fired. */
export const SHELLS = [
  ['peony', 5],
  ['double', 3],
  ['ring', 2],
  ['willow', 3],
  ['palm', 2],
  ['crackle', 2],
];

const VERT = /* glsl */ `
attribute vec3 aVel;
attribute vec3 aColor;
attribute vec4 aLife; // birth, life (0: nothing), fall (m/s2), size
attribute float aLag; // seconds this point trails behind its spark
attribute float aSpark; // twinkle at the end of the life
uniform float uTime;
uniform float uPix; // height of the picture, pixels
varying vec4 vColor;
void main() {
  float t = uTime - aLife.x - aLag;
  float k = t / max(aLife.y, 1e-3);
  if (aLife.y <= 0.0 || t < 0.0 || k > 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vColor = vec4(0.0);
    return;
  }
  vec3 p = position + aVel * (1.0 - exp(-${DRAG.toFixed(2)} * t)) / ${DRAG.toFixed(2)};
  p.y -= 0.5 * aLife.z * t * t;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  float fade = pow(1.0 - k, 1.3) * (1.0 - aLag * 3.6);
  fade *= mix(1.0, step(0.35, fract(sin(floor(uTime * 24.0) * 12.9 + aSpark * 78.2) * 437.5)), step(0.001, aSpark) * smoothstep(0.35, 0.6, k));
  vColor = vec4(mix(vec3(1.0), aColor, smoothstep(0.0, 0.22, k)), max(0.0, fade));
  gl_PointSize = max(1.5, aLife.w * uPix * (1.0 - 0.4 * k) * (1.0 - aLag * 2.4));
}
`;
// (a premultiplied colour that covers little of what is behind it: light by night, still seen over a clear sky)
const FRAG = /* glsl */ `
uniform float uCover;
varying vec4 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (0.55 * smoothstep(1.0, 0.0, d) + smoothstep(0.42, 0.12, d)) * vColor.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb * a, a * uCover);
}
`;

const SHEEN_VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vPos = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}
`;
// the ray of the eye bounces on the water: how close it passes to each burst is how bright the water is there
const SHEEN_FRAG = /* glsl */ `
uniform vec3 uRay;
uniform float uTime;
uniform vec4 uAt[${MIRRORS}]; // where it opened, how far its sparks have gone
uniform vec4 uLight[${MIRRORS}]; // its colour, how bright it still is
varying vec3 vPos;
void main() {
  vec3 p = vPos;
  p.x += 0.35 * sin(p.z * 5.0 + uTime * 2.1) + 0.2 * sin(p.x * 9.0 - uTime * 1.7);
  p.z += 0.35 * sin(p.x * 4.0 - uTime * 1.6);
  vec3 r = normalize(vec3(uRay.x, -uRay.y, uRay.z));
  vec3 c = vec3(0.0);
  for (int i = 0; i < ${MIRRORS}; i++) {
    vec3 w = uAt[i].xyz - p;
    float d = length(w - dot(w, r) * r);
    float R = max(uAt[i].w, 0.5);
    float ball = exp(-(d * d) / (R * R));
    float spread = 0.22 * exp(-d / (R * 4.0));
    c += uLight[i].rgb * uLight[i].a * (ball * 0.9 + spread);
  }
  gl_FragColor = vec4(c, 0.0);
}
`;

/** The three parts of a colour, as they are written (the shaders draw straight to the picture). */
export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** A shell taken at random, the common ones more often. */
export function pickShell(rand) {
  let k = rand() * SHELLS.reduce((s, [, n]) => s + n, 0);
  for (const [name, n] of SHELLS) if ((k -= n) < 0) return name;
  return SHELLS[0][0];
}

/**
 * The sparks of a shell: `n` of { v: [x, y, z] (m/s, for a burst one metre wide), color (index), life (s), fall
 * (m/s2, the same), spark (0: steady) }.
 */
export function sparksOf(shell, n, rand) {
  const out = [];
  // a ring lies in a plane of its own
  const tilt = (rand() - 0.5) * 1.6;
  const turn = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    // directions spread evenly over a ball
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    let v = [r * Math.cos(a), y, r * Math.sin(a)];
    let speed = DRAG * (0.92 + 0.12 * rand());
    let color = 0;
    let life = 1.7 + 0.5 * rand();
    let fall = 0.12;
    let spark = 0;
    if (shell === 'double') {
      const inner = i % 3 === 0;
      color = inner ? 1 : 0;
      if (inner) speed *= 0.5;
    } else if (shell === 'ring') {
      const q = (i / n) * Math.PI * 2;
      const [cx, cy] = [Math.cos(q), Math.sin(q)];
      const inner = i % 5 === 0;
      v = inner ? v : [cx * Math.cos(turn) - cy * Math.sin(tilt) * Math.sin(turn), cy * Math.cos(tilt), cx * Math.sin(turn) + cy * Math.sin(tilt) * Math.cos(turn)]; // prettier-ignore
      speed = DRAG * (inner ? 0.35 : 1);
      color = inner ? 1 : 0;
    } else if (shell === 'willow') {
      life = 2.8 + 0.7 * rand();
      fall = 0.34;
      speed *= 0.85;
      color = -1; // gold, whatever the colours of the show
      spark = rand() * 0.9 + 0.1;
    } else if (shell === 'palm') {
      const arm = Math.floor((i / n) * 9);
      const q = (arm / 9) * Math.PI * 2 + turn;
      const up = 0.45 + 0.2 * (arm % 2);
      v = [Math.cos(q) * 0.85, up, Math.sin(q) * 0.85];
      speed = DRAG * (0.35 + 0.8 * ((i % Math.ceil(n / 9)) / Math.ceil(n / 9)));
      life = 2.3;
      fall = 0.3;
      color = arm % 2 ? 0 : -1;
    } else if (shell === 'crackle') {
      spark = rand() * 0.9 + 0.1;
      life = 2.1 + 0.4 * rand();
    }
    out.push({ v: v.map((c) => c * speed), color, life, fall, spark });
  }
  return out;
}
const GOLD = '#ffcf70';

/** The bang of a shell and the whistle of its rocket, made with Web Audio (no file). */
export class Bangs {
  constructor() {
    this.ctx = null;
  }

  /** Browsers keep a page silent until the first tap: `target` is where it is waited for. */
  start(target) {
    const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC || this.ctx) return;
    this.ctx = new AC();
    const len = Math.floor(this.ctx.sampleRate * 1.6);
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-4.2 * i) / len);
    this.ctx.resume();
    if (target) target.addEventListener('pointerdown', () => this.ctx && this.ctx.resume(), { once: true });
  }

  /** A bang of strength `k` (0..1), heard after `delay` seconds: the sound comes after the light. */
  bang(k = 1, delay = 0.35) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.7 + Math.random() * 0.5;
    const low = c.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 260 + 500 * k * Math.random();
    const g = c.createGain();
    g.gain.value = 0.35 * k;
    src.connect(low);
    low.connect(g);
    g.connect(c.destination);
    src.start(c.currentTime + delay);
  }

  dispose() {
    if (this.ctx && this.ctx.close) this.ctx.close();
    this.ctx = null;
  }
}

export class Fireworks {
  /** @param {{ lite?: boolean, rand?: () => number }} [opts]  lite: fewer sparks (low quality) */
  constructor({ lite = false, rand = Math.random } = {}) {
    this.rand = rand;
    this.shells = lite ? 10 : 16;
    this.sparks = lite ? 60 : 120;
    this.trail = lite ? 4 : 10;
    this.group = new THREE.Group();
    this.group.name = 'fireworks';
    this.group.visible = false;
    this.per = this.sparks * this.trail;
    const n = this.shells * this.per;
    const geo = new THREE.BufferGeometry();
    const attr = (name, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    };
    this.at = attr('position', 3);
    this.vel = attr('aVel', 3);
    this.col = attr('aColor', 3);
    this.life = attr('aLife', 4);
    this.spark = attr('aSpark', 1);
    const lag = new Float32Array(n);
    for (let i = 0; i < n; i++) lag[i] = ((i % this.trail) / this.trail) * TRAIL;
    geo.setAttribute('aLag', new THREE.BufferAttribute(lag, 1));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: { value: 0 }, uPix: { value: 800 }, uCover: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      toneMapped: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 60;
    this.group.add(this.points);
    this.water = new THREE.ShaderMaterial({
      vertexShader: SHEEN_VERT,
      fragmentShader: SHEEN_FRAG,
      uniforms: {
        uRay: { value: new THREE.Vector3(0, -1, 0) },
        uTime: { value: 0 },
        uAt: { value: Array.from({ length: MIRRORS }, () => new THREE.Vector4()) },
        uLight: { value: Array.from({ length: MIRRORS }, () => new THREE.Vector4()) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.basins = []; // { mesh, at: [x, y, z] }
    this.time = 0; // seconds since the group last came to life (kept small: the shader counts in single precision)
    this.until = 0; // end of the show
    this.next = 0;
    this.colors = [GOLD];
    this.queue = []; // rockets climbing: { slot, at (when it opens), to, shell, color, size }
    this.ends = new Array(this.shells).fill(0); // when each slot is done with
    this.last = 0; // when the last spark dies
    this.flash = { k: 0, color: new THREE.Color() };
    this.mirrored = Array.from({ length: MIRRORS }, () => ({ t: -9, size: 1 }));
    this.onBang = null; // (strength) => void
    this._ray = new THREE.Raycaster();
    this._v = new THREE.Vector3();
  }

  /** Is a show being played? */
  get playing() {
    return this.time < this.until;
  }

  /** Is anything drawn: a show, or its last sparks. */
  get alive() {
    return this.playing || this.queue.length > 0 || this.time < this.last;
  }

  /** Play for `seconds`, in these colours (a show already going is given that much time from now). */
  play(seconds, colors) {
    this._wake();
    if (colors && colors.length) this.colors = colors;
    this.until = this.time + seconds;
    this.next = Math.min(this.next, this.time + 0.2);
  }

  /** No more rockets: what is in the air ends on its own. */
  stop() {
    this.until = Math.min(this.until, this.time);
    this.queue = this.queue.filter((q) => {
      this._clear(q.slot);
      return false;
    });
  }

  _wake() {
    if (!this.alive) {
      this.time = this.until = this.next = this.last = 0;
      for (let slot = 0; slot < this.shells; slot++) this._clear(slot);
      for (const m of this.mirrored) m.t = -9;
    }
    this.group.visible = true;
  }

  /** The water that mirrors the show: [{ shape: BufferGeometry (flat, at its level), at: [x, y, z] }]. */
  setWater(list) {
    for (const b of this.basins) {
      b.mesh.removeFromParent();
      b.mesh.geometry.dispose();
    }
    this.basins = list.map(({ shape, at }) => {
      const mesh = new THREE.Mesh(shape, this.water);
      mesh.renderOrder = 8;
      this.group.add(mesh);
      return { mesh, at };
    });
  }

  /** The slot that has been done with the longest (or that will be the first). */
  _slot() {
    return this.ends.indexOf(Math.min(...this.ends));
  }

  /** Is there room for another shell? One still in the air is never cut short by the next. */
  get _room() {
    return Math.min(...this.ends) <= this.time;
  }

  _dirty(slot) {
    for (const a of [this.at, this.vel, this.col, this.life, this.spark]) {
      a.addUpdateRange(slot * this.per * a.itemSize, this.per * a.itemSize);
      a.needsUpdate = true;
    }
  }

  _clear(slot) {
    this.ends[slot] = 0;
    this.life.array.fill(0, slot * this.per * 4, (slot + 1) * this.per * 4);
    this._dirty(slot);
  }

  /** Fill the share of a shell: `one(i)` gives each spark { v, rgb, life, fall, spark } or null. */
  _fill(slot, from, size, one) {
    const base = slot * this.per;
    let most = 0;
    for (let i = 0; i < this.sparks; i++) {
      const s = one(i);
      for (let k = 0; k < this.trail; k++) {
        const n = base + i * this.trail + k;
        this.life.array.set(s ? [this.time, s.life, s.fall, size] : [0, 0, 0, 0], n * 4);
        if (!s) continue;
        this.at.array.set(from, n * 3);
        this.vel.array.set(s.v, n * 3);
        this.col.array.set(s.rgb, n * 3);
        this.spark.array[n] = s.spark;
        most = Math.max(most, s.life);
      }
    }
    this._dirty(slot);
    this.ends[slot] = this.time + most;
    this.last = Math.max(this.last, this.time + most);
  }

  /** A rocket fired from the ground under `to`, that opens there. */
  _fire(to, groundY, size, shell = pickShell(this.rand)) {
    const { rand } = this;
    const T = CLIMB[0] + (CLIMB[1] - CLIMB[0]) * rand();
    const drift = [(rand() - 0.5) * size * 0.5, (rand() - 0.5) * size * 0.5];
    // (it leaves the ground, or from just under the picture when the ground is far below)
    const rise = Math.min(to[1] - groundY, size * 6);
    const fall = 1.5;
    const reach = (1 - Math.exp(-DRAG * T)) / DRAG;
    const v = [drift[0] / reach, (rise + 0.5 * fall * T * T) / reach, drift[1] / reach];
    const slot = this._slot();
    this.queue = this.queue.filter((q) => q.slot !== slot);
    this._fill(slot, [to[0] - drift[0], to[1] - rise, to[2] - drift[1]], 0.009, (i) =>
      i < 5
        ? { v: v.map((c) => c * (1 + 0.012 * (rand() - 0.5))), rgb: rgbOf('#ffd9a0'), life: T * 1.25, fall, spark: 0.5 }
        : null,
    );
    this.queue.push({ slot, at: this.time + T, to, shell, size });
  }

  _open({ slot, to, shell, size }) {
    const { rand, colors } = this;
    const first = Math.floor(rand() * colors.length);
    const color = colors[first];
    const second = colors[(first + 1 + Math.floor(rand() * Math.max(1, colors.length - 1))) % colors.length];
    const wide = size * (0.8 + 0.4 * rand());
    const sparks = sparksOf(shell, this.sparks, rand);
    this._fill(slot, to, 0.0125, (i) => {
      const s = sparks[i];
      const rgb = rgbOf(s.color < 0 ? GOLD : s.color ? second : color);
      return { v: s.v.map((c) => c * wide), rgb, life: s.life, fall: s.fall * wide, spark: s.spark };
    });
    const main = shell === 'willow' ? GOLD : color;
    this.flash.k = Math.min(1, this.flash.k + 0.75);
    this.flash.color.set(main);
    // the oldest of the mirrored bursts gives its place
    let i = 0;
    this.mirrored.forEach((m, k) => {
      if (m.t < this.mirrored[i].t) i = k;
    });
    this.mirrored[i] = { t: this.time, size: wide };
    this.water.uniforms.uAt.value[i].set(...to, 0.5);
    this.water.uniforms.uLight.value[i].set(...rgbOf(main), 0);
    if (this.onBang) this.onBang(0.6 + 0.4 * rand());
  }

  /** A handful of sparks where something was found: an egg of the hunt. `size` in metres. */
  pop(at, colors, size = 1) {
    this._wake();
    const slot = this._slot();
    this.queue = this.queue.filter((q) => q.slot !== slot);
    const sparks = sparksOf('crackle', this.sparks, this.rand);
    this._fill(slot, at, 0.006, (i) => {
      if (i % 3) return null;
      const s = sparks[i];
      const v = [s.v[0] * size, Math.abs(s.v[1]) * size * 1.4, s.v[2] * size];
      return { v, rgb: rgbOf(colors[i % colors.length]), life: 0.9, fall: size * 1.6, spark: 0 };
    });
  }

  /**
   * Where the next shell opens: in the upper part of the picture, over the ground; now and then where the water of a
   * basin mirrors it.
   */
  _aim(camera, groundY, size) {
    const { rand } = this;
    const dir = camera.getWorldDirection(this._v).clone();
    if (this.basins.length && rand() < 0.4 && dir.y < -0.15) {
      const b = this.basins[Math.floor(rand() * this.basins.length)];
      const up = Math.max(LOWEST, size * 1.4) + size * rand();
      const far = up / -dir.y;
      const to = [b.at[0] + dir.x * far + (rand() - 0.5) * size, b.at[1] + up, b.at[2] + dir.z * far + (rand() - 0.5) * size];
      const p = new THREE.Vector3(...to).project(camera);
      if (Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9) return to;
    }
    const ndc = new THREE.Vector2((rand() * 2 - 1) * 0.78, 0.18 + rand() * 0.6);
    this._ray.setFromCamera(ndc, camera);
    const { origin: o, direction: d } = this._ray.ray;
    const high = groundY + Math.max(LOWEST, size * 1.3) + size * rand();
    // (looking along the ground the ray never comes down to that height: at the distance the camera looks at)
    const far = d.y < -0.12 ? (high - o.y) / d.y : 60;
    const to = [o.x + d.x * far, o.y + d.y * far, o.z + d.z * far];
    if (to[1] < groundY + LOWEST) to[1] = groundY + LOWEST;
    return to;
  }

  /**
   * One frame. `viewH`: height of the world the picture shows (m); `pixels`: height of the picture; `day`: 0 by
   * night .. 1 in full light. Returns the flash of the moment: { k, color }.
   */
  tick(dt, camera, { groundY = 0, viewH = 30, pixels = 800, day = 0 } = {}) {
    if (!this.group.visible) return this.flash;
    this.time += dt;
    const t = this.time;
    const size = Math.min(13, Math.max(1.6, viewH * 0.24));
    const opened = this.queue.filter((q) => q.at <= t);
    this.queue = this.queue.filter((q) => q.at > t);
    opened.forEach((q) => this._open(q));
    if (this.playing && t >= this.next && this._room) {
      const end = this.until - t < FINALE && this.until > FINALE * 1.5;
      this._fire(this._aim(camera, groundY, size), groundY, size);
      const [lo, hi] = end ? GAP_FINALE : GAP;
      this.next = t + lo + (hi - lo) * this.rand();
    }
    this.flash.k *= Math.exp(-3.2 * dt);
    if (this.flash.k < 0.004) this.flash.k = 0;
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uPix.value = pixels;
    this.mat.uniforms.uCover.value = 0.75 * day;
    this.water.uniforms.uTime.value = t;
    camera.getWorldDirection(this.water.uniforms.uRay.value);
    this.mirrored.forEach((m, i) => {
      const age = t - m.t;
      this.water.uniforms.uAt.value[i].w = m.size * (1 - Math.exp(-DRAG * age)) * 0.9 + 0.4;
      this.water.uniforms.uLight.value[i].w = age < 3 ? Math.exp(-1.7 * age) * (1 - 0.7 * day) : 0;
    });
    if (!this.alive && this.flash.k === 0) this.group.visible = false;
    return this.flash;
  }

  dispose() {
    this.setWater([]);
    this.points.geometry.dispose();
    this.mat.dispose();
    this.water.dispose();
    this.group.removeFromParent();
  }
}
