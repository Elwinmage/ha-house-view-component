import { describe, expect, it } from 'vitest';

import { MotionScale, QUALITY, RestScale, STILL, cameraMoved, capStep, castersSign, qualityOf } from '../src/engine/pace.js';

describe('quality of the picture', () => {
  it('falls back to automatic for an unknown name', () => {
    expect(qualityOf('low')).toBe('low');
    expect(qualityOf('high')).toBe('high');
    expect(qualityOf(undefined)).toBe('auto');
    expect(qualityOf('ultra')).toBe('auto');
    expect(qualityOf('toString')).toBe('auto');
  });

  it('never lightens the high quality, and makes the low one cheaper everywhere', () => {
    expect(QUALITY.high.move).toBeNull();
    expect(QUALITY.auto).toMatchObject({ antialias: true, ratio: QUALITY.high.ratio, shadow: QUALITY.high.shadow, soft: true });
    expect(QUALITY.low.antialias).toBe(false);
    expect(QUALITY.low.ratio).toBeLessThan(QUALITY.auto.ratio);
    expect(QUALITY.low.move).toBeLessThan(QUALITY.auto.move);
    expect(QUALITY.low.shadow).toBeLessThan(QUALITY.auto.shadow);
  });
});

/** Frames of a camera move: `n` frames `dt` ms apart, starting at `t`; returns the ratios and the time reached. */
function move(scale, t, n, dt, wanted = 1000 / 30) {
  const ratios = [];
  for (let i = 0; i < n; i++) {
    t += dt;
    ratios.push(scale.next(t, true, dt, wanted));
  }
  return { ratios, t };
}

describe('resolution while the camera moves', () => {
  it('keeps the full picture when nothing moves', () => {
    const s = new MotionScale(2, 1);
    expect(s.next(1000, false, 33, 33)).toBe(2);
    expect(s.next(1033, false, 33, 33)).toBe(2);
  });

  it('never lowers the high quality', () => {
    const s = new MotionScale(2, null);
    expect(move(s, 0, 40, 200).ratios.every((r) => r === 2)).toBe(true);
  });

  it('draws fewer pixels as soon as the camera moves, and all of them again a moment after it stops', () => {
    const s = new MotionScale(2, 1);
    const { ratios, t } = move(s, 0, 10, 33);
    expect(ratios.every((r) => r === 1)).toBe(true);
    // the camera glides to a stop: the picture stays light for a quarter of a second
    expect(s.next(t + 100, false, 33, 33)).toBe(1);
    expect(s.next(t + 240, false, 33, 33)).toBe(1);
    expect(s.next(t + 260, false, 33, 33)).toBe(2);
  });

  it('never goes above the resolution of the screen', () => {
    const s = new MotionScale(1, 1);
    expect(move(s, 0, 10, 33).ratios.every((r) => r === 1)).toBe(true);
    const low = new MotionScale(1, 0.75);
    expect(move(low, 0, 3, 33).ratios[0]).toBe(0.75);
  });

  it('steps down while the frames come too slowly, down to half the pixels of the screen', () => {
    const s = new MotionScale(1, 1);
    const { ratios } = move(s, 0, 60, 90);
    expect(ratios[0]).toBe(1);
    expect(ratios[10]).toBeLessThan(1);
    expect(ratios.at(-1)).toBe(0.5);
    expect(Math.min(...ratios)).toBe(0.5);
    for (let i = 1; i < ratios.length; i++) expect(ratios[i]).toBeLessThanOrEqual(ratios[i - 1]);
  });

  it('leaves the resolution alone when the frames come as wanted', () => {
    const s = new MotionScale(1, 1);
    expect(move(s, 0, 100, 34).ratios.every((r) => r === 1)).toBe(true);
    // a single slow frame (the browser was busy) is not a slow display
    const one = new MotionScale(1, 1);
    move(one, 0, 10, 33);
    one.next(600, true, 250, 33);
    expect(move(one, 600, 10, 33).ratios.every((r) => r === 1)).toBe(true);
  });

  it('judges a slow frame against the cap of the card', () => {
    // 10 frames per second asked for: 100 ms between two frames is what is wanted
    const s = new MotionScale(1, 1);
    expect(move(s, 0, 40, 100, 100).ratios.every((r) => r === 1)).toBe(true);
    expect(move(new MotionScale(1, 1), 0, 40, 160, 100).ratios.at(-1)).toBeLessThan(1);
  });

  it('remembers what it learnt for the next moves', () => {
    const s = new MotionScale(1, 1);
    let { t } = move(s, 0, 60, 90);
    t += 1000;
    expect(s.next(t, false, 33, 33)).toBe(1); // at rest: the full picture
    expect(move(s, t, 3, 33).ratios[0]).toBe(0.5);
  });

  it('steps down when two frames out of three are slow, not when one out of two is', () => {
    const two = new MotionScale(1, 1);
    let t = 0;
    for (let i = 0; i < 40; i++) two.next((t += 50), true, i % 3 === 2 ? 33 : 60, 33);
    expect(two.ratio).toBeLessThan(1);
    const half = new MotionScale(1, 1);
    t = 0;
    for (let i = 0; i < 80; i++) half.next((t += 42), true, i % 2 ? 33 : 50, 33); // the display misses every other frame
    expect(half.ratio).toBe(1);
  });

  it('tries a higher resolution again after a while, and keeps it when it holds', () => {
    const s = new MotionScale(1, 1);
    let { t } = move(s, 0, 8, 90); // one step down
    expect(s.ratio).toBeCloseTo(0.8);
    s.next((t += 1000), false, 33, 33);
    // too early: the next move stays at the learnt resolution
    ({ t } = move(s, t, 10, 33));
    expect(s.ratio).toBeCloseTo(0.8);
    s.next((t += 12000), false, 33, 33);
    const again = move(s, t, 10, 33);
    expect(again.ratios[0]).toBe(1);
    s.next(again.t + 1000, false, 33, 33);
    expect(s.ratio).toBe(1);
  });

  it('waits longer and longer when the tries fail', () => {
    const s = new MotionScale(1, 1);
    let { t } = move(s, 0, 8, 90);
    const waits = [];
    for (let k = 0; k < 3; k++) {
      s.next((t += s.wait + 1000), false, 33, 33);
      ({ t } = move(s, t, 8, 90)); // the try: slow again, so back down
      expect(s.ratio).toBeCloseTo(0.8);
      waits.push(s.wait);
    }
    expect(waits).toEqual([20000, 40000, 80000]);
  });

  it('does not take a move too short to tell for a success', () => {
    const s = new MotionScale(1, 1);
    let { t } = move(s, 0, 8, 90);
    s.next((t += 12000), false, 33, 33);
    ({ t } = move(s, t, 2, 33)); // two frames at the higher resolution: nothing proven
    s.next((t += 1000), false, 33, 33);
    expect(s.ratio).toBeCloseTo(0.8);
    expect(move(s, t, 2, 33).ratios[0]).toBe(1); // tried again at the next move
  });

  it('follows the screen when the still picture changes', () => {
    const s = new MotionScale(2, 1);
    s.setRest(1.5);
    expect(s.next(0, false, 33, 33)).toBe(1.5);
    const low = new MotionScale(1, 0.75);
    low.setRest(0.6); // the browser is zoomed out: the moving picture is never finer than the still one
    expect(low.next(0, true, 33, 33)).toBe(0.6);
  });
});

