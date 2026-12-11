// Kiosk mode of a wall tablet: after a while without anybody touching it, the view goes back to its own view (out of
// a room, out of the panels of the view), may turn slowly around the house like a screensaver, and is dimmed at
// night. Pure: the clock is given, nothing here touches the DOM.

/** Seconds without a touch before the view goes back: its range (0: never). */
export const IDLE = [0, 3600];
/** How dark the view is made at night (share of black laid over it): its range. */
export const DIM = [0, 0.9];
/** How fast the screensaver turns (radians a second): one turn in about a minute and a half. */
export const ORBIT_SPEED = 0.07;

/** Minutes of the day of 'HH:MM' (null when it is not a time). */
export function minutesOf(text) {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*$/.exec(String(text || ''));
  if (!m) return null;
  const h = Number(m[1]);
  const mn = Number(m[2] || 0);
  return h < 24 && mn < 60 ? h * 60 + mn : null;
}

/**
 * Is it night for the dimming: between `from` and `to` ('HH:MM', the span may go over midnight) when both are given,
 * else while the sun is down (`sunState`: the state of sun.sun).
 */
export function isNightTime(date, from, to, sunState) {
  const a = minutesOf(from);
  const b = minutesOf(to);
  if (a !== null && b !== null && a !== b) {
    const now = date.getHours() * 60 + date.getMinutes();
    return a < b ? now >= a && now < b : now >= a || now < b;
  }
  return String(sunState || '') === 'below_horizon';
}

/**
 * The options of the kiosk, whatever the configuration says: { idle (s, 0 off), orbit, dim (0..0.9), from, to }.
 * `night_dim` is a percentage.
 */
export function kioskOptions(config) {
  const c = config || {};
  const idle = Number(c.kiosk_idle);
  const dim = Number(c.night_dim);
  return {
    idle: Number.isFinite(idle) ? Math.min(IDLE[1], Math.max(IDLE[0], Math.round(idle))) : 0,
    orbit: !!c.kiosk_orbit,
    dim: Number.isFinite(dim) ? Math.min(DIM[1], Math.max(DIM[0], dim / 100)) : 0,
    from: c.night_from || '',
    to: c.night_to || '',
  };
}

/** Is anything set: the watch only runs then. */
export const kioskOn = (k) => !!k && (k.idle > 0 || k.dim > 0);

/**
 * Where the kiosk stands at `now` (ms), the last touch at `touched` (ms): { idle (nobody for long enough), orbit
 * (the screensaver turns), dim (share of black to lay over the view) }. At night the view is dimmed once idle — a
 * touch lights it up again; without an idle delay it stays dimmed all night.
 */
export function kioskState(k, now, touched, night) {
  const idle = k.idle > 0 && now - touched >= k.idle * 1000;
  const dim = night && k.dim > 0 && (idle || k.idle === 0) ? k.dim : 0;
  return { idle, orbit: idle && k.orbit, dim };
}
