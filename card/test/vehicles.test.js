import { afterEach, describe, expect, it } from 'vitest';

import {
  CHIP,
  DEFAULT_VEHICLE,
  LIFT,
  VEHICLES,
  bearingDeg,
  chipSpots,
  discoverVehicle,
  distanceKm,
  distanceText,
  drawableVehicle,
  elapsedText,
  energyOf,
  guessSilhouette,
  lockedOf,
  newVehicle,
  normalizeVehicle,
  paintOf,
  placed,
  presenceOf,
  problemsOf,
  roofShare,
  setVehicleCatalog,
  sideProfile,
  vehicleAlarms,
  vehicleModel,
  vehicleState,
} from '../src/vehicles.js';

const car = (over = {}) => normalizeVehicle({ id: 'v1', ...over });
const st = (entity_id, state, attributes = {}, last_changed = '2026-12-04T08:00:00Z') => ({ entity_id, state, attributes, last_changed });
const VAN = {
  name: { en: 'Van', fr: 'Fourgon' },
  keywords: ['van', 'fourgon'],
  length: 5.4,
  width: 2.05,
  height: 2.5,
  wheelbase: 3.3,
  wheel: 0.7,
  hood: 0.12,
  windscreen: 0.08,
  rear_window: 0.01,
  deck: 0,
  belt: 0.45,
};

afterEach(() => setVehicleCatalog({}));

describe('a vehicle', () => {
  it('fills in its defaults and keeps its numbers in range', () => {
    expect(newVehicle('v1').model).toBe(DEFAULT_VEHICLE);
    const odd = normalizeVehicle({ id: 'v', model: 7, rot: -90, color: 'red', energy_kind: 'steam', energy_min: 'low', presence: 3 });
    expect(odd.model).toBe(DEFAULT_VEHICLE);
    expect(odd.rot).toBe(270);
    expect(odd.color).toBe('');
    expect(odd.energy_kind).toBe('auto');
    expect(odd.energy_min).toBe(null);
    expect(odd.presence).toBe('');
    expect(normalizeVehicle({ id: 'v', color: '#AABBCC', energy_min: '12' })).toMatchObject({ color: '#aabbcc', energy_min: 12 });
    expect(normalizeVehicle(null).id).toBe('car');
    // a car is raised or sunk within what a slab or a ramp asks for
    expect(normalizeVehicle({ id: 'v', lift: 0.15, base: '1.2' })).toMatchObject({ lift: 0.15, base: 1.2 });
    expect(normalizeVehicle({ id: 'v', lift: 99 }).lift).toBe(LIFT[1]);
    expect(normalizeVehicle({ id: 'v', lift: -99 }).lift).toBe(LIFT[0]);
    expect(normalizeVehicle({ id: 'v', lift: 'high', base: null })).toMatchObject({ lift: 0, base: 0 });
    expect(placed(car())).toBe(false);
    expect(placed(car({ at: [1, 2] }))).toBe(true);
  });
});

