// What the view costs, measured (option `show_fps` of the card: a tap on the corner of the view shows it all). Where the
// time of a frame goes, part by part of the loop; how regular the frames are, at rest and while the camera moves; what
// the scene holds; what a rebuild of the world costs, stage by stage; how often Home Assistant pushes its states and
// what the card does with them. Nothing is decided from these numbers: they are read before the code is changed, and
// copied into a report. No three.js and no DOM here (the objects of a scene are only read): unit-tested.
//
// The clock of a browser is coarse on purpose (0.1 ms in Chrome, 1 ms in Firefox and Safari): one part of one frame is
// often read as 0. Summed over many frames the parts are right all the same, and so are the means shown.

const RING = 512; // frames of a regime kept for its percentiles
const BUILDS = 12; // rebuilds of the world kept in detail
const PAUSE = 1000; // ms: a longer wait between two frames is a pause of the view (hidden tab), not a late frame

const stat = () => ({ n: 0, sum: 0, max: 0 });
const add = (s, v) => {
  s.n++;
  s.sum += v;
  if (v > s.max) s.max = v;
};
const mean = (s) => (s.n ? s.sum / s.n : 0);

/** The value `share` of the way up the last values of a ring (0.95: one value in twenty only is above). */
function percentile(ring, n, share) {
  const k = Math.min(n, ring.length);
  if (!k) return 0;
  const sorted = Float32Array.from(ring.subarray(0, k)).sort();
  return sorted[Math.min(k - 1, Math.floor(share * k))];
}

/** The frames drawn in one regime of the view: at rest, or while the camera moves. */
class Regime {
  constructor() {
    this.frames = 0;
    this.gap = stat(); // ms between two frames
    this.late = 0; // frames that came late
    this.cpu = stat(); // ms of the processor in a frame
    this.gpu = stat(); // ms of the graphics processor in a frame, where it can be measured
    this.parts = new Map(); // name of a part of the loop -> stat
    this.gaps = new Float32Array(RING);
    this.cpus = new Float32Array(RING);
  }
}

export class Probe {
  /** @param {() => number} clock  ms; the clock of the page (a clock of their own in the tests) */
  constructor(clock = () => performance.now()) {
    this.on = true;
    this.clock = clock;
    this._names = []; // parts of the frame being drawn, and their times: used again at every frame
    this._times = [];
    this._tickAt = -Infinity;
    this.reset();
  }

  /** Everything measured so far is forgotten: a new measure starts. */
  reset() {
    this.t0 = this.clock();
    this.rest = new Regime();
    this.move = new Regime();
    this.plain = { cpu: stat(), calls: 0, triangles: 0 }; // `render` of the frames that left the shadows as they were
    this.shadow = { cpu: stat(), gpu: stat(), calls: 0, triangles: 0 }; // and of those that drew them again
    this.timers = new Map(); // name -> stat (ms)
    this.ticks = stat(); // ms between two frames the browser offers, drawn or not
    this.tickGaps = new Float32Array(RING);
    this.bench = null; // what a frame costs the graphics processor, when it was asked (HouseEngine.gpuBench)
    this.builds = { all: stat(), last: [] };
    this._build = null;
    this._first = null; // the rebuild whose first frame is awaited
    this._skipGap = false;
    this._k = 0;
  }

  /** The time now (0 when nothing is measured, see NO_PROBE): given back to since(). */
  now() {
    return this.clock();
  }

  // ---------------------------------------------------------------- frames

  /**
   * The browser offers a frame at `now` (the time requestAnimationFrame gives), whether the view draws it or leaves
   * it to keep to its cap. How often it does tells the screen (its shortest wait is one refresh) and whether the
   * device keeps up with it: a browser that cannot draw at every refresh offers a frame every other one, or fewer.
   */
  tick(now) {
    const gap = now - this._tickAt;
    this._tickAt = now;
    if (!(gap > 0 && gap < PAUSE)) return;
    add(this.ticks, gap);
    this.tickGaps[(this.ticks.n - 1) % RING] = gap;
  }

