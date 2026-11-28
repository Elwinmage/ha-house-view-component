// RGB LED strips laid in the house or in the garden: a line drawn in the view, lit by a light entity of Home
// Assistant. The strip itself is a thin ribbon that takes the colour and the brightness of its entity, and it
// lights what is around it through the light sources of the scene (see lighting.js). The pure part — what the
// model holds, where a point is caught, the ribbon along the line, where its lamps stand — is free of three.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { localName } from './catalog-lib.js';

export const LED_KINDS = ['strip', 'spots']; // an unbroken ribbon, or fittings set at even steps along the line
export const LED_BEAMS = ['up', 'down']; // which way a fitting throws its light: up a facade, down on the ground
export const LED_DEFAULT = { kind: 'strip', model: 'spot', beam: 'up', w: 0.03, y: 0, glow: 2, c: '#ffb86b', every: 2, angle: 35 };
export const LED_EVERY = [0.3, 20]; // from a close row of lenses .. to a spot here and there (m)
export const LED_H = [0, 12]; // how tall a fitting stands: a recessed lens .. a lamp post of a car park (m)
export const LED_ANGLE = [5, 90]; // how wide the beam opens: a narrow pencil .. a wide wash (degrees)
const SPOTS_MAX = 60; // a line of fittings never holds more than this

/**
 * The fittings a line can be made of. `h` is how tall one stands, `mast` the share of that height taken by its
 * post, `w` the width of its head, and `beam` which way it throws its light unless the line says otherwise. The
 * catalog of the house adds to them and replaces them by id (setLightCatalog), as it does for the sprinklers.
 */
const BUILTIN_FIXTURES = [
  { id: 'spot', name: 'Spot', h: 0.1, mast: 0, w: 0.1, beam: 'up' },
  { id: 'recessed', name: 'Recessed spot', h: 0.02, mast: 0, w: 0.12, beam: 'up' },
  { id: 'stake', name: 'Spike spot', h: 0.35, mast: 0.75, w: 0.09, beam: 'up' },
  { id: 'bollard', name: 'Bollard', h: 0.7, mast: 0.8, w: 0.12, beam: 'down' },
  { id: 'lamppost', name: 'Lamp post', h: 3, mast: 0.88, w: 0.26, beam: 'down' },
  { id: 'wall', name: 'Wall light', h: 0.14, mast: 0, w: 0.12, beam: 'up' },
];
export const FIXTURES = [...BUILTIN_FIXTURES];

/** The fitting of an id: one of the catalog, else one of the card's own, else the first of them. */
export const fixtureModel = (id) => FIXTURES.find((f) => f.id === id) || FIXTURES[0];

/**
 * The fittings of the house catalog (`lights` section), by id, with the names of `lang`: they replace the ones of
 * the card that carry the same id, the others are added after them.
 */
