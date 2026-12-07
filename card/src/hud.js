// Entities shown on the screen rather than on the plan (a "HUD"). A placed entity has a mount: the floor, a wall,
// the roof, free at a height — or the screen. Mounted on the screen it stands at a place of the view, whatever the
// plan and the camera do, like the general entities of the left column but anywhere: at the top of the view of a
// room, in a corner of the general view... It belongs to a layer like the others (a room, or the general view),
// looks the same and does the same when it is tapped.
//
// Its place is `hud: [x, y]`, two shares of the view from 0 to 1: 0 against the left (top) edge, 1 against the
// right (bottom) one, with a margin. The label is held by the same share of itself (its left edge at 0, its middle
// at 0.5, its right edge at 1), so it is whole inside the view at every place, on a phone as on a wide screen.
// Pure: no lit, no three.js.

/** Mount of an entity shown on the screen. */
export const HUD = 'hud';
/** Margin kept between a label on the screen and the edges of the view (px). */
export const HUD_MARGIN = 8;
/** Where the first label of a layer goes, and how far under it the next ones go (shares of the view). */
export const HUD_FIRST = [0.5, 0.1];
export const HUD_STEP = 0.07;

const share = (v) => Math.round(Math.min(Math.max(Number(v) || 0, 0), 1) * 1000) / 1000;

/** Is the entity shown on the screen (not on the plan)? */
export const isHud = (s) => !!s && s.mount === HUD;

/** Place of an entity on the screen, [x, y] in shares of the view; null when it has none. */
export function hudAt(s) {
  const p = s && s.hud;
  return Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(Number(v))) ? [share(p[0]), share(p[1])] : null;
}

/** Layer of a placed entity: the room it belongs to, or '' for the general view. */
export const layerOf = (s) => (s && s.scope === 'room' ? s.layer || s.room || '' : '');

/**
 * Where a new label goes on the screen: at the top, in the middle (clear of the left column, of the buttons and of
 * the panel of the editor), under the labels its layer already has there.
 */
export function hudSlot(entities, s) {
  const layer = layerOf(s);
  const taken = (entities || []).filter((e) => e !== s && isHud(e) && hudAt(e) && layerOf(e) === layer).length;
  return [HUD_FIRST[0], share(HUD_FIRST[1] + HUD_STEP * taken)];
}

/**
 * What puts a label at its place on the screen, as css: its share of the view less the margins, the label held by
 * the same share of itself.
 */
export function hudCss(pos) {
  const [x, y] = pos;
  const at = (v) => `calc(${HUD_MARGIN}px + (100% - ${2 * HUD_MARGIN}px) * ${v})`;
  const held = (v) => `${-Math.round(v * 1000) / 10}%`;
  return { left: at(x), top: at(y), transform: `translate(${held(x)}, ${held(y)})` };
}

/** The same as one inline style. */
export function hudStyle(pos) {
  const css = hudCss(pos);
  return `left:${css.left};top:${css.top};transform:${css.transform}`;
}

/**
 * Place of a label dragged on the screen. `point`: the pointer in the view (px), `grab`: where the label is held
 * (px from its top left corner), `size`: [width, height] of the label, `box`: [width, height] of the view. The
 * point held stays under the pointer, and the label stays inside the view.
 */
export function hudDrag(point, grab, size, box) {
  const along = (i) => {
    const room = box[i] - 2 * HUD_MARGIN - size[i];
    return room > 0 ? share((point[i] - grab[i] - HUD_MARGIN) / room) : 0.5;
  };
  return [along(0), along(1)];
}