  /** A frame starts, `gap` ms after the previous one, where `wanted` ms were expected (the cap of the card). */
  begin(gap, wanted) {
    this._gap = gap;
    this._wanted = wanted;
    this._k = 0;
    this._f0 = this._f = this.clock();
  }

  /** The time since the start of the frame, or since its previous part, went to this part of the loop. */
  mark(name) {
    const t = this.clock();
    this._names[this._k] = name;
    this._times[this._k++] = t - this._f;
    this._f = t;
  }

  /**
   * The frame is drawn.
   * @param {boolean} moving     the camera moves
   * @param {boolean} shadows    the shadow map was drawn again in this frame
   * @param {number} calls       draw calls of the frame (those of the shadows included)
   * @param {number} triangles   triangles of the frame
   */
  end(moving, shadows = false, calls = 0, triangles = 0) {
    const cpu = this.clock() - this._f0;
    // the first frame after a rebuild sends the new world to the graphics processor: it is counted with the rebuild,
    // and neither it nor the wait it makes for the next frame tells how the view runs
    if (this._first) {
      this._first.first = cpu;
      this._first = null;
      this._skipGap = true;
      return;
    }
    const r = moving ? this.move : this.rest;
    r.frames++;
    add(r.cpu, cpu);
    r.cpus[(r.frames - 1) % RING] = cpu;
    const gap = this._gap;
    if (this._skipGap) this._skipGap = false;
    else if (gap > 0 && gap < PAUSE) {
      add(r.gap, gap);
      r.gaps[(r.gap.n - 1) % RING] = gap;
      if (gap > Math.max(this._wanted * 1.4, 40)) r.late++; // late as pace.js counts them
    }
    let render = 0;
    for (let i = 0; i < this._k; i++) {
      const name = this._names[i];
      let s = r.parts.get(name);
      if (!s) r.parts.set(name, (s = stat()));
      add(s, this._times[i]);
      if (name === 'render') render = this._times[i];
    }
    const kind = shadows ? this.shadow : this.plain;
    add(kind.cpu, render);
    kind.calls = calls;
    kind.triangles = triangles;
  }

  /** The view was held on purpose (a bench): the wait before its next frame tells nothing of how it runs. */
  held() {
    this._skipGap = true;
  }

  /** The graphics processor spent `ms` on a frame (gpu-timer.js): `moving` and `shadows` as end() was told. */
  gpu(ms, moving, shadows) {
    add(shadows ? this.shadow.gpu : (moving ? this.move : this.rest).gpu, ms);
  }

  // ---------------------------------------------------------------- what happens between the frames

  /** `name` took the time since `t0` (from now()): a push of Home Assistant, a click, an update of the card... */
  since(name, t0) {
    this.split(name, t0);
  }

  /**
   * The same, and the time now is given back: the next step of the same event starts there. A step is named after
   * its event, a dot between them ('hass.live' is a step of 'hass'): the report shows the steps under their event.
   */
  split(name, t0) {
    const t = this.clock();
    let s = this.timers.get(name);
    if (!s) this.timers.set(name, (s = stat()));
    add(s, t - t0);
    return t;
  }

  // ---------------------------------------------------------------- rebuilds of the world

  /** A rebuild starts (`kind`: 'load' for a home read, 'commit' after an edit). */
  buildStart(kind) {
    const t = this.clock();
    this._build = { at: t - this.t0, kind, ms: 0, first: null, stages: [] };
    this._b0 = this._b = t;
  }

  /** The time since the start of the rebuild, or since its previous stage, went to this stage. */
  stage(name) {
    if (!this._build) return;
    const t = this.clock();
    this._build.stages.push([name, t - this._b]);
    this._b = t;
  }

  buildEnd() {
    const b = this._build;
    if (!b) return;
    this._build = null;
    b.ms = this.clock() - this._b0;
    add(this.builds.all, b.ms);
    this.builds.last.push(b);
    if (this.builds.last.length > BUILDS) this.builds.last.shift();
    this._first = b;
  }

  // ---------------------------------------------------------------- reading

