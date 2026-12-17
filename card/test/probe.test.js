import { describe, expect, it } from 'vitest';

import { NO_PROBE, Probe, formatReport, sceneCensus } from '../src/engine/probe.js';

/** A probe with a clock of its own: `tick(ms)` moves it forward. */
function probe() {
  let t = 0;
  const p = new Probe(() => t);
  return {
    p,
    tick: (ms) => (t += ms),
    /** One frame `gap` ms after the previous one: `parts` is { name: ms } in the order of the loop. */
    frame(gap, parts, { moving = false, shadows = false, calls = 0, triangles = 0, wanted = 1000 / 30 } = {}) {
      p.begin(gap, wanted);
      for (const [name, ms] of Object.entries(parts)) {
        t += ms;
        p.mark(name);
      }
      p.end(moving, shadows, calls, triangles);
    },
  };
}

describe('the cost of the frames', () => {
  it('goes to the parts of the loop, the dearest first', () => {
    const { p, frame } = probe();
    for (let i = 0; i < 10; i++) frame(33, { env: 0.5, pools: 0.25, render: 3 });
    const s = p.snapshot().rest;
    expect(s.frames).toBe(10);
    expect(s.cpu.mean).toBeCloseTo(3.75);
    expect(s.parts.map((x) => x.name)).toEqual(['render', 'env', 'pools']);
    expect(s.parts[0].mean).toBeCloseTo(3);
    expect(s.parts[2].mean).toBeCloseTo(0.25);
  });

  it('is told apart at rest and while the camera moves', () => {
    const { p, frame } = probe();
    for (let i = 0; i < 4; i++) frame(33, { render: 2 });
    for (let i = 0; i < 6; i++) frame(33, { render: 5 }, { moving: true });
    const s = p.snapshot();
    expect(s.rest.frames).toBe(4);
    expect(s.move.frames).toBe(6);
    expect(s.rest.cpu.mean).toBeCloseTo(2);
    expect(s.move.cpu.mean).toBeCloseTo(5);
  });

  it('gives a part that only runs now and then its cost over every frame', () => {
    const { p, frame } = probe();
    frame(33, { render: 2, sea: 4 });
    for (let i = 0; i < 3; i++) frame(33, { render: 2 });
    const sea = p.snapshot().rest.parts.find((x) => x.name === 'sea');
    expect(sea.mean).toBeCloseTo(1);
    expect(sea.max).toBeCloseTo(4);
  });

  it('measures how regular the frames are: rate, percentile, late ones', () => {
    const { p, frame } = probe();
    for (let i = 0; i < 95; i++) frame(33, { render: 1 });
    for (let i = 0; i < 5; i++) frame(100, { render: 1 });
    const s = p.snapshot().rest;
    expect(s.gap.max).toBe(100);
    expect(s.gap.p95).toBe(100);
    expect(s.gap.late).toBeCloseTo(0.05);
    expect(s.fps).toBeCloseTo((100 * 1000) / (95 * 33 + 5 * 100));
    expect(p.snapshot().move.fps).toBe(0);
  });

  it('counts a frame late as the resolution watch does: not under 40 ms, whatever the cap', () => {
    const { p, frame } = probe();
    frame(34, { render: 1 }, { wanted: 1000 / 60 }); // twice the wanted time, but 34 ms is not slow
    frame(41, { render: 1 }, { wanted: 1000 / 60 });
    frame(45, { render: 1 }, { wanted: 1000 / 30 }); // under 1.4 times the wanted time
    frame(48, { render: 1 }, { wanted: 1000 / 30 });
    expect(p.snapshot().rest.gap.late).toBeCloseTo(2 / 4);
  });

  it('leaves a pause of the view out of the waits (the frame itself counts)', () => {
    const { p, frame } = probe();
    frame(33, { render: 1 });
    frame(5000, { render: 1 }); // the tab was hidden
    frame(0, { render: 1 }); // the very first frame of a view
    const s = p.snapshot().rest;
    expect(s.frames).toBe(3);
    expect(s.gap.max).toBe(33);
    expect(s.gap.late).toBe(0);
  });

  it('keeps the percentiles of the last frames only', () => {
    const { p, frame } = probe();
    for (let i = 0; i < 100; i++) frame(33, { render: 50 });
    for (let i = 0; i < 600; i++) frame(33, { render: 1 });
    const s = p.snapshot().rest;
    expect(s.cpu.p95).toBe(1);
    expect(s.cpu.max).toBe(50); // (the highest ever is kept)
  });

  it('tells the frames that drew the shadows again from the others', () => {
    const { p, frame, tick } = probe();
    for (let i = 0; i < 9; i++) frame(33, { render: 2 }, { calls: 100, triangles: 5000 });
    frame(33, { render: 10 }, { shadows: true, calls: 160, triangles: 8000 });
    tick(2000);
    const s = p.snapshot();
    expect(s.draw).toMatchObject({ calls: 100, triangles: 5000 });
    expect(s.draw.render).toBeCloseTo(2);
    expect(s.shadows).toMatchObject({ redraws: 1, calls: 60, triangles: 3000 });
    expect(s.shadows.render).toBeCloseTo(10);
    expect(s.shadows.perSec).toBeCloseTo(1000 / s.elapsed);
    // the frame is one of its regime all the same
    expect(s.rest.cpu.max).toBeCloseTo(10);
  });

  it('does not guess what the shadows add before a frame of each kind was drawn', () => {
    const { p, frame } = probe();
    frame(33, { render: 10 }, { shadows: true, calls: 160, triangles: 8000 });
    expect(p.snapshot().shadows.calls).toBeNull();
  });

  it('files the time of the graphics processor with its regime, or with the shadows', () => {
    const { p } = probe();
    p.gpu(4, false, false);
    p.gpu(6, false, false);
    p.gpu(9, true, false);
    p.gpu(20, false, true);
    const s = p.snapshot();
    expect(s.rest.gpu).toEqual({ mean: 5, max: 6 });
    expect(s.move.gpu).toEqual({ mean: 9, max: 9 });
    expect(s.shadows.gpu).toEqual({ mean: 20, max: 20 });
  });

  it('leaves out the wait after the view was held on purpose', () => {
    const { p, frame } = probe();
    frame(33, { render: 2 });
    p.held();
    frame(900, { render: 2 }); // (a bench held the page)
    frame(33, { render: 2 });
    const s = p.snapshot().rest;
    expect(s.frames).toBe(3);
    expect(s.gap.max).toBe(33);
    expect(s.gap.late).toBe(0);
  });

  it('starts again from nothing', () => {
    const { p, frame, tick } = probe();
    frame(33, { render: 2 });
    p.since('hass', p.now());
    tick(100);
    p.reset();
    tick(50);
    const s = p.snapshot();
    expect(s.elapsed).toBe(50);
    expect(s.rest.frames).toBe(0);
    expect(s.timers).toEqual({});
  });
});

