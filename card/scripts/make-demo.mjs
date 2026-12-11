// Generates the demo home of the integration: a fictitious house (demo-maison.sh3d, Sweet Home 3D >= 5.3), a terrain
// in three plateaus with trees (demo-terrain.json) and the edits that show the features (demo-edits.json).
// The house is built into the slope: its garden level is half buried on the north side, where the upper floor opens
// at the ground; the living room has a canted corner and the garage a slanted wall; its roof (hips and valleys) is
// read from the surface model of the terrain, as a LiDAR survey gives it; a pool house drawn aside in the plan is put
// back by the edits on the lower plateau, under a roof of its own.
// Nothing comes from a real place: run `npm run demo` to write them into custom_components/house_view/demo/.
import { writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { DEMO_ENTITIES } from '../src/demo-data.js';

const OUT = new URL('../../custom_components/house_view/demo/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- house (metres; x east, z south)

const EXT = 0.25; // exterior wall thickness
const INT = 0.1; // interior wall thickness
const H0 = 2.6; // height of a level
const SLAB = 0.12;

// the canted corner of the living room (and of the bedroom above it): a wall from (0, CANT) to (10 - CANT, 10)
const CANT = 7.5;
// the garage: its east wall leans out towards the garden
const GARAGE = [
  [14, 4],
  [21, 4],
  [22, 10],
  [14, 10],
];
// the pool house, drawn aside in the plan (as an annex often is) and put back on the lower plateau by the edits
const POOL_HOUSE = { at: [40, -10], w: 4.5, d: 3.5, to: [-6, 29.5], dy: -2.5 };

// rooms: [name, x0, z0, x1, z1] (a rectangle) or [name, [[x, z], ...]] (an outline)
const rooms = {
  level0: [
    ['Bureau', 0, 0, 4, 4],
    ['Escalier', 4, 0, 8, 4],
    ['Entrée', 8, 0, 11, 5],
    ['WC', 11, 0, 14, 2.5],
    ['Buanderie', 11, 2.5, 14, 5],
    [
      'Séjour',
      [
        [0, 4],
        [8, 4],
        [8, 10],
        [10 - CANT, 10],
        [0, CANT],
      ],
    ],
    ['Cuisine', 8, 5, 14, 10],
    ['Garage', GARAGE],
  ],
  level1: [
    ['Chambre 3', 0, 0, 4, 5],
    ['Couloir', 4, 0, 10, 5],
    ['Salle de bain', 10, 0, 14, 4],
    [
      'Chambre 1',
      [
        [0, 5],
        [5, 5],
        [5, 10],
        [10 - CANT, 10],
        [0, CANT],
      ],
    ],
    ['Chambre 2', 5, 5, 10, 10],
    ['Chambre parentale', 10, 4, 14, 10],
  ],
  level2: [['Pool house', POOL_HOUSE.at[0], POOL_HOUSE.at[1], POOL_HOUSE.at[0] + POOL_HOUSE.w, POOL_HOUSE.at[1] + POOL_HOUSE.d]],
};
const { at: PH, w: PW, d: PD } = POOL_HOUSE;

// wall centre lines: [x0, z0, x1, z1, exterior]
const walls = {
  level0: [
    [0, 0, 14, 0, 1],
    [14, 0, 14, 10, 1],
    [14, 10, 10 - CANT, 10, 1],
    [10 - CANT, 10, 0, CANT, 1],
    [0, CANT, 0, 0, 1],
    [14, 4, 21, 4, 1],
    [21, 4, 22, 10, 1],
    [22, 10, 14, 10, 1],
    [0, 4, 8, 4, 0],
    [4, 0, 4, 4, 0],
    [8, 0, 8, 10, 0],
    [8, 5, 14, 5, 0],
    [11, 0, 11, 5, 0],
    [11, 2.5, 14, 2.5, 0],
  ],
  level1: [
    [0, 0, 14, 0, 1],
    [14, 0, 14, 10, 1],
    [14, 10, 10 - CANT, 10, 1],
    [10 - CANT, 10, 0, CANT, 1],
    [0, CANT, 0, 0, 1],
    [0, 5, 10, 5, 0],
    [4, 0, 4, 5, 0],
    [5, 5, 5, 10, 0],
    [10, 0, 10, 10, 0],
    [10, 4, 14, 4, 0],
  ],
  level2: [
    [PH[0], PH[1], PH[0] + PW, PH[1], 1],
    [PH[0] + PW, PH[1], PH[0] + PW, PH[1] + PD, 1],
    [PH[0] + PW, PH[1] + PD, PH[0], PH[1] + PD, 1],
    [PH[0], PH[1] + PD, PH[0], PH[1], 1],
  ],
};

// openings: [name, x, z, width, height, elevation, angle (0: wall along x, 90: along z), exterior wall]
// The north side of the garden level is in the ground: no window there, the front door is on the upper floor.
const openings = {
  level0: [
    ['Baie vitrée', 5.2, 10, 2.4, 2.15, 0, 0],
    ['Fenêtre', 0, 5.8, 1.2, 1.3, 0.9, 90],
    ['Fenêtre', (10 - CANT) / 2, (10 + CANT) / 2, 1.4, 1.6, 0.5, 45, 1],
    ['Fenêtre', 11, 10, 1.2, 1.1, 1.0, 0],
    ['Porte de garage', 17.5, 10, 2.4, 2.0, 0, 0],
    ['Porte', 6, 4, 0.9, 2.04, 0, 0],
    ['Porte', 4, 2, 0.8, 2.04, 0, 90],
    ['Porte', 8, 2, 0.9, 2.04, 0, 90],
    ['Porte', 11, 1.25, 0.7, 2.04, 0, 90],
    ['Porte', 11, 3.75, 0.8, 2.04, 0, 90],
    ['Porte', 10, 5, 0.9, 2.04, 0, 0],
    ['Passage', 8, 7.5, 1.4, 2.1, 0, 90],
    ['Porte', 14, 7, 0.9, 2.04, 0, 90],
  ],
  level1: [
    ["Porte d'entrée", 9.0, 0, 1.0, 2.15, 0, 0],
    ['Fenêtre', (10 - CANT) / 2, (10 + CANT) / 2, 1.0, 1.25, 1.0, 45, 1],
    ['Fenêtre', 7.5, 10, 1.2, 1.25, 1.0, 0],
    ['Fenêtre', 12, 10, 1.4, 1.25, 1.0, 0],
    ['Fenêtre', 14, 7, 1.0, 1.25, 1.0, 90],
    ['Fenêtre', 12, 0, 0.8, 0.8, 1.4, 0],
    ['Fenêtre', 2, 0, 1.0, 1.25, 1.0, 0],
    ['Fenêtre', 6.5, 0, 0.8, 1.0, 1.2, 0],
    ['Porte', 2.5, 5, 0.8, 2.04, 0, 0],
    ['Porte', 7.5, 5, 0.8, 2.04, 0, 0],
    ['Porte', 4, 2.5, 0.8, 2.04, 0, 90],
    ['Porte', 10, 6, 0.8, 2.04, 0, 90],
    ['Porte', 10, 2, 0.8, 2.04, 0, 90],
  ],
  level2: [
    ['Porte', PH[0] + PW, PH[1] + PD / 2, 0.9, 2.04, 0, 90, 1],
    ['Fenêtre', PH[0] + PW / 2, PH[1] + PD, 1.2, 1.0, 1.0, 0, 1],
  ],
};

// furniture: [name, x, z, width, depth, height, elevation, angle deg, color]
const furniture = {
  level0: [
    ['Canapé', 3.6, 9.0, 2.2, 0.9, 0.85, 0, 0],
    ['Table basse', 3.6, 7.6, 1.1, 0.6, 0.42, 0, 0],
    ['Meuble TV', 2.4, 4.3, 1.8, 0.45, 0.5, 0, 0],
    ['Télévision', 2.4, 4.12, 1.3, 0.06, 0.75, 0.9, 0],
    ['Table', 6.0, 7.4, 1.8, 0.95, 0.75, 0, 0],
    ['Chaise', 5.5, 6.7, 0.45, 0.5, 0.9, 0, 0],
    ['Chaise', 6.5, 6.7, 0.45, 0.5, 0.9, 0, 0],
    ['Chaise', 5.5, 8.1, 0.45, 0.5, 0.9, 0, 180],
    ['Chaise', 6.5, 8.1, 0.45, 0.5, 0.9, 0, 180],
    ['Îlot', 10.5, 7.2, 1.8, 0.9, 0.9, 0, 0],
    ['Bureau', 2.0, 1.0, 1.4, 0.7, 0.75, 0, 0],
    ['Chaise de bureau', 2.0, 1.7, 0.6, 0.6, 1.0, 0, 180],
    ['Bibliothèque', 0.3, 2.4, 0.35, 1.6, 2.0, 0, 90],
    ['Escalier', 6.0, 2.0, 1.0, 3.2, 2.72, 0, 0],
    ['WC', 12.5, 0.5, 0.4, 0.65, 0.8, 0, 0],
    ['Étagère', 15.0, 4.4, 1.8, 0.45, 1.8, 0, 0],
  ],
  level1: [
    ['Lit', 3.3, 8.2, 1.4, 2.0, 0.55, 0, 0],
    ['Armoire', 0.4, 6.5, 0.6, 1.6, 2.1, 0, 90],
    ['Lit', 7.5, 8.6, 1.4, 2.0, 0.55, 0, 0],
    ['Bureau', 9.2, 6.0, 1.2, 0.6, 0.75, 0, 270],
    ['Lit', 12.0, 7.8, 1.6, 2.0, 0.55, 0, 0],
    ['Commode', 12.0, 4.4, 1.2, 0.5, 0.85, 0, 0],
    ['Lit', 2.0, 1.4, 0.9, 1.9, 0.5, 0, 0],
    ['Baignoire', 12.0, 3.4, 1.7, 0.75, 0.55, 0, 0],
    ['Lavabo', 13.6, 1.0, 0.5, 0.45, 0.85, 0, 270],
  ],
  level2: [['Banc', PH[0] + 1.2, PH[1] + 0.5, 1.6, 0.45, 0.45, 0, 0]],
};

// trees and hedge of the garden (outside every room, on the ground level): the orchard of the north plateau is
// left to the surface model, which sees each crown
const garden = [
  ['Chêne', -14, -6, 6, 6, 11],
  ['Chêne', 30, -14, 6, 6, 10],
  ['Pin', -18, 20, 4, 4, 12],
  ['Olivier', 24, 18, 3, 3, 4],
  ['Haie', 8, 46, 30, 1.2, 1.6],
];
const outdoorObjects = [];

const cm = (v) => Math.round(v * 1000) / 10;
const attrs = (o) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}='${String(v).replace(/&/g, '&amp;').replace(/'/g, '&apos;')}'`)
    .join(' ');