  /** What was measured since reset(), as plain data (times in ms). */
  snapshot() {
    const elapsed = this.clock() - this.t0;
    const perSec = (n) => (elapsed > 0 ? (n * 1000) / elapsed : 0);
    const regime = (r) => ({
      frames: r.frames,
      fps: r.gap.sum > 0 ? (r.gap.n * 1000) / r.gap.sum : 0,
      gap: { mean: mean(r.gap), p95: percentile(r.gaps, r.gap.n, 0.95), max: r.gap.max, late: r.gap.n ? r.late / r.gap.n : 0 },
      cpu: { mean: mean(r.cpu), p95: percentile(r.cpus, r.frames, 0.95), max: r.cpu.max },
      gpu: r.gpu.n ? { mean: mean(r.gpu), max: r.gpu.max } : null,
      // what each part of the loop costs in a frame, the dearest first
      parts: [...r.parts].map(([name, s]) => ({ name, mean: s.sum / r.frames, max: s.max })).sort((a, b) => b.mean - a.mean),
    });
    const { plain, shadow } = this;
    const both = plain.cpu.n > 0 && shadow.cpu.n > 0;
    return {
      elapsed,
      // (the shortest wait is the refresh of the screen: one in twenty is shorter, a clock that wavers set aside)
      ticks: { n: this.ticks.n, mean: mean(this.ticks), least: percentile(this.tickGaps, this.ticks.n, 0.05) },
      bench: this.bench,
      rest: regime(this.rest),
      move: regime(this.move),
      draw: { calls: plain.calls, triangles: plain.triangles, render: mean(plain.cpu) },
      shadows: {
        redraws: shadow.cpu.n,
        perSec: perSec(shadow.cpu.n),
        render: mean(shadow.cpu),
        renderMax: shadow.cpu.max,
        gpu: shadow.gpu.n ? { mean: mean(shadow.gpu), max: shadow.gpu.max } : null,
        // what the shadows add to a frame (null until a frame of each kind was drawn)
        calls: both ? Math.max(0, shadow.calls - plain.calls) : null,
        triangles: both ? Math.max(0, shadow.triangles - plain.triangles) : null,
      },
      builds: {
        n: this.builds.all.n,
        mean: mean(this.builds.all),
        max: this.builds.all.max,
        last: this.builds.last.map((b) => ({ ...b, stages: b.stages.map((s) => [...s]) })),
      },
      timers: Object.fromEntries(
        [...this.timers].map(([name, s]) => [name, { n: s.n, perSec: perSec(s.n), sum: s.sum, mean: mean(s), max: s.max }]),
      ),
    };
  }
}

/** Nothing is measured (the usual case): the same calls, which do nothing. */
export const NO_PROBE = Object.freeze({
  on: false,
  now: () => 0,
  tick() {},
  begin() {},
  mark() {},
  end() {},
  held() {},
  gpu() {},
  since() {},
  split: () => 0,
  buildStart() {},
  stage() {},
  buildEnd() {},
  reset() {},
  snapshot: () => null,
});

/**
 * What a scene holds, as the renderer sees it (the objects hidden with one of their parents are skipped): how many
 * things are drawn, how many cast a shadow, how many materials and shapes they share, how many lights light them.
 */
export function sceneCensus(root) {
  const c = { objects: 0, drawn: 0, casters: 0, instanced: 0, instances: 0, materials: 0, transparent: 0, geometries: 0 };
  const lights = { all: 0, point: 0, spot: 0, sun: 0, shadows: 0 };
  const materials = new Set();
  const geometries = new Set();
  const stack = [root];
  while (stack.length) {
    const o = stack.pop();
    if (!o.visible || (o.layers && !(o.layers.mask & 1))) continue; // (hidden, or out of the view's layer)
    c.objects++;
    if (o.isLight) {
      lights.all++;
      if (o.isPointLight) lights.point++;
      else if (o.isSpotLight) lights.spot++;
      else if (o.isDirectionalLight) lights.sun++;
      if (o.castShadow) lights.shadows++;
    } else if (o.geometry) {
      c.drawn++;
      if (o.castShadow) c.casters++;
      if (o.isInstancedMesh) {
        c.instanced++;
        c.instances += o.count || 0;
      }
      geometries.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) materials.add(m);
    }
    const kids = o.children || [];
    for (let i = 0; i < kids.length; i++) stack.push(kids[i]);
  }
  c.materials = materials.size;
  c.geometries = geometries.size;
  for (const m of materials) if (m.transparent) c.transparent++;
  return { ...c, lights };
}