describe('what happens between the frames', () => {
  it('is timed by name, with its rate', () => {
    const { p, tick } = probe();
    for (const ms of [1, 3]) {
      const t0 = p.now();
      tick(ms);
      p.since('hass', t0);
    }
    tick(1996);
    const { hass } = p.snapshot().timers;
    expect(hass).toMatchObject({ n: 2, sum: 4, mean: 2, max: 3 });
    expect(hass.perSec).toBeCloseTo(1);
  });

  it('is timed step by step, each step starting where the previous one ended', () => {
    const { p, tick } = probe();
    for (const [live, alarms] of [
      [2, 1],
      [4, 0],
    ]) {
      const t0 = p.now();
      tick(live);
      let t = p.split('hass.live', t0);
      expect(t).toBe(p.now());
      tick(alarms);
      t = p.split('hass.alarms', t);
      tick(0.5);
      p.since('hass', t0);
    }
    const { timers } = p.snapshot();
    expect(timers.hass).toMatchObject({ n: 2, sum: 8, max: 4.5 });
    expect(timers['hass.live']).toMatchObject({ n: 2, sum: 6, max: 4 });
    expect(timers['hass.alarms']).toMatchObject({ n: 2, sum: 1, max: 1 });
  });
});

describe('the frames the browser offers', () => {
  it('tell the refresh of the screen, and whether the device keeps up with it', () => {
    const { p } = probe();
    // a 75 Hz screen, and a device that takes two refreshes to draw most of its frames
    let now = 5000;
    p.tick(now); // (the first one: nothing to compare it with)
    for (let i = 0; i < 60; i++) {
      now += (i % 10 === 0 ? 1000 : 2000) / 75;
      p.tick(now);
    }
    const { ticks } = p.snapshot();
    expect(ticks.n).toBe(60);
    expect(ticks.least).toBeCloseTo(13.33, 1);
    expect(ticks.mean).toBeCloseTo(25.33, 1);
    const rows = formatReport(p.snapshot()).split('\n');
    expect(rows).toContain('browser   offers a frame every 25.3 ms · at its fastest every 13.3 ms (75 Hz)');
    expect(rows[rows.indexOf('') - 1]).toMatch(/^browser/); // (the last of the first lines, before the frames)
  });

  it('leave out the time the view was not shown, and start again with a new measure', () => {
    const { p } = probe();
    p.tick(0);
    p.tick(16);
    p.tick(4000); // (the tab was hidden)
    p.tick(4016);
    expect(p.snapshot().ticks).toMatchObject({ n: 2, mean: 16 });
    p.reset();
    expect(p.snapshot().ticks.n).toBe(0);
    expect(formatReport(p.snapshot())).not.toContain('browser');
    p.tick(4033);
    expect(p.snapshot().ticks.n).toBe(1);
  });
});

