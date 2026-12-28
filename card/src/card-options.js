// Options of the card as the visual editor (card-editor.js) presents them: defaults, form schema, tidy-up of the
// configuration to save. Pure functions, without any dependency: unit-tested in test/.

/** Options with a default: a value equal to its default is left out of the saved configuration. */
export const DEFAULTS = {
  mode: 'live',
  show_views: true,
  show_levels: true,
  show_entities: true,
  show_alarms: true,
  show_alarm_banner: true,
  co2_alarm: 1500,
  room_alarm_blink: true,
  room_panel: true,
  show_people: true,
  show_frigate: true,
  show_radar: true,
  show_ble: true,
  show_festive: true,
  show_airing: true,
  tap_action: 'zoom',
  movable_camera: true,
  touch_gestures: 'orbit',
  height: 'fill',
  min_height: 320,
  fps_cap: 30,
  quality: 'auto',
  adaptive_resolution: true,
  show_fps: false,
  keep_scene: 10,
  auto_reload: false,
  year_seconds: 10,
  hide_menu: false,
  vacuum_poll: 15,
  vacuum_rate: 1,
  vacuum_show_floor: false,
  allow_edit: true,
  guest_mode: false,
  kiosk_idle: 0,
  kiosk_orbit: false,
  night_dim: 0,
};

/** Tools of the toolbar and of the ⋮ menu, as `toolbar_buttons` and `hidden_tools` name them. */
export const TOOLS = [
  'find',
  'voice',
  'energy',
  'replay',
  'summary',
  'network',
  'guest',
  'preview',
  'year',
  'camera',
  'sim',
  'demo',
  'edit',
  'setup',
];

/**
 * ha-form schema of the options, grouped in foldable sections (the keys stay at the top level of the config).
 * `homes`: the homes of the integration ([{ id, title }]); with more than one, the home shown comes first.
 */
