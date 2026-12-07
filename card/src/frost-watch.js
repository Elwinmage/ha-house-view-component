// The frost of the last days, for the card: the temperatures the recorder of Home Assistant kept for the entity
// that tells the outdoor temperature, then what that entity goes on saying, turned into the ice the engine draws on
// the basins (frost.js holds the model, engine/pools-3d.js the drawing).
import { FROST_WINDOW_DAYS, addSample, historySamples, iceLevel, statSamples } from './frost.js';
import { tempSensor, weatherLive } from './ha-bridge.js';

/** Entity the outdoor temperature is read from: the thermometer of the options, else the weather entity. */
export const frostSource = (config) => (config && (config.temperature_entity || config.weather_entity)) || null;

/** What that entity says now, in °C (undefined when it cannot tell). */
export const frostTemp = (entity, st) => (entity.startsWith('weather.') ? weatherLive(st).temp : tempSensor(st).temp);

/**
 * The temperatures of the last days for `entity`, as the recorder kept them: [{ t, temp }], empty when it kept none.
 * A sensor is asked for its hourly means (its long-term statistics: a few rows), and for its states when it has no
 * statistics; a weather entity for its states, whose attributes hold the temperature.
 */
export async function fetchFrost(hass, entity, now = Date.now()) {
  if (!hass || !hass.callWS || !entity) return [];
  const span = { start_time: new Date(now - FROST_WINDOW_DAYS * 86400000).toISOString(), end_time: new Date(now).toISOString() };
  const weather = entity.startsWith('weather.');
  if (!weather) {
    try {
      const stats = await hass.callWS({
        type: 'recorder/statistics_during_period',
        ...span,
        statistic_ids: [entity],
        period: 'hour',
        types: ['mean'],
        units: { temperature: '°C' },
      });
      const list = statSamples(stats && stats[entity]);
      if (list.length) return list;
    } catch {
      // no statistics to ask for: its states, below
    }
  }
  try {
    const states = await hass.callWS({
      type: 'history/history_during_period',
      ...span,
      entity_ids: [entity],
      minimal_response: !weather,
      no_attributes: !weather,
      significant_changes_only: false,
    });
    const unit = weather ? null : ((hass.states[entity] || {}).attributes || {}).unit_of_measurement;
    return historySamples(states && states[entity], unit);
  } catch {
    return []; // no recorder: the ice only follows what is seen from now on
  }
}

/** The ice is worked out again this often at most (ms): the states of Home Assistant change far more often. */
const EVERY = 60000;

/**
 * The ice on the basins follows the temperatures of the last days: read once from the recorder, then kept up with
 * what the entity says. Called at every change of the states and at every tick of the clock, it works the level
 * out once a minute at most (`force`: now) and tells the engine when it changed. In simulation the slider of the
 * simulator decides, and a preview keeps what was shown.
 */
export function pushFrost(card, now = Date.now(), force = false) {
  const eng = card._engine;
  const hass = card._hass;
  if (!eng || !eng.world || !hass) return;
  // (the entities of the demo home are simulated: the recorder knows nothing of them)
  const entity = card._demo ? null : frostSource(card._config);
  let F = card._frost;
  if (!F || F.entity !== entity) {
    F = card._frost = { entity, samples: [], level: null, at: 0 };
    if (entity)
      fetchFrost(hass, entity, now).then((list) => {
        if (card._frost !== F) return; // another source was chosen meanwhile
        F.samples = [...list, ...F.samples];
        pushFrost(card, Date.now(), true);
      });
  }
  if (card._simMode || card._preview || card._year) {
    F.level = null; // told again as soon as the live view is back
    return;
  }
  if (!force && F.level !== null && now - F.at < EVERY) return;
  F.at = now;
  if (entity) F.samples = addSample(F.samples, frostTemp(entity, hass.states[entity]), now);
  const level = Math.round(iceLevel(F.samples, now) * 100) / 100;
  if (level === F.level) return;
  F.level = level;
  eng.setLive({ ice: level });
}