const MODEL = { model: 'box', icon: 'icon', modelMirrored: 'false' };

function homeXml() {
  const lines = [`<?xml version='1.0'?>`, `<home version='7000' name='Maison de démonstration' wallHeight='${cm(H0)}'>`];
  // compass: fictitious latitude 45° N (sun and seasons only), north at the top of the plan
  lines.push(
    `  <compass ${attrs({ x: -300, y: -300, diameter: 150, northDirection: 0, latitude: (45 * Math.PI) / 180, longitude: (2 * Math.PI) / 180, timeZone: 'Europe/Paris' })}/>`,
  );
  lines.push(
    `  <level ${attrs({ id: 'level0', name: 'Rez-de-chaussée', elevation: 0, floorThickness: cm(SLAB), height: cm(H0), elevationIndex: 0 })}/>`,
  );
  lines.push(
    `  <level ${attrs({ id: 'level1', name: 'Étage', elevation: cm(H0 + SLAB), floorThickness: cm(SLAB), height: cm(H0), elevationIndex: 0 })}/>`,
  );
  lines.push(
    `  <level ${attrs({ id: 'level2', name: 'Pool house', elevation: 0, floorThickness: cm(SLAB), height: cm(H0), elevationIndex: 1 })}/>`,
  );
  for (const lv of LEVELS) {
    for (const [name, x, z, w, h, elev, a, ext] of openings[lv]) {
      const thick = ext || Math.abs(x) < 0.01 || Math.abs(z) < 0.01 || Math.abs(x - 14) < 0.01 || Math.abs(z - 10) < 0.01 ? EXT : INT;
      lines.push(
        `  <doorOrWindow ${attrs({ level: lv, catalogId: name, name, x: cm(x), y: cm(z), elevation: cm(elev), width: cm(w), depth: cm(thick), height: cm(h), angle: (a * Math.PI) / 180, ...MODEL, wallThickness: 1, wallDistance: 0, doorOrWindowBoundToWall: 'true' })}/>`,
      );
    }
    for (const [name, x, z, w, d, h, elev, a] of furniture[lv]) {
      lines.push(
        `  <pieceOfFurniture ${attrs({ level: lv, catalogId: name, name, x: cm(x), y: cm(z), elevation: cm(elev), width: cm(w), depth: cm(d), height: cm(h), angle: (a * Math.PI) / 180, ...MODEL })}/>`,
      );
    }
    // a ceiling light in the middle of every room
    for (const room of rooms[lv]) {
      const pts = roomPoints(room);
      const cx = pts.reduce((t, p) => t + p[0], 0) / pts.length;
      const cz = pts.reduce((t, p) => t + p[1], 0) / pts.length;
      lines.push(
        `  <light ${attrs({ level: lv, catalogId: 'plafonnier', name: `Plafonnier ${room[0]}`, x: cm(cx), y: cm(cz), elevation: cm(H0 - 0.25), width: 40, depth: 40, height: 20, power: 0.5, ...MODEL })}><lightSource x='0.5' y='0.5' z='0.5' color='#FFFFE0B8' diameter='0.1'/></light>`,
      );
    }
  }
  for (const [name, x, z, w, d, h] of garden) {
    lines.push(
      `  <pieceOfFurniture ${attrs({ level: 'level0', catalogId: name, name, x: cm(x), y: cm(z), elevation: 0, width: cm(w), depth: cm(d), height: cm(h), angle: 0, ...MODEL })}/>`,
    );
  }
  for (const [name, x, z, w, d, h, a] of outdoorObjects) {
    lines.push(
      `  <pieceOfFurniture ${attrs({ level: 'level0', catalogId: name, name, x: cm(x), y: cm(z), elevation: 0, width: cm(w), depth: cm(d), height: cm(h), angle: a, ...MODEL })}/>`,
    );
  }
  let wid = 0;
  for (const lv of LEVELS) {
    for (const [x0, z0, x1, z1, ext] of walls[lv]) {
      wid++;
      lines.push(
        `  <wall ${attrs({ id: `w${wid}`, level: lv, xStart: cm(x0), yStart: cm(z0), xEnd: cm(x1), yEnd: cm(z1), height: cm(H0), thickness: cm(ext ? EXT : INT), pattern: 'hatchUp' })}/>`,
      );
    }
  }
  // rooms along the inner faces of their walls: each side moved in by half the wall it stands on
  for (const lv of LEVELS) {
    for (const room of rooms[lv]) {
      const name = room[0];
      const pts = insetRoom(roomPoints(room), walls[lv]);
      lines.push(
        `  <room ${attrs({ level: lv, name, areaVisible: 'false', floorVisible: 'true', ceilingVisible: 'true' })}>${pts.map(([x, z]) => `<point x='${cm(x)}' y='${cm(z)}'/>`).join('')}</room>`,
      );
    }
  }
  lines.push('</home>', '');
  return lines.join('\n');
}