export function setLightCatalog(items = {}, lang = 'en') {
  const made = Object.entries(items)
    .map(([id, e]) => ({
      id,
      name: localName(e.name, lang, id),
      h: Number.isFinite(+e.h) ? +e.h : 0.1,
      mast: Number.isFinite(+e.mast) ? Math.min(0.95, Math.max(0, +e.mast)) : 0,
      w: Number.isFinite(+e.w) ? +e.w : 0.1,
      beam: LED_BEAMS.includes(e.beam) ? e.beam : 'up',
      brand: typeof e.brand === 'string' ? e.brand : '',
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const byId = new Map(made.map((f) => [f.id, f]));
  FIXTURES.length = 0;
  for (const f of BUILTIN_FIXTURES) FIXTURES.push(byId.get(f.id) || f);
  for (const f of made) if (!BUILTIN_FIXTURES.some((b) => b.id === f.id)) FIXTURES.push(f);
}
export const LED_W = [0.01, 0.2]; // a strip of fairy lights .. a wide profile (m)
export const LED_GLOW = [0, 8]; // how far it lights: nothing (a line of light only) .. a whole room (m)
export const SNAP_REACH = 0.4; // a point drawn this near a wall or a terrace is caught by its edge (m)
const LAMP_EVERY = 2.5; // one light source of the scene per this much strip (m)
const LAMPS_MAX = 4; // never more for one strip: the room keeps room for its own lamps (MAX_LIGHTS in lighting.js)
const HALO = 5; // the glow drawn around the ribbon is this much wider than it
const OFF = '#2a2d33'; // the ribbon switched off: the grey of a cold strip

const r3 = (v) => Math.round(v * 1000) / 1000;
const num = (v, def, [lo, hi]) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : def);

/**
 * Current model: { id, pts (the line, 2 points at least, open), frame, kind ('strip': an unbroken ribbon;
 * 'spots': spots set every `every` metres along the line), y (height over the floor or the ground it is drawn on,
 * m), base (that floor, world height, plan frame only), level, room, w (the width of the ribbon or the diameter
 * of a spot), c (its colour when its entity gives none), entity (a light or a switch), glow (how far it lights,
 * m), name, hidden }.
 */
export function normalizeLed(o) {
  const raw = o || {};
  const pts = (raw.pts || []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]]);
  return {
    id: typeof raw.id === 'string' ? raw.id : '',
    pts,
    frame: raw.frame === 'plan' ? 'plan' : 'grid',
    kind: LED_KINDS.includes(raw.kind) ? raw.kind : LED_DEFAULT.kind,
    model: typeof raw.model === 'string' && raw.model ? raw.model : LED_DEFAULT.model,
    beam: LED_BEAMS.includes(raw.beam) ? raw.beam : fixtureModel(raw.model).beam,
    h: num(raw.h, fixtureModel(raw.model).h, LED_H),
    angle: num(raw.angle, LED_DEFAULT.angle, LED_ANGLE),
    cone: !!raw.cone,
    every: num(raw.every, LED_DEFAULT.every, LED_EVERY),
    y: num(raw.y, LED_DEFAULT.y, [0, 20]),
    base: Number.isFinite(+raw.base) ? +raw.base : null,
    level: typeof raw.level === 'string' ? raw.level : null,
    room: typeof raw.room === 'string' ? raw.room : null,
    w: num(raw.w, LED_DEFAULT.w, LED_W),
    c: typeof raw.c === 'string' && /^#[0-9a-f]{6}$/i.test(raw.c) ? raw.c : LED_DEFAULT.c,
    entity: typeof raw.entity === 'string' ? raw.entity : '',
    glow: num(raw.glow, LED_DEFAULT.glow, LED_GLOW),
    name: typeof raw.name === 'string' ? raw.name : '',
    hidden: !!raw.hidden,
  };
}

/** The length of a line, in metres. */
export function ledLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
}

/**
 * A point of the line caught by what it was drawn along: the top of a wall of the plan, the edge of a terrace.
 * `walls` are segments { a, b, thickness, top }, `edges` closed outlines with the height of their top. Returns
 * { at: [x, z], y } — the point brought onto that edge and the height it stands at — or null, nothing near.
 */
export function snapLed(x, z, { walls = [], edges = [], reach = SNAP_REACH } = {}) {
  let best = null;
  const keep = (px, pz, y) => {
    const d = Math.hypot(x - px, z - pz);
    if (d <= reach && (!best || d < best.d)) best = { d, at: [r3(px), r3(pz)], y: r3(y) };
  };
  const onSeg = (a, b, out, y) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const u = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    const [px, pz] = [a[0] + dx * u, a[1] + dz * u];
    if (!out) return keep(px, pz, y);
    // (the two faces of a wall: a strip runs along one of them, not down the middle of the masonry)
    const n = Math.hypot(dx, dz) || 1;
    for (const s of [1, -1]) keep(px - (dz / n) * out * s, pz + (dx / n) * out * s, y);
  };
  for (const w of walls) onSeg(w.a, w.b, (w.thickness || 0) / 2, w.top);
  for (const e of edges) for (let i = 0; i < e.pts.length; i++) onSeg(e.pts[i], e.pts[(i + 1) % e.pts.length], 0, e.y);
  return best && { at: best.at, y: best.y };
}

/**
 * Where the light sources of a strip stand: one every LAMP_EVERY along it, LAMPS_MAX at most, each lighting
 * `glow` around it. `at(i)` gives the world point of the line at the distance i.
 */
export function ledLamps(line, glow) {
  const total = ledLength(line.map((p) => [p[0], p[2]]));
  // (one even where it lights nothing: the state of the strip is read from its lamps, and a radius of 0 lights
  // nothing in the shader anyway)
  const n = Math.max(1, Math.min(LAMPS_MAX, Math.round(total / (glow > 0 ? LAMP_EVERY : total || 1))));
  const out = [];
  for (let k = 0; k < n; k++) {
    const want = (total * (k + 0.5)) / n;
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const seg = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (run + seg >= want || i === line.length - 1) {
        const u = seg ? Math.min(1, (want - run) / seg) : 0;
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
        break;
      }
      run += seg;
    }
  }
  return out;
}

