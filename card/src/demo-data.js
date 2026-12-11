// Demo home: the Home Assistant areas and entities simulated by the card (no entity is created in Home Assistant).
// Shared by the generator of the demo files (scripts/make-demo.mjs) and the simulator (demo.js). Pure data.

/** Areas, named like the rooms of the demo plan (rooms and areas match by name). */
export const DEMO_AREAS = [
  ['sejour', 'Séjour'],
  ['cuisine', 'Cuisine'],
  ['entree', 'Entrée'],
  ['wc', 'WC'],
  ['buanderie', 'Buanderie'],
  ['bureau', 'Bureau'],
  ['escalier', 'Escalier'],
  ['garage', 'Garage'],
  ['chambre_1', 'Chambre 1'],
  ['chambre_2', 'Chambre 2'],
  ['chambre_3', 'Chambre 3'],
  ['couloir', 'Couloir'],
  ['salle_de_bain', 'Salle de bain'],
  ['chambre_parentale', 'Chambre parentale'],
  ['jardin', 'Jardin'],
];

const T = (area, v) => [
  `sensor.${area}_temperature`,
  area,
  `${v}`,
  { device_class: 'temperature', unit_of_measurement: '°C', state_class: 'measurement' },
];
const H = (area, v) => [
  `sensor.${area}_humidite`,
  area,
  `${v}`,
  { device_class: 'humidity', unit_of_measurement: '%', state_class: 'measurement' },
];
const L = (area) => [`light.${area}`, area, 'off', { brightness: 200, color_mode: 'brightness', supported_color_modes: ['brightness'] }];
const SHUT = (area, name = 'volet') => [
  `cover.${area}_${name}`,
  area,
  'open',
  { device_class: 'shutter', current_position: 100, supported_features: 15 },
];
const WIN = (area, name = 'fenetre') => [`binary_sensor.${area}_${name}`, area, 'off', { device_class: 'window' }];

/**
 * Rooms watched by a simulated Window Airing (https://github.com/Elwinmage/ha-window-airing): its room sensor and the
 * window contacts of the room. The simulator fills the sensor from the contacts, as the integration does.
 */
export const DEMO_AIRING = [
  ['sensor.sejour_aeration', 'sejour', ['binary_sensor.sejour_baie', 'binary_sensor.sejour_fenetre']],
  ['sensor.cuisine_aeration', 'cuisine', ['binary_sensor.cuisine_fenetre']],
  ['sensor.chambre_1_aeration', 'chambre_1', ['binary_sensor.chambre_1_fenetre']],
  ['sensor.bureau_aeration', 'bureau', ['binary_sensor.bureau_fenetre']],
];
const AIRING = ([id, area, contacts]) => [
  id,
  area,
  '6.5',
  {
    wa_room: true,
    area_id: area,
    unit_of_measurement: '°C',
    windows_open: 0,
    windows_total: contacts.length,
    airing: false,
    raining: false,
    airing_windows: [],
    rain_windows: [],
  },
];

