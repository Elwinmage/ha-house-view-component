// Commands spoken (or typed) to the view: "show the living room", "where is Alice?", "make my phone ring". What the
// view knows how to do it does itself; anything else goes to Assist, the voice assistant of Home Assistant. Pure:
// the words of each language and the reading of a sentence; nothing here listens or talks to Home Assistant.

import { findMatches, normText } from './find.js';

/** The words that start each command, in every language of the card (without accents, lower case). */
export const VERBS = {
  show: [
    'show me',
    'show',
    'go to',
    'zoom on',
    'montre moi',
    'montre',
    'affiche',
    'va dans',
    'va au',
    'va a la',
    'zeige mir',
    'zeige',
    'gehe zu',
    'muestrame',
    'muestra',
    've a',
    'mostrami',
    'mostra',
    'vai a',
    'vai in',
    'pokaz',
    'idz do',
    'mostra me',
    'vai para',
    'toon me',
    'toon',
    'ga naar',
  ],
  find: [
    'where is',
    'where are',
    'find',
    'ou est',
    'ou sont',
    'trouve',
    'wo ist',
    'wo sind',
    'finde',
    'donde esta',
    'donde estan',
    'busca',
    'dove e',
    'dove sono',
    'trova',
    'gdzie jest',
    'gdzie sa',
    'znajdz',
    'onde esta',
    'onde estao',
    'encontra',
    'waar is',
    'waar zijn',
    'zoek',
  ],
  ring: [
    'make ring',
    'ring',
    'fais sonner',
    'fait sonner',
    'sonner',
    'klingeln lassen',
    'klingeln',
    'lass klingeln',
    'haz sonar',
    'hacer sonar',
    'fai suonare',
    'suona',
    'zadzwon',
    'niech zadzwoni',
    'faz tocar',
    'fazer tocar',
    'laat rinkelen',
    'laat afgaan',
  ],
};

/** Little words left out before the name of what is asked for (articles, possessives). */
const FILLERS = new Set(
  'the my our a an le la les l mon ma mes notre nos un une du de des der die das den dem mein meine el la los las mi mis il lo gli i mio mia moj moja o a os as meu minha de het mijn een'.split(
    ' ',
  ),
);

/**
 * What a sentence asks: { kind: 'show' | 'find' | 'ring', what (the words left), item (the best item of the view
 * answering them, or null) } — or null when it starts with none of the verbs, for Assist to answer. `items`: those
 * of the search (find.js). "show" only takes a room; "ring" only something that rings.
 */
export function parseCommand(text, items) {
  const t = normText(text);
  if (!t) return null;
  for (const kind of ['ring', 'find', 'show']) {
    // the verb may stand at the start ("ring my phone") or at the end ("mon téléphone, fais-le sonner")
    for (const v of VERBS[kind]) {
      let rest = null;
      if (t === v) rest = '';
      else if (t.startsWith(`${v} `)) rest = t.slice(v.length + 1);
      else if (t.endsWith(` ${v}`)) rest = t.slice(0, -v.length - 1);
      else if (kind === 'ring' && t.includes(` ${v} `)) rest = t.replace(` ${v} `, ' ');
      if (rest === null) continue;
      const what = rest
        .split(' ')
        .filter((w) => w && !FILLERS.has(w))
        .join(' ');
      if (!what) return { kind, what: '', item: null };
      let pool = items || [];
      if (kind === 'show') pool = pool.filter((it) => it.kind === 'room');
      if (kind === 'ring') pool = pool.filter((it) => it.ringable);
      const found = findMatches(pool, what, 1)[0] || null;
      return { kind, what, item: found };
    }
  }
  return null;
}

/** The answer of Assist (`conversation/process`): the text it says, '' when it says nothing. */
export function assistSpeech(answer) {
  const r = answer && answer.response;
  const s = r && r.speech && (r.speech.plain || r.speech.ssml);
  return (s && (s.speech || s.text)) || '';
}
