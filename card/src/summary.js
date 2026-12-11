// What happened at home: the summary of a day, and the answers to "when did…?" — from the history kept by the
// recorder of Home Assistant (replay.js builds the timelines). Nothing leaves Home Assistant: the summary is put
// together here; Assist may only be asked to word it (ui-summary.js). Pure: the timeline and the words are given.
//
// A line of the summary: { kind, icon, entity, name, times: [ms], spans: [{ from, to }], count }

import { lastAbsence } from './replay.js';

/** Kinds of binary sensors and what a line of the summary says of them. */
const DOORS = new Set(['door', 'garage_door', 'opening', 'lock']);
const WINDOWS = new Set(['window']);
const ALARMS = new Set(['smoke', 'gas', 'carbon_monoxide', 'moisture', 'heat', 'cold', 'safety', 'problem', 'tamper']);
/** States that mean "something is going on". */
const ACTIVE = new Set(['on', 'open', 'opening', 'unlocked', 'home', 'detected', 'triggered', 'playing']);
/** The most moments written in a line. */
export const TIMES_SHOWN = 4;

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Is the state of an entity "going on" (a door open, a person home, something seen…)? */
export function isActive(state) {
  const s = String(state || '').toLowerCase();
  if (ACTIVE.has(s)) return true;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && s !== '';
}

/**
 * The moments a timeline started being active from `from` on ([ms]), and the spans it stayed so ([{ from, to }],
 * `to` null while it lasts).
 */
export function momentsOf(rows, from = -Infinity) {
  const times = [];
  const spans = [];
  let open = null;
  let was = false;
  for (const r of rows || []) {
    const on = isActive(r.state);
    if (on && !was) {
      open = r.t;
      if (r.t >= from) times.push(r.t);
    }
    if (!on && was && open !== null) {
      if (r.t >= from) spans.push({ from: Math.max(open, from), to: r.t });
      open = null;
    }
    if (['unavailable', 'unknown'].includes(String(r.state))) continue;
    was = on;
  }
  if (was && open !== null) spans.push({ from: Math.max(open, from), to: null });
  return { times, spans };
}

/** What kind of line an entity makes in the summary, or null when it makes none. `detectors`: { id: label }. */
export function kindOf(id, st, detectors = {}) {
  if (detectors[id]) return 'seen';
  const domain = id.split('.')[0];
  const cls = st && st.attributes && st.attributes.device_class;
  if (domain === 'person') return 'person';
  if (domain === 'alarm_control_panel') return 'alarm';
  if (domain === 'lock') return 'door';
  if (domain !== 'binary_sensor') return null;
  if (DOORS.has(cls)) return 'door';
  if (WINDOWS.has(cls)) return 'window';
  if (ALARMS.has(cls)) return 'alarm';
  return null;
}

const ICONS = {
  person: 'mdi:home-account',
  door: 'mdi:door-open',
  window: 'mdi:window-open-variant',
  alarm: 'mdi:alarm-light',
  seen: 'mdi:cctv',
};
/** The order of the kinds in the summary: what matters most first. */
const ORDER = ['alarm', 'seen', 'person', 'door', 'window'];

/**
 * The summary of a span ({ lines, absence }): one line per entity that did something since `from` — alarms first,
 * then what the cameras saw, who came and went, the doors and the windows. `states`: those of now (names, kinds);
 * `detectors`: the detectors of the cameras ({ entity: label (person, cat…) }).
 */
export function summarize(timeline, states, from, to, detectors = {}) {
  const lines = [];
  for (const [id, rows] of Object.entries(timeline || {})) {
    const st = states && states[id];
    const kind = kindOf(id, st, detectors);
    if (!kind) continue;
    const { times, spans } = momentsOf(rows, from);
    if (kind === 'person') {
      // a person: when it left and when it came back
      const left = [];
      const back = [];
      const gone = (x) => x !== 'home' && !['unavailable', 'unknown'].includes(x);
      for (let i = 1; i < rows.length; i++) {
        if (rows[i].t < from) continue;
        if (rows[i - 1].state === 'home' && gone(rows[i].state)) left.push(rows[i].t);
        if (gone(rows[i - 1].state) && rows[i].state === 'home') back.push(rows[i].t);
      }
      if (!back.length && !left.length) continue;
      lines.push({ kind, icon: ICONS[kind], entity: id, name: nameOf(id, st), times: back, left, spans: [], count: back.length });
      continue;
    }
    if (!times.length) continue;
    lines.push({
      kind,
      icon: ICONS[kind],
      entity: id,
      name: nameOf(id, st),
      label: detectors[id] || '',
      times,
      spans,
      count: times.length,
    });
  }
  lines.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.count - a.count || a.name.localeCompare(b.name));
  return { lines, absence: lastAbsence(timeline, from, to) };
}