/** A stand-in for a three.js object: what castersSign reads. */
function node({ at = [0, 0, 0], cast = false, visible = true, geometry = null, children = [] } = {}) {
  const elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, at[0], at[1], at[2], 1];
  return { visible, castShadow: cast, geometry, matrixWorld: { elements }, children };
}
const shape = (id, version = 0) => ({ id, attributes: { position: { version } } });

describe('what casts a shadow', () => {
  const world = () => {
    const tree = node({ at: [4, 0, 2], cast: true, geometry: shape(1) });
    const gate = node({ at: [9, 0, -3], cast: true, geometry: shape(2) });
    const lawn = node({ at: [0, 0, 0], geometry: shape(3) }); // receives shadows, casts none
    const level = node({ children: [node({ at: [1, 2.5, 1], cast: true, geometry: shape(4) })] });
    return { root: node({ children: [tree, gate, lawn, level] }), tree, gate, lawn, level };
  };

  it('is the same from one frame to the next when nothing changed', () => {
    const w = world();
    expect(castersSign(w.root)).toBe(castersSign(w.root));
    expect(castersSign(world().root)).toBe(castersSign(w.root));
  });

  it('changes when an object that casts a shadow moves, turns or is resized', () => {
    const w = world();
    const before = castersSign(w.root);
    w.gate.matrixWorld.elements[12] += 0.01;
    const moved = castersSign(w.root);
    expect(moved).not.toBe(before);
    // a gate swinging: the rotation changes the matrix, not the position
    const c = Math.cos(0.3);
    const s = Math.sin(0.3);
    Object.assign(w.gate.matrixWorld.elements, { 0: c, 2: -s, 8: s, 10: c });
    const turned = castersSign(w.root);
    expect(turned).not.toBe(moved);
    Object.assign(w.gate.matrixWorld.elements, { 0: c, 2: s, 8: -s, 10: c }); // the same angle the other way
    expect(castersSign(w.root)).not.toBe(turned);
    w.tree.matrixWorld.elements[5] = 1.2; // a tree growing with the season
    expect(castersSign(w.root)).not.toBe(turned);
  });

  it('changes when a level is hidden, an object added or removed, or a shape edited in place', () => {
    const w = world();
    const before = castersSign(w.root);
    w.level.visible = false;
    const hidden = castersSign(w.root);
    expect(hidden).not.toBe(before);
    w.level.visible = true;
    expect(castersSign(w.root)).toBe(before);
    w.root.children.push(node({ at: [0, 0, 0], cast: true, geometry: shape(9) }));
    expect(castersSign(w.root)).not.toBe(before);
    w.root.children.pop();
    w.tree.geometry.attributes.position.version++;
    expect(castersSign(w.root)).not.toBe(before);
    w.tree.geometry = shape(12);
    expect(castersSign(w.root)).not.toBe(before);
  });

  it('ignores what casts no shadow', () => {
    const w = world();
    const before = castersSign(w.root);
    w.lawn.matrixWorld.elements[13] = 3;
    w.root.children.push(node({ at: [5, 5, 5], geometry: shape(20) }));
    // hidden with its parent: the renderer skips it too
    w.root.children.push(node({ visible: false, children: [node({ at: [7, 0, 7], cast: true, geometry: shape(21) })] }));
    expect(castersSign(w.root)).toBe(before);
  });
});

