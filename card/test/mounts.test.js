// Where a placed entity goes for what the pointer shows: the roof takes what is put on it.
import { describe, expect, it } from 'vitest';

import { seenOverRoof, surfaceFor } from '../src/mounts.js';

describe('the surface an entity is put on', () => {
  it('is the roof when the roof is what the pointer shows', () => {
    // a label of the floor, a camera of the walls: the roof stands before the room and the wall behind it
    expect(surfaceFor({ mount: 'floor' }, 10, 14)).toBe('roof');
    expect(surfaceFor({ mount: 'wall' }, 10, 12)).toBe('roof');
    expect(surfaceFor({}, 10, 14)).toBe('roof'); // (an entity of before the mounts: on the floor)
    // nothing else under the pointer: a wall mount away from any wall, the sky behind the ridge
    expect(surfaceFor({ mount: 'wall' }, 10, null)).toBe('roof');
    expect(surfaceFor({ mount: 'floor' }, 10, null)).toBe('roof');
  });

  it('is the surface of its own mount when that one is seen first, or when there is no roof there', () => {
    expect(surfaceFor({ mount: 'wall' }, 12, 10)).toBe('own'); // the wall of a storey standing before a lower roof
    expect(surfaceFor({ mount: 'floor' }, null, 14)).toBe('own'); // the roof hidden, or the lawn
    expect(surfaceFor({ mount: 'floor' }, 10, 10.01)).toBe('own'); // the two at the same place: its own
    expect(surfaceFor({ mount: 'floor' }, NaN, 14)).toBe('own');
  });

  it('is nothing when neither will do', () => {
    expect(surfaceFor({ mount: 'wall' }, null, null)).toBeNull();
    expect(surfaceFor({ mount: 'floor' }, null, NaN)).toBeNull();
  });

  it('leaves alone what does not belong on the roof', () => {
    // free at a height: over the floor under it; seen over the roof from its room: it stays in its room
    expect(surfaceFor({ mount: 'free' }, 10, 14)).toBe('own');
    expect(surfaceFor({ mount: 'floor', overRoof: true }, 10, 14)).toBe('own');
    expect(surfaceFor({ mount: 'floor', scope: 'far' }, 10, 14)).toBe('own');
    expect(surfaceFor({ mount: 'free' }, 10, null)).toBeNull();
    expect(seenOverRoof({ overRoof: 1 })).toBe(true);
    expect(seenOverRoof({ scope: 'far' })).toBe(true);
    expect(seenOverRoof({ scope: 'general' })).toBe(false);
    expect(seenOverRoof(null)).toBe(false);
  });

  it('keeps to the roof an entity the user stuck there, and lets go of one the pointer put there', () => {
    // chosen in the settings of the entity: only the roof will do, as before
    expect(surfaceFor({ mount: 'roof' }, 10, 8)).toBe('roof');
    expect(surfaceFor({ mount: 'roof' }, null, 8)).toBeNull();
    // put there by the pointer (it remembers its mount): it follows the pointer off the roof again
    expect(surfaceFor({ mount: 'roof', offRoof: 'floor' }, null, 8)).toBe('own');
    expect(surfaceFor({ mount: 'roof', offRoof: 'wall' }, 12, 8)).toBe('own');
    expect(surfaceFor({ mount: 'roof', offRoof: 'wall' }, 8, 12)).toBe('roof');
    expect(surfaceFor({ mount: 'roof', offRoof: 'wall' }, null, null)).toBeNull();
  });
});
