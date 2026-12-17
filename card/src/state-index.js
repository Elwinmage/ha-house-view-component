// The entities of Home Assistant by kind, without reading them all at every push. A home has thousands of entities
// and the view cares for a few dozen: the lights, the temperature sensors, the alarms... Finding them means reading
// every state, and Home Assistant pushes its states about once a second. The kind of an entity (its domain, its
// device class) hardly ever changes, and entities seldom come or go: the lists are made once, and kept until one does.
//
// Home Assistant never changes an object of states: it gives a new one at every push, where the entities that did not
// change are the very same objects. A card follows the objects it is given (StateIndex.follow): one cheap pass tells
// whether an entity came, left or changed kind, and the lists made for the previous object are kept for the new one
// when none did. States nobody follows (the tests, a page of its own) are read in full at every question, as before.
// No DOM, no three.js: unit-tested.

/** Attributes that are `true` on the entities of a kind of their own (the room sensors of Window Airing). */
const MARKS = ['wa_room'];

const classOf = (st) => (st && st.attributes ? st.attributes.device_class : undefined);
const sameKind = (a, b) => {
  if (classOf(a) !== classOf(b)) return false;
  const x = (a && a.attributes) || null;
  const y = (b && b.attributes) || null;
  if (x === y) return true;
  for (const mark of MARKS) if ((x ? x[mark] : undefined) !== (y ? y[mark] : undefined)) return false;
  return true;
};

/** The entities of a domain, or of a device class of a domain, in the order Home Assistant lists them. */
function scan(states, domain, deviceClass) {
  const prefix = `${domain}.`;
  const out = [];
  for (const id of Object.keys(states)) {
    if (!id.startsWith(prefix)) continue;
    if (deviceClass !== null && classOf(states[id]) !== deviceClass) continue;
    out.push(id);
  }
  return out;
}

/** The entities whose kind (domain, device class) passes `test`, in the order Home Assistant lists them. */
function scanKinds(states, test) {
  const out = [];
  for (const id of Object.keys(states)) if (test(id.slice(0, id.indexOf('.')), classOf(states[id]))) out.push(id);
  return out;
}

/** The entities whose attribute `mark` is true. */
function scanMarked(states, mark) {
  const out = [];
  for (const id of Object.keys(states)) {
    const st = states[id];
    if (st && st.attributes && st.attributes[mark] === true) out.push(id);
  }
  return out;
}

/** The lists made for states of one shape: the same entities, of the same kinds. */
class Kinds {
  constructor() {
    this.domains = new Map(); // domain -> Map(device class, or null for the whole domain -> ids)
    this.marks = new Map(); // attribute -> ids
    this.named = new Map(); // name of a test on the kinds -> ids
  }

  ids(states, domain, deviceClass) {
    let classes = this.domains.get(domain);
    if (!classes) this.domains.set(domain, (classes = new Map()));
    let list = classes.get(deviceClass);
    if (!list) classes.set(deviceClass, (list = Object.freeze(scan(states, domain, deviceClass))));
    return list;
  }

  where(states, name, test) {
    let list = this.named.get(name);
    if (!list) this.named.set(name, (list = Object.freeze(scanKinds(states, test))));
    return list;
  }

  marked(states, mark) {
    let list = this.marks.get(mark);
    if (!list) this.marks.set(mark, (list = Object.freeze(scanMarked(states, mark))));
    return list;
  }
}

const KINDS = new WeakMap(); // object of states a card follows -> the lists of its shape
const COUNT = new WeakMap(); // the same -> how many entities it holds

/** What a card follows the states of Home Assistant with: one for each card. */
export class StateIndex {
  constructor() {
    this.states = null;
    this.kinds = null;
  }

  /**
   * Take the states of a push (hass.states). What is given back stays the same object as long as no entity came,
   * left or changed kind: something to keep with what was worked out from the kinds of the entities, to know when
   * it must be worked out again.
   */
  follow(states) {
    if (!states) return null;
    if (states === this.states) return this.kinds;
    // several cards of a page are given the same states: the first one reads them, the others share its lists
    let kinds = KINDS.get(states);
    if (!kinds) {
      const old = this.states;
      let same = !!old;
      let n = 0;
      // (the one pass over every entity a push costs: the kind is looked at only where the state is a new object)
      for (const id in states) {
        n++;
        if (!same) continue;
        const st = states[id];
        const was = old[id];
        if (st !== was && (was === undefined || !sameKind(st, was))) same = false;
      }
      if (old && n !== COUNT.get(old)) same = false; // (an entity left)
      kinds = same ? this.kinds : new Kinds();
      KINDS.set(states, kinds);
      COUNT.set(states, n);
    }
    this.states = states;
    this.kinds = kinds;
    return kinds;
  }
}

/**
 * The ids of the entities of a domain ('light'), or of a device class of a domain ('sensor', 'temperature'), in the
 * order Home Assistant lists them. Not to be changed: the list is kept from one push to the next.
 * @param {object} states  hass.states
 */
export function idsOf(states, domain, deviceClass = null) {
  if (!states) return [];
  const kinds = KINDS.get(states);
  return kinds ? kinds.ids(states, domain, deviceClass) : scan(states, domain, deviceClass);
}

/**
 * The ids of the entities of several kinds at once, in the order Home Assistant lists them (not to be changed
 * either). `test(domain, deviceClass)` tells whether a kind is wanted: it must look at nothing else, the list being
 * kept under `name` until an entity comes, leaves or changes kind. One name for one test.
 */
export function idsWhere(states, name, test) {
  if (!states) return [];
  const kinds = KINDS.get(states);
  return kinds ? kinds.where(states, name, test) : scanKinds(states, test);
}

/** The ids of the entities whose attribute `mark` is true (one of MARKS), in the order Home Assistant lists them. */
export function markedOf(states, mark) {
  if (!states) return [];
  if (!MARKS.includes(mark)) return scanMarked(states, mark); // (not watched by follow(): never kept)
  const kinds = KINDS.get(states);
  return kinds ? kinds.marked(states, mark) : scanMarked(states, mark);
}