describe('resolution of the still picture', () => {
  /** Frames of `dt` ms for `ms` ms from `t0`, the camera `moving` or not; returns the time reached. */
  const run = (s, t0, ms, dt, moving = false) => {
    let t = t0;
    while (t < t0 + ms) {
      t += dt;
      s.next(t, moving, dt, 1000 / 30);
    }
    return t;
  };

  it('keeps the full picture on a display that keeps up, and measures the frame rate', () => {
    const s = new RestScale(2);
    run(s, 0, 10000, 1000 / 30);
    expect(s.ratio).toBe(2);
    expect(Math.round(s.fps)).toBe(30);
  });

  it('steps down while the display is slow, never below the floor', () => {
    const s = new RestScale(2);
    let t = run(s, 0, 2100, 80);
    expect(s.ratio).toBeCloseTo(1.6);
    t = run(s, t, 30000, 80);
    expect(s.ratio).toBeCloseTo(0.6);
    expect(Math.round(s.fps)).toBe(13);
  });

  it('tries a higher resolution later, and keeps it when it holds', () => {
    const s = new RestScale(2);
    let t = run(s, 0, 2100, 80); // 1.6
    t = run(s, t, 30500, 1000 / 30); // the display copes again: a try after the delay
    expect(s.ratio).toBe(2);
    t = run(s, t, 5000, 1000 / 30);
    expect(s.ratio).toBe(2);
    expect(s.trying).toBe(false);
  });

  it('waits longer after a try that failed', () => {
    const s = new RestScale(1);
    let t = run(s, 0, 2100, 80); // 0.8
    t = run(s, t, 30000, 1000 / 45); // fast enough at 0.8: the try comes
    expect(s.ratio).toBe(1);
    t = run(s, t, 2100, 80); // too slow at 1: back down, next try in 60 s
    expect(s.ratio).toBeCloseTo(0.8);
    expect(s.wait).toBe(60000);
  });

  it('leaves the frames of a move and the pauses of the view out', () => {
    const s = new RestScale(2);
    run(s, 0, 5000, 80, true);
    expect(s.ratio).toBe(2);
    s.next(6000, false, 5000, 33);
    expect(s.ratio).toBe(2);
  });

  it('does nothing when not adapting, and follows a new top', () => {
    const s = new RestScale(1.5, false);
    run(s, 0, 10000, 80);
    expect(s.ratio).toBe(1.5);
    s.setTop(0.75);
    expect(s.ratio).toBe(0.75);
    const a = new RestScale(2);
    run(a, 0, 2100, 80);
    a.setTop(1.8); // lowered (1.6): stays where it was learnt
    expect(a.ratio).toBeCloseTo(1.6);
    a.setTop(1); // capped: at the top now, it follows it
    expect(a.ratio).toBe(1);
    a.setTop(3);
    expect(a.ratio).toBe(3);
  });
});

