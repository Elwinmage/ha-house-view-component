// Going back in time (replay.js) on the card: the history asked to the recorder, the bar at the bottom of the view
// with its slider, its play button and its speeds, and the list of what happened — all of it, or only while nobody
// was home. While it is open the view shows the states of then (the setter of `hass` takes them from here) and
// nothing can be switched. Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { SPANS, SPEEDS, advance, buildTimeline, eventsOf, lastAbsence, replayEntities } from './replay.js';

/** How often the view moves on while it plays (ms). */
const STEP_MS = 250;

/** The view shows the states of the moment chosen: the setter of `hass` runs again with them. */
function show(card) {
  if (card._realHass) card.hass = card._realHass;
  card._pushTime(true);
  card.requestUpdate();
}

function stopPlay(card) {
  clearInterval(card._replayTimer);
  card._replayTimer = null;
  if (card._replay) card._replay.playing = false;
}

function play(card) {
  const r = card._replay;
  if (!r || !r.timeline) return;
  stopPlay(card);
  if (r.t >= r.end) r.t = r.start; // at the end: from the beginning again
  r.playing = true;
  card._replayTimer = setInterval(() => {
    const cur = card._replay;
    if (!cur) return stopPlay(card);
    cur.t = advance(cur.t, STEP_MS / 1000, cur.speed, cur.start, cur.end);
    if (cur.t >= cur.end) stopPlay(card);
    show(card);
  }, STEP_MS);
  card.requestUpdate();
}

/** Ask the recorder for the hours or days chosen, then play them from their beginning. */
export async function loadReplay(card, span, daysBack = 0) {
  // the demo home answers for its own past (demo.js): its states and its recorder are those of the card
  const h = card._demo && card._hass ? card._hass : card._realHass;
  if (!h || !h.callWS) return;
  stopPlay(card);
  // `daysBack`: the same span, that many days ago (the preview of the presence simulation: the day it plays again)
  const end = Date.now() - daysBack * 86400000;
  const start = end - SPANS[span] * 3600000;
  card._replay = {
    span,
    daysBack,
    start,
    end,
    t: end,
    speed: span === 'week' ? SPEEDS[2] : SPEEDS[1],
    playing: false,
    loading: true,
    timeline: null,
    events: [],
    list: null,
    simHour: card._demo && card._sim ? card._sim.hour : undefined, // the demo: the hour its day ends at
  };
  card.requestUpdate();
  try {
    const ids = replayEntities(h.states, card._watchedIds());
    const answer = await h.callWS({
      type: 'history/history_during_period',
      start_time: new Date(start).toISOString(),
      end_time: new Date(end).toISOString(),
      entity_ids: ids,
      include_start_time_state: true,
      significant_changes_only: false,
      minimal_response: false,
      no_attributes: false,
    });
    const r = card._replay;
    if (!r || r.start !== start) return; // closed, or another span asked meanwhile
    r.timeline = buildTimeline(answer);
    r.events = eventsOf(r.timeline, h.states, start);
    r.absence = lastAbsence(r.timeline, start, end);
    r.loading = false;
    r.t = start;
    show(card);
    play(card);
  } catch (err) {
    const r = card._replay;
    if (r && r.start === start) {
      r.loading = false;
      r.error = (err && err.message) || String(err);
      card.requestUpdate();
    }
  }
}

export function toggleReplay(card) {
  if (card._replay) stopReplay(card);
  else loadReplay(card, 'day');
}

/** Back to now: the live states again. */
export function stopReplay(card) {
  stopPlay(card);
  if (!card._replay) return;
  card._replay = null;
  show(card);
}

