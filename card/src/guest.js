/**
 * Guest mode: the plan stays alive, but only some kinds of things can be switched. The doors, the alarm, the garage
 * and the gate are never in reach; neither are the editor, the voice commands, the history and the summary of the day.
 * Entering it is open to anyone; leaving it asks the edit password when one is set. Pure functions: tested in test/.
 */

/** What a guest may be allowed to switch, and what is allowed when the card does not say (`guest_allow`). */
export const GUEST_KINDS = ['lights', 'covers', 'climate', 'media', 'switches', 'scenes', 'vacuum'];
export const GUEST_DEFAULT = ['lights', 'covers', 'climate', 'media', 'scenes'];
/** Tools a guest never gets: they write, they listen, or they tell who was home when. */
export const GUEST_HIDDEN_TOOLS = ['voice', 'replay', 'summary', 'network', 'edit', 'setup', 'demo', 'sim'];
/** Covers that are a way in: never for a guest, whatever is allowed. */
const ENTRANCES = new Set(['garage', 'gate', 'door']);

const KIND_OF = {
  light: 'lights',
  cover: 'covers',
  climate: 'climate',
  water_heater: 'climate',
  fan: 'climate',
  humidifier: 'climate',
  media_player: 'media',
  remote: 'media',
  switch: 'switches',
  input_boolean: 'switches',
  scene: 'scenes',
  script: 'scenes',
  vacuum: 'vacuum',
};

/** The kinds allowed by the card (unknown names dropped; the default list when none is given). */
export function guestKinds(config) {
  const raw = config && config.guest_allow;
  return Array.isArray(raw) ? raw.filter((k) => GUEST_KINDS.includes(k)) : [...GUEST_DEFAULT];
}

const idsOf = (data) => {
  const id = data && (data.entity_id ?? (data.target && data.target.entity_id));
  return (Array.isArray(id) ? id : [id]).filter(Boolean);
};

/**
 * Whether a guest may call this service. Every entity aimed must be of a kind allowed, and not a way in; a call that
 * aims at no entity (a whole area, a service of the house) is refused, as is any other domain.
 */
export function guestAllowed(domain, service, data, states, kinds) {
  const ids = idsOf(data);
  if (!ids.length) return false;
  const allowed = new Set(kinds);
  return ids.every((id) => {
    const d = String(id).split('.')[0];
    if (domain !== 'homeassistant' && d !== domain) return false;
    const kind = KIND_OF[d];
    if (!kind || !allowed.has(kind)) return false;
    const st = states && states[id];
    const cls = st && st.attributes && st.attributes.device_class;
    return !(d === 'cover' && ENTRANCES.has(cls));
  });
}

/** Home Assistant as a guest sees it: the same states, the calls filtered; `refused()` when one is not allowed. */
export function hassAsGuest(hass, kinds, refused = () => {}) {
  return {
    ...hass,
    guest: true,
    callService: (domain, service, data, ...rest) => {
      if (guestAllowed(domain, service, data, hass.states, kinds)) return hass.callService(domain, service, data, ...rest);
      refused(domain, service, data);
      return Promise.resolve();
    },
  };
}