const LEVELS = ['level0', 'level1', 'level2'];

/** The outline of a room, a rectangle or an outline given point by point (turning clockwise on the plan). */
function roomPoints(room) {
  if (Array.isArray(room[1])) return room[1].map((p) => [...p]);
  const [, x0, z0, x1, z1] = room;
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
}

/** Does the side a-b of a room lie on an exterior wall of its level? */
function onExterior(a, b, list) {
  const onSeg = (p, w) => {
    const [x0, z0, x1, z1] = w;
    const L = Math.hypot(x1 - x0, z1 - z0);
    const cross = ((x1 - x0) * (p[1] - z0) - (z1 - z0) * (p[0] - x0)) / L;
    const t = ((p[0] - x0) * (x1 - x0) + (p[1] - z0) * (z1 - z0)) / (L * L);
    return Math.abs(cross) < 0.01 && t > -0.01 && t < 1.01;
  };
  return list.some((w) => w[4] && onSeg(a, w) && onSeg(b, w));
}

/** A room outline moved in by half the thickness of the wall under each side (convex outlines). */
function insetRoom(pts, list) {
  const n = pts.length;
  // centre of the room: the sides move towards it
  const cx = pts.reduce((t, p) => t + p[0], 0) / n;
  const cz = pts.reduce((t, p) => t + p[1], 0) / n;
  const lines = pts.map((a, i) => {
    const b = pts[(i + 1) % n];
    const d = (onExterior(a, b, list) ? EXT : INT) / 2;
    let nx = -(b[1] - a[1]);
    let nz = b[0] - a[0];
    const L = Math.hypot(nx, nz);
    nx /= L;
    nz /= L;
    if ((cx - a[0]) * nx + (cz - a[1]) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    return { p: [a[0] + nx * d, a[1] + nz * d], v: [b[0] - a[0], b[1] - a[1]] };
  });
  return lines.map((l, i) => {
    const m = lines[(i + n - 1) % n];
    // where the previous side meets this one
    const det = m.v[0] * -l.v[1] + m.v[1] * l.v[0];
    const t = ((l.p[0] - m.p[0]) * -l.v[1] + (l.p[1] - m.p[1]) * l.v[0]) / det;
    return [Math.round((m.p[0] + m.v[0] * t) * 1000) / 1000, Math.round((m.p[1] + m.v[1] * t) * 1000) / 1000];
  });
}

// a unit cube (OBJ) and a 1x1 PNG: the pieces need a model and an icon to open in Sweet Home 3D
const CUBE = `v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nv 0 0 1\nv 1 0 1\nv 1 1 1\nv 0 1 1\nf 1 4 3 2\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n`;
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) =>
  c.charCodeAt(0),
);
writeFileSync(new URL('demo-maison.sh3d', OUT), zipSync({ 'Home.xml': strToU8(homeXml()), box: strToU8(CUBE), icon: PNG }));

