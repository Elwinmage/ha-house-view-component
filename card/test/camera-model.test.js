import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  cameraAim,
  cameraModels,
  cameraSpec,
  guessDetectors,
  cameraStem,
  deviceDetectors,
  camDetectors,
  frigateCameras,
  frigateTwin,
  matchModel,
  normalizeCamera,
  seenKinds,
  DEFAULT_SPEC,
} from '../src/cameras.js';
import { coneGeometry, buildCameraRigs } from '../src/engine/cameras-3d.js';

const catalog = {
  chair: { category: 'seating', parts: [] },
  'reolink-rlc-810a': { category: 'camera', camera: { brand: 'Reolink', models: ['RLC-810A'], hfov: 87, vfov: 47, range: 30 } },
  'reolink-rlc-81': { category: 'camera', camera: { brand: 'Reolink', models: ['RLC-81'], hfov: 80 } },
  'reolink-duo-2-poe': {
    category: 'camera',
    camera: { brand: 'Reolink', models: ['Reolink Duo 2 PoE', 'IPC_529B17B8MP'], hfov: 180, vfov: 60, range: 30 },
  },
  'reolink-duo-2': { category: 'camera', camera: { brand: 'Reolink', models: ['Reolink Duo 2'], hfov: 170, vfov: 50, range: 30 } },
  'tapo-c200': { category: 'camera', camera: { brand: 'TP-Link', models: ['Tapo C200', 'C200'], hfov: 360, vfov: 114, range: 9 } },
};

describe('model and field of view of a camera', () => {
  it('keeps the cameras of the catalog', () => {
    expect(Object.keys(cameraModels(catalog))).toEqual([
      'reolink-rlc-810a',
      'reolink-rlc-81',
      'reolink-duo-2-poe',
      'reolink-duo-2',
      'tapo-c200',
    ]);
    expect(cameraModels(null)).toEqual({});
  });

  it('finds the model from the device, the longest name winning', () => {
    const models = cameraModels(catalog);
    expect(matchModel(models, { manufacturer: 'Reolink', model: 'RLC-810A' })).toBe('reolink-rlc-810a');
    expect(matchModel(models, { manufacturer: 'Reolink', model: 'RLC-811A' })).toBe('reolink-rlc-81');
    expect(matchModel(models, { manufacturer: 'TP-Link', model: 'Tapo C200' })).toBe('tapo-c200');
    expect(matchModel(models, { manufacturer: 'Hikvision', model: 'RLC-810A' })).toBe('');
    expect(matchModel(models, null)).toBe('');
    // a dual-lens Duo 2 PoE, by its model or by its hardware id alone; the plain Duo 2 is not taken for it
    expect(matchModel(models, { manufacturer: 'Reolink', model: 'Reolink Duo 2 PoE' })).toBe('reolink-duo-2-poe');
    expect(matchModel(models, { manufacturer: 'Reolink', model: '', hw_version: 'IPC_529B17B8MP' })).toBe('reolink-duo-2-poe');
    expect(matchModel(models, { manufacturer: 'Reolink', model: 'Reolink Duo 2' })).toBe('reolink-duo-2');
  });

  it('takes the lens set by hand, else the model, else a common one', () => {
    expect(cameraSpec(normalizeCamera({}), catalog['reolink-rlc-810a'])).toEqual({ hfov: 87, vfov: 47, range: 30 });
    expect(cameraSpec(normalizeCamera({ fov: 120, range: 5 }), catalog['reolink-rlc-810a'])).toEqual({ hfov: 120, vfov: 47, range: 5 });
    expect(cameraSpec(normalizeCamera({}), null)).toEqual(DEFAULT_SPEC);
  });

  it('looks out of its wall, turned by its aim', () => {
    const a = cameraAim(normalizeCamera({ aim: 90, tilt: 30 }), [0, 1]);
    expect(a.yaw).toBeCloseTo(Math.PI / 2);
    expect(a.tilt).toBeCloseTo(Math.PI / 6);
    expect(cameraAim(normalizeCamera({}), [1, 0]).yaw).toBeCloseTo(Math.PI / 2);
  });

  it('keeps its numbers in range', () => {
    const c = normalizeCamera({ aim: 999, tilt: -99, fov: 3, range: 500, cone: false });
    expect([c.aim, c.tilt, c.fov, c.range, c.cone]).toEqual([180, -30, 10, 60, false]);
    expect(normalizeCamera({}).cone).toBe(true);
  });

  it('guesses the detectors of Reolink and Frigate', () => {
    const ids = [
      'binary_sensor.front_person',
      'binary_sensor.front_vehicle',
      'binary_sensor.front_animal',
      'binary_sensor.yard_dog_occupancy',
    ];
    expect(guessDetectors('camera.front', ids)).toEqual({
      person: 'binary_sensor.front_person',
      car: 'binary_sensor.front_vehicle',
      animal: 'binary_sensor.front_animal',
    });
    expect(guessDetectors('camera.yard', ids)).toEqual({ dog: 'binary_sensor.yard_dog_occupancy' });
  });

  it('matches the popular cameras of the builtin catalog', () => {
    const dir = new URL('../../custom_components/house_view/catalog_builtin_objects/items/', import.meta.url);
    const entries = Object.fromEntries(
      readdirSync(dir).map((id) => [id, JSON.parse(readFileSync(new URL(`${id}/object.json`, dir), 'utf8'))]),
    );
    const models = cameraModels(entries);
    const cases = [
      ['Ubiquiti Inc.', 'UVC G4 Bullet', 'unifi-g4-bullet'],
      ['Ubiquiti', 'G4 Doorbell Pro', 'unifi-g4-doorbell-pro'],
      ['Ring', 'Stick Up Cam Battery', 'ring-outdoor-cam'],
      ['Google Nest', 'Cam (battery)', 'nest-cam-battery'],
      ['TP-Link', 'Tapo C200', 'tapo-c200'],
      ['Immedia', 'Outdoor 4', 'blink-outdoor-4'],
      ['Anker', 'T8160', 'eufycam-3-s330'],
      ['EZVIZ', 'CS-H8c-R100-1J4WKFL', 'ezviz-h8c'],
    ];
    for (const [manufacturer, model, id] of cases) expect(matchModel(models, { manufacturer, model })).toBe(id);
  });

  it('lists the kinds seen', () => {
    expect(seenKinds({ person: { seen: true }, dog: { seen: true }, car: { seen: false } })).toEqual(['person', 'dog']);
  });

  it('draws a field of view and turns it red', () => {
    const geo = coneGeometry(90, 50, 10);
    expect(geo.attributes.position.count).toBeGreaterThan(100);
    const rigs = buildCameraRigs([{ id: 'c', pos: [0, 2, 0], yaw: 0, tilt: 0.3, hfov: 90, vfov: 50, range: 10, cone: true, entry: null }]);
    expect(rigs.count).toBe(1);
    rigs.setAlerts({ c: true });
    expect(rigs.animated).toBe(true);
    rigs.tick(1);
    rigs.dispose();
  });
});