describe('the silhouettes', () => {
  it('are the ones of the card, each holding together', () => {
    expect(VEHICLES.map((m) => m.id)).toEqual(['city-car', 'hatchback', 'sedan', 'estate', 'suv', 'coupe', 'convertible']);
    for (const m of VEHICLES) {
      expect(roofShare(m), m.id).toBeGreaterThan(0.2);
      expect(m.wheelbase + m.wheel, m.id).toBeLessThan(m.length);
      expect(m.wheel, m.id).toBeLessThan(m.belt * m.height);
    }
    expect(vehicleModel('suv').height).toBe(1.68);
    expect(vehicleModel('hovercraft').id).toBe(DEFAULT_VEHICLE);
  });

  it('take the entries of the catalog, by id', () => {
    setVehicleCatalog(
      {
        van: VAN,
        suv: { ...VAN, name: { en: 'Tall SUV' }, keywords: ['suv'], height: 1.8, roof: 'hard', color: '#112233', top: 'black' },
        broken: { ...VAN, wheelbase: 9 },
        newer: { name: { en: 'Hover' }, lift: 2 },
      },
      'fr',
    );
    expect(VEHICLES.map((m) => m.id)).toEqual(['city-car', 'hatchback', 'sedan', 'estate', 'suv', 'coupe', 'convertible', 'van']);
    expect(vehicleModel('van')).toMatchObject({ name: 'Fourgon', rearWindow: 0.01, clearance: 0.16, roof: 'hard', icon: 'mdi:car-side' });
    // an entry of the catalog replaces the silhouette of the card that carries its id
    expect(vehicleModel('suv')).toMatchObject({ name: 'Tall SUV', height: 1.8, color: '#112233', top: '' });
    setVehicleCatalog();
    expect(vehicleModel('suv').name).toBe('SUV');
    expect(VEHICLES).toHaveLength(7);
  });

  it('refuse an entry that does not hold together', () => {
    expect(drawableVehicle(VAN)).toBe(true);
    expect(drawableVehicle(null)).toBe(false);
    expect(drawableVehicle({ ...VAN, length: '5' })).toBe(false);
    expect(drawableVehicle({ ...VAN, clearance: 0 })).toBe(false);
    expect(drawableVehicle({ ...VAN, roof: 'glass' })).toBe(false);
    expect(drawableVehicle({ ...VAN, width: 6 })).toBe(false);
    expect(drawableVehicle({ ...VAN, wheel: 1.2 })).toBe(false);
    expect(drawableVehicle({ ...VAN, clearance: 0.4 })).toBe(false);
    expect(drawableVehicle({ ...VAN, belt: 0.95 })).toBe(false);
    expect(drawableVehicle({ ...VAN, length: 0.9, wheelbase: 0.3, wheel: 0.25, width: 0.6 })).toBe(false);
    // the shares of the length leave room for a roof, unless the car has none
    const crowded = { ...VAN, hood: 0.5, windscreen: 0.3, rear_window: 0.19 };
    expect(drawableVehicle(crowded)).toBe(false);
    expect(drawableVehicle({ ...crowded, roof: 'none' })).toBe(true);
  });

  it('are found from what describes a car', () => {
    expect(guessSilhouette('X3 xDrive20d G01')).toBe('suv');
    expect(guessSilhouette('BMW 420i Cabrio')).toBe('convertible');
    expect(guessSilhouette('320d Touring')).toBe('estate');
    expect(guessSilhouette('Model 3')).toBe(null);
    // the longest word wins: a Mini that is a cabrio is a convertible
    setVehicleCatalog({ 'city-car': { ...VAN, length: 3.8, wheelbase: 2.5, width: 1.7, height: 1.5, belt: 0.58, keywords: ['mini'] } });
    expect(guessSilhouette('MINI Cooper')).toBe('city-car');
    expect(guessSilhouette('MINI Cooper Cabrio')).toBe('convertible');
  });

  it('give their outline seen from the side', () => {
    const suv = vehicleModel('suv');
    const p = sideProfile(suv);
    expect(p.x.front).toBeCloseTo(2.36, 6);
    expect(p.x.rear).toBeCloseTo(-2.36, 6);
    // nose, bonnet, windscreen, roof, rear window, boot: in that order along the car
    expect(p.x.front > p.x.screen && p.x.screen > p.x.roofFront && p.x.roofFront > p.x.roofRear && p.x.roofRear > p.x.deck).toBe(true);
    expect(p.x.deck).toBeGreaterThan(p.x.rear);
    expect(p.belt).toBeCloseTo(1.008, 6);
    expect(p.top).toBe(1.68);
    expect(p.floor).toBe(0.2);
    expect(p.axles).toEqual([-1.43, 1.43]);
    expect(p.radius).toBeCloseTo(0.37, 6);
    expect(p.arch).toBeGreaterThan(p.radius);
    expect(p.cabin).toHaveLength(4);
    // the body stays between the floor and the belt line, within the length
    for (const [x, y] of p.body) {
      expect(x).toBeGreaterThanOrEqual(p.x.rear);
      expect(x).toBeLessThanOrEqual(p.x.front);
      expect(y).toBeGreaterThanOrEqual(p.floor);
      expect(y).toBeLessThanOrEqual(p.belt + 1e-9);
    }
    // walked anticlockwise: its area is positive
    const area = p.body.reduce((sum, [x, y], i) => {
      const [nx, ny] = p.body[(i + 1) % p.body.length];
      return sum + (x * ny - nx * y) / 2;
    }, 0);
    expect(area).toBeGreaterThan(2);
    expect(sideProfile({ ...suv, roof: 'none' }).cabin).toEqual([]);
    // a silhouette of the catalog without a clearance gets the usual one
    expect(sideProfile({ ...suv, clearance: undefined }).floor).toBe(0.16);
    // windows too long for the car: the roof is squeezed to nothing rather than turned inside out
    const squeezed = sideProfile({ ...suv, rearWindow: 0.9 });
    expect(squeezed.x.roofRear).toBe(squeezed.x.roofFront);
  });
});