// ---------------------------------------------------------------- terrain: three plateaus on a slope

const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const ramp = (z, z0, z1, h0, h1) => h0 + (h1 - h0) * smooth((z - z0) / (z1 - z0));
const noise = (x, z) => 0.18 * Math.sin(x * 0.21 + z * 0.07) + 0.12 * Math.sin(z * 0.17 - x * 0.05) + 0.06 * Math.sin(x * 0.53 + z * 0.41);

/** Is (x, z) under the house (main block or garage), `pad` metres around it included? */
function underHouse(x, z, pad = 0) {
  const main = x > -pad && x < 14 + pad && z > -pad && z < 10 + pad && z < x + CANT + pad * 1.42;
  const garage = x > 14 - pad && x < 22 + pad && z > 4 - pad && z < 10 + pad && x < 21 + (z - 4) / 6 + pad;
  return main || garage;
}

/**
 * Ground: upper plateau (orchard, north) 104.5, house plateau 102, lower plateau (pool, pond, south) 99.5. West of
 * the garage the upper plateau comes down to the north wall of the house: its garden level is half in the ground,
 * the upper floor opens at the ground on that side. Under the house, the ground is dug down to its floor.
 */
function ground(x, z) {
  if (underHouse(x, z, 0.3)) return 102;
  // the upper plateau reaching the house, west of the garage (it slopes down to the house plateau along the sides)
  const reach = smooth((18 - x) / 4);
  if (reach > 0 && z > -10 && z < 6) {
    const hill = z < 0 ? 104.5 + noise(x, z) * 0.15 : ramp(z, 0, 6, 104.5, 102);
    return hill * reach + plateaus(x, z) * (1 - reach);
  }
  return plateaus(x, z);
}

function plateaus(x, z) {
  let h;
  if (z < -34) h = ramp(z, -60, -34, 108.5, 104.5) + noise(x, z);
  else if (z < -10) h = 104.5 + noise(x, z) * 0.15;
  else if (z < -6) h = ramp(z, -10, -6, 104.5, 102);
  else if (z < 18) h = 102 + noise(x, z) * 0.05;
  else if (z < 22) h = ramp(z, 18, 22, 102, 99.5);
  else if (z < 45) h = 99.5 + noise(x, z) * 0.12;
  else h = ramp(z, 45, 70, 99.5, 97.5) + noise(x, z);
  // the hillside also leans a little to the west, outside of the property
  if (x < -25 || x > 40) h += (x < -25 ? -25 - x : x - 40) * 0.04;
  return h;
}

