import { describe, expect, it, vi } from 'vitest';
import { GUEST_DEFAULT, guestAllowed, guestKinds, hassAsGuest } from '../src/guest.js';

const states = {
  'cover.garage': { attributes: { device_class: 'garage' } },
  'cover.salon': { attributes: { device_class: 'shutter' } },
  'light.salon': { attributes: {} },
};

describe('guest mode', () => {
  it('reads the kinds allowed', () => {
    expect(guestKinds({})).toEqual(GUEST_DEFAULT);
    expect(guestKinds({ guest_allow: ['lights', 'doors'] })).toEqual(['lights']);
    expect(guestKinds({ guest_allow: [] })).toEqual([]);
  });

  it('lets switch only what is allowed, never a way in', () => {
    const k = GUEST_DEFAULT;
    expect(guestAllowed('light', 'toggle', { entity_id: 'light.salon' }, states, k)).toBe(true);
    expect(guestAllowed('cover', 'open_cover', { entity_id: 'cover.salon' }, states, k)).toBe(true);
    expect(guestAllowed('cover', 'open_cover', { entity_id: 'cover.garage' }, states, k)).toBe(false);
    expect(guestAllowed('lock', 'unlock', { entity_id: 'lock.door' }, states, k)).toBe(false);
    expect(guestAllowed('alarm_control_panel', 'alarm_disarm', { entity_id: 'alarm_control_panel.h' }, states, k)).toBe(false);
    expect(guestAllowed('light', 'turn_on', { area_id: 'salon' }, states, k)).toBe(false);
    expect(guestAllowed('light', 'turn_on', { entity_id: ['light.salon', 'lock.door'] }, states, k)).toBe(false);
    expect(guestAllowed('homeassistant', 'toggle', { target: { entity_id: 'light.salon' } }, states, k)).toBe(true);
    expect(guestAllowed('light', 'turn_on', { entity_id: 'switch.x' }, states, k)).toBe(false);
    expect(guestAllowed('switch', 'turn_on', { entity_id: 'switch.x' }, states, k)).toBe(false);
    expect(guestAllowed('switch', 'turn_on', { entity_id: 'switch.x' }, states, ['switches'])).toBe(true);
    expect(guestAllowed('light', 'turn_on', null, states, k)).toBe(false);
  });

  it('filters the calls of Home Assistant', async () => {
    const callService = vi.fn(() => Promise.resolve('done'));
    const refused = vi.fn();
    const hass = hassAsGuest({ states, callService }, GUEST_DEFAULT, refused);
    expect(hass.guest).toBe(true);
    expect(hass.states).toBe(states);
    expect(await hass.callService('light', 'toggle', { entity_id: 'light.salon' })).toBe('done');
    await hass.callService('lock', 'unlock', { entity_id: 'lock.door' });
    expect(callService).toHaveBeenCalledTimes(1);
    expect(refused).toHaveBeenCalledWith('lock', 'unlock', { entity_id: 'lock.door' });
    hassAsGuest({ states, callService }, []).callService('light', 'toggle', { entity_id: 'light.salon' });
  });
});
