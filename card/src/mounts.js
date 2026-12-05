// What a placed entity is stuck to, for what the pointer shows. An entity has a mount — the floor (or the ground), a
// wall, the roof, or free at a height — and is put down with a click or dragged. The roof is the one surface that
// hides the others: while it is shown, a click on it used to go through to the floor of the room below, where the
// entity was lost under the roof; and a camera, hung on walls, could not be put on it at all. So the roof takes what
// is put on it, and gives it back to its own mount when it is dragged off.
// Pure: no three.js, the distances along the ray of the pointer are worked out by the editor.

/** Is the entity seen over the roof from its room (a label "seen from afar")? It stays in that room. */
export const seenOverRoof = (s) => !!s && (!!s.overRoof || s.scope === 'far');

/**
 * Where entity `s` goes: 'roof', 'own' (the surface of its own mount: a floor, the ground, a wall) or null when
 * nothing under the pointer will do.
 *  - `roof`: how far along the ray of the pointer the roof stands (null: no roof there, or the roof is hidden)
 *  - `own`: how far the surface of its mount off the roof stands (null: none there — a wall mount away from any
 *    wall, or an entity the user stuck to the roof himself, which only the roof will do for)
 * The roof takes the entity when it is the nearer of the two: what the pointer shows. An entity free at a height
 * keeps to the floor under it, and one seen over the roof from its room stays in its room.
 */
export function surfaceFor(s, roof, own) {
  const fixed = s.mount === 'roof' && !s.offRoof; // stuck to the roof by the user
  const takes = Number.isFinite(roof) && (fixed || !(s.mount === 'free' || seenOverRoof(s)));
  const has = !fixed && Number.isFinite(own);
  if (takes && (!has || roof < own - 0.02)) return 'roof';
  return has ? 'own' : null;
}
