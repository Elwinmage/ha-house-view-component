import { describe, expect, it } from 'vitest';
import { alarmKey, alarmRoomFx, bannerAlarms, keptAcks, roomOfAlarm } from '../src/alarms.js';

const st = (id, when) => ({ entity_id: id, last_changed: when, state: 'on', attributes: {} });

describe('banner of the new alarms', () => {
  const a = st('binary_sensor.smoke', '2026-12-11T08:00:00Z');
  const b = st('binary_sensor.leak', '2026-12-11T09:00:00Z');

  it('shows the alarms not yet seen, the newest first', () => {
    expect(bannerAlarms([a, b], new Set()).map((x) => x.entity_id)).toEqual(['binary_sensor.leak', 'binary_sensor.smoke']);
    expect(bannerAlarms([a, b], new Set([alarmKey(b)]))).toEqual([a]);
    expect(bannerAlarms(null, null)).toEqual([]);
  });

  it('shows an alarm again when it is raised again', () => {
    const acked = keptAcks([a], new Set([alarmKey(a), 'gone@x']));
    expect([...acked]).toEqual([alarmKey(a)]);
    const again = st('binary_sensor.smoke', '2026-12-11T10:00:00Z');
    expect(bannerAlarms([again], acked)).toEqual([again]);
  });

  it('flashes the rooms in alarm and finds the room of an alarm', () => {
    const list = [{ room: 'r1', alarms: [a] }];
    expect(alarmRoomFx(list)).toEqual({ r1: { color: '#ff2a1f', mix: 0, blink: true } });
    expect(roomOfAlarm(a, list)).toBe('r1');
    expect(roomOfAlarm(b, list)).toBeNull();
  });
});
