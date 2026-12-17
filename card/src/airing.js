// Alerts of the Window Airing integration (https://github.com/Elwinmage/ha-window-airing) shown on the windows of the
// plan: a window left open for too long, or open while it rains. Each room it watches has a sensor marked `wa_room`
// that carries what a card needs. Pure functions, no HA / DOM / three knowledge.
import { markedOf } from './state-index.js';

/** Kinds of alert, the most pressing first: when both hold for a window, the first one is shown. */
export const AIRING_KINDS = ['rain', 'airing'];

/** Pictogram of each kind. */
export const AIRING_ICON = { airing: 'mdi:window-open-variant', rain: 'mdi:weather-pouring' };

/** Platform of the integration in the entity registry. */
export const AIRING_PLATFORM = 'window_airing';

const GONE = new Set(['unavailable', 'unknown']);

/** Room sensors of Window Airing among `states` (hass.states), by entity id. */
export function airingRooms(states) {
  // (found by their mark without reading every state of the home at every push: state-index.js)
  return markedOf(states, 'wa_room')
    .map((id) => states[id])
    .filter((st) => !GONE.has(st.state))
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id));
}

/**
 * Windows in alert: { contactId: { kind: 'rain' | 'airing', source: id of the room sensor } }.
 *
 * A room sensor that lists the windows concerned (`airing_windows`, `rain_windows`) is taken at its word. One that
 * does not, from a version of the integration before these lists, only says that its room is in alert: every open
 * contact of that area is then shown. `contacts`: contacts linked to the openings of the plan (the only ones that can
 * be shown); `areaOf(entityId)` -> area id.
 */
export function airingAlerts(states, contacts, areaOf) {
  const out = {};
  const linked = [...new Set(contacts || [])];
  for (const room of airingRooms(states)) {
    const a = room.attributes;
    const openInRoom = () => linked.filter((id) => states[id] && states[id].state === 'on' && a.area_id && areaOf(id) === a.area_id);
    const lists = {
      rain: Array.isArray(a.rain_windows) ? a.rain_windows : a.raining && a.windows_open > 0 ? openInRoom() : [],
      airing: Array.isArray(a.airing_windows) ? a.airing_windows : a.airing ? openInRoom() : [],
    };
    for (const kind of AIRING_KINDS)
      for (const id of lists[kind]) {
        // a window two rooms claim keeps its most pressing alert
        const had = out[id];
        if (!had || AIRING_KINDS.indexOf(kind) < AIRING_KINDS.indexOf(had.kind)) out[id] = { kind, source: room.entity_id };
      }
  }
  return out;
}

/**
 * Entities of Window Airing that are alarms by their kind (its "open in rain" sensor is a `problem`): left out of the
 * alarm badge while the alerts are shown on the windows themselves, so that a window to close is not counted with the
 * smoke and the leaks. `registry`: hass.entities.
 */
export function airingEntities(registry) {
  const ids = new Set();
  for (const [id, e] of Object.entries(registry || {})) if (e && e.platform === AIRING_PLATFORM) ids.add(id);
  return ids;
}