const SIZE = 140;
const STEP = 0.5; // as fine as a LiDAR survey: the slopes of the roof can be read from it
const N = SIZE / STEP + 1;
const centre = [7, 5];
const origin = [centre[0] - SIZE / 2, centre[1] - SIZE / 2];
const crowns = [
  // [x, z, radius, height]: trees seen by the surface model (placed on their own by the view)
  ...[-20, -14, -8, 2, 8, 14, 20].map((x, i) => [x, -16 - (i % 2) * 6, 2.2, 5]), // orchard rows
  ...[-22, -10, 2, 14, 26].map((x) => [x, -28, 2.4, 6]),
  [-20, 10, 3.5, 11],
  [-22, 30, 3, 9],
  [34, 28, 3.2, 10],
  [36, 0, 3, 9],
  [-30, -40, 4, 13],
  [44, -36, 4, 12],
  [-40, 52, 3.5, 10],
];
// Roofs seen by the surface model: a hipped roof over the main block (its canted corner gives it one more slope),
// meeting the hipped roof of the garage in valleys. The height over a point is the lowest of the slopes rising from
// each side, the eaves 0.4 m past the walls.
const BASE = 102; // floor of the garden level
const OVER = 0.4;
const PITCH = Math.tan((30 * Math.PI) / 180);
const HIP = 1.2; // the ends and the canted corner, steeper: the long south slope takes the panels
const sideRoof = (pts, tops, eaves) => (x, zz) => {
  let h = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const L = Math.hypot(bx - ax, bz - az);
    // distance into the outline from this side (the outlines turn clockwise on the plan: inside is on the right)
    const d = ((bx - ax) * (zz - az) - (bz - az) * (x - ax)) / L;
    if (tops[i] === null) continue; // a side against a higher wall: no slope rises from it
    if (d < -OVER) return null;
    h = Math.min(h, eaves + tops[i] * d);
  }
  return h;
};
const MAIN_OUTLINE = [
  [0, 0],
  [14, 0],
  [14, 10],
  [10 - CANT, 10],
  [0, CANT],
];
const mainRoof = sideRoof(MAIN_OUTLINE, [PITCH, HIP, PITCH, HIP, HIP], BASE + 2 * H0 + SLAB);
const garageRoof = sideRoof(GARAGE, [PITCH, PITCH, PITCH, null], BASE + H0);
/** Altitude of the roof over (x, z), or null off the roofs. */
function roofAt(x, zz) {
  if (zz < -OVER || zz > 10 + OVER) return null;
  const m = x > -OVER && x < 14 + OVER ? mainRoof(x, zz) : null;
  const g = x > 14 && x < 22 + OVER && zz > 4 - OVER ? garageRoof(x, zz) : null;
  if (m === null && g === null) return null;
  return Math.max(m ?? -Infinity, g ?? -Infinity);
}
const z = [];
const s = [];
for (let j = 0; j < N; j++) {
  for (let i = 0; i < N; i++) {
    const x = origin[0] + i * STEP;
    const zz = origin[1] + j * STEP;
    const g = ground(x, zz);
    let top = g;
    for (const [cx, cz, r, h] of crowns) {
      const d = Math.hypot(x - cx, zz - cz);
      if (d < r) top = Math.max(top, g + h * Math.sqrt(1 - (d / r) ** 2));
    }
    const roof = roofAt(x, zz);
    if (roof !== null) top = Math.max(top, roof);
    z.push(Math.round(g * 100) / 100);
    s.push(Math.round(top * 100) / 100);
  }
}
const rect = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const terrain = {
  version: 1,
  origin,
  step: STEP,
  nx: N,
  nz: N,
  z,
  s,
  center: centre,
  // already drawn in the frame of the plan: no automatic registration after the (simulated) fetch
  registration: { base: 0, rot: 0, dx: 0, dz: 0, showTrees: true, showRoads: true },
  buildings: [
    { poly: MAIN_OUTLINE, h: 8.2 },
    { poly: GARAGE, h: 4.3 },
    { poly: rect(POOL_HOUSE.to[0], POOL_HOUSE.to[1], POOL_HOUSE.to[0] + PW, POOL_HOUSE.to[1] + PD), h: 3.4 },
  ],
  roads: [
    {
      pts: [
        [origin[0], 52],
        [origin[0] + SIZE, 52],
      ],
      w: 6,
    },
  ],
  parcels: [
    { id: 'demo-1', poly: rect(-26, -32, 42, 48) },
    { id: 'demo-2', poly: rect(-60, -32, -26, 48) },
    { id: 'demo-3', poly: rect(42, -32, 76, 48) },
  ],
};
writeFileSync(new URL('demo-terrain.json', OUT), `${JSON.stringify(terrain)}\n`);

// ---------------------------------------------------------------- edits: everything the demo shows

const ids = new Set(DEMO_ENTITIES.map((e) => e[0]));
const ent = (id) => {
  if (!ids.has(id)) throw new Error(`unknown demo entity ${id}`);
  return id;
};
let n = 0;
const uid = (p) => `${p}${++n}`;
const okey = (level, x, zz) => `${level}:${Math.round(x * 10)}:${Math.round(zz * 10)}`;

// Where each field of panels sits and the way its pitch faces: both on the long south slope of the roof read from the
// surface model, side by side, as a system of two arrays on one pitch does (the middle of each field, over the slope).
const SOUTH = [0, Math.cos(Math.atan(PITCH)), Math.sin(Math.atan(PITCH))];
const onRoof = (x, zz) => ({
  p: [x, Math.round((roofAt(x, zz) - BASE + 0.03) * 100) / 100, zz],
  n: SOUTH.map((v) => Math.round(v * 1000) / 1000),
});
const SOLAR_A = onRoof(5.4, 8);
const SOLAR_B = onRoof(10.5, 8);