// ---------------------------------------------------------------- the report

const ms = (v) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
const big = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)} k` : String(Math.round(n)));
const pct = (v) => `${(v * 100).toFixed(1)} %`;
const secs = (v) => `${(v / 1000).toFixed(1)} s`;
const row = (label, text) => `${label.padEnd(9)} ${text}`;
const SMALL = 0.005; // ms: the parts of the loop below it are summed as "others"
const PEAK = 1; // ms: a part of the loop that never took as much in one frame has no peak worth telling
const PEAKS = 5; // parts told with their peak, at most

function regimeRows(label, r) {
  if (!r.frames) return [row(label, 'no frame')];
  const rows = [
    row(
      label,
      `${r.frames} frames · ${r.fps.toFixed(1)} fps · every ${ms(r.gap.mean)} ms (p95 ${ms(r.gap.p95)} · max ${ms(r.gap.max)} · late ${pct(r.gap.late)})`,
    ),
    row(
      '  cpu',
      `${ms(r.cpu.mean)} ms (p95 ${ms(r.cpu.p95)} · max ${ms(r.cpu.max)})${r.gpu ? ` · gpu ${ms(r.gpu.mean)} ms (max ${ms(r.gpu.max)})` : ''}`,
    ),
  ];
  const shown = r.parts.filter((p) => p.mean >= SMALL);
  const others = r.parts.filter((p) => p.mean < SMALL).reduce((sum, p) => sum + p.mean, 0);
  const parts = shown.map((p) => `${p.name} ${ms(p.mean)}`);
  if (others >= SMALL) parts.push(`others ${ms(others)}`);
  if (parts.length) rows.push(row('  parts', parts.join(' · ')));
  // the longest each part ever took in one frame: what a mean hides, and what makes a frame come late
  const peaks = r.parts.filter((p) => p.max >= PEAK).sort((a, b) => b.max - a.max);
  if (peaks.length)
    rows.push(
      row(
        '  peaks',
        peaks
          .slice(0, PEAKS)
          .map((p) => `${p.name} ${ms(p.max)}`)
          .join(' · '),
      ),
    );
  return rows;
}

/**
 * The events between the frames, one a row, and under each the steps it is made of (named `event.step`), the dearest
 * first: what each costs in one event, so that the steps of an event add up to it.
 */
function eventRows(timers) {
  const rows = [];
  const all = Object.entries(timers);
  for (const [name, t] of all) {
    if (name.includes('.')) continue;
    rows.push(row(rows.length ? '' : 'events', `${name} ${t.perSec.toFixed(1)}/s (${t.n}) · ${ms(t.mean)} ms (max ${ms(t.max)})`));
    const steps = all
      .filter(([step]) => step.startsWith(`${name}.`))
      .map(([step, s]) => ({ name: step.slice(name.length + 1), mean: s.sum / t.n, max: s.max }))
      .sort((a, b) => b.mean - a.mean);
    const shown = steps.filter((s) => s.mean >= SMALL || s.max >= PEAK);
    const others = steps.filter((s) => !shown.includes(s)).reduce((sum, s) => sum + s.mean, 0);
    const told = shown.map((s) => `${s.name} ${ms(s.mean)}${s.max >= PEAK ? ` (max ${ms(s.max)})` : ''}`);
    if (others >= SMALL) told.push(`others ${ms(others)}`);
    if (told.length) rows.push(row('', `  ${told.join(' · ')}`));
  }
  return rows;
}

/**
 * The text shown in the corner of the view and copied into a report.
 * @param {object} p  snapshot() of a probe, with what the engine adds (HouseEngine.perf(): `view`, `gl`, `scene`) and
 *                    the first lines the card gives (`head`: version, browser, options)
 */
export function formatReport(p) {
  const rows = [...(p.head || [])];
  const v = p.view;
  if (v) {
    rows.push(
      row(
        'view',
        `${v.width}×${v.height} px · ×${v.ratio.toFixed(2)} (screen ×${v.screen.toFixed(2)}, at most ×${v.top.toFixed(2)}) · quality ${v.quality}` +
          ` · fps_cap ${v.fpsCap || 'none'}${v.antialias ? ' · antialias' : ''}${v.lite ? ' · simple light' : ''} · shadows ${v.shadowMap}²${v.soft ? ' soft' : ''}`,
      ),
    );
  }
  if (p.gl) rows.push(row('gpu', `${p.gl.name || 'unknown'} · gpu timer ${p.gl.timer ? 'yes' : 'no'}`));
  rows.push(row('measured', secs(p.elapsed)));
  const k = p.ticks;
  if (k && k.n) {
    rows.push(
      row(
        'browser',
        `offers a frame every ${ms(k.mean)} ms` +
          (k.least > 0 ? ` · at its fastest every ${ms(k.least)} ms (${Math.round(1000 / k.least)} Hz)` : ''),
      ),
    );
  }
  rows.push('');
  rows.push(...regimeRows('rest', p.rest), ...regimeRows('move', p.move));
  rows.push(row('drawn', `${p.draw.calls} calls · ${big(p.draw.triangles)} triangles · render ${ms(p.draw.render)} ms`));
  const sh = p.shadows;
  rows.push(
    row(
      'shadows',
      sh.redraws
        ? `${sh.perSec.toFixed(2)} redraw/s (${sh.redraws})` +
            (sh.calls === null ? '' : ` · +${sh.calls} calls · +${big(sh.triangles)} triangles`) +
            ` · render ${ms(sh.render)} ms (max ${ms(sh.renderMax)})${sh.gpu ? ` · gpu ${ms(sh.gpu.mean)} ms (max ${ms(sh.gpu.max)})` : ''}`
        : 'never drawn again',
    ),
  );
  const g = p.bench;
  if (g) {
    // (drawn and waited for, the browser held until the graphics processor is done: told where no timer tells it)
    rows.push(
      row(
        'gpu bench',
        `a frame ${ms(g.full)} ms · with a quarter of its pixels ${ms(g.quarter)}` +
          (g.unshadowed === null || g.unshadowed === undefined ? ' · no sun' : ` · without shadows ${ms(g.unshadowed)}`) +
          `${g.matte === undefined ? '' : ` · in a simple light ${ms(g.matte)}`} · in plain colours ${ms(g.flat)} · both ${ms(g.both)}` +
          ` (${g.width}×${g.height} px, mean of ${g.rounds})`,
      ),
    );
  }
  const s = p.scene;
  if (s) {
    const l = s.lights;
    rows.push(
      row(
        'scene',
        `${s.objects} objects · ${s.drawn} drawn (${s.casters} cast a shadow · ${s.instanced} instanced = ${big(s.instances)} instances)` +
          ` · ${s.materials} materials (${s.transparent} transparent) · ${s.geometries} geometries` +
          ` · ${l.all} lights (${l.point} point · ${l.spot} spot · ${l.sun} sun · ${l.shadows} with shadows)`,
      ),
    );
  }
  if (p.gl) {
    rows.push(
      row(
        'memory',
        `${p.gl.geometries} geometries · ${p.gl.textures} textures · ${p.gl.programs} programs${p.heap ? ` · heap ${Math.round(p.heap / 1048576)} MB` : ''}`,
      ),
    );
  }
  const b = p.builds;
  rows.push(row('rebuilds', b.n ? `${b.n} · mean ${ms(b.mean)} ms · max ${ms(b.max)} ms` : 'none'));
  for (const one of b.last) {
    const stages = [...one.stages].sort((x, y) => y[1] - x[1]).filter((st) => st[1] >= 0.05);
    rows.push(
      `  +${secs(one.at)} ${one.kind} ${ms(one.ms)} ms${one.first === null ? '' : ` + first frame ${ms(one.first)} ms`}` +
        `${stages.length ? `: ${stages.map(([name, t]) => `${name} ${ms(t)}`).join(' · ')}` : ''}`,
    );
  }
  rows.push(...eventRows(p.timers));
  return rows.join('\n');
}
