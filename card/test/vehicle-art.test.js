// The miniatures of the silhouettes of the vehicles, as the editor lists them.
import { beforeEach, describe, expect, it } from 'vitest';

import { thumbBox, vehicleSvg, vehicleThumb } from '../src/vehicle-art.js';
import { VEHICLES, setVehicleCatalog, sideProfile, vehicleModel } from '../src/vehicles.js';

beforeEach(() => setVehicleCatalog({}));

const numbers = (svg) => [...svg.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => +m[0]);
const count = (svg, tag) => (svg.match(new RegExp(`<${tag}\\b`, 'g')) || []).length;

describe('the miniature of a silhouette', () => {
  it('is an SVG document for every silhouette, with nothing left unworked in it', () => {
    for (const m of VEHICLES) {
      const svg = vehicleSvg(m);
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(numbers(svg).every(Number.isFinite)).toBe(true);
      // two wheels of three rings each, a body with its two arches
      expect(count(svg, 'circle')).toBe(6);
      expect(count(svg, 'path')).toBe(2);
      expect((svg.match(/A[\d.]+ [\d.]+ 0 1 0 /g) || []).length).toBe(2);
    }
  });

  it('draws every silhouette at one scale, standing on the same ground', () => {
    const box = thumbBox();
    const longest = Math.max(...VEHICLES.map((m) => m.length));
    const tallest = Math.max(...VEHICLES.map((m) => m.height));
    expect(box.w).toBeGreaterThan(longest);
    expect(box.h).toBeGreaterThan(tallest);
    const views = new Set(VEHICLES.map((m) => vehicleSvg(m).match(/viewBox="([^"]+)"/)[1]));
    expect(views.size).toBe(1);
    // a longer list makes the box of all of them larger
    expect(thumbBox([...VEHICLES, { length: 7, height: 2.6 }]).w).toBeGreaterThan(box.w);
    expect(thumbBox([]).w).toBeGreaterThan(3);
  });

  it('takes the paint of the car, else the colour of the silhouette', () => {
    const suv = vehicleModel('suv');
    expect(vehicleSvg(suv, '#123456')).toContain('fill="#123456"');
    expect(vehicleSvg(suv, '#123456')).not.toContain(`fill="${suv.color}"`);
    expect(vehicleSvg(suv)).toContain(`fill="${suv.color}"`);
    expect(vehicleSvg(suv, '')).toContain(`fill="${suv.color}"`);
  });

  it('shows what roof the car has', () => {
    const hard = vehicleSvg(vehicleModel('suv'), '#123456');
    const soft = vehicleSvg(vehicleModel('convertible'), '#123456');
    // a hard roof is painted like the body, with a pillar between its doors; a folding top keeps its fabric
    expect((hard.match(/fill="#123456"/g) || []).length).toBe(3);
    expect((soft.match(/fill="#123456"/g) || []).length).toBe(1);
    expect(soft).toContain(`fill="${vehicleModel('convertible').top}"`);
    setVehicleCatalog({
      buggy: { name: { en: 'Buggy' }, length: 3.4, width: 1.6, height: 1.3, wheelbase: 2.2, wheel: 0.66, hood: 0.3, windscreen: 0.12, rear_window: 0, deck: 0.2, belt: 0.6, roof: 'none' }, // prettier-ignore
      tiny: { name: { en: 'Tiny' }, length: 2.2, width: 1.3, height: 1.4, wheelbase: 1.5, wheel: 0.5, hood: 0.45, windscreen: 0.07, rear_window: 0.02, deck: 0.4, belt: 0.6 }, // prettier-ignore
    });
    // no roof: a windscreen and nothing else over the belt line
    const open = vehicleSvg(vehicleModel('buggy'), '#123456');
    expect((open.match(/fill="#123456"/g) || []).length).toBe(1);
    expect(count(open, 'polygon')).toBe(3);
    // a cabin too short for a window is left blind
    expect(vehicleModel('tiny').id).toBe('tiny');
    expect(count(vehicleSvg(vehicleModel('tiny')), 'polygon')).toBe(3);
  });

  it('cuts the arches over the hubs, as the model of the view does', () => {
    const m = vehicleModel('sedan');
    const p = sideProfile(m);
    const svg = vehicleSvg(m);
    for (const axle of p.axles) expect(svg).toContain(`cx="${Math.round(axle * 1000) / 1000}" cy="${Math.round(p.radius * 1000) / 1000}"`);
    expect(svg).toContain(`A${Math.round(p.arch * 1000) / 1000} `);
    // a floor as high as the hubs: the arch is no more than half a circle
    expect(vehicleSvg({ ...m, clearance: m.wheel / 2 })).toMatch(/ 0 0 0 /);
  });

  it('comes as an address an <img> can show', () => {
    const url = vehicleThumb(vehicleModel('coupe'), '#aa0000');
    expect(url.startsWith('data:image/svg+xml;charset=utf-8,%3Csvg')).toBe(true);
    expect(decodeURIComponent(url.split(',')[1])).toBe(vehicleSvg(vehicleModel('coupe'), '#aa0000'));
    expect(vehicleThumb(vehicleModel('coupe'))).toContain(encodeURIComponent(vehicleModel('coupe').color));
  });
});
