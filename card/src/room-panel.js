// The panel of a room the view is zoomed on: a button that switches the whole room on or off, and the entities of
// its Home Assistant area in folding lists, one per kind (lights, switches, covers, climate, media, sensors…). Pure:
// which entities, in which list, what a tap does. No lit, no DOM.

/** Lists of the panel, in the order they are shown; any other domain goes to 'other'. */
export const GROUPS = [
  { key: 'light', domains: ['light'], icon: 'mdi:lightbulb-group' },
  { key: 'switch', domains: ['switch', 'input_boolean'], icon: 'mdi:toggle-switch' },
  { key: 'cover', domains: ['cover'], icon: 'mdi:window-shutter' },
  { key: 'climate', domains: ['climate', 'fan', 'humidifier', 'water_heater'], icon: 'mdi:thermostat' },
  { key: 'media', domains: ['media_player', 'remote'], icon: 'mdi:play-box-multiple' },
  { key: 'security', domains: ['lock', 'alarm_control_panel', 'camera', 'siren'], icon: 'mdi:shield-home' },
  { key: 'appliance', domains: ['vacuum', 'lawn_mower', 'valve', 'select', 'button', 'scene', 'script'], icon: 'mdi:robot' },
  { key: 'binary_sensor', domains: ['binary_sensor'], icon: 'mdi:checkbox-blank-circle-outline' },
  { key: 'sensor', domains: ['sensor'], icon: 'mdi:gauge' },
  { key: 'other', domains: [], icon: 'mdi:dots-horizontal' },
];

/** Domains a tap switches (the others open their dialog). */
const TOGGLE = new Set(['light', 'switch', 'input_boolean', 'fan', 'cover', 'lock', 'siren', 'humidifier', 'valve']);
/** Domains a tap runs. */
const RUN = new Set(['scene', 'script', 'button']);
/** States that count as "on" for the button of the room. */
const ON = new Set(['on', 'open', 'opening', 'playing', 'heat', 'cool', 'heat_cool', 'auto', 'dry', 'fan_only']);
/** What the button of the room switches: the lights, unless the room is set to take the switches too. */
export const POWER_DOMAINS = ['light'];

const domainOf = (id) => String(id).split('.')[0];

/** The list an entity goes to. */
export function groupOf(entityId) {
  const d = domainOf(entityId);
  return (GROUPS.find((g) => g.domains.includes(d)) || GROUPS[GROUPS.length - 1]).key;
}

/** Is an entity worth listing: in the area, not hidden, not one of the settings or diagnostics of a device. */
function listed(hass, id) {
  const e = hass.entities && hass.entities[id];
  if (e && (e.hidden || e.hidden_by || e.entity_category)) return false;
  const st = hass.states[id];
  return !!st && st.state !== 'unavailable';
}

/**
 * The entities of an area, in their lists: [{ key, icon, ids: [entityId…] }], the lists without entity left out, the
 * entities of a list sorted by name. `areaOf(entityId)` -> area id.
 */
export function roomGroups(hass, areaId, areaOf) {
  if (!hass || !areaId) return [];
  const by = new Map(GROUPS.map((g) => [g.key, []]));
  for (const id of Object.keys(hass.states || {})) {
    if (areaOf(id) !== areaId || !listed(hass, id)) continue;
    by.get(groupOf(id)).push(id);
  }
  const name = (id) => String((hass.states[id].attributes && hass.states[id].attributes.friendly_name) || id).toLowerCase();
  return GROUPS.map((g) => ({ key: g.key, icon: g.icon, ids: by.get(g.key).sort((a, b) => name(a).localeCompare(name(b))) })).filter(
    (g) => g.ids.length,
  );
}

/** Is an entity on, for the button of the room and for the dot of its line? */
export const isOn = (st) => !!st && ON.has(String(st.state));

/** What a tap on the line of an entity does: 'toggle', 'run' or 'more-info'. */
export function tapOf(entityId) {
  const d = domainOf(entityId);
  if (TOGGLE.has(d)) return 'toggle';
  if (RUN.has(d)) return 'run';
  return 'more-info';
}

/** The service a tap calls: [domain, service, data], or null when the tap opens the dialog. */
export function tapCall(entityId) {
  const d = domainOf(entityId);
  const act = tapOf(entityId);
  if (act === 'toggle')
    return d === 'cover' ? ['cover', 'toggle', { entity_id: entityId }] : ['homeassistant', 'toggle', { entity_id: entityId }];
  if (act === 'run') return d === 'button' ? ['button', 'press', { entity_id: entityId }] : [d, 'turn_on', { entity_id: entityId }];
  return null;
}

/**
 * The button of the room: what it switches (the entities of the domains asked, in the area) and what a tap does —
 * everything off when anything is on, everything on otherwise. { ids, on, call: [domain, service, data] | null }.
 */
export function roomPower(hass, groups, domains = POWER_DOMAINS) {
  const ids = (groups || []).flatMap((g) => g.ids).filter((id) => domains.includes(domainOf(id)));
  if (!ids.length) return { ids, on: false, call: null };
  const on = ids.some((id) => isOn(hass.states[id]));
  return { ids, on, call: ['homeassistant', on ? 'turn_off' : 'turn_on', { entity_id: ids }] };
}
