import { describe, expect, it } from 'vitest';

import {
  AUTO_KEY,
  BROWSER_MOD_KEY,
  ID_KEY,
  browserId,
  cleanId,
  configForBrowser,
  idMatches,
  mergeDeep,
  overridesFor,
  setBrowserId,
} from '../src/browser-profile.js';

/** A localStorage of a test. */
function store(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('id of the browser', () => {
  it('takes the id of the address and keeps it for the next visits', () => {
    const s = store();
    expect(browserId({ storage: s, search: '?kiosk&browser_id=tablette-salon' })).toBe('tablette-salon');
    expect(s.m.get(ID_KEY)).toBe('tablette-salon');
    expect(browserId({ storage: s, search: '' })).toBe('tablette-salon');
  });

  it('prefers the chosen id, then browser_mod, then one made up and kept', () => {
    expect(browserId({ storage: store({ [ID_KEY]: 'pc', [BROWSER_MOD_KEY]: '"mod-1"' }), search: '' })).toBe('pc');
    expect(browserId({ storage: store({ [BROWSER_MOD_KEY]: '"mod-1"' }), search: '' })).toBe('mod-1');
    expect(browserId({ storage: store({ [BROWSER_MOD_KEY]: 'old-mod' }), search: '' })).toBe('old-mod');
    const s = store();
    const id = browserId({ storage: s, search: '' });
    expect(id).toMatch(/^browser-[a-z0-9]+$/);
    expect(s.m.get(AUTO_KEY)).toBe(id);
    expect(browserId({ storage: s, search: '' })).toBe(id);
    // browser_mod installed later wins over the made-up id
    s.setItem(BROWSER_MOD_KEY, '"mod-2"');
    expect(browserId({ storage: s, search: '' })).toBe('mod-2');
  });

  it('ignores a bad id in the address and works without storage', () => {
    const s = store({ [ID_KEY]: 'pc' });
    expect(browserId({ storage: s, search: '?browser_id=<script>' })).toBe('pc');
    expect(browserId({ storage: null, search: '?browser_id=wall' })).toBe('wall');
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(browserId({ storage: refusing, search: '' })).toMatch(/^browser-/);
  });

  it('names the browser, and forgets the name when it is emptied', () => {
    const s = store({ [AUTO_KEY]: 'browser-abc' });
    expect(setBrowserId(' bureau ', { storage: s })).toBe('bureau');
    expect(browserId({ storage: s, search: '' })).toBe('bureau');
    expect(setBrowserId('', { storage: s })).toBe('');
    expect(browserId({ storage: s, search: '' })).toBe('browser-abc');
    expect(cleanId('a b')).toBe('');
    expect(cleanId('x'.repeat(65))).toBe('');
  });
});

describe('overrides of a browser', () => {
  it('matches exact ids and patterns, whatever the case', () => {
    expect(idMatches('Tablette-Salon', 'tablette-salon')).toBe(true);
    expect(idMatches('tablette-*', 'tablette-salon')).toBe(true);
    expect(idMatches('*', 'pc')).toBe(true);
    expect(idMatches('tab.ette', 'tablette')).toBe(false);
    expect(idMatches('', 'pc')).toBe(false);
  });

  it('lays the broad patterns first and the exact id last', () => {
    const browsers = {
      'tablette-salon': { fps_cap: 25, nested: { b: 2 } },
      '*': { fps_cap: 10, quality: 'low', nested: { a: 1 } },
      'tablette-*': { fps_cap: 20, hidden_tools: ['demo'] },
      bureau: { quality: 'high' },
      broken: 'no',
    };
    const { keys, overrides } = overridesFor(browsers, 'tablette-salon');
    expect(keys).toEqual(['*', 'tablette-*', 'tablette-salon']);
    expect(overrides).toEqual({ fps_cap: 25, quality: 'low', hidden_tools: ['demo'], nested: { a: 1, b: 2 } });
    expect(overridesFor(browsers, 'broken').keys).toEqual(['*']);
    expect(overridesFor(null, 'x')).toEqual({ keys: [], overrides: {} });
  });

  it('gives the configuration of this browser without changing the one given', () => {
    const config = {
      type: 'custom:house-view-card',
      quality: 'auto',
      hidden_tools: ['year'],
      browsers: { wall: { quality: 'low', hidden_tools: [], browsers: { x: {} } } },
    };
    const out = configForBrowser(config, 'wall');
    expect(out).toMatchObject({ quality: 'low', hidden_tools: [], browser: { id: 'wall', keys: ['wall'] } });
    expect(out.browsers).toBe(config.browsers);
    expect(config.quality).toBe('auto');
    expect(configForBrowser(config, 'pc')).toBe(config);
    expect(configForBrowser({ quality: 'auto' }, 'wall')).toEqual({ quality: 'auto' });
    // laid twice, the same result: the shell and the card both apply it
    expect(configForBrowser(out, 'wall')).toEqual(out);
    expect(mergeDeep({ a: { b: 1 }, l: [1] }, { a: { c: 2 }, l: [2] })).toEqual({ a: { b: 1, c: 2 }, l: [2] });
  });
});