/** [entity_id, area, state, attributes] of every simulated entity; friendly names are added by the simulator. */
export const DEMO_ENTITIES = [
  ...[
    'sejour',
    'cuisine',
    'entree',
    'wc',
    'buanderie',
    'bureau',
    'escalier',
    'garage',
    'chambre_1',
    'chambre_2',
    'chambre_3',
    'couloir',
    'salle_de_bain',
    'chambre_parentale',
  ].map(L),
  ['light.terrasse', 'jardin', 'off', { brightness: 255, color_mode: 'brightness', supported_color_modes: ['brightness'] }],
  T('sejour', 21.4),
  T('cuisine', 22.1),
  T('bureau', 20.6),
  T('chambre_1', 19.2),
  T('chambre_2', 19.5),
  T('chambre_3', 18.9),
  T('chambre_parentale', 19.8),
  T('salle_de_bain', 23.0),
  H('sejour', 48),
  H('salle_de_bain', 64),
  H('chambre_1', 51),
  H('chambre_parentale', 50),
  ['sensor.sejour_co2', 'sejour', '612', { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm', state_class: 'measurement' }],
  ['sensor.exterieur_temperature', 'jardin', '14.5', { device_class: 'temperature', unit_of_measurement: '°C' }],
  ['sensor.piscine_temperature', 'jardin', '24.5', { device_class: 'temperature', unit_of_measurement: '°C' }],
  // shutters and window contacts: one window in these rooms -> linked on their own
  SHUT('cuisine'),
  SHUT('bureau'),
  SHUT('chambre_1'),
  SHUT('chambre_2'),
  SHUT('chambre_3'),
  WIN('cuisine'),
  WIN('chambre_1'),
  WIN('bureau'),
  // two windows in the living room and in the main bedroom: linked by hand in the demo edits
  SHUT('sejour', 'volet_baie'),
  SHUT('sejour', 'volet_ouest'),
  WIN('sejour', 'baie'),
  WIN('sejour', 'fenetre'),
  SHUT('chambre_parentale', 'volet_sud'),
  SHUT('chambre_parentale', 'volet_est'),
  // Window Airing: one room sensor per room it watches, telling which windows are to be closed
  ...DEMO_AIRING.map(AIRING),
  ['binary_sensor.entree_porte', 'entree', 'off', { device_class: 'door' }],
  ['binary_sensor.garage_porte', 'garage', 'off', { device_class: 'garage_door' }],
  // alarms
  ['alarm_control_panel.maison', 'entree', 'disarmed', { code_arm_required: false, supported_features: 3 }],
  ['binary_sensor.buanderie_fuite', 'buanderie', 'off', { device_class: 'moisture' }],
  ['binary_sensor.cuisine_fumee', 'cuisine', 'off', { device_class: 'smoke' }],
  // robots, watering, pool
  ['vacuum.robot', 'garage', 'docked', { battery_level: 100, fan_speed: 'balanced', supported_features: 16383 }],
  ['switch.arrosage_pelouse', 'jardin', 'off', {}],
  ['switch.arrosage_potager', 'jardin', 'off', {}],
  ['switch.arrosage_haie', 'jardin', 'off', {}],
  ['switch.pompe_piscine', 'jardin', 'off', { icon: 'mdi:pump' }],
  ['binary_sensor.robot_piscine', 'jardin', 'off', { icon: 'mdi:robot-vacuum-variant' }],
  ['light.piscine', 'jardin', 'off', { rgb_color: [40, 190, 255], brightness: 220, supported_color_modes: ['rgb'] }],
  ['cover.volet_piscine', 'jardin', 'open', { current_position: 100, device_class: 'shutter' }],
  ['media_player.salon', 'sejour', 'off', { volume_level: 0.3, supported_features: 152463 }],
  // solar panels: what each field of the roof gives (the scenario follows the sun)
  ['sensor.pv_sud_production', 'jardin', '0', { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement' }],
  ['sensor.pv_ouest_production', 'jardin', '0', { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement' }],
  // what each panel of the south field gives, as a per-microinverter sensor does, now and since midnight
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((i) => [
    [
      `sensor.pv_sud_p${i}`,
      'jardin',
      '0',
      { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement', friendly_name: `Panneau sud ${i}` },
    ],
    [
      `sensor.pv_sud_p${i}_jour`,
      'jardin',
      '0',
      {
        device_class: 'energy',
        unit_of_measurement: 'Wh',
        state_class: 'total_increasing',
        friendly_name: `Panneau sud ${i} énergie du jour`,
      },
    ],
  ]),
  // 3D printer of the garage, as Moonraker names its entities
  ['sensor.imprimante_3d_etat', 'garage', 'off', { icon: 'mdi:printer-3d' }],
  ['sensor.imprimante_3d_progression', 'garage', '0', { unit_of_measurement: '%', state_class: 'measurement' }],
  ['sensor.imprimante_3d_restant', 'garage', '0', { device_class: 'duration', unit_of_measurement: 'min' }],
  ['binary_sensor.imprimante_3d_anomalie', 'garage', 'off', { device_class: 'problem' }],
  // the car of the garage, as the integration of a car names its entities; where its tracker says it is while it
  // is away is a place some fifteen kilometres from the demo home (itself nowhere real)
  ['device_tracker.voiture', 'garage', 'home', { source_type: 'gps', latitude: 45.1, longitude: 2.13, icon: 'mdi:car' }],
  ['sensor.voiture_carburant', 'garage', '18', { unit_of_measurement: '%', icon: 'mdi:gas-station' }],
  ['sensor.voiture_messages', 'garage', '0', { icon: 'mdi:car-wrench' }],
  ['sensor.voiture_portes', 'garage', 'SECURED', { icon: 'mdi:car-door-lock' }],
  ['binary_sensor.voiture_feux', 'garage', 'off', { device_class: 'light' }],
  // washing machine and dishwasher: a state and the time they have left
  ['sensor.lave_linge_etat', 'buanderie', 'off', { icon: 'mdi:washing-machine' }],
  ['sensor.lave_linge_restant', 'buanderie', '0', { device_class: 'duration', unit_of_measurement: 'min' }],
  ['sensor.lave_vaisselle_etat', 'cuisine', 'off', { icon: 'mdi:dishwasher' }],
  ['sensor.lave_vaisselle_restant', 'cuisine', '0', { device_class: 'duration', unit_of_measurement: 'min' }],
  ['binary_sensor.frigo_porte', 'cuisine', 'off', { device_class: 'door' }],
  ['sensor.frigo_temperature', 'cuisine', '4.2', { device_class: 'temperature', unit_of_measurement: '°C' }],
  // the camera of the entrance and what it sees
  ['camera.entree', 'entree', 'idle', { friendly_name: 'Caméra entrée', entity_picture: '' }],
  ['binary_sensor.entree_personne', 'entree', 'off', { device_class: 'occupancy', ago: 90 }],
  ['binary_sensor.entree_chat', 'entree', 'off', { device_class: 'occupancy', ago: 23 }],
  // the people of the home and the sensor that says the room each one is in (as Bermuda names it)
  ['person.lea', 'entree', 'home', { friendly_name: 'Léa', device_trackers: ['device_tracker.telephone_lea'] }],
  ['person.hugo', 'entree', 'home', { friendly_name: 'Hugo', device_trackers: ['device_tracker.telephone_hugo'] }],
  ['sensor.telephone_lea_area', 'entree', 'Bureau', { icon: 'mdi:map-marker' }],
  ['sensor.telephone_hugo_area', 'entree', 'Cuisine', { icon: 'mdi:map-marker' }],
  // the power of the house: what the sun gives, what the house takes, what goes to and from the grid
  ['sensor.pv_production', 'jardin', '0', { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement' }],
  ['sensor.maison_puissance', 'garage', '350', { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement' }],
  ['sensor.reseau_puissance', 'garage', '350', { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement' }],
  // the price of electricity: a Tempo offer, off-peak hours at night (pricing.js)
  ['sensor.prix_electricite', 'garage', '0.1296', { unit_of_measurement: '€/kWh', friendly_name: 'Prix de l’électricité' }],
  ['sensor.rte_tempo_couleur_actuelle', 'garage', 'Bleu', { friendly_name: 'Tempo aujourd’hui' }],
  ['sensor.rte_tempo_couleur_demain', 'garage', 'Blanc', { friendly_name: 'Tempo demain' }],
];