describe('what a car is doing', () => {
  it('is at home or away, by what follows it', () => {
    expect(presenceOf(null)).toBe(null);
    expect(presenceOf(st('device_tracker.x3', 'unavailable'))).toBe(null);
    expect(presenceOf(st('device_tracker.x3', 'home'))).toBe(true);
    expect(presenceOf(st('device_tracker.x3', 'not_home'))).toBe(false);
    expect(presenceOf(st('device_tracker.x3', 'Bureau'))).toBe(false);
    expect(presenceOf(st('person.elwin', 'home'))).toBe(true);
    expect(presenceOf(st('binary_sensor.car_in_garage', 'on'))).toBe(true);
    expect(presenceOf(st('input_boolean.car_home', 'off'))).toBe(false);
  });

  it('counts the problems it reports', () => {
    expect(problemsOf(null)).toBe(0);
    expect(problemsOf(st('sensor.x3_check_control_messages', '0'))).toBe(0);
    expect(problemsOf(st('sensor.x3_check_control_messages', '2'))).toBe(2);
    expect(problemsOf(st('sensor.x3_check_control_messages', 'unknown'))).toBe(0);
    expect(problemsOf(st('binary_sensor.car_problem', 'on'))).toBe(1);
    expect(problemsOf(st('binary_sensor.car_problem', 'off'))).toBe(0);
    expect(problemsOf(st('sensor.car_status', 'Engine warning'))).toBe(1);
    expect(problemsOf(st('sensor.car_status', 'ok'))).toBe(0);
  });

  it('reads its tank or its battery, and says when it runs low', () => {
    expect(energyOf(car(), null)).toBe(null);
    expect(energyOf(car(), st('sensor.x3_fuel', 'unavailable'))).toBe(null);
    expect(energyOf(car(), st('sensor.x3_fuel', 'full'))).toBe(null);
    expect(energyOf(car(), st('sensor.x3_tank_level', '12', { unit_of_measurement: '%' }))).toEqual({
      level: 12,
      unit: '%',
      kind: 'fuel',
      min: 15,
      low: true,
    });
    // litres and a range have their own usual level
    expect(energyOf(car(), st('sensor.x3_tank', '9', { unit_of_measurement: 'L' }))).toMatchObject({ min: 8, low: false });
    expect(energyOf(car(), st('sensor.x3_range', '45', { unit_of_measurement: 'km' }))).toMatchObject({ min: 60, low: true });
    expect(energyOf(car(), st('sensor.x3_tank', '9'))).toMatchObject({ unit: '', min: 15, low: true });
    // the level of the user wins over the usual one
    expect(energyOf(car({ energy_min: 25 }), st('sensor.x3_tank_level', '20', { unit_of_measurement: '%' }))).toMatchObject({
      min: 25,
      low: true,
    });
    // a battery is known by its class or its name, unless the user says otherwise
    expect(energyOf(car(), st('sensor.i4_level', '80', { unit_of_measurement: '%', device_class: 'battery' })).kind).toBe('battery');
    expect(energyOf(car(), st('sensor.i4_battery_hv_state_of_charge', '80')).kind).toBe('battery');
    expect(energyOf(car({ energy_kind: 'fuel' }), st('sensor.i4_soc', '80')).kind).toBe('fuel');
    expect(energyOf(car({ energy_kind: 'battery' }), st('sensor.x3_tank', '80')).kind).toBe('battery');
  });

  it('measures how far it went, and which way', () => {
    expect(distanceKm(43.6, 1.44, 43.6, 1.44)).toBe(0);
    // Toulouse - Bordeaux, as the crow flies
    expect(distanceKm(43.6045, 1.444, 44.8378, -0.5792)).toBeGreaterThan(205);
    expect(distanceKm(43.6045, 1.444, 44.8378, -0.5792)).toBeLessThan(215);
    expect(distanceKm(43.6, 1.44, undefined, 1.44)).toBe(null);
    expect(bearingDeg(43, 1, 44, 1)).toBeCloseTo(0, 6);
    expect(bearingDeg(43, 1, 43, 2)).toBeGreaterThan(89);
    expect(bearingDeg(43, 1, 43, 2)).toBeLessThan(90);
    expect(bearingDeg(43, 1, 42, 1)).toBeCloseTo(180, 6);
    expect(bearingDeg(43, 1, 43, 0)).toBeGreaterThan(270);
    expect(bearingDeg(43, 1, null, 0)).toBe(null);
    expect(distanceText(0.84)).toBe('840 m');
    expect(distanceText(4.24)).toBe('4.2 km');
    expect(distanceText(42.4)).toBe('42 km');
    expect(distanceText(null)).toBe('');
    expect(elapsedText(20000)).toBe('1 min');
    expect(elapsedText(12 * 60000)).toBe('12 min');
    expect(elapsedText(185 * 60000)).toBe('3 h 05');
    expect(elapsedText(50 * 3600000)).toEqual({ days: 2 });
    expect(elapsedText(NaN)).toBe('');
  });

  it('says whether it is locked', () => {
    // the words of BavarianData: only some doors locked is a car someone can open
    expect(lockedOf(st('sensor.x3_doors', 'SECURED'))).toBe(true);
    expect(lockedOf(st('sensor.x3_doors', 'LOCKED'))).toBe(true);
    expect(lockedOf(st('sensor.x3_doors', 'UNLOCKED'))).toBe(false);
    expect(lockedOf(st('sensor.x3_doors', 'SELECTIVE-LOCKED'))).toBe(false);
    expect(lockedOf(st('sensor.x3_doors', 'selectivelocked'))).toBe(false);
    expect(lockedOf(st('sensor.x3_doors', 'INVALID'))).toBe(null);
    expect(lockedOf(st('sensor.x3_doors', 'unknown'))).toBe(null);
    // a lock of Home Assistant; a contact of the kind `lock` is on when it is open
    expect(lockedOf(st('lock.car', 'locked'))).toBe(true);
    expect(lockedOf(st('lock.car', 'unlocked'))).toBe(false);
    expect(lockedOf(st('lock.car', 'jammed'))).toBe(false);
    expect(lockedOf(st('lock.car', 'locking'))).toBe(null);
    expect(lockedOf(st('binary_sensor.car_lock', 'on'))).toBe(false);
    expect(lockedOf(st('binary_sensor.car_lock', 'off'))).toBe(true);
    expect(lockedOf(st('binary_sensor.car_lock', 'odd'))).toBe(null);
    expect(lockedOf(st('input_boolean.car_locked', 'on'))).toBe(true);
    expect(lockedOf(st('input_boolean.car_locked', 'off'))).toBe(false);
    expect(lockedOf(st('input_boolean.car_locked', 'odd'))).toBe(null);
    expect(lockedOf(undefined)).toBe(null);
    const v = car({ lock: 'sensor.x3_doors' });
    expect(vehicleState(v, { 'sensor.x3_doors': st('sensor.x3_doors', 'UNLOCKED') }).locked).toBe(false);
    expect(vehicleState(v, {}).locked).toBe(null);
    expect(vehicleState(car(), {}).locked).toBe(null);
  });

  it('puts it all together', () => {
    const v = car({
      presence: 'device_tracker.x3',
      problem: 'sensor.x3_ccm',
      energy: 'sensor.x3_tank_level',
      lights: 'binary_sensor.x3_lights',
      roof: 'sensor.cab_roof',
    });
    const home = { latitude: 43.46, longitude: 1.345 };
    const parked = vehicleState(
      v,
      {
        'device_tracker.x3': st('device_tracker.x3', 'home', { latitude: 43.46, longitude: 1.345 }),
        'sensor.x3_ccm': st('sensor.x3_ccm', '0'),
        'sensor.x3_tank_level': st('sensor.x3_tank_level', '63', { unit_of_measurement: '%' }),
        'binary_sensor.x3_lights': st('binary_sensor.x3_lights', 'off'),
        'sensor.cab_roof': st('sensor.cab_roof', 'CLOSEDSECURED'),
      },
      home,
    );
    expect(parked).toMatchObject({
      present: true,
      away: false,
      problem: false,
      low: false,
      lights: false,
      roofOpen: false,
      distanceKm: null,
    });
    expect(parked.since).toBe(Date.parse('2026-12-04T08:00:00Z'));
    const out = vehicleState(
      v,
      {
        'device_tracker.x3': st('device_tracker.x3', 'not_home', { latitude: 43.6045, longitude: 1.444 }),
        'sensor.x3_ccm': st('sensor.x3_ccm', '1'),
        'sensor.x3_tank_level': st('sensor.x3_tank_level', '9', { unit_of_measurement: '%' }),
        'binary_sensor.x3_lights': st('binary_sensor.x3_lights', 'on'),
        'sensor.cab_roof': st('sensor.cab_roof', 'OPENSECURED'),
      },
      home,
    );
    expect(out).toMatchObject({ present: false, away: true, problem: true, problems: 1, low: true, lights: true, roofOpen: true });
    expect(out.distanceKm).toBeGreaterThan(15);
    expect(out.distanceKm).toBeLessThan(20);
    expect(out.bearing).toBeGreaterThan(0);
    expect(out.bearing).toBeLessThan(90);
    // nothing follows the car: it is drawn at home, and nothing is raised
    expect(vehicleState(car(), {})).toMatchObject({ present: null, away: false, problem: false, energy: null, low: false, since: null });
    // away without a position, or without a home to measure from: no distance
    const lost = { 'device_tracker.x3': st('device_tracker.x3', 'not_home') };
    expect(vehicleState(v, lost, home)).toMatchObject({ away: true, distanceKm: null, bearing: null });
    expect(vehicleState(v, { 'device_tracker.x3': st('device_tracker.x3', 'not_home', { latitude: 1, longitude: 1 }) })).toMatchObject({
      distanceKm: null,
    });
    // a roof given by a cover or by a contact
    expect(vehicleState(car({ roof: 'cover.top' }), { 'cover.top': st('cover.top', 'open') }).roofOpen).toBe(true);
    expect(vehicleState(car({ roof: 'binary_sensor.top' }), { 'binary_sensor.top': st('binary_sensor.top', 'on') }).roofOpen).toBe(true);
    expect(vehicleState(car({ roof: 'cover.top' }), { 'cover.top': st('cover.top', 'closed') }).roofOpen).toBe(false);
  });

  it('is drawn in the colour of the user, else of its paint, else of its silhouette', () => {
    const picture = { 'image.x3': st('image.x3', '2026-12-01', { paint_color: '#1A2B3C' }) };
    expect(paintOf(car({ color: '#ff0000', image: 'image.x3' }), picture)).toBe('#ff0000');
    expect(paintOf(car({ image: 'image.x3' }), picture)).toBe('#1a2b3c');
    expect(paintOf(car({ image: 'image.x3', model: 'suv' }), { 'image.x3': st('image.x3', 'x', { paint_color: 'grey' }) })).toBe('#2f3a4a');
    expect(paintOf(car({ model: 'convertible' }), {})).toBe('#e9eaec');
  });

  it('raises one alarm per vehicle in trouble', () => {
    const states = {
      'sensor.x3_ccm': st('sensor.x3_ccm', '2'),
      'sensor.cab_ccm': st('sensor.cab_ccm', '0'),
    };
    const list = [
      { id: 'a', problem: 'sensor.x3_ccm' },
      { id: 'b', problem: 'sensor.cab_ccm' },
      { id: 'c', problem: 'sensor.x3_ccm' },
      { id: 'd', problem: 'sensor.gone' },
      { id: 'e' },
      { id: 'f', problem: 'sensor.x3_ccm', hidden: true },
    ];
    expect(vehicleAlarms(list, states)).toEqual(['sensor.x3_ccm']);
    expect(vehicleAlarms(null, states)).toEqual([]);
  });
});

