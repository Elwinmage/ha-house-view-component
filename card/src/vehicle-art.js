// Miniatures of the silhouettes a vehicle can be given (vehicles.js), for the lists of the editor: the car seen
// from the side, drawn from the same numbers as its model in the view — body, wheel arches, windows, roof or
// folding top, wheels and lamps — in the colour of its paint. Pure: an SVG document as a string, no DOM.
import { VEHICLES, sideProfile } from './vehicles.js';

const GLASS = '#26343f';
const TYRE = '#15171a';
const RIM = '#c3c8cf';
const HUB = '#8a9098';
const FABRIC = '#1c1c1f';
const EDGE = '#0d1116';
/** Room kept around the longest and the tallest of the silhouettes (m): every miniature is drawn at one scale. */
const PAD = 0.14;

const n = (v) => Math.round(v * 1000) / 1000;
const pts = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
const poly = (list, fill, more = '') => `<polygon points="${pts(list)}" fill="${fill}"${more}/>`;
const circle = (x, y, r, fill) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`;

/** The box every miniature is drawn in: wide and tall enough for the largest silhouette of the list. */
export function thumbBox(list = VEHICLES) {
  const w = Math.max(...list.map((m) => m.length), 3) + 2 * PAD;
  const h = Math.max(...list.map((m) => m.height), 1.2) + 2 * PAD;
  return { w, h };
}

/** The lower body as a path: the outline of the silhouette, a wheel arch cut over each axle. */
function bodyPath(p) {
  const [start, nose, ...rest] = p.body;
  const drop = p.radius - p.floor; // how far the hubs stand over the floor
  const half = Math.sqrt(Math.max(p.arch * p.arch - drop * drop, 0));
  let d = `M${n(start[0])} ${n(start[1])}`;
  // (drawn y up: the arch goes over the hub from behind the wheel to before it)
  for (const axle of p.axles)
    d += `L${n(axle - half)} ${n(p.floor)}A${n(p.arch)} ${n(p.arch)} 0 ${drop > 0 ? 1 : 0} 0 ${n(axle + half)} ${n(p.floor)}`;
  d += `L${n(nose[0])} ${n(nose[1])}`;
  for (const [x, y] of rest) d += `L${n(x)} ${n(y)}`;
  return `${d}Z`;
}

/**
 * Miniature of a silhouette seen from the side, its nose to the right, as an SVG document. `color`: its paint
 * (the one of the silhouette when none is given). Every silhouette is drawn at the same scale, standing on the
 * same ground: a city car stays smaller than an estate.
 */
export function vehicleSvg(m, color = '', box = thumbBox()) {
  const p = sideProfile(m);
  const paint = color || m.color;
  const { deck, screen, roofFront, roofRear, front, rear } = p.x;
  const side = p.belt - p.floor;
  const span = screen - deck;
  const rise = p.top - p.belt;
  // a point of the pillar of the windscreen, and of the one behind the doors, at a height over the belt line
  const before = (y, back = 0) => screen + ((roofFront - screen) * (y - p.belt)) / rise - back;
  const behind = (y, fore = 0) => deck + ((roofRear - deck) * (y - p.belt)) / rise + fore;
  const lo = p.belt + 0.02;
  const hi = p.top - 0.07;
  const out = [];
  out.push(`<ellipse cx="0" cy="${n(0.012)}" rx="${n(m.length * 0.49)}" ry="0.04" fill="#000" opacity="0.28"/>`);
  if (m.roof === 'none') {
    // no roof: the windscreen alone, leaning back over the dashboard
    const tip = roofFront + (screen - roofFront) * 0.15;
    out.push(poly([[screen, p.belt], [tip, p.top], [tip - 0.05, p.top], [screen - 0.07, p.belt]], GLASS)); // prettier-ignore
  } else {
    const soft = m.roof === 'soft';
    // the cabin in the paint of the car — a folding top in its fabric — then its windows
    out.push(poly(p.cabin, soft ? m.top || FABRIC : paint, ` stroke="${EDGE}" stroke-width="0.02" stroke-linejoin="round"`));
    const from = soft ? Math.min(0.32, span * 0.3) : 0.1; // a folding top comes down wide behind the doors
    const glass = [
      [behind(lo, from), lo],
      [before(lo, 0.08), lo],
      [before(hi, 0.08), hi],
      [behind(hi, from), hi],
    ];
    if (glass[1][0] - glass[0][0] > 0.2) {
      out.push(poly(glass, GLASS));
      // the pillar between the doors (the windows of a folding top have none)
      const mid = glass[0][0] + (glass[1][0] - glass[0][0]) * 0.46;
      if (!soft) out.push(poly([[mid - 0.035, lo], [mid + 0.035, lo], [mid + 0.035, hi], [mid - 0.035, hi]], paint)); // prettier-ignore
    }
  }
  out.push(`<path d="${bodyPath(p)}" fill="${paint}" stroke="${EDGE}" stroke-width="0.02" stroke-linejoin="round"/>`);
  // the lamps, and the line of the doors
  out.push(poly([[front - 0.045 * m.length, p.floor + 0.6 * side], [front - 0.012 * m.length, p.floor + 0.6 * side], [front - 0.022 * m.length, p.floor + 0.78 * side], [front - 0.05 * m.length, p.floor + 0.78 * side]], '#fff3cf')); // prettier-ignore
  out.push(poly([[rear + 0.004 * m.length, p.floor + 0.66 * side], [rear + 0.035 * m.length, p.floor + 0.66 * side], [rear + 0.04 * m.length, p.floor + 0.86 * side], [rear + 0.008 * m.length, p.floor + 0.86 * side]], '#c62828')); // prettier-ignore
  const door = deck + span * 0.5;
  out.push(
    `<path d="M${n(door)} ${n(p.belt - 0.02)}L${n(door)} ${n(p.floor + 0.2 * side)}" stroke="${EDGE}" stroke-width="0.014" opacity="0.4" fill="none"/>`,
  );
  for (const axle of p.axles) {
    out.push(circle(axle, p.radius, p.radius, TYRE));
    out.push(circle(axle, p.radius, p.radius * 0.62, RIM));
    out.push(circle(axle, p.radius, p.radius * 0.2, HUB));
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-box.w / 2)} 0 ${n(box.w)} ${n(box.h)}">` +
    `<g transform="translate(0 ${n(box.h - PAD / 2)}) scale(1 -1)">${out.join('')}</g>` +
    `</svg>`
  );
}

/** The miniature of a silhouette as an image address (data URL), for an <img>. */
export const vehicleThumb = (m, color = '') => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(vehicleSvg(m, color))}`;