describe('the cost of a rebuild', () => {
  it('goes to its stages, and takes the first frame drawn after it', () => {
    const { p, frame, tick } = probe();
    tick(500);
    p.buildStart('commit');
    tick(2);
    p.stage('prepare');
    tick(40);
    p.stage('levels');
    tick(8);
    p.stage('trees');
    p.buildEnd();
    frame(90, { render: 30 });
    frame(33, { render: 2 });
    frame(33, { render: 2 });
    const s = p.snapshot();
    expect(s.builds).toMatchObject({ n: 1, mean: 50, max: 50 });
    expect(s.builds.last[0]).toEqual({
      at: 500,
      kind: 'commit',
      ms: 50,
      first: 30,
      stages: [
        ['prepare', 2],
        ['levels', 40],
        ['trees', 8],
      ],
    });
    // neither that frame nor the wait it made for the next one tells how the view runs
    expect(s.rest.frames).toBe(2);
    expect(s.rest.cpu.max).toBe(2);
    expect(s.rest.gap).toMatchObject({ mean: 33, max: 33, late: 0 });
  });

  it('keeps the last ones in detail and counts them all', () => {
    const { p, tick } = probe();
    for (let i = 0; i < 20; i++) {
      p.buildStart('commit');
      tick(i + 1);
      p.buildEnd();
    }
    const { builds } = p.snapshot();
    expect(builds.n).toBe(20);
    expect(builds.max).toBe(20);
    expect(builds.last).toHaveLength(12);
    expect(builds.last.at(-1).ms).toBe(20);
    expect(builds.last[0].first).toBeNull();
  });

  it('forgets a rebuild that never ended when the next one starts', () => {
    const { p, tick } = probe();
    p.buildStart('load');
    tick(10);
    p.stage('prepare'); // (and the builder of the next stage threw)
    p.buildStart('commit');
    tick(5);
    p.buildEnd();
    p.stage('late'); // no rebuild is open: ignored
    p.buildEnd();
    expect(p.snapshot().builds).toMatchObject({ n: 1, last: [{ kind: 'commit', ms: 5, stages: [] }] });
  });
});

describe('measuring nothing', () => {
  it('takes the same calls and gives nothing back', () => {
    NO_PROBE.begin(33, 33);
    NO_PROBE.mark('render');
    NO_PROBE.end(false, false, 1, 1);
    NO_PROBE.gpu(1, false, false);
    NO_PROBE.buildStart('load');
    NO_PROBE.stage('levels');
    NO_PROBE.buildEnd();
    NO_PROBE.since('hass', NO_PROBE.now());
    expect(NO_PROBE.split('hass.live', NO_PROBE.now())).toBe(0);
    NO_PROBE.reset();
    expect(NO_PROBE.on).toBe(false);
    expect(NO_PROBE.now()).toBe(0);
    expect(NO_PROBE.snapshot()).toBeNull();
    // (every call of a probe exists on it)
    const calls = Object.getOwnPropertyNames(Probe.prototype).filter((k) => k !== 'constructor');
    expect(calls.filter((k) => typeof NO_PROBE[k] !== 'function')).toEqual([]);
  });
});