describe('the entities of a car', () => {
  const reg = (device_id, translation_key = null) => ({ device_id, translation_key });
  const bmw = {
    entities: {
      'device_tracker.x3': reg('d1', 'car'),
      'sensor.x3_check_control': reg('d1', 'vehicle_status_checkcontrolmessages'),
      'sensor.x3_tank_pct': reg('d1', 'vehicle_drivetrain_fuelsystem_level'),
      'sensor.x3_tank_l': reg('d1', 'vehicle_drivetrain_fuelsystem_remainingfuel'),
      'binary_sensor.x3_lights': reg('d1', 'vehicle_body_lights_isrunningon'),
      'image.x3': reg('d1', 'vehicle_image'),
      'sensor.x3_never_seen': reg('d1', 'vehicle_cabin_convertible_roofstatus'),
      'sensor.x3_doors': reg('d1', 'vehicle_cabin_door_status'),
      'sensor.x3_door_lock': reg('d1', 'vehicle_cabin_door_lock_status'),
      'sensor.other_car': reg('d2', 'vehicle_drivetrain_fuelsystem_level'),
      'sensor.orphan': { device_id: null },
    },
    devices: { d1: { name: 'X3 xDrive20d', model: 'X3 xDrive20d', hw_version: 'G01' } },
    states: {
      'device_tracker.x3': st('device_tracker.x3', 'home'),
      'sensor.x3_check_control': st('sensor.x3_check_control', '0'),
      'sensor.x3_tank_pct': st('sensor.x3_tank_pct', '60'),
      'sensor.x3_tank_l': st('sensor.x3_tank_l', '40'),
      'binary_sensor.x3_lights': st('binary_sensor.x3_lights', 'off'),
      'sensor.x3_doors': st('sensor.x3_doors', 'SECURED'),
      'sensor.x3_door_lock': st('sensor.x3_door_lock', 'SECURED'),
      'image.x3': st('image.x3', 'x', { paint_color: '#0a0a0a', vehicle_basic_data: { model_name: 'X3 xDrive20d', body_type: 'G01' } }),
      'sensor.other_car': st('sensor.other_car', '10'),
      'sensor.orphan': st('sensor.orphan', '1'),
    },
  };

  it('are found by the names BavarianData gives them', () => {
    expect(discoverVehicle('sensor.x3_tank_l', bmw)).toEqual({
      presence: 'device_tracker.x3',
      problem: 'sensor.x3_check_control',
      energy: 'sensor.x3_tank_pct', // the share first: its usual level reads the same on every car
      lights: 'binary_sensor.x3_lights',
      lock: 'sensor.x3_doors',
      image: 'image.x3',
      name: 'X3 xDrive20d',
      model: 'suv',
    });
    // an entity without a device, or one Home Assistant does not know, leads nowhere
    expect(discoverVehicle('sensor.orphan', bmw)).toEqual({});
    expect(discoverVehicle('sensor.nope', bmw)).toEqual({});
    expect(discoverVehicle('sensor.nope', null)).toEqual({});
  });

  it('are found by their kind with any other integration', () => {
    const other = {
      entities: {
        'device_tracker.zoe': reg('z'),
        'binary_sensor.zoe_fault': reg('z'),
        'sensor.zoe_battery': reg('z'),
        'sensor.zoe_mileage': reg('z'),
        'lock.zoe': reg('z'),
        'image.zoe': reg('z'),
      },
      devices: { z: { name: 'Zoe', name_by_user: 'La Zoé', model: 'Zoe R135' } },
      states: {
        'device_tracker.zoe': st('device_tracker.zoe', 'home'),
        'binary_sensor.zoe_fault': st('binary_sensor.zoe_fault', 'off', { device_class: 'problem' }),
        'sensor.zoe_battery': st('sensor.zoe_battery', '70', { device_class: 'battery' }),
        'sensor.zoe_mileage': st('sensor.zoe_mileage', '12000'),
        'lock.zoe': st('lock.zoe', 'locked'),
        'image.zoe': st('image.zoe', 'x'),
      },
    };
    expect(discoverVehicle('device_tracker.zoe', other)).toEqual({
      presence: 'device_tracker.zoe',
      problem: 'binary_sensor.zoe_fault',
      energy: 'sensor.zoe_battery',
      lock: 'lock.zoe',
      image: 'image.zoe',
      name: 'La Zoé',
    });
    // a fuel level is known by its name, and the description of the tracker names the silhouette
    const diesel = {
      entities: { 'device_tracker.cab': reg('c'), 'sensor.cab_fuel_level': reg('c') },
      states: {
        'device_tracker.cab': st('device_tracker.cab', 'home', { vehicle_basic_data: { model_name: '420i', body_type: 'F33' } }),
        'sensor.cab_fuel_level': st('sensor.cab_fuel_level', '30'),
      },
    };
    expect(discoverVehicle('sensor.cab_fuel_level', diesel)).toEqual({
      presence: 'device_tracker.cab',
      energy: 'sensor.cab_fuel_level',
      name: '420i',
    });
    setVehicleCatalog({
      convertible: {
        ...VAN,
        length: 4.7,
        wheelbase: 2.85,
        width: 1.85,
        height: 1.38,
        wheel: 0.67,
        belt: 0.64,
        roof: 'soft',
        keywords: ['cabrio', 'f33'],
      },
    });
    expect(discoverVehicle('sensor.cab_fuel_level', diesel).model).toBe('convertible');
  });
});

