// "Make it ring": what the search of the view (find.js) can call to make a phone, a tag or a speaker ring, with a
// message of one's own. Pure: the services to call, nothing here talks to Home Assistant.
//
// ring: { mode: 'none' | 'android' | 'ios' | 'notify' | 'entity', notify (a notify service: mobile_app_<phone>),
//         entity (a script, a button, a media player… for 'entity'), message }

export const RING_MODES = ['none', 'android', 'ios', 'notify', 'entity'];
/** Domains an equipment of mode 'entity' may be. */
export const RING_DOMAINS = ['script', 'button', 'input_button', 'automation', 'siren', 'media_player', 'switch'];

/** The ring settings, whatever was saved. */
export function normalizeRing(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    mode: RING_MODES.includes(r.mode) ? r.mode : 'none',
    notify: typeof r.notify === 'string' ? r.notify.replace(/^notify\./, '').trim() : '',
    entity: typeof r.entity === 'string' ? r.entity : '',
    message: typeof r.message === 'string' ? r.message : '',
  };
}

/** Can it ring: a mode, and what that mode needs. */
export function ringable(raw) {
  const r = normalizeRing(raw);
  if (r.mode === 'entity') return !!r.entity;
  return r.mode !== 'none' && !!r.notify;
}

/**
 * The services to call to make it ring: [[domain, service, data]…], in order. `fallback`: the message when none was
 * set. An Android phone (the companion app) is set to the volume of its alarms, then speaks the message on the
 * stream of the alarms at full volume, even silenced; an iPhone gets a critical notification, which rings even
 * silenced; a notify service gets the message; an entity is run, a script being given the message.
 */
export function ringCalls(raw, fallback = '') {
  const r = normalizeRing(raw);
  const message = r.message || fallback;
  if (!ringable(r)) return [];
  if (r.mode === 'android')
    return [
      [
        'notify',
        r.notify,
        { message: 'command_volume_level', data: { media_stream: 'alarm_stream', ttl: 0, priority: 'high', channel: 'alarm_stream' } },
      ],
      ['notify', r.notify, { message: 'TTS', data: { ttl: 0, priority: 'high', media_stream: 'alarm_stream_max', tts_text: message } }],
    ];
  if (r.mode === 'ios')
    return [
      [
        'notify',
        r.notify,
        { message, data: { push: { sound: { name: 'default', critical: 1, volume: 1.0 }, 'interruption-level': 'critical' } } },
      ],
    ];
  if (r.mode === 'notify') return [['notify', r.notify, { message }]];
  const domain = r.entity.split('.')[0];
  if (domain === 'script') return [['script', 'turn_on', { entity_id: r.entity, variables: { message } }]];
  if (domain === 'button' || domain === 'input_button') return [[domain, 'press', { entity_id: r.entity }]];
  if (domain === 'automation') return [['automation', 'trigger', { entity_id: r.entity, variables: { message } }]];
  return [['homeassistant', 'turn_on', { entity_id: r.entity }]];
}

/**
 * The notify service of the phone of a person, from its trackers: device_tracker.<phone> → mobile_app_<phone>, when
 * Home Assistant has it (`services`: hass.services). '' when none.
 */
export function guessNotify(personState, services) {
  const notify = (services && services.notify) || {};
  const trackers = (personState && personState.attributes && personState.attributes.device_trackers) || [];
  for (const t of trackers) {
    const name = `mobile_app_${String(t).split('.')[1] || ''}`;
    if (notify[name]) return name;
  }
  return '';
}

/** The notify services of the phones of Home Assistant (mobile_app_*), sorted. */
export const phoneServices = (services) =>
  Object.keys((services && services.notify) || {})
    .filter((s) => s.startsWith('mobile_app_'))
    .sort();