describe('what a scene holds', () => {
  const wood = { transparent: false };
  const glass = { transparent: true };
  const box = {};
  const mesh = (o = {}) => ({ visible: true, geometry: box, material: wood, children: [], ...o });
  const group = (children, o = {}) => ({ visible: true, children, ...o });

  it('counts what is drawn, what casts a shadow and what is shared', () => {
    const scene = group([
      mesh({ castShadow: true }),
      mesh({ castShadow: true, material: [wood, glass] }),
      mesh({ geometry: {}, material: glass }),
      mesh({ isInstancedMesh: true, count: 40, geometry: {}, castShadow: true }),
      group([mesh({ castShadow: true })], { visible: false }), // hidden with its parent: not drawn
      mesh({ visible: false }),
    ]);
    expect(sceneCensus(scene)).toMatchObject({
      objects: 5,
      drawn: 4,
      casters: 3,
      instanced: 1,
      instances: 40,
      materials: 2,
      transparent: 1,
      geometries: 3,
    });
  });

  it('counts the lights by kind', () => {
    const light = (o) => ({ visible: true, isLight: true, children: [], ...o });
    const scene = group([
      light({ isDirectionalLight: true, castShadow: true }),
      light({ isDirectionalLight: true }),
      light({ isPointLight: true }),
      light({ isPointLight: true, visible: false }),
      light({ isSpotLight: true }),
      light({}), // the light of the sky
    ]);
    expect(sceneCensus(scene).lights).toEqual({ all: 5, point: 1, spot: 1, sun: 2, shadows: 1 });
  });
});

