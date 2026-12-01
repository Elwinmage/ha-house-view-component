import { describe, expect, it } from 'vitest';

import {
  KEEP_DEFAULT,
  KIND_SIZE,
  applianceState,
  guessPrinter,
  maskOf,
  newAppliance,
  normalizeAppliance,
  placed,
  progressOf,
  remainingOf,
  remainingText,
  silhouette,
  standsAt,
} from '../src/appliances.js';

const NOW = Date.parse('2026-11-30T20:00:00Z');
const app = (over = {}) => normalizeAppliance({ id: 'a1', kind: 'printer3d', ...over });

describe('an appliance', () => {
  it('fills in its defaults and keeps its numbers in range', () => {
    expect(newAppliance('a1').kind).toBe('printer3d');
    const odd = normalizeAppliance({ id: 'a', kind: 'toaster', rot: 400, keep: 9999, cameras: ['camera.a', 7], unit: 'weeks' });
    expect(odd.kind).toBe('printer3d');
    expect(odd.rot).toBe(40);
    expect(odd.keep).toBe(240);
    expect(odd.cameras).toEqual(['camera.a']);
    expect(odd.unit).toBe('auto');
    expect(normalizeAppliance(null).keep).toBe(KEEP_DEFAULT);
    expect(placed(app())).toBe(false);
    expect(placed(app({ at: [1, 2] }))).toBe(true);
  });

  it('stands on the floor it was placed on, or higher on a piece of furniture', () => {
    expect(standsAt(app({ base: 2.7 }))).toBe(2.7);
    expect(standsAt(app({ base: 2.7, lift: 0.9 }))).toBeCloseTo(3.6, 6);
    expect(normalizeAppliance({ id: 'a', lift: 99 }).lift).toBe(3);
    expect(normalizeAppliance({ id: 'a', lift: -1 }).lift).toBe(0);
    expect(normalizeAppliance({ id: 'a', lift: 'high' }).lift).toBe(0);
    expect(KIND_SIZE.washer[1]).toBeGreaterThan(0.5);
  });
});

describe('the time a job has left', () => {
  it('reads it however the integration says it', () => {
    expect(remainingOf({ state: '45', attributes: { unit_of_measurement: 'min' } })).toBe(45 * 60000);
    expect(remainingOf({ state: '3600', attributes: { unit_of_measurement: 's' } })).toBe(3600000);
    expect(remainingOf({ state: '2', attributes: { unit_of_measurement: 'h' } })).toBe(7200000);
    expect(remainingOf({ state: '2026-11-30T21:30:00Z', attributes: { device_class: 'timestamp' } }, 'auto', NOW)).toBe(90 * 60000);
    expect(remainingOf({ state: '1:23:45' })).toBe((83 * 60 + 45) * 1000);
    expect(remainingOf({ state: '12:30' })).toBe((12 * 60 + 30) * 1000);
    // no unit at all: a big number is seconds, a small one minutes
    expect(remainingOf({ state: '5400' })).toBe(5400000);
    expect(remainingOf({ state: '42' })).toBe(42 * 60000);
    // what the user says wins over the guess
    expect(remainingOf({ state: '42' }, 's')).toBe(42000);
    expect(remainingOf({ state: 'unavailable' })).toBe(null);
    expect(remainingOf({ state: 'printing' })).toBe(null);
    expect(remainingOf({ state: '-5' })).toBe(null);
    expect(remainingOf(null)).toBe(null);
  });

  it('writes it short', () => {
    expect(remainingText(5025000)).toBe('1 h 23');
    expect(remainingText(720000)).toBe('12 min');
    expect(remainingText(45000)).toBe('45 s');
    expect(remainingText(null)).toBe('');
  });

  it('reads how far along a job is', () => {
    expect(progressOf({ state: '42', attributes: { unit_of_measurement: '%' } })).toBe(0.42);
    expect(progressOf({ state: '0.42' })).toBe(0.42);
    expect(progressOf({ state: '120', attributes: { unit_of_measurement: '%' } })).toBe(1);
    expect(progressOf({ state: 'unknown' })).toBe(null);
    expect(progressOf(null)).toBe(null);
  });
});

