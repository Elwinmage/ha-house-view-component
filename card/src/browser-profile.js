// Settings of one browser: the same dashboard shows a lighter, read-only card on a wall tablet and the full one on a
// desktop. Each browser carries an id (chosen with `?browser_id=<name>` in the address, or in the visual editor of the
// card); the `browsers` option of the card maps ids to option overrides:
//
//   browsers:
//     tablette-salon: { allow_edit: false, quality: low, hidden_tools: [year, demo] }
//     "tablette-*":   { fps_cap: 20 }
//
// The same file lives in ha-reef-card: the id is shared by the cards of the ReefTech family (same storage key).
// No dependency, the storage and the address are passed in: unit-tested.

/** Key of the id chosen by the user (address, editor); shared with the other cards of the family. */
export const ID_KEY = 'reeftech-browser-id';
/** Key of the id made up when none was chosen: kept apart so that a browser_mod id, installed later, wins over it. */
export const AUTO_KEY = 'reeftech-browser-id-auto';
/** Where browser_mod keeps the id of the browser (its own registration, named in Home Assistant). */
export const BROWSER_MOD_KEY = 'browser_mod-browser-id';
/** Parameter of the address that names the browser (kept for good, so a kiosk tablet only needs it once). */
export const URL_PARAM = 'browser_id';

const safe = (fn, fallback) => {
  try {
    return fn();
  } catch (e) {
    return fallback; // storage refused (private mode, sandboxed frame): the browser simply has no stored id
  }
};

/** Ids are kept simple: letters, digits, `-`, `_` and `.`, at most 64 characters. Anything else gives ''. */
export function cleanId(raw) {
  const id = String(raw ?? '').trim();
  return /^[A-Za-z0-9._-]{1,64}$/.test(id) ? id : '';
}

function storageOf(storage) {
  if (storage !== undefined) return storage;
  return safe(() => window.localStorage, null);
}

/** The browser_mod id: stored as a JSON string by recent versions, as a bare string by older ones. */
function browserModId(store) {
  const raw = safe(() => store && store.getItem(BROWSER_MOD_KEY), null);
  if (!raw) return '';
  const value = safe(() => JSON.parse(raw), raw);
  return typeof value === 'string' ? value : '';
}

/**
 * The id of this browser: the one given in the address (then kept), the one chosen before, the browser_mod one, or a
 * new one made up and kept. `search` is the query string of the address.
 */
export function browserId({ storage, search } = {}) {
  const store = storageOf(storage);
  const query = search !== undefined ? search : safe(() => window.location.search, '');
  const fromUrl = cleanId(safe(() => new URLSearchParams(query || '').get(URL_PARAM), ''));
  if (fromUrl) {
    safe(() => store && store.setItem(ID_KEY, fromUrl));
    return fromUrl;
  }
  const chosen = cleanId(safe(() => store && store.getItem(ID_KEY), ''));
  if (chosen) return chosen;
  const mod = browserModId(store);
  if (mod) return mod;
  let auto = cleanId(safe(() => store && store.getItem(AUTO_KEY), ''));
  if (!auto) {
    auto = `browser-${Math.random().toString(36).slice(2, 10)}`;
    safe(() => store && store.setItem(AUTO_KEY, auto));
  }
  return auto;
}

/** Name this browser (the editor of the card). An empty name forgets the choice: back to browser_mod or the made-up id. */
export function setBrowserId(raw, { storage } = {}) {
  const store = storageOf(storage);
  const id = cleanId(raw);
  safe(() => (id ? store.setItem(ID_KEY, id) : store.removeItem(ID_KEY)));
  return id;
}

/** Does `pattern` (an id, `*` standing for any run of characters) name `id`? Case is ignored. */
export function idMatches(pattern, id) {
  const p = String(pattern || '').trim();
  if (!p || !id) return false;
  if (!p.includes('*')) return p.toLowerCase() === id.toLowerCase();
  const re = new RegExp(
    `^${p
      .split('*')
      .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')}$`,
    'i',
  );
  return re.test(id);
}

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** `over` laid on `base`: objects are merged key by key, anything else (lists included) is replaced. */
export function mergeDeep(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = isPlain(v) && isPlain(out[k]) ? mergeDeep(out[k], v) : v;
  return out;
}

/**
 * Overrides of `browsers` that apply to `id`, in the order they are laid: the patterns with a `*` first (the broader
 * ones, with fewer plain characters, before the narrower), then the exact id. Returns the matching keys and the result.
 */
export function overridesFor(browsers, id) {
  if (!isPlain(browsers) || !id) return { keys: [], overrides: {} };
  const plain = (k) => k.replace(/\*/g, '').length;
  const keys = Object.keys(browsers)
    .filter((k) => isPlain(browsers[k]) && idMatches(k, id))
    .sort((a, b) => {
      const wa = a.includes('*') ? 0 : 1;
      const wb = b.includes('*') ? 0 : 1;
      return wa - wb || plain(a) - plain(b);
    });
  let overrides = {};
  for (const k of keys) overrides = mergeDeep(overrides, browsers[k]);
  delete overrides.browsers; // no nesting
  return { keys, overrides };
}

/**
 * The configuration as this browser uses it: the overrides of its id laid over the options. The `browsers` map stays
 * in the result (the editor and the scene reserve compare whole configurations), `browser` tells which id and which
 * keys applied. The configuration given is not changed.
 */
export function configForBrowser(config, id = browserId()) {
  if (!config || !isPlain(config.browsers)) return config;
  const { keys, overrides } = overridesFor(config.browsers, id);
  if (!keys.length) return config;
  return { ...mergeDeep(config, overrides), browsers: config.browsers, browser: { id, keys } };
}