const nameOf = (id, st) => String((st && st.attributes && st.attributes.friendly_name) || id.split('.')[1].replace(/_/g, ' '));

/** The summary in words (for Assist to reword, or to read as it is). `w`: the words of the language. */
export function summaryText(summary, fmt, w) {
  const out = [];
  if (summary.absence)
    out.push(w.absence.replace('{from}', fmt(summary.absence.from)).replace('{to}', summary.absence.to ? fmt(summary.absence.to) : w.now));
  for (const l of summary.lines) {
    const times = l.times.slice(-TIMES_SHOWN).map(fmt).join(', ');
    if (l.kind === 'person') {
      const parts = [];
      if (l.left.length) parts.push(w.left.replace('{times}', l.left.slice(-TIMES_SHOWN).map(fmt).join(', ')));
      if (l.times.length) parts.push(w.back.replace('{times}', times));
      out.push(`${l.name} : ${parts.join(', ')}`);
    } else if (l.kind === 'alarm') {
      const spans = l.spans
        .slice(-TIMES_SHOWN)
        .map((s) => `${fmt(s.from)}–${s.to ? fmt(s.to) : w.now}`)
        .join(', ');
      out.push(`${l.name} : ${w.alarm.replace('{times}', spans || times)}`);
    } else if (l.kind === 'seen') out.push(`${l.name} : ${w.seen.replace('{n}', String(l.count)).replace('{times}', times)}`);
    else out.push(`${l.name} : ${w.opened.replace('{n}', String(l.count)).replace('{times}', times)}`);
  }
  return out;
}

// ---------------------------------------------------------------- "when did…?"

/** The words that ask "when" in the languages of the card. */
const WHEN =
  /^(?:quand|a quelle heure|when|what time|wann|um wie viel uhr|cuando|a que hora|quando|a che ora|kiedy|o ktorej|que horas|wanneer|hoe laat)\b/;
/** Little words left out of what is asked about. */
const FILLER = new Set(
  'est ce que il elle a t on le la les l un une de du des d s est sont ete was were did does is the a an has have last time der die das ist hat zum letzten mal el la lo los las fue ha ultima vez il lo la e stato ultima volta czy ostatnio o a foi ultima vez de het is werd voor laatst'.split(
    ' ',
  ),
);
/** Verbs of the question, of no help to find what it is about. */
const VERBS =
  /^(ouvert|ouverte|ouvre|sorti|sortie|rentre|rentree|passe|passee|vu|vue|arrive|arrivee|parti|partie|opened|open|left|came|come|back|seen|went|out|in|offnet|geoffnet|gesehen|abierta|abierto|visto|salio|aperta|aperto|uscito|otwarte|widziany|aberta|aberto|saiu|geopend|gezien|uit|weg)$/;

/** What a question asks the moment of: its subject in plain words, or null when it is not a "when" question. */
export function parseWhen(text) {
  const t = norm(text);
  const m = WHEN.exec(t);
  if (!m) return null;
  const words = t
    .slice(m[0].length)
    .split(' ')
    .filter((x) => x && !FILLER.has(x) && !VERBS.test(x));
  return words.length ? words.join(' ') : null;
}

/**
 * The entity a subject names best among `candidates` ([{ id, names: [string] }]): the one whose names share the most
 * words with it (null when none shares any).
 */
export function bestMatch(subject, candidates) {
  const want = new Set(norm(subject).split(' ').filter(Boolean));
  let best = null;
  for (const c of candidates || []) {
    let score = 0;
    for (const n of c.names) {
      const words = norm(n).split(' ');
      const s = words.filter((x) => want.has(x) || [...want].some((y) => y.length > 3 && (x.startsWith(y) || y.startsWith(x)))).length;
      score = Math.max(score, s);
    }
    if (score > 0 && (!best || score > best.score)) best = { ...c, score };
  }
  return best;
}