describe('detectors of a camera from Reolink or Frigate', () => {
  const states = Object.fromEntries(
    [
      'camera.drive_fluent',
      'camera.drive_clear',
      'binary_sensor.drive_person',
      'binary_sensor.drive_vehicle',
      'binary_sensor.drive_animal',
      'camera.allee',
      'binary_sensor.allee_person_occupancy',
      'binary_sensor.allee_car_occupancy',
      'binary_sensor.allee_cat_occupancy',
      'camera.yard_main',
      'binary_sensor.renamed_someone',
    ].map((id) => [id, { entity_id: id, state: 'off', attributes: {} }]),
  );
  const entities = {
    'camera.drive_fluent': { entity_id: 'camera.drive_fluent', device_id: 'd1', platform: 'reolink' },
    'binary_sensor.drive_person': {
      entity_id: 'binary_sensor.drive_person',
      device_id: 'd1',
      platform: 'reolink',
      translation_key: 'person',
    },
    'binary_sensor.drive_vehicle': { entity_id: 'binary_sensor.drive_vehicle', device_id: 'd1', platform: 'reolink' },
    'camera.allee': { entity_id: 'camera.allee', device_id: 'd2', platform: 'frigate' },
    'camera.yard_main': { entity_id: 'camera.yard_main', device_id: 'd3', platform: 'reolink' },
    'binary_sensor.renamed_someone': { entity_id: 'binary_sensor.renamed_someone', device_id: 'd3', translation_key: 'person' },
  };
  const hass = { states, entities };

  it('strips the stream of a Reolink camera', () => {
    expect(cameraStem('drive_fluent')).toBe('drive');
    expect(cameraStem('drive_snapshots_clear_lens_0')).toBe('drive');
    expect(guessDetectors('camera.drive_clear', Object.keys(states))).toMatchObject({
      person: 'binary_sensor.drive_person',
      car: 'binary_sensor.drive_vehicle',
    });
  });

  it('reads the detectors of the device of the camera', () => {
    expect(deviceDetectors('camera.drive_fluent', entities)).toEqual({
      person: 'binary_sensor.drive_person',
      car: 'binary_sensor.drive_vehicle',
    });
    expect(deviceDetectors('camera.yard_main', entities)).toEqual({ person: 'binary_sensor.renamed_someone' });
    expect(deviceDetectors('camera.none', entities)).toEqual({});
    expect(camDetectors('camera.yard_main', hass)).toMatchObject({ source: 'device', found: { person: 'binary_sensor.renamed_someone' } });
  });

  it('offers the detection of Frigate first when it watches the same camera', () => {
    expect(frigateCameras(entities)).toEqual(['camera.allee']);
    expect(frigateTwin('camera.allee_fluent', ['camera.allee'])).toBe('camera.allee');
    expect(frigateTwin('camera.other', ['camera.allee'])).toBe('');
    const r = camDetectors('camera.drive_fluent', hass, 'frigate', 'camera.allee');
    expect(r).toMatchObject({
      source: 'frigate',
      from: 'camera.allee',
      found: { person: 'binary_sensor.allee_person_occupancy', cat: 'binary_sensor.allee_cat_occupancy' },
    });
    expect(camDetectors('camera.drive_fluent', hass, 'device', 'camera.allee').source).toBe('device');
    expect(camDetectors('camera.drive_fluent', hass).source).toBe('device');
    expect(camDetectors('camera.nothing', { states: {}, entities: {} }).source).toBe('');
    expect(camDetectors('camera.allee', { states, entities: {} }).source).toBe('name');
  });
});