export function editorSchema(t, homes = []) {
  const choices = (key, values) => values.map((value) => ({ value, label: t(`ed_${key}_${value}`) }));
  const section = (key, schema, expanded = false) => ({
    type: 'expandable',
    name: key,
    title: t(`ed_sec_${key}`),
    flatten: true,
    expanded,
    schema,
  });
  const number = (name, min, max, step, unit) => ({
    name,
    selector: { number: { min, max, step, mode: 'box', unit_of_measurement: unit } },
  });
  const home =
    homes.length > 1
      ? [
          {
            name: 'home',
            selector: {
              select: {
                mode: 'dropdown',
                // the first home is shown when none is chosen
                options: homes.map((h, i) => ({ value: i ? h.id : '', label: h.title || h.id })),
              },
            },
          },
        ]
      : [];
  return [
    ...home,
    section(
      'weather',
      [
        { name: 'mode', selector: { select: { mode: 'dropdown', options: choices('mode', ['live', 'simulation']) } } },
        { name: 'weather_entity', selector: { entity: { domain: 'weather' } } },
        { name: 'rain_entity', selector: { entity: { domain: ['binary_sensor', 'sensor'] } } },
        { name: 'wind_speed_entity', selector: { entity: { domain: 'sensor' } } },
        { name: 'wind_bearing_entity', selector: { entity: { domain: 'sensor' } } },
        { name: 'temperature_entity', selector: { entity: { domain: 'sensor', device_class: 'temperature' } } },
      ],
      true,
    ),
    section('display', [
      { name: 'view', selector: { text: {} } },
      { name: 'show_views', selector: { boolean: {} } },
      { name: 'show_levels', selector: { boolean: {} } },
      { name: 'show_entities', selector: { boolean: {} } },
      { name: 'show_alarms', selector: { boolean: {} } },
      { name: 'show_alarm_banner', selector: { boolean: {} } },
      { name: 'co2_alarm', selector: { number: { min: 0, max: 5000, step: 100, mode: 'box', unit_of_measurement: 'ppm' } } },
      { name: 'room_alarm_blink', selector: { boolean: {} } },
      { name: 'room_panel', selector: { boolean: {} } },
      { name: 'show_people', selector: { boolean: {} } },
      { name: 'show_frigate', selector: { boolean: {} } },
      { name: 'show_radar', selector: { boolean: {} } },
      { name: 'show_ble', selector: { boolean: {} } },
      { name: 'show_festive', selector: { boolean: {} } },
      {
        name: 'room_power_domains',
        selector: {
          select: {
            multiple: true,
            mode: 'list',
            options: choices('room_power_domains', ['light', 'switch', 'fan', 'media_player', 'climate', 'cover']),
          },
        },
      },
      { name: 'show_airing', selector: { boolean: {} } },
      {
        name: 'tap_action',
        selector: { select: { mode: 'dropdown', options: choices('tap_action', ['zoom', 'toggle_lights', 'none']) } },
      },
      { name: 'movable_camera', selector: { boolean: {} } },
      { name: 'touch_gestures', selector: { select: { mode: 'dropdown', options: choices('touch_gestures', ['orbit', 'map']) } } },
      {
        name: 'height',
        selector: { select: { mode: 'dropdown', custom_value: true, options: choices('height', ['fill', 'aspect']) } },
      },
      number('min_height', 100, 2000, 10, 'px'),
      number('fps_cap', 5, 60, 1),
      { name: 'quality', selector: { select: { mode: 'dropdown', options: choices('quality', ['auto', 'low', 'high']) } } },
      { name: 'adaptive_resolution', selector: { boolean: {} } },
      number('max_pixel_ratio', 0.25, 3, 0.05),
      { name: 'show_fps', selector: { boolean: {} } },
      number('keep_scene', 0, 1440, 1, 'min'),
      { name: 'auto_reload', selector: { boolean: {} } },
      number('year_seconds', 5, 60, 1, 's'),
      {
        name: 'toolbar_buttons',
        selector: {
          select: {
            multiple: true,
            mode: 'list',
            options: choices(
              'toolbar_buttons',
              TOOLS.filter((k) => k !== 'demo'),
            ),
          },
        },
      },
      { name: 'hide_menu', selector: { boolean: {} } },
    ]),
    // what this dashboard lets do; per browser in YAML (`browsers`, shown under the form)
    section('access', [
      { name: 'allow_edit', selector: { boolean: {} } },
      {
        name: 'hidden_tools',
        selector: { select: { multiple: true, mode: 'list', options: choices('hidden_tools', TOOLS) } },
      },
      // a guest: what can be switched (guest.js); `guest_mode` forces it on this dashboard (or browser)
      { name: 'guest_mode', selector: { boolean: {} } },
      {
        name: 'guest_allow',
        selector: {
          select: {
            multiple: true,
            mode: 'list',
            options: choices('guest_allow', ['lights', 'covers', 'climate', 'media', 'switches', 'scenes', 'vacuum']),
          },
        },
      },
    ]),
    // a wall tablet: back to the view of the card, screensaver, veil of the night (kiosk.js)
    section('kiosk', [
      number('kiosk_idle', 0, 3600, 5, 's'),
      { name: 'kiosk_orbit', selector: { boolean: {} } },
      number('night_dim', 0, 90, 5, '%'),
      { name: 'night_from', selector: { time: {} } },
      { name: 'night_to', selector: { time: {} } },
    ]),
    section('lights', [{ name: 'light_entities', selector: { entity: { domain: 'light', multiple: true } } }]),
    section('vacuum', [
      { name: 'vacuum_entity', selector: { entity: { domain: 'vacuum' } } },
      { name: 'vacuum_progress_entity', selector: { entity: { domain: 'sensor' } } },
      number('vacuum_poll', 5, 300, 1, 's'),
      number('vacuum_rate', 0.1, 10, 0.1, 'm²/min'),
      { name: 'vacuum_show_floor', selector: { boolean: {} } },
    ]),
  ];
}

/** Values shown by the form: the configuration over the defaults (and over the first names of two options). */
export function formData(config) {
  const data = { ...DEFAULTS, ...config };
  if (config.movable_camera === undefined && config.interactive !== undefined) data.movable_camera = !!config.interactive;
  if (config.show_entities === undefined && config.show_sensors !== undefined) data.show_entities = !!config.show_sensors;
  data.height = String(data.height); // the select works on strings; 600 comes back as a number in cleanConfig
  return data;
}

/** Configuration to save: no empty value, no value equal to its default, `height: "600"` back to a number. */
export function cleanConfig(config) {
  const out = {};
  for (const [key, raw] of Object.entries(config)) {
    let v = raw;
    if (key === 'height' && typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim())) v = Number(v);
    if (typeof v === 'string') v = v.trim();
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (key in DEFAULTS && v === DEFAULTS[key]) continue;
    out[key] = v;
  }
  // the options renamed since the first versions are saved under their current name only
  if ('movable_camera' in config) delete out.interactive;
  if ('show_entities' in config) delete out.show_sensors;
  delete out.browser; // which overrides of `browsers` applied: worked out on each browser, never saved
  return out;
}
