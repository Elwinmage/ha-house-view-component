// Kiosk mode of the card (kiosk.js) on a wall tablet: the watch of the touches, the way back to the view of the
// card once nobody touched it for a while, the screensaver turning around the house, and the veil laid over the view
// at night. Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { isNightTime, kioskOn, kioskOptions, kioskState } from './kiosk.js';

const EVENTS = ['pointerdown', 'wheel', 'keydown', 'touchstart'];

/** Someone touched the view: the clock starts again, the screensaver stops, the veil lifts. */
export function touchKiosk(card) {
  card._kioskTouched = Date.now();
  if (card._kioskIdle) {
    card._kioskIdle = false;
    if (card._engine) card._engine.setOrbit(false);
  }
  if (card._kioskDim) tickKiosk(card);
}

/** Start watching (once the card is on the page). */
export function startKiosk(card) {
  stopKiosk(card);
  card._kioskTouched = Date.now();
  card._kioskTouch = () => touchKiosk(card);
  for (const ev of EVENTS) card.addEventListener(ev, card._kioskTouch, { capture: true, passive: true });
  card._kioskTimer = setInterval(() => tickKiosk(card), 1000);
}

export function stopKiosk(card) {
  clearInterval(card._kioskTimer);
  card._kioskTimer = null;
  if (card._kioskTouch) for (const ev of EVENTS) card.removeEventListener(ev, card._kioskTouch, { capture: true });
  card._kioskTouch = null;
  if (card._engine) card._engine.setOrbit(false);
}

/** Is the view busy with something the kiosk must not take away: the editor, a panel, a dialog, the past hours? */
function busy(card) {
  return !!(card._panel || card._editing || card._replay || card._camOpen || card._findOpen || card._menuOpen);
}

/** Back to the view of the card: out of the room zoomed on, the lists closed. */
function goHome(card) {
  if (card._vacMode) card._toggleVacMode();
  card._alarmOpen = false;
  card._alarmRoom = null;
  if (card._focus) card._unfocus();
  const ref = card._config && card._config.view;
  const i = ref ? card._viewByRef(ref) : 0;
  if (card._engine && card._engine.views.length) card._goView(i >= 0 ? i : 0);
}

/** Once a second: idle or not, the screensaver, the veil of the night. */
export function tickKiosk(card) {
  const k = kioskOptions(card._config);
  if (!kioskOn(k) || !card._hass || card._status !== 'ready') {
    if (card._kioskDim) {
      card._kioskDim = 0;
      card.requestUpdate();
    }
    return;
  }
  const sun = card._hass.states['sun.sun'];
  const night = isNightTime(new Date(), k.from, k.to, sun && sun.state);
  const st = kioskState(k, Date.now(), card._kioskTouched || Date.now(), night);
  if (st.idle && !card._kioskIdle && !busy(card)) {
    card._kioskIdle = true;
    goHome(card);
    if (card._engine) card._engine.setOrbit(st.orbit);
  }
  if (st.dim !== card._kioskDim) {
    card._kioskDim = st.dim;
    card.requestUpdate();
  }
}

/** The veil of the night: black laid over the view, the touches going through it to the view. */
export function renderKioskVeil(card) {
  return card._kioskDim ? html`<div class="nightveil" style=${`opacity:${card._kioskDim}`}></div>` : nothing;
}
