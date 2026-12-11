// The animals of the home, found where a camera last saw them: the cat or the dog is marked in the field of view of
// the last camera that saw a cat (a dog, an animal), with how long ago. Pure: the cameras, their rigs and the states
// are given, nothing here touches three.js or the DOM.
//
// A pet: { id, name, kind ('cat' | 'dog' | 'animal'), color, cameras ([] : every camera) }

import { detectCount, normalizeCamera } from './cameras.js';

/** The kinds of pets: their icon, and the detectors of a camera that see them, the most precise first. */
export const PET_KINDS = {
  cat: { icon: 'mdi:cat', detectors: ['cat', 'animal'] },
  dog: { icon: 'mdi:dog', detectors: ['dog', 'animal'] },
  animal: { icon: 'mdi:paw', detectors: ['animal', 'cat', 'dog'] },
};
export const PET_COLORS = ['#ffb74d', '#a1887f', '#81c784', '#64b5f6', '#e57373', '#ba68c8'];
/** How far from a camera its pin is set, at most (m): the middle of what it sees on the ground. */
const SPOT_MAX = 6;

/** A pet with every field, whatever was saved. */
export function normalizePet(raw, i = 0) {
  const p = raw && typeof raw === 'object' ? raw : {};
  return {
    id: String(p.id || `pet${i}`),
    name: typeof p.name === 'string' ? p.name : '',
    kind: PET_KINDS[p.kind] ? p.kind : 'cat',
    color: typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : PET_COLORS[i % PET_COLORS.length],
    cameras: Array.isArray(p.cameras) ? p.cameras.filter((c) => typeof c === 'string') : [],
  };
}

const changedAt = (st) => {
  const ms = Date.parse((st && (st.last_changed || st.last_updated)) || '');
  return Number.isFinite(ms) ? ms : null;
};

/** The detector of camera `cam` that sees pet `pet`, or '' (cat: its cat detector, else its animal detector). */
export function petDetector(pet, cam) {
  for (const key of PET_KINDS[pet.kind].detectors) if (cam[key]) return cam[key];
  return '';
}

/**
 * Where and when pet `pet` was last seen: { cam (id), entity (the detector), t (ms), now (seen right now) }, or null
 * when no camera ever said it. A detector that sees it now wins; else the one that stopped seeing it last.
 */
export function lastSeen(pet, cams, states, now = Date.now()) {
  let best = null;
  for (const raw of cams || []) {
    const cam = normalizeCamera(raw);
    if (pet.cameras.length && !pet.cameras.includes(cam.id)) continue;
    const id = petDetector(pet, cam);
    if (!id) continue;
    const st = states && states[id];
    const count = detectCount(st);
    if (count === null) continue;
    const t = count > 0 ? now : changedAt(st);
    if (t === null) continue;
    if (!best || t > best.t || (t === best.t && count > 0)) best = { cam: cam.id, entity: id, t, now: count > 0 };
  }
  return best;
}

/**
 * The spot on the ground a camera looks at: [x, y, z]. `rig`: { pos, yaw, tilt (radians, down), range } as the view
 * draws it; `height`: how high the camera hangs over that ground (m).
 */
export function seenSpot(rig, height = 2.4) {
  const h = Math.max(0.3, height);
  const tilt = rig.tilt || 0;
  const reach = Math.min(SPOT_MAX, (rig.range || 10) * 0.6);
  const d = tilt > 0.05 ? Math.min(reach, h / Math.tan(tilt)) : reach;
  const r2 = (v) => Math.round(v * 100) / 100;
  const [x, y, z] = rig.pos;
  return [r2(x + Math.sin(rig.yaw || 0) * d), r2(y - h), r2(z + Math.cos(rig.yaw || 0) * d)];
}

/** How long ago, in a short text: 'now', '12 min', '3 h', '2 d' (the words are given). */
export function ageText(ms, words = { now: 'now', min: 'min', h: 'h', d: 'd' }) {
  if (ms === null || ms === undefined || ms < 60000) return words.now;
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m} ${words.min}`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} ${words.h}`;
  return `${Math.floor(h / 24)} ${words.d}`;
}

/**
 * The pets to mark in the view: [{ id, name, kind, icon, color, pos, level, seenAt, now, cam }] — those seen once
 * by a camera placed on the plan. `rigs`: the cameras drawn ({ id, pos, yaw, tilt, range, level }); `heights`: how
 * high each camera hangs ({ id: m }); `spots`: where Frigate last placed an animal of a kind seen by a camera
 * ({ cat: { cam, pos } }, frigate-pos.js), taken in place of the middle of the field of view of that camera.
 */
export function petsAt(pets, cams, rigs, states, now = Date.now(), heights = {}, spots = {}) {
  const out = [];
  (pets || []).forEach((raw, i) => {
    const p = normalizePet(raw, i);
    const seen = lastSeen(p, cams, states, now);
    const rig = seen && (rigs || []).find((r) => r.id === seen.cam);
    if (!rig) return;
    out.push({
      id: `pet:${p.id}`,
      name: p.name || p.kind,
      kind: p.kind,
      icon: PET_KINDS[p.kind].icon,
      color: p.color,
      pos: spots[p.kind] && spots[p.kind].cam === rig.id ? spots[p.kind].pos : seenSpot(rig, heights[rig.id]),
      level: rig.level || null,
      seenAt: seen.t,
      now: seen.now,
      cam: seen.cam,
    });
  });
  return out;
}