describe('a camera that stands still', () => {
  const PIXEL = 0.02; // metres of the world a pixel shows
  const SPAN = 800; // pixels from the middle of the view to its corner
  /** A camera turned by `angle` radians about the vertical, as three.js describes it. */
  const cam = (x = 0, y = 0, z = 0, angle = 0, zoom = 1) => ({
    position: { x, y, z },
    quaternion: { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) },
    zoom,
  });
  const seen = (c) => ({ pos: { ...c.position }, quat: { ...c.quaternion }, zoom: c.zoom });
  const moved = (from, to) => cameraMoved(seen(from), to, PIXEL, SPAN);

  it('has not moved when nothing changed', () => {
    expect(moved(cam(3, 12, -7, 0.6, 2), cam(3, 12, -7, 0.6, 2))).toBe(false);
  });

  it('has moved when the picture slid by more than a tenth of a pixel, whatever the way', () => {
    const far = STILL * PIXEL;
    expect(moved(cam(), cam(far * 1.1))).toBe(true);
    expect(moved(cam(), cam(0, -far * 1.1))).toBe(true);
    expect(moved(cam(), cam(0, 0, far * 1.1))).toBe(true);
    expect(moved(cam(), cam(far * 0.7, far * 0.7, far * 0.7))).toBe(true); // (1.2 times as far, askew)
    expect(moved(cam(), cam(far * 0.9))).toBe(false);
    expect(moved(cam(), cam(far * 0.5, far * 0.5, far * 0.5))).toBe(false);
  });

  it('has moved when a zoom pushed the corner of the view by more than a tenth of a pixel', () => {
    const step = STILL / SPAN; // (share of the zoom that moves the corner by a tenth of a pixel)
    expect(moved(cam(0, 0, 0, 0, 2), cam(0, 0, 0, 0, 2 * (1 + step * 1.1)))).toBe(true);
    expect(moved(cam(0, 0, 0, 0, 2), cam(0, 0, 0, 0, 2 * (1 - step * 1.1)))).toBe(true);
    expect(moved(cam(0, 0, 0, 0, 2), cam(0, 0, 0, 0, 2 * (1 + step * 0.9)))).toBe(false);
  });

  it('has moved when a turn pushed the corner of the view by more than a tenth of a pixel', () => {
    const turn = STILL / SPAN;
    expect(moved(cam(0, 0, 0, 0.6), cam(0, 0, 0, 0.6 + turn * 1.1))).toBe(true);
    expect(moved(cam(0, 0, 0, 0.6), cam(0, 0, 0, 0.6 - turn * 1.1))).toBe(true);
    expect(moved(cam(0, 0, 0, 0.6), cam(0, 0, 0, 0.6 + turn * 0.9))).toBe(false);
  });

  it('takes a quaternion and its opposite for the same orientation', () => {
    const a = cam(0, 0, 0, 0.6);
    const b = cam(0, 0, 0, 0.6);
    for (const k of ['x', 'y', 'z', 'w']) b.quaternion[k] = -b.quaternion[k];
    expect(moved(a, b)).toBe(false);
  });

  it('has moved at the first frame, when it was never seen', () => {
    expect(cameraMoved({ pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 }, zoom: 0 }, cam(), PIXEL, SPAN)).toBe(true);
  });

  it('sees in the end a glide too slow to be seen frame by frame', () => {
    // the controls let the camera creep by a hundredth of a pixel a frame: no frame alone counts, their sum does
    const from = seen(cam());
    let frames = 0;
    for (let x = 0; !cameraMoved(from, cam(x), PIXEL, SPAN); x += 0.01 * PIXEL) frames++;
    expect(frames).toBeGreaterThan(9);
    expect(frames).toBeLessThan(13);
  });
});

describe('the cap of the frames', () => {
  /** The frames drawn in `seconds` when the browser offers one every `offer` ms, with a cap of `fps`. */
  const drawn = (offer, fps, seconds = 10) => {
    let next = 0;
    let n = 0;
    for (let now = offer; now <= seconds * 1000; now += offer) {
      const due = capStep(now, next, fps ? 1000 / fps : 0);
      if (due === null) continue;
      next = due;
      n++;
    }
    return n / seconds;
  };

  it('draws as many frames a second as the cap allows, whatever the pace of the browser', () => {
    expect(drawn(1000 / 60, 30)).toBeCloseTo(30, 0);
    expect(drawn(1000 / 75, 30)).toBeCloseTo(30, 0); // (waiting 33.3 ms in full: 25)
    expect(drawn(29, 30)).toBeCloseTo(30, 0); // (a display that cannot keep up: 17)
    expect(drawn(1000 / 144, 30)).toBeCloseTo(30, 0);
    expect(drawn(1000 / 60, 20)).toBeCloseTo(20, 0);
  });

  it('draws every frame offered when they come slower than the cap, or with no cap', () => {
    expect(drawn(50, 30)).toBeCloseTo(20, 0);
    expect(drawn(300, 30)).toBeCloseTo(3.33, 1);
    expect(drawn(1000 / 60, 0)).toBeCloseTo(60, 0);
    expect(capStep(5, 1000, 0)).toBe(0);
  });

  it('takes a frame a millisecond early as in time, and starts again from now after a wait (no burst)', () => {
    expect(capStep(99.2, 100, 33.3)).toBeCloseTo(133.3);
    expect(capStep(98.5, 100, 33.3)).toBeNull();
    const next = capStep(5000, 100, 1000 / 30);
    expect(next).toBeCloseTo(5033.3, 1);
    expect(capStep(5016, next, 1000 / 30)).toBeNull();
  });
});