describe('the chips of the cars that are away', () => {
  const W = 1000;
  const H = 600;
  const EPS = 1e-6; // (the edge itself, give or take the rounding of a sine)
  const inside = ([x, y]) => x >= CHIP.side - EPS && x <= W - CHIP.side + EPS && y >= CHIP.top - EPS && y <= H - CHIP.bottom + EPS;

  it('stand at the edge of the view, on the side each car is', () => {
    const [east, north, west, south] = chipSpots(
      [
        [1, 0],
        [0, -1],
        [-1, 0],
        [0, 1],
      ],
      W,
      H,
    );
    expect(east).toEqual([W - CHIP.side, H / 2]);
    expect(north).toEqual([W / 2, CHIP.top]);
    expect(west).toEqual([CHIP.side, H / 2]);
    expect(south).toEqual([W / 2, H - CHIP.bottom]);
    // on a slant: the first edge met
    const [ne] = chipSpots([[Math.SQRT1_2, -Math.SQRT1_2]], W, H);
    expect(ne[1]).toBeCloseTo(CHIP.top);
    expect(ne[0]).toBeCloseTo(W / 2 + (H / 2 - CHIP.top));
    for (let a = 0; a < 360; a += 7) {
      const rad = (a * Math.PI) / 180;
      expect(inside(chipSpots([[Math.cos(rad), Math.sin(rad)]], W, H)[0])).toBe(true);
    }
  });

  it('stack in a corner when nobody knows where the cars are', () => {
    const spots = chipSpots([null, null, [NaN, 0], [0, 0]], W, H);
    expect(spots[0]).toEqual([W - CHIP.side, H - CHIP.bottom]);
    expect(spots[1]).toEqual([W - CHIP.side, H - CHIP.bottom - CHIP.h - 4]);
    expect(spots[2][1]).toBe(H - CHIP.bottom - 2 * (CHIP.h + 4));
    expect(spots[3][1]).toBe(H - CHIP.bottom - 3 * (CHIP.h + 4));
    expect(chipSpots(null, W, H)).toEqual([]);
  });

  it('never lie over one another', () => {
    const same = chipSpots([[1, 0], [1, 0.01], [1, -0.01], [0, -1], [0.01, -1], null, [0.9, 0.9]], W, H);
    for (let i = 0; i < same.length; i++)
      for (let j = i + 1; j < same.length; j++)
        expect(Math.abs(same[i][0] - same[j][0]) >= CHIP.w || Math.abs(same[i][1] - same[j][1]) >= CHIP.h).toBe(true);
    // a second chip at the top goes down, one at the bottom goes up
    expect(same[4][1]).toBeGreaterThan(same[3][1]);
    const low = chipSpots(
      [
        [0, 1],
        [0, 1],
      ],
      W,
      H,
    );
    expect(low[1][1]).toBeLessThan(low[0][1]);
  });

  it('keep to the middle of a view too small to hold them', () => {
    expect(chipSpots([[1, 0], null], 100, 80)).toEqual([
      [50, 40],
      [50, 40 + CHIP.h + 4],
    ]);
  });
});