/** A moment as the bar writes it: the day and the hour, in the language of Home Assistant. */
function when(card, t, withDay = true) {
  const lang = (card._hass && card._hass.language) || undefined;
  const d = new Date(t);
  return d.toLocaleString(
    lang,
    withDay ? { weekday: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' },
  );
}

/** The bar of the past at the bottom of the view. */
export function renderReplayBar(card) {
  const r = card._replay;
  if (!r) return nothing;
  const t = card._t;
  const states = (card._realHass || card._hass).states;
  const name = (id) => (states[id] && states[id].attributes && states[id].attributes.friendly_name) || id;
  const seek = (v) => {
    stopPlay(card);
    r.t = v;
    show(card);
  };
  const list =
    r.list === 'away' && r.absence
      ? r.events.filter((e) => e.t >= r.absence.from && (r.absence.to === null || e.t <= r.absence.to))
      : r.events;
  return html`<div class="replay-bar" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="rb-row">
      <ha-icon icon="mdi:history"></ha-icon>
      <select @change=${(e) => loadReplay(card, e.target.value, card._replay.daysBack || 0)} title=${t('replay_span')}>
        ${Object.keys(SPANS).map((k) => html`<option value=${k} ?selected=${k === r.span}>${t(`replay_${k}`)}</option>`)}
      </select>
      ${
        r.loading
          ? html`<span class="rb-when">${t('replay_loading')}</span>`
          : r.error
            ? html`<span class="rb-when bad">${t('replay_error')}</span>`
            : html`<button
                  class="rb-btn"
                  title=${t(r.playing ? 'replay_pause' : 'replay_play')}
                  @click=${() => (r.playing ? (stopPlay(card), card.requestUpdate()) : play(card))}
                >
                  <ha-icon icon=${r.playing ? 'mdi:pause' : 'mdi:play'}></ha-icon>
                </button>
                <select
                  title=${t('replay_speed')}
                  @change=${(e) => {
                    r.speed = Number(e.target.value);
                    card.requestUpdate();
                  }}
                >
                  ${SPEEDS.map((s) => html`<option value=${s} ?selected=${s === r.speed}>×${s}</option>`)}
                </select>
                <span class="rb-when">${when(card, r.t)}</span>`
      }
      <span class="grow"></span>
      ${
        r.timeline
          ? html`<button
                class=${`rb-btn ${r.list === 'all' ? 'on' : ''}`}
                @click=${() => ((r.list = r.list === 'all' ? null : 'all'), card.requestUpdate())}
              >
                ${t('replay_events')} (${r.events.length})
              </button>
              ${
                r.absence
                  ? html`<button
                      class=${`rb-btn ${r.list === 'away' ? 'on' : ''}`}
                      title=${`${when(card, r.absence.from)} → ${r.absence.to ? when(card, r.absence.to) : t('replay_now')}`}
                      @click=${() => ((r.list = r.list === 'away' ? null : 'away'), card.requestUpdate())}
                    >
                      ${t('replay_away')}
                    </button>`
                  : nothing
              }`
          : nothing
      }
      <button class="rb-btn" title=${t('replay_now')} @click=${() => stopReplay(card)}>✕</button>
    </div>
    ${
      r.timeline
        ? html`<input
            class="rb-slider"
            type="range"
            min=${r.start}
            max=${r.end}
            step="60000"
            .value=${String(r.t)}
            @input=${(e) => seek(Number(e.target.value))}
          />`
        : nothing
    }
    ${
      r.list && r.timeline
        ? html`<div class="rb-events">
            ${
              list.length
                ? list.map(
                    (e) =>
                      html`<button class=${`rb-ev ${Math.abs(e.t - r.t) < 60000 ? 'on' : ''}`} @click=${() => seek(e.t)}>
                        <span class="tm">${when(card, e.t)}</span>
                        <span class="n">${name(e.entity)}</span>
                        <span class="v"
                          >${card._stateText({ ...(states[e.entity] || { entity_id: e.entity, attributes: {} }), state: e.state })}</span
                        >
                      </button>`,
                  )
                : html`<small>${t('replay_no_event')}</small>`
            }
          </div>`
        : nothing
    }
  </div>`;
}
