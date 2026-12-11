import { describe, expect, it } from 'vitest';
import { entityRoom, findMatches, normalizeFind, score } from '../src/find.js';
import { guessNotify, normalizeRing, phoneServices, ringCalls, ringable } from '../src/ring.js';
import { assistSpeech, parseCommand } from '../src/voice.js';

const items = [
  { kind: 'room', id: 'r1', name: 'Salon', room: 'r1' },
  { kind: 'room', id: 'r2', name: 'Salle de bain', room: 'r2' },
  { kind: 'person', id: 'p1', name: 'Alice', room: 'r1', ringable: true, ring: { mode: 'android', notify: 'mobile_app_a' } },
  { kind: 'find', id: 'f1', name: 'Clés de voiture', words: ['device_tracker.keys'], room: null, ringable: false },
  { kind: 'find', id: 'f2', name: 'Téléphone de Bob', room: 'r2', ringable: true, ring: { mode: 'ios', notify: 'mobile_app_b' } },
];

describe('where is…?', () => {
  it('scores names, every word needed', () => {
    expect(score(items[0], 'salon')).toBe(100);
    expect(score(items[1], 'sal')).toBeGreaterThan(score(items[1], 'bain'));
    expect(score(items[3], 'cles voiture')).toBeGreaterThan(0);
    expect(score(items[3], 'keys')).toBeGreaterThan(0);
    expect(score(items[3], 'cles maison')).toBe(0);
    expect(score(items[0], '')).toBe(0);
  });

  it('finds the best first', () => {
    expect(findMatches(items, 'sal').map((i) => i.id)).toEqual(['r1', 'r2']);
    expect(findMatches(items, 'zzz')).toEqual([]);
    expect(normalizeFind(null, 2)).toEqual({ id: 'f2', name: '', entity: '', icon: '', ring: {} });
  });

  it('finds the room of an entity by its area or its attribute', () => {
    const areaOf = (id) => (id === 'sensor.a' ? 'living' : null);
    const roomOfArea = (a) => (a === 'living' ? 'r1' : null);
    const byWord = (w) => (w === 'Bain' ? 'r2' : null);
    expect(entityRoom('sensor.a', {}, areaOf, roomOfArea, byWord)).toBe('r1');
    expect(entityRoom('device_tracker.k', { 'device_tracker.k': { attributes: { area: 'Bain' } } }, areaOf, roomOfArea, byWord)).toBe('r2');
    expect(entityRoom('x.y', {}, areaOf, roomOfArea, byWord)).toBeNull();
  });
});

describe('make it ring', () => {
  it('rings an Android phone like the automation of its owner', () => {
    expect(ringCalls({ mode: 'android', notify: 'notify.mobile_app_sm_s901b' }, 'Je suis là')).toEqual([
      [
        'notify',
        'mobile_app_sm_s901b',
        { message: 'command_volume_level', data: { media_stream: 'alarm_stream', ttl: 0, priority: 'high', channel: 'alarm_stream' } },
      ],
      [
        'notify',
        'mobile_app_sm_s901b',
        { message: 'TTS', data: { ttl: 0, priority: 'high', media_stream: 'alarm_stream_max', tts_text: 'Je suis là' } },
      ],
    ]);
  });

  it('rings an iPhone, a notify service, a script, a button', () => {
    expect(ringCalls({ mode: 'ios', notify: 'mobile_app_x', message: 'Ici' })[0][2].data.push.sound.critical).toBe(1);
    expect(ringCalls({ mode: 'notify', notify: 'telegram' }, 'm')).toEqual([['notify', 'telegram', { message: 'm' }]]);
    expect(ringCalls({ mode: 'entity', entity: 'script.find_keys' }, 'm')).toEqual([
      ['script', 'turn_on', { entity_id: 'script.find_keys', variables: { message: 'm' } }],
    ]);
    expect(ringCalls({ mode: 'entity', entity: 'button.tag_ring' })).toEqual([['button', 'press', { entity_id: 'button.tag_ring' }]]);
    expect(ringCalls({ mode: 'none' })).toEqual([]);
    expect(ringable({ mode: 'android' })).toBe(false);
    expect(normalizeRing({ mode: 'bad' }).mode).toBe('none');
  });

  it('finds the phone of a person', () => {
    const services = { notify: { mobile_app_sm_s901b: {}, persistent_notification: {} } };
    expect(guessNotify({ attributes: { device_trackers: ['device_tracker.sm_s901b'] } }, services)).toBe('mobile_app_sm_s901b');
    expect(guessNotify({ attributes: {} }, services)).toBe('');
    expect(phoneServices(services)).toEqual(['mobile_app_sm_s901b']);
  });
});

describe('voice commands', () => {
  it('reads what the view can do itself, in several languages', () => {
    expect(parseCommand('Montre-moi le salon', items)).toMatchObject({ kind: 'show', item: { id: 'r1' } });
    expect(parseCommand('Where is Alice?', items)).toMatchObject({ kind: 'find', item: { id: 'p1' } });
    expect(parseCommand('Où sont les clés de voiture', items)).toMatchObject({ kind: 'find', item: { id: 'f1' } });
    expect(parseCommand('Fais sonner le téléphone de Bob', items)).toMatchObject({ kind: 'ring', item: { id: 'f2' } });
    expect(parseCommand('zeige Salle de bain', items)).toMatchObject({ kind: 'show', item: { id: 'r2' } });
    expect(parseCommand('show Alice', items).item).toBeNull(); // a person is not a room
  });

  it('leaves the rest to Assist', () => {
    expect(parseCommand('allume la cuisine', items)).toBeNull();
    expect(parseCommand('', items)).toBeNull();
    expect(assistSpeech({ response: { speech: { plain: { speech: 'Done' } } } })).toBe('Done');
    expect(assistSpeech(null)).toBe('');
  });
});