describe('what a machine is doing', () => {
  const states = (over) => ({
    'sensor.p_state': { state: 'printing' },
    'sensor.p_progress': { state: '42', attributes: { unit_of_measurement: '%' } },
    'sensor.p_eta': { state: '2026-11-30T21:30:00Z', attributes: { device_class: 'timestamp' } },
    ...over,
  });
  const printer = app({
    state: 'sensor.p_state',
    progress: 'sensor.p_progress',
    remaining: 'sensor.p_eta',
    problem: 'binary_sensor.p_bad',
  });

  it('is at work, with its progress and the time it has left', () => {
    const st = applianceState(printer, states(), NOW);
    expect(st).toMatchObject({ on: true, running: true, done: false, problem: false, progress: 0.42 });
    expect(st.text).toBe('1 h 30');
  });

  it('is off, and says so without a timer', () => {
    const st = applianceState(printer, states({ 'sensor.p_state': { state: 'off' } }), NOW);
    expect(st).toMatchObject({ on: false, running: false });
    expect(st.text).toBe('');
  });

  it('is done when the job is over, or when it says it is', () => {
    const full = applianceState(
      printer,
      states({ 'sensor.p_state': { state: 'standby' }, 'sensor.p_progress': { state: '100', attributes: { unit_of_measurement: '%' } } }),
      NOW,
    );
    expect(full).toMatchObject({ running: false, done: true });
    const said = applianceState(printer, states({ 'sensor.p_state': { state: 'complete' } }), NOW);
    expect(said.done).toBe(true);
  });

  it('is in trouble when its problem entity says so, or when its state is an error', () => {
    const flagged = applianceState(printer, states({ 'binary_sensor.p_bad': { state: 'on' } }), NOW);
    expect(flagged).toMatchObject({ problem: true, running: false });
    const broken = applianceState(printer, states({ 'sensor.p_state': { state: 'klipper_error' } }), NOW);
    expect(broken.problem).toBe(true);
  });

  it('works with a timer alone, for a machine that says nothing else', () => {
    const washer = app({ kind: 'washer', remaining: 'sensor.w_left' });
    const st = applianceState(washer, { 'sensor.w_left': { state: '38', attributes: { unit_of_measurement: 'min' } } }, NOW);
    expect(st).toMatchObject({ running: true, text: '38 min' });
  });
});

describe('the entities of a printer', () => {
  it('finds the others from one of them, whatever the integration', () => {
    const moonraker = [
      'sensor.ender3_current_print_state',
      'sensor.ender3_progress',
      'sensor.ender3_print_eta',
      'camera.ender3_thumbnail',
      'camera.ender3',
    ];
    expect(guessPrinter('sensor.ender3_progress', moonraker)).toEqual({
      state: 'sensor.ender3_current_print_state',
      progress: 'sensor.ender3_progress',
      remaining: 'sensor.ender3_print_eta',
      thumbnail: 'camera.ender3_thumbnail',
      cameras: ['camera.ender3'],
    });
    const bambu = ['sensor.p1s_print_status', 'sensor.p1s_print_progress', 'sensor.p1s_remaining_time', 'image.p1s_cover_image'];
    expect(guessPrinter('sensor.p1s_print_status', bambu)).toEqual({
      state: 'sensor.p1s_print_status',
      progress: 'sensor.p1s_print_progress',
      remaining: 'sensor.p1s_remaining_time',
      thumbnail: 'image.p1s_cover_image',
    });
    const octoprint = ['sensor.octo_current_state', 'sensor.octo_job_percentage', 'sensor.octo_time_remaining'];
    expect(guessPrinter('sensor.octo_job_percentage', octoprint)).toMatchObject({
      state: 'sensor.octo_current_state',
      remaining: 'sensor.octo_time_remaining',
    });
    expect(guessPrinter('sensor.nothing_here', octoprint)).toEqual({});
    expect(guessPrinter('', octoprint)).toEqual({});
  });
});

describe('the piece read from its picture', () => {
  /** A picture of `w` x `h` with a filled rectangle on a background. */
  const picture = (w, h, box, background = [255, 255, 255, 255], fill = [40, 60, 90, 255]) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const inside = x >= box[0] && x < box[2] && y >= box[1] && y < box[3];
        data.set(inside ? fill : background, (y * w + x) * 4);
      }
    return data;
  };

  it('keeps what is not the background of the slicer', () => {
    const mask = maskOf(picture(16, 16, [4, 4, 12, 12]), 16, 16);
    expect(mask[0]).toBe(0);
    expect(mask[6 * 16 + 6]).toBe(1);
    // a picture with an alpha channel: what is opaque is the piece
    const clear = picture(16, 16, [4, 4, 12, 12], [0, 0, 0, 0]);
    expect(maskOf(clear, 16, 16)[6 * 16 + 6]).toBe(1);
    expect(maskOf(clear, 16, 16)[0]).toBe(0);
  });

  it('walks the outline of the shape, centred and the right way up', () => {
    const w = 20;
    const h = 20;
    const mask = maskOf(picture(w, h, [5, 4, 15, 16]), w, h);
    const ring = silhouette(mask, w, h);
    expect(ring.length).toBeGreaterThan(8);
    for (const [x, y] of ring) {
      expect(Math.abs(x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(y)).toBeLessThanOrEqual(0.5);
    }
    // the shape sits above the middle of the picture, so its outline leans upwards
    expect(Math.max(...ring.map(([, y]) => y))).toBeGreaterThan(0);
    expect(silhouette(new Uint8Array(w * h), w, h)).toBe(null);
  });

  it('thins a long outline down to what a view needs', () => {
    const w = 64;
    const h = 64;
    const mask = maskOf(picture(w, h, [2, 2, 62, 62]), w, h);
    expect(silhouette(mask, w, h, 40).length).toBeLessThanOrEqual(41);
  });
});