const edits = {
  version: 1,
  registration: { base: 0, rot: 0, dx: 0, dz: 0, showTrees: true, showRoads: true },
  // the pool house, drawn aside in the plan, put back by the pool on the lower plateau
  levels: { level2: { dx: POOL_HOUSE.to[0] - POOL_HOUSE.at[0], dz: POOL_HOUSE.to[1] - POOL_HOUSE.at[1], dy: POOL_HOUSE.dy } },
  // the roof of the house read from the surface model over this outline (the eaves included); the pool house, too
  // small for the survey, under a roof drawn on its walls
  roofs: [
    {
      id: 'roof1',
      name: 'Maison',
      frame: 'plan',
      pts: [
        [-OVER, -OVER],
        [14 + OVER, -OVER],
        [14 + OVER, 4 - OVER],
        [21 + OVER * 0.9, 4 - OVER],
        [22 + OVER, 10 + OVER],
        [10 - CANT - OVER * 0.41, 10 + OVER],
        [-OVER, CANT + OVER * 0.41],
      ],
      dy: 0,
    },
    {
      id: 'roof2',
      name: 'Pool house',
      frame: 'plan',
      shape: 'gable',
      pts: rect(POOL_HOUSE.to[0] - 0.3, POOL_HOUSE.to[1] - 0.3, POOL_HOUSE.to[0] + PW + 0.3, POOL_HOUSE.to[1] + PD + 0.3),
      dy: 0,
    },
  ],
  views: [],
  outdoor: {},
  terrain: [],
  fences: [
    {
      pts: rect(-26, -32, 42, 47.5),
      closed: true,
      frame: 'plan',
      segs: [
        { s: 'wood', h: 1.5 },
        { s: 'mesh', h: 1.5 },
        { s: 'wall', h: 1.2 },
        { s: 'mesh', h: 1.5 },
      ],
    },
  ],
  entities: [
    {
      id: uid('e'),
      entity: ent('sensor.exterieur_temperature'),
      at: [24, 14],
      base: 0,
      level: null,
      room: null,
      scope: 'general',
      display: 'badge',
      label: 'Dehors',
    },
    {
      id: uid('e'),
      entity: ent('sensor.sejour_temperature'),
      overRoof: true,
      at: [4, 7],
      base: 0,
      level: 'level0',
      room: 'r6',
      scope: 'general',
      display: 'badge',
    },
    {
      id: uid('e'),
      entity: ent('sensor.chambre_parentale_temperature'),
      overRoof: true,
      at: [12, 7],
      base: 2.72,
      level: 'level1',
      room: 'r14',
      scope: 'general',
      display: 'badge',
    },
    {
      id: uid('e'),
      entity: ent('sensor.piscine_temperature'),
      at: [5, 35],
      base: -2.5,
      level: null,
      room: null,
      scope: 'general',
      display: 'badge',
      label: 'Piscine',
    },
    // layers of the rooms: shown only when zoomed on the room (the general ones disappear there)
    {
      id: uid('e'),
      entity: ent('sensor.sejour_humidite'),
      at: [1.2, 5.5],
      base: 0,
      level: 'level0',
      room: 'r6',
      layer: 'r6',
      scope: 'room',
      display: 'badge',
    },
    {
      id: uid('e'),
      entity: ent('sensor.sejour_co2'),
      at: [6.8, 5.2],
      base: 0,
      level: 'level0',
      room: 'r6',
      layer: 'r6',
      scope: 'room',
      display: 'badge',
      mount: 'free',
      y: 1.2,
    },
    {
      id: uid('e'),
      entity: ent('cover.sejour_volet_ouest'),
      at: [0.43, 5.8],
      base: 0,
      level: 'level0',
      room: 'r6',
      layer: 'r6',
      scope: 'room',
      display: 'badge',
      mount: 'wall',
      wall: { p: [0.13, 2.35, 5.8], n: [1, 0] },
      tap: 'toggle',
    },
    {
      id: uid('e'),
      entity: ent('media_player.salon'),
      at: [2.4, 6.2],
      base: 0,
      level: 'level0',
      room: 'r6',
      layer: 'r6',
      scope: 'room',
      display: 'icon',
      tap: 'toggle',
    },
    {
      id: uid('e'),
      entity: ent('sensor.cuisine_temperature'),
      at: [12, 7],
      base: 0,
      level: 'level0',
      room: 'r7',
      layer: 'r7',
      scope: 'room',
      display: 'badge',
    },
    {
      id: uid('e'),
      entity: ent('binary_sensor.cuisine_fumee'),
      at: [10.5, 6],
      base: 0,
      level: 'level0',
      room: 'r7',
      layer: 'r7',
      scope: 'room',
      display: 'icon',
      mount: 'free',
      y: 2.4,
    },
    {
      id: uid('e'),
      entity: ent('binary_sensor.buanderie_fuite'),
      at: [12.5, 3.8],
      base: 0,
      level: 'level0',
      room: 'r5',
      layer: 'r5',
      scope: 'room',
      display: 'icon',
    },
    {
      id: uid('e'),
      entity: ent('sensor.salle_de_bain_humidite'),
      at: [11, 1.5],
      base: 2.72,
      level: 'level1',
      room: 'r11',
      layer: 'r11',
      scope: 'room',
      display: 'badge',
    },
    {
      id: uid('e'),
      entity: ent('sensor.salle_de_bain_temperature'),
      at: [13, 1.5],
      base: 2.72,
      level: 'level1',
      room: 'r11',
      layer: 'r11',
      scope: 'room',
      display: 'badge',
    },
    {
      id: uid('e'),
      entity: ent('light.terrasse'),
      at: [4, 11],
      base: 0,
      level: null,
      room: null,
      scope: 'general',
      display: 'icon',
      kind: 'spot',
      tap: 'toggle',
      lightY: 2.4,
    },
    {
      // the camera of the entrance: it says when someone is there and lights the porch at night
      id: uid('e'),
      kind: 'camera',
      entity: ent('camera.entree'),
      person: ent('binary_sensor.entree_personne'),
      car: '',
      cat: ent('binary_sensor.entree_chat'),
      light: ent('light.entree'),
      lightAuto: true,
      window: 5,
      aim: 180, // it looks out of the house, over the entrance
      tilt: 35,
      at: [9.0, -0.15],
      base: 2.72,
      level: 'level1',
      room: null,
      scope: 'general',
      mount: 'free',
      y: 2.4,
      label: 'Entrée',
    },
  ],
  room_areas: {},
  openings: {
    [okey('level0', 5.2, 10)]: { contact: ent('binary_sensor.sejour_baie'), shutter: ent('cover.sejour_volet_baie') },
    [okey('level0', 0, 5.8)]: { contact: ent('binary_sensor.sejour_fenetre'), shutter: ent('cover.sejour_volet_ouest') },
    [okey('level1', 12, 10)]: { shutter: ent('cover.chambre_parentale_volet_sud') },
    [okey('level1', 14, 7)]: { shutter: ent('cover.chambre_parentale_volet_est') },
    [okey('level1', 9.0, 0)]: { contact: ent('binary_sensor.entree_porte') },
    // windows that open on their contacts: the kitchen, and the canted window of the bedroom above the living room
    [okey('level0', 11, 10)]: { contact: ent('binary_sensor.cuisine_fenetre') },
    [okey('level1', (10 - CANT) / 2, (10 + CANT) / 2)]: { contact: ent('binary_sensor.chambre_1_fenetre') },
    [okey('level0', 17.5, 10)]: { contact: ent('binary_sensor.garage_porte') },
  },
  pools: [
    {
      id: 'pool1',
      name: 'Piscine',
      kind: 'pool',
      shape: 'rect',
      pts: rect(0, 28, 10, 34),
      frame: 'plan',
      color: '#2a9fd6',
      depth: 1.6,
      robot: ent('binary_sensor.robot_piscine'),
      // two projectors in the long wall, and the roller cover on the deck at the west end
      lights: [
        { id: 'lamp1', entity: ent('light.piscine'), color: '#49e0ff', side: 0, t: 0.3, depth: 0.6 },
        { id: 'lamp2', entity: ent('light.piscine'), color: '#49e0ff', side: 0, t: 0.7, depth: 0.6 },
      ],
      cover: { entity: ent('cover.volet_piscine'), side: 3, color: '#dfe4e8', roller: 'deck', invert: false },
    },
    {
      id: 'pond1',
      name: 'Étang',
      kind: 'pond',
      shape: 'free',
      pts: Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const r = 3.2 + 0.9 * Math.sin(3 * a) + 0.4 * Math.cos(5 * a);
        return [Math.round((26 + Math.cos(a) * r * 1.3) * 100) / 100, Math.round((34 + Math.sin(a) * r) * 100) / 100];
      }),
      frame: 'plan',
      // a small island off the middle, for a tree
      islands: [
        {
          shape: 'free',
          frame: 'plan',
          pts: Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            const r = 0.95 + 0.15 * Math.sin(2 * a);
            return [Math.round((26.6 + Math.cos(a) * r * 1.2) * 100) / 100, Math.round((34.3 + Math.sin(a) * r) * 100) / 100];
          }),
        },
      ],
      color: '#3d6b4a',
      depth: 0.9,
      robot: '',
      // koi of the house catalog: 3 red, 1 red and white, 2 yellow, 2 black, red and white
      fish: [
        { id: 'k1', species: 'koi', variety: 'benigoi', count: 3 },
        { id: 'k2', species: 'koi', variety: 'kohaku', count: 1, length: 0.6 },
        { id: 'k3', species: 'koi', variety: 'yamabuki-ogon', count: 2 },
        { id: 'k4', species: 'koi', variety: 'showa', count: 2, length: 0.4 },
      ],
    },
  ],
  irrigation: {
    soil: 'loam',
    lines: [
      {
        id: 'l1',
        name: 'Potager',
        entity: ent('switch.arrosage_potager'),
        color: 'black',
        flow: 2,
        spacing: 0.3,
        frame: 'plan',
        pts: [
          [-18, 26],
          [-8, 26],
          [-8, 30],
          [-18, 30],
          [-18, 34],
          [-8, 34],
        ],
      },
      {
        id: 'l2',
        name: 'Haie',
        entity: ent('switch.arrosage_haie'),
        color: 'brown',
        flow: 2,
        spacing: 0.5,
        frame: 'plan',
        pts: [
          [-6, 45.5],
          [10, 45.5],
          [22, 45.5],
        ],
      },
    ],
    circuits: [
      {
        id: 'c1',
        name: 'Pelouse',
        entity: ent('switch.arrosage_pelouse'),
        heads: [
          { id: 'h1', model: 'hunter-pgj-04', rMin: 1.4, rMax: 9, dir: 90, arc: 180, at: [14, 26], frame: 'plan' },
          { id: 'h2', model: 'hunter-pgj-04', rMin: 1.4, rMax: 9, dir: 270, arc: 180, at: [14, 40], frame: 'plan' },
          { id: 'h3', model: 'hunter-mp2000', rMin: 4, rMax: 5.5, dir: 180, arc: 90, at: [-4, 22.5], frame: 'plan' },
        ],
      },
    ],
  },
  vacuums: [
    // its dock in the kitchen, against the south wall: its runs start among the rooms of the garden level
    { entity: ent('vacuum.robot'), source: 'none', color: '#ffffff', dock: { at: [12.6, 9.6], level: 'level0', base: 0, dir: 0 } },
  ],
  panel: [
    { id: uid('g'), entity: ent('sensor.exterieur_temperature'), label: 'Dehors', icon: 'mdi:thermometer', tap: 'more-info' },
    { id: uid('g'), entity: ent('alarm_control_panel.maison'), label: 'Alarme', icon: '', tap: 'more-info' },
    { id: uid('g'), entity: ent('switch.pompe_piscine'), label: 'Pompe', icon: 'mdi:pump', tap: 'toggle' },
    { id: uid('g'), entity: ent('light.terrasse'), label: 'Terrasse', icon: '', tap: 'toggle' },
    { id: uid('g'), entity: ent('binary_sensor.robot_piscine'), label: 'Robot piscine', icon: 'mdi:robot-vacuum-variant', tap: 'toggle' },
    { id: uid('g'), entity: ent('switch.arrosage_pelouse'), label: 'Arrosage pelouse', icon: 'mdi:sprinkler-variant', tap: 'toggle' },
    { id: uid('g'), entity: ent('switch.arrosage_potager'), label: 'Arrosage potager', icon: 'mdi:water-pump', tap: 'toggle' },
    { id: uid('g'), entity: ent('switch.arrosage_haie'), label: 'Arrosage haie', icon: 'mdi:sprinkler', tap: 'toggle' },
  ],
  alarms: { auto: true, rooms: true, extra: [], ignored: [] },
  zones: [
    {
      id: 'z1',
      kind: 'media',
      name: 'Télévision',
      entity: ent('media_player.salon'),
      shape: 'rect',
      level: 'level0',
      rect: { c: [2.4, 1.3, 4.08], n: [0, 0, 1], rot: 0, w: 1.3, h: 0.75 },
    },
  ],
  // two fields of panels on the roof, as an import from Enlighten lays them out (where they sit was placed by hand)
  solar: [
    {
      id: 's1',
      name: 'Sud',
      model: 'half-cells-120',
      anchor: SOLAR_A,
      rot: 0,
      rows: 2,
      cols: 5,
      gap: 0.02,
      landscape: false,
      hidden: false,
      entity: ent('sensor.pv_sud_production'),
      labels: 'now',
      // a sensor per panel, as an Enphase system gives: what each one produces is written on it in the view, and
      // a long press on the field writes what each one has given since midnight instead
      cells: [0, 1].flatMap((r) =>
        [0, 1, 2, 3, 4].map((c) => ({
          r,
          c,
          entity: ent(`sensor.pv_sud_p${r * 5 + c + 1}`),
          energy: ent(`sensor.pv_sud_p${r * 5 + c + 1}_jour`),
        })),
      ),
      drawn: { azimuth: 180, tilt: 30 },
    },
    {
      id: 's2',
      name: 'Sud-est',
      model: 'half-cells-120',
      anchor: SOLAR_B,
      rot: 0,
      rows: 2,
      cols: 3,
      gap: 0.02,
      landscape: false,
      hidden: false,
      entity: ent('sensor.pv_ouest_production'),
      cells: [],
      drawn: { azimuth: 180, tilt: 30 },
    },
  ],
  // the car of the garage, its nose to the door: gone for the day, it leaves its outline behind
  vehicles: [
    {
      id: 'v1',
      name: 'Voiture',
      model: 'suv',
      color: '#2f5d8a',
      at: [17.0, 7.4],
      base: 0,
      lift: 0,
      rot: 270,
      level: 'level0',
      room: 'r8',
      hidden: false,
      presence: ent('device_tracker.voiture'),
      problem: ent('sensor.voiture_messages'),
      energy: ent('sensor.voiture_carburant'),
      energy_min: null,
      energy_kind: 'auto',
      lights: ent('binary_sensor.voiture_feux'),
      lock: ent('sensor.voiture_portes'),
      roof: '',
      image: '',
    },
  ],
  // the machines that work on their own: the printer stands on the shelf of the garage, the others on the floor
  // the fridge of the kitchen, against its east wall (from the catalog: its door opens with its sensor, and its
  // thermometer is watched, cold.js)
  objects: [
    {
      id: 'o1',
      object: 'fridge',
      at: [13.55, 6.0],
      base: 0,
      level: 'level0',
      room: 'r7',
      rot: 270,
      cold: { door: ent('binary_sensor.frigo_porte'), temp: ent('sensor.frigo_temperature'), max: null, delay: 20 },
    },
  ],
  appliances: [
    {
      id: 'a1',
      kind: 'printer3d',
      name: 'Imprimante 3D',
      at: [15.0, 4.75],
      base: 0,
      lift: 0.95,
      rot: 180,
      level: 'level0',
      room: 'r8',
      scope: 'general',
      hidden: false,
      state: ent('sensor.imprimante_3d_etat'),
      progress: ent('sensor.imprimante_3d_progression'),
      remaining: ent('sensor.imprimante_3d_restant'),
      problem: ent('binary_sensor.imprimante_3d_anomalie'),
      unit: 'auto',
      thumbnail: '',
      cameras: [],
      keep: 30,
    },
    {
      id: 'a2',
      kind: 'washer',
      name: 'Lave-linge',
      at: [11.6, 2.85],
      base: 0,
      lift: 0,
      rot: 0,
      level: 'level0',
      room: 'r5',
      scope: 'general',
      hidden: false,
      state: ent('sensor.lave_linge_etat'),
      progress: '',
      remaining: ent('sensor.lave_linge_restant'),
      problem: '',
      unit: 'auto',
      thumbnail: '',
      cameras: [],
      keep: 30,
    },
    {
      id: 'a3',
      kind: 'dishwasher',
      name: 'Lave-vaisselle',
      at: [12.4, 5.4],
      base: 0,
      lift: 0,
      rot: 0,
      level: 'level0',
      room: 'r7',
      scope: 'general',
      hidden: false,
      state: ent('sensor.lave_vaisselle_etat'),
      progress: '',
      remaining: ent('sensor.lave_vaisselle_restant'),
      problem: '',
      unit: 'auto',
      thumbnail: '',
      cameras: [],
      keep: 30,
    },
  ],
  // what the people of the home carry, in the room its sensor says (presence.js)
  people: [
    {
      id: 'pp1',
      entity: ent('person.lea'),
      room: ent('sensor.telephone_lea_area'),
      name: 'Téléphone de Léa',
      color: '#ff8a65',
      kind: 'phone',
    },
    {
      id: 'pp2',
      entity: ent('person.hugo'),
      room: ent('sensor.telephone_hugo_area'),
      name: 'Clés de Hugo',
      color: '#4fc3f7',
      kind: 'keys',
    },
  ],
  // the cat of the home, where the camera of the entrance last saw it (pets.js)
  pets: [{ id: 'pet1', name: 'Minou', kind: 'cat', color: '#ffb74d', cameras: [] }],
  // the flow of energy: the sun of the two fields, the house, the grid (energy.js)
  energy: {
    solar: ent('sensor.pv_production'),
    grid: ent('sensor.reseau_puissance'),
    home: ent('sensor.maison_puissance'),
    // the price: a Tempo offer, off-peak hours at night (pricing.js)
    price: ent('sensor.prix_electricite'),
    tempo_today: ent('sensor.rte_tempo_couleur_actuelle'),
    tempo_tomorrow: ent('sensor.rte_tempo_couleur_demain'),
    offpeak_hours: '22:00-06:00',
  },
  room_views: {},
  pool: { dy: 0 },
  trees: { removed: { dsm: [], sd: [] }, added: [{ species: 'cherry-tree', at: [26.6, 34.3], h: 3.2 }] }, // the cherry tree of the island
};
writeFileSync(new URL('demo-edits.json', OUT), `${JSON.stringify(edits, null, 1)}\n`);
console.log('demo written to', OUT.pathname);
