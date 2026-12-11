// What happened at home, on the card (summary.js): the summary of the last day in a window over the view — Assist
// may be asked to word it — and the answers to "when did…?" asked to the voice commands. Plain functions of the
// card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { buildTimeline, replayEntities } from './replay.js';
import { bestMatch, momentsOf, summarize, summaryText, TIMES_SHOWN } from './summary.js';
import { DETECTORS, normalizeCamera } from './cameras.js';
import { PET_KINDS, normalizePet } from './pets.js';
import { camerasOf } from './ui-cameras.js';

/** The Home Assistant that holds the past: the demo answers for its own (demo.js). */
const pastHass = (card) => (card._demo && card._hass ? card._hass : card._realHass);

/** The timelines of the last `hours` hours: { timeline, from, to }, or null when the recorder cannot be asked. */
export async function fetchTimeline(card, hours = 24) {
  const h = pastHass(card);
  if (!h || !h.callWS) return null;
  const to = Date.now();
  const from = to - hours * 3600000;
  const answer = await h.callWS({
    type: 'history/history_during_period',
    start_time: new Date(from).toISOString(),
    end_time: new Date(to).toISOString(),
    entity_ids: replayEntities(h.states, [...card._watchedIds(), ...Object.keys(detectorsOf(card))]),
    include_start_time_state: true,
    significant_changes_only: false,
    minimal_response: false,
    no_attributes: true,
  });
  return { timeline: buildTimeline(answer), from, to };
}

/** The detectors of the placed cameras: { entity: what it sees (person, cat…) }. */
export function detectorsOf(card) {
  const out = {};
  for (const raw of camerasOf(card)) {
    const cam = normalizeCamera(raw);
    for (const { key } of DETECTORS) if (cam[key]) out[cam[key]] = key;
  }
  return out;
}

/** A moment as the summary writes it: the hour, with the day when it is not today. */
export function momentText(card, t) {
  const lang = (card._hass && card._hass.language) || undefined;
  const d = new Date(t);
  const today = new Date().toDateString() === d.toDateString();
  return d.toLocaleString(lang, today ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

const words = (card) => {
  const t = card._t;
  return {
    absence: t('sum_absence'),
    now: t('sum_now'),
    left: t('sum_left'),
    back: t('sum_back'),
    alarm: t('sum_alarm'),
    seen: t('sum_seen'),
    opened: t('sum_opened'),
  };
};

/** Open the summary of the last day (or close it). */
export async function toggleSummary(card) {
  if (card._summary) {
    card._summary = null;
    card.requestUpdate();
    return;
  }
  card._summary = { loading: true, lines: [], reply: '' };
  card.requestUpdate();
  try {
    const got = await fetchTimeline(card, 24);
    if (!card._summary) return;
    if (!got) throw new Error('no recorder');
    const states = (pastHass(card) || {}).states || {};
    const sum = summarize(got.timeline, states, got.from, got.to, detectorsOf(card));
    card._summary = { loading: false, sum, lines: summaryText(sum, (t) => momentText(card, t), words(card)), reply: '' };
  } catch (err) {
    if (card._summary) card._summary = { loading: false, lines: [], error: true, reply: '' };
  }
  card.requestUpdate();
}

/** Ask Assist to word the summary (its agent may be one with a language model: else it answers as it can). */
async function wordWithAssist(card) {
  const S = card._summary;
  const h = card._realHass;
  if (!S || !h || !h.callWS) return;
  S.reply = '…';
  card.requestUpdate();
  try {
    const text = `${card._t('sum_prompt')}\n${S.lines.join('\n')}`;
    const msg = { type: 'conversation/process', text, language: h.language };
    if (card._config.summary_agent) msg.agent_id = card._config.summary_agent;
    const answer = await h.callWS(msg);
    const speech = answer && answer.response && answer.response.speech && answer.response.speech.plain;
    S.reply = (speech && speech.speech) || card._t('voice_done');
  } catch (err) {
    S.reply = `${card._t('error')} : ${(err && err.message) || err}`;
  }
  card.requestUpdate();
}

export function renderSummary(card) {
  const S = card._summary;
  if (!S || card._status !== 'ready') return nothing;
  const t = card._t;
  const icon = (l) => (S.sum && S.sum.lines.find((x) => l.startsWith(`${x.name} :`))) || null;
  return html`<div class="summary-box" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="sb-head">
      <b>${t('sum_title')}</b>
      <button class="x" @click=${() => toggleSummary(card)}>✕</button>
    </div>
    ${
      S.loading
        ? html`<div class="hint">${t('replay_loading')}</div>`
        : S.error
          ? html`<div class="hint">${t('replay_error')}</div>`
          : S.lines.length
            ? html`<div class="sb-lines">
                ${S.lines.map((l) => {
                  const it = icon(l);
                  return html`<div class="sb-line"><ha-icon .icon=${it ? it.icon : 'mdi:home-clock'}></ha-icon><span>${l}</span></div>`;
                })}
              </div>`
            : html`<div class="hint">${t('sum_empty')}</div>`
    }
    ${
      !S.loading && S.lines.length && !card._demo
        ? html`<div class="row">
            <button @click=${() => wordWithAssist(card)}><ha-icon icon="mdi:creation"></ha-icon> ${t('sum_assist')}</button>
          </div>`
        : nothing
    }
    ${S.reply ? html`<div class="sb-reply">${S.reply}</div>` : nothing}
  </div>`;
}

// ---------------------------------------------------------------- "when did…?"

/** What a "when" question may be about: the entities of the past, and the pets with the detectors that see them. */
function candidates(card, timeline, states) {
  const t = card._t;
  const out = [];
  const areas = (card._hass && card._hass.areas) || {};
  const reg = (card._hass && card._hass.entities) || {};
  for (const id of Object.keys(timeline)) {
    const st = states[id];
    const area = reg[id] && reg[id].area_id && areas[reg[id].area_id] ? areas[reg[id].area_id].name : '';
    const names = [(st && st.attributes && st.attributes.friendly_name) || id.split('.')[1].replace(/_/g, ' ')];
    if (area) names.push(`${names[0]} ${area}`);
    out.push({ ids: [id], names });
  }
  const cams = camerasOf(card).map(normalizeCamera);
  ((card._data && card._data.edits.pets) || []).forEach((raw, i) => {
    const p = normalizePet(raw, i);
    const ids = cams.flatMap((c) =>
      PET_KINDS[p.kind].detectors
        .map((k) => c[k])
        .filter(Boolean)
        .slice(0, 1),
    );
    if (ids.length) out.push({ ids, names: [p.name, t(`pets_kind_${p.kind}`)].filter(Boolean), pet: true });
  });
  return out;
}

/** Answer "when did … ?" from the last week: the last moments the thing asked about started. A sentence. */
export async function answerWhen(card, subject) {
  const t = card._t;
  const got = await fetchTimeline(card, 24 * 7);
  if (!got) return t('replay_error');
  const states = (pastHass(card) || {}).states || {};
  const best = bestMatch(subject, candidates(card, got.timeline, states));
  if (!best) return t('when_unknown').replace('{what}', subject);
  const times = best.ids
    .flatMap((id) => momentsOf(got.timeline[id] || [], got.from).times)
    .sort((a, b) => a - b)
    .slice(-TIMES_SHOWN);
  const name = best.names[0];
  if (!times.length) return t('when_never').replace('{name}', name);
  return t('when_answer')
    .replace('{name}', name)
    .replace(
      '{times}',
      times
        .map((x) => momentText(card, x))
        .reverse()
        .join(', '),
    );
}