/**
 * The ribbon along a line: a square profile swept along it, three faces of it seen (the top and the two sides).
 * `line` holds world points [x, y, z]; `w` is the width of the strip.
 */
export function ledRibbon(line, w) {
  const h = w * 0.6;
  const pos = [];
  const side = (i) => {
    const [a, b] = [line[Math.max(1, i)], line[Math.max(1, i) - 1]];
    const dx = a[0] - b[0];
    const dz = a[2] - b[2];
    const n = Math.hypot(dx, dz) || 1;
    return [-dz / n, dx / n];
  };
  const ring = (p, i) => {
    const [nx, nz] = side(i);
    const o = (s) => [p[0] + nx * (w / 2) * s, p[2] + nz * (w / 2) * s];
    const [l, r] = [o(-1), o(1)];
    return [
      [l[0], p[1], l[1]],
      [l[0], p[1] + h, l[1]],
      [r[0], p[1] + h, r[1]],
      [r[0], p[1], r[1]],
    ];
  };
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 1; i < line.length; i++) {
    const u = ring(line[i - 1], i);
    const v = ring(line[i], i);
    for (const [k, l] of [[0, 1], [1, 2], [2, 3]]) quad(u[k], u[l], v[l], v[k]); // prettier-ignore
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Where the spots of a line stand: one every `every` metres, from one end, SPOTS_MAX at most. */
export function ledSpotsAt(line, every) {
  const total = ledLength(line.map((p) => [p[0], p[2]]));
  const n = Math.max(1, Math.min(SPOTS_MAX, Math.floor(total / Math.max(0.05, every)) + 1));
  const out = [];
  for (let k = 0; k < n; k++) out.push(alongLine(line, n > 1 ? (total * k) / (n - 1) : total / 2));
  return out;
}

/** The point of a line at a distance from its start. */
function alongLine(line, want) {
  let run = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const seg = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (run + seg >= want || i === line.length - 1) {
      const u = seg ? Math.min(1, (want - run) / seg) : 0;
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
    run += seg;
  }
  return [...line[0]];
}

/**
 * The fittings of a line, their posts and heads as one geometry and their lenses as another (the lens alone takes
 * the colour of the entity). `fix` is the fitting, `h` how tall it stands and `w` the width of its head; `beam`
 * says whether the lens looks up or down, which is also where its light is thrown.
 */
export function ledFixtureMesh(points, fix, { h = fix.h, w = fix.w, beam = fix.beam } = {}) {
  const r = Math.max(0.01, w) / 2;
  const tall = Math.max(0.01, h);
  const mast = tall * (fix.mast || 0);
  const head = Math.max(0.02, tall - mast);
  const put = (g, p, dy) => {
    g.translate(p[0], p[1] + dy, p[2]);
    return g;
  };
  const body = [];
  for (const p of points) {
    if (mast > 0.01) body.push(put(new THREE.CylinderGeometry(r * 0.22, r * 0.28, mast, 8), p, mast / 2));
    body.push(put(new THREE.CylinderGeometry(beam === 'up' ? r : r * 0.8, beam === 'up' ? r * 0.8 : r, head, 12, 1, true), p, mast + head / 2)); // prettier-ignore
  }
  // the lens: a disc closing the head, at the top of it when the light goes up, under it when it goes down
  const lens = points.map((p) =>
    put(new THREE.CylinderGeometry(r * 0.8, r * 0.8, head * 0.18, 12), p, beam === 'up' ? mast + head : mast + head * 0.1),
  );
  return { body: mergeGeometries(body), lens: mergeGeometries(lens), at: points.map((p) => [p[0], p[1] + (beam === 'up' ? tall : mast), p[2]]) }; // prettier-ignore
}

/**
 * The beams of the fittings of a line: a cone from each lens, as long as the light reaches, open by `angle`. It
 * is drawn to be added to what is behind it, and fades out along its length — white at the lens, black at its
 * end, which adds nothing. Null when nothing would be seen.
 */
export function ledConeMesh(points, { beam = 'up', angle = LED_DEFAULT.angle, reach = 2, w = 0.1 } = {}) {
  const len = Math.max(0.1, reach);
  const far = Math.max(0.05, len * Math.tan((Math.min(89, angle) * Math.PI) / 180));
  const near = Math.max(0.02, w / 2);
  const up = beam === 'up';
  const made = points.map((p) => {
    const g = new THREE.CylinderGeometry(up ? far : near, up ? near : far, len, 16, 1, true);
    // (white where it leaves the lens, black where it dies out: added to the view, black is nothing at all)
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const lit = (up ? -pos.getY(i) : pos.getY(i)) / len + 0.5;
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.max(0, lit) ** 1.5;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.translate(p[0], p[1] + (up ? len / 2 : -len / 2), p[2]);
    return g;
  });
  return made.length ? mergeGeometries(made) : null;
}

/**
 * The strips of the view: { group, strips: [{ led, material, halo, mesh, around }], lamps: [{ led, pos }] }. `anchor(raw)` maps
 * the points of a strip to the plan frame, `heightAt(x, z)` gives what it is drawn on (the ground, a terrace), and
 * a strip of the plan stands on its own level instead. The colours are set afterwards, from the entities.
 */
export function buildLeds(leds, anchor, heightAt, { levelY = () => 0 } = {}) {
  const group = new THREE.Group();
  group.name = 'leds';
  const strips = [];
  const lamps = [];
  for (const raw of leds || []) {
    const led = normalizeLed(raw);
    if (led.hidden || led.pts.length < 2) continue;
    const toPlan = anchor(raw);
    const flat = led.frame === 'plan';
    const line = led.pts.map(([x, z]) => {
      const [px, pz] = toPlan(x, z);
      const floor = flat ? (led.base ?? levelY(led.level)) : heightAt(px, pz);
      return [px, floor + led.y, pz];
    });
    const fix = led.kind === 'spots' ? fixtureModel(led.model) : null;
    const spots = fix ? ledSpotsAt(line, led.every) : null;
    const made = fix ? ledFixtureMesh(spots, fix, { h: led.h, w: led.w, beam: led.beam }) : null;
    const wide = fix ? ledFixtureMesh(spots, fix, { h: led.h, w: led.w * HALO, beam: led.beam }) : null;
    const material = new THREE.MeshBasicMaterial({ color: OFF, toneMapped: false });
    // the glow: added to what is behind it, it fades away when the strip is off
    const halo = new THREE.MeshBasicMaterial({ color: OFF, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); // prettier-ignore
    const mesh = new THREE.Mesh(made ? made.lens : ledRibbon(line, led.w), material);
    const around = new THREE.Mesh(wide ? wide.lens : ledRibbon(line, led.w * HALO), halo);
    mesh.name = `led:${led.id}`;
    mesh.renderOrder = 2;
    around.name = `led-glow:${led.id}`;
    around.renderOrder = 3;
    group.add(mesh);
    group.add(around);
    // (the posts and the heads of the fittings are not lit: they keep the dark grey of a fitting)
    let body = null;
    if (made) {
      body = new THREE.Mesh(made.body, new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: 0.6 }));
      body.name = `led-body:${led.id}`;
      group.add(body);
    }
    // what the light draws in the air: shown while the strip is tested in the editor, and kept on when asked for
    let cone = null;
    let beam = null;
    if (made && led.glow > 0) {
      const g = ledConeMesh(made.at, { beam: led.beam, angle: led.angle, reach: led.glow, w: led.w });
      beam = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); // prettier-ignore
      cone = new THREE.Mesh(g, beam);
      cone.name = `led-beam:${led.id}`;
      cone.renderOrder = 1;
      cone.visible = false;
      group.add(cone);
    }
    strips.push({ led, material, halo, mesh, around, body, cone, beam });
    // the light each throws: over the lens of a fitting that looks up, under it when it looks down
    const thrown = made ? made.at.map((p) => [p[0], p[1] + (led.beam === 'up' ? 0.1 : -0.1), p[2]]) : ledLamps(line, led.glow);
    const step = Math.max(1, Math.ceil(thrown.length / 4));
    for (let k = 0; k < thrown.length; k += step) lamps.push({ led, pos: thrown[k] });
  }
  return { group, strips, lamps };
}

/** The colour a strip shows: its entity's when it is on, the grey of a cold strip when it is off. */
export function ledColour(strip, light) {
  const on = !!(light && light.on);
  const c = new THREE.Color(on ? light.color || strip.led.c : OFF);
  const bright = on ? 0.35 + 0.65 * (light.brightness ?? 1) : 1;
  return { colour: c.multiplyScalar(bright), glow: on ? 0.1 + 0.25 * (light.brightness ?? 1) : 0 };
}