describe('the report', () => {
  it('says what was measured, in a text', () => {
    const { p, frame, tick } = probe();
    for (let i = 0; i < 30; i++) frame(33.3, { env: 0.3, pools: 0.001, render: 2.5, dom: 0.9 }, { calls: 412, triangles: 310200 });
    frame(33.3, { render: 9.6 }, { shadows: true, calls: 592, triangles: 405200 });
    for (let i = 0; i < 10; i++) frame(50, { render: 2.5 }, { moving: true, calls: 412, triangles: 310200 });
    p.gpu(6.1, false, false);
    p.buildStart('commit');
    tick(120);
    p.stage('levels');
    tick(0.01);
    p.stage('roof');
    p.buildEnd();
    frame(200, { render: 210 });
    const t0 = p.now();
    tick(0.4);
    p.since('hass', t0);
    const text = formatReport({
      ...p.snapshot(),
      head: ['House View 1.6.0'],
      view: {
        width: 1240,
        height: 620,
        ratio: 1.5,
        screen: 2,
        top: 2,
        quality: 'auto',
        fpsCap: 30,
        antialias: true,
        lite: true,
        shadowMap: 2048,
        soft: true,
      },
      gl: { name: 'ANGLE (Some GPU)', timer: true, geometries: 220, textures: 14, programs: 31 },
      heap: 85 * 1048576,
      scene: sceneCensus({ visible: true, children: [] }),
    });
    const rows = text.split('\n');
    expect(rows[0]).toBe('House View 1.6.0');
    expect(text).toContain(
      '1240×620 px · ×1.50 (screen ×2.00, at most ×2.00) · quality auto · fps_cap 30 · antialias · simple light · shadows 2048² soft',
    );
    expect(text).toContain('ANGLE (Some GPU) · gpu timer yes');
    expect(rows.find((r) => r.startsWith('rest'))).toContain('31 frames · 30.0 fps · every 33.3 ms');
    expect(rows.find((r) => r.startsWith('  cpu'))).toContain('gpu 6.10 ms');
    // the parts too small to be read are summed
    expect(rows.find((r) => r.startsWith('  parts'))).toMatch(/^ {2}parts {3}render \d\.\d\d · dom 0\.87 · env 0\.29$/);
    expect(rows.find((r) => r.startsWith('move'))).toContain('10 frames · 20.0 fps');
    expect(text).toContain('412 calls · 310.2 k triangles · render 2.50 ms');
    expect(rows.find((r) => r.startsWith('shadows'))).toContain('(1) · +180 calls · +95.0 k triangles · render 9.60 ms');
    expect(text).toContain('220 geometries · 14 textures · 31 programs · heap 85 MB');
    expect(text).toContain('rebuilds  1 · mean 120 ms · max 120 ms');
    expect(rows.find((r) => r.includes('commit'))).toMatch(/^ {2}\+\d+\.\d s commit 120 ms \+ first frame 210 ms: levels 120$/);
    expect(rows.find((r) => r.startsWith('events'))).toMatch(/hass \d+\.\d\/s \(1\) · 0\.40 ms \(max 0\.40\)/);
  });

  it('tells the longest a part ever took in a frame, the longest first', () => {
    const { p, frame } = probe();
    for (let i = 0; i < 20; i++) frame(33, { env: 0.3, labels: 0.2, render: 2, zones: 0.1 });
    frame(33, { env: 0.3, labels: 9, render: 14, zones: 0.9 });
    frame(33, { env: 1.5, labels: 0.2, render: 2, zones: 0.1 }, { moving: true });
    const rows = formatReport(p.snapshot()).split('\n');
    const peaks = rows.filter((r) => r.startsWith('  peaks'));
    // (a part that never took a millisecond has no peak to tell: `zones` at rest, all but `render` and `env` in the move)
    expect(peaks).toEqual(['  peaks   render 14.0 · labels 9.00', '  peaks   render 2.00 · env 1.50']);
    expect(rows.indexOf(peaks[0])).toBe(rows.findIndex((r) => r.startsWith('  parts')) + 1);
  });

  it('keeps to the five highest peaks, and tells none where every frame went well', () => {
    const { p, frame } = probe();
    frame(33, { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7 });
    frame(33, { render: 0.9 }, { moving: true });
    const rows = formatReport(p.snapshot()).split('\n');
    expect(rows.filter((r) => r.startsWith('  peaks'))).toEqual(['  peaks   g 7.00 · f 6.00 · e 5.00 · d 4.00 · c 3.00']);
  });

  it('tells each event on a row of its own, its steps under it', () => {
    const { p, tick } = probe();
    for (let i = 0; i < 4; i++) {
      const t0 = p.now();
      tick(i ? 0.5 : 2.5);
      let t = p.split('hass.live', t0);
      tick(0.25);
      t = p.split('hass.alarms', t);
      tick(0.004);
      t = p.split('hass.gates', t);
      tick(0.004);
      t = p.split('hass.pools', t);
      p.since('hass', t0);
      tick(250);
    }
    const t0 = p.now();
    tick(6);
    p.since('update', t0);
    const rows = formatReport(p.snapshot()).split('\n');
    const at = rows.findIndex((r) => r.startsWith('events'));
    expect(rows.slice(at)).toEqual([
      'events    hass 4.0/s (4) · 1.26 ms (max 2.76)',
      // what a step costs in one event (they add up to it), its longest when it is worth telling, the smallest summed
      '            live 1.00 (max 2.50) · alarms 0.25 · others 0.01',
      '          update 1.0/s (1) · 6.00 ms (max 6.00)',
    ]);
  });

  it('tells what a frame costs the graphics processor, once it was measured the blunt way', () => {
    const { p } = probe();
    expect(formatReport(p.snapshot())).not.toContain('gpu bench');
    p.bench = { full: 251.2, quarter: 92, unshadowed: 120, matte: 80.5, flat: 61.04, both: 20.5, width: 1158, height: 507, rounds: 3 };
    let rows = formatReport(p.snapshot()).split('\n');
    expect(rows).toContain(
      'gpu bench a frame 251 ms · with a quarter of its pixels 92.0 · without shadows 120 · in a simple light 80.5 · in plain colours 61.0' +
        ' · both 20.5 (1158×507 px, mean of 3)',
    );
    // (at night the sun casts no shadow: there is none to leave out)
    p.bench = { ...p.bench, unshadowed: null };
    rows = formatReport(p.snapshot()).split('\n');
    expect(rows.find((r) => r.startsWith('gpu bench'))).toContain('92.0 · no sun · in a simple light');
    p.reset();
    expect(p.snapshot().bench).toBeNull();
  });

  it('stays short when nothing happened', () => {
    const { p } = probe();
    const text = formatReport(p.snapshot());
    expect(text).toContain('rest      no frame');
    expect(text).toContain('shadows   never drawn again');
    expect(text).toContain('rebuilds  none');
    expect(text).not.toContain('events');
  });
});
