/** Guest mode in the card: entering, leaving with the edit password, and the word shown when a call is refused. */
import { html, nothing } from 'lit';
import { GUEST_HIDDEN_TOOLS, guestKinds, hassAsGuest } from './guest.js';

const KEY = 'house-view-guest';
const storage = () => {
  try {
    return window.localStorage;
  } catch (e) {
    return null; // storage refused: the mode lasts as long as the page
  }
};

/** Guest mode on: forced by the card (`guest_mode`, per browser too), or entered on this browser. */
export function guestOn(card) {
  if (card._config && card._config.guest_mode) return true;
  if (card._guest === undefined) {
    try {
      card._guest = (storage() && storage().getItem(KEY)) === '1';
    } catch (e) {
      card._guest = false;
    }
  }
  return !!card._guest;
}

/** Whether the mode can be left here (it cannot when the card forces it). */
export const guestForced = (card) => !!(card._config && card._config.guest_mode);

/** Home Assistant as this card should use it: filtered in guest mode. */
export function guestHass(card, h) {
  if (!guestOn(card) || !h) return h;
  return hassAsGuest(h, guestKinds(card._config), () => {
    card._guestMsg = Date.now();
    card.requestUpdate();
    setTimeout(() => card.requestUpdate(), 3100);
  });
}

export const guestHidesTool = (card, key) => guestOn(card) && GUEST_HIDDEN_TOOLS.includes(key);

function keep(card, on) {
  card._guest = on;
  try {
    const s = storage();
    if (s) on ? s.setItem(KEY, '1') : s.removeItem(KEY);
  } catch (e) {
    // not kept: the mode lasts as long as the page
  }
  if (card._realHass) card.hass = card._realHass; // the calls filtered, or no more
  card.requestUpdate();
}

/** Enter the mode (anyone), or leave it (the edit password first, when one is set). */
export async function toggleGuest(card) {
  if (!guestOn(card)) {
    if (card._panel) card._togglePanel(card._panel); // the editor, the setup… closed
    keep(card, true);
    return;
  }
  if (guestForced(card)) return;
  if (await card._ensureUnlocked()) keep(card, false);
}

/** A few words when a guest touched something out of reach. */
export function renderGuestNotice(card) {
  if (!card._guestMsg || Date.now() - card._guestMsg > 3000) return nothing;
  return html`<div class="guest-msg"><ha-icon icon="mdi:account-lock-outline"></ha-icon> ${card._t('guest_refused')}</div>`;
}
