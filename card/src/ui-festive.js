// The feasts on the card (festive.js): which decorations are up at the moment the view shows, the shows of fireworks
// started on time or asked for by Home Assistant (service house_view.play_event), the hunt of the Easter eggs, the
// chips of the preview and the section of the editor. Plain functions of the card instance, like ui-people.js.
import { html, nothing } from 'lit';

import { dateToDoy } from './climate.js';
import {
  BUNNIES,
  EASTER_AFTER,
  EASTER_BEFORE,
  EGGS,
  FEASTS,
  LIGHT_COLORS,
  LIGHT_MODES,
  NATIONAL_DAYS,
  SHOW_MINUTES,
  cleanDay,
  feastsAt,
  foundEggs,
  momentOf,
  momentOfDay,
  normalizeFestive,
  partyColors,
  previewMoment,
  showAt,
  toMidnight,
} from './festive.js';
import { solarClock } from './ha-bridge.js';

const SHOW_SIM = 45; // seconds of a show in a simulated day, where ten minutes of the clock last a third of a second
const EVENT_SECONDS = 60; // what the service asks for when it gives no duration
const VICTORY = 6; // seconds of the fireworks when the last egg is found
const TICK_MS = 31000; // (the clock of the card comes back every 30 s)
export const FEAST_ICONS = {
  christmas: 'mdi:pine-tree',
  halloween: 'mdi:halloween',
  easter: 'mdi:egg-easter',
  fireworks: 'mdi:firework',
};

export const festiveOf = (card) => normalizeFestive(card._data && card._data.edits.festive);
const countryOf = (card) => (card._hass && card._hass.config && card._hass.config.country) || (card._info && card._info.country) || '';
const allowed = (card) => !!card._config && card._config.show_festive !== false;

/** The moment the view shows: { moment, solar, doy, live } (`live`: the clock of the home, not a simulated one). */
export function feastMoment(card) {
  const { state } = card._engine.env;
  if (card._simMode || card._preview || card._year)
    return { moment: momentOfDay(state.doy, state.hour), solar: state.hour, doy: state.doy, live: false };
  const replay = card._replay && card._replay.timeline;
  const date = replay ? new Date(card._replay.t) : new Date();
  const lon = (card._info && Number.isFinite(card._info.longitude) ? card._info.longitude : card._hass.config.longitude) ?? 0;
  const { hour, doy } = solarClock(date, lon);
  return { moment: momentOf(date, card._hass.config.time_zone), solar: hour, doy, live: !replay };
}

// ------------------------------------------------------------ the hunt

const eggKey = (card) => `house-view-eggs:${(card._api && card._api.home) || ''}`;

/** The eggs this browser found, of the year shown. */
function found(card, year, count) {
  const sign = `${year}:${count}`;
  if (!card._eggHunt || card._eggHunt.sign !== sign) {
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem(eggKey(card)));
    } catch {
      // no storage in this browser: the hunt starts again with the page
    }
    card._eggHunt = { sign, found: foundEggs(kept, sign, count) };
  }
  return card._eggHunt;
}

function keep(card) {
  const { sign, found: eggs } = card._eggHunt;
  try {
    localStorage.setItem(eggKey(card), JSON.stringify({ sign, found: [...eggs] }));
  } catch {
    // (see above)
  }
}

/** An egg tapped in the view. */
export function eggFound(card, i) {
  const hunt = card._eggHunt;
  if (!hunt || hunt.found.has(i)) return;
  hunt.found.add(i);
  keep(card);
  card._engine.takeEgg(i);
  if (hunt.found.size >= card._engine.eggCount) card._engine.playFireworks(VICTORY, null, festiveOf(card).fireworks.sound);
  card.requestUpdate();
}

/** The eggs hidden again: the hunt starts over. */
export function hideAgain(card) {
  card._eggHunt.found.clear();
  keep(card);
  pushFestive(card);
  card.requestUpdate();
}

/** How many eggs were found, over the view, while there are some to look for. */
export function renderEggHunt(card) {
  const eng = card._engine;
  const total = eng && card._status === 'ready' ? eng.eggCount : 0;
  if (!total || !card._eggHunt || card._editing || !festiveOf(card).easter.hunt) return nothing;
  const t = card._t;
  const n = Math.min(total, card._eggHunt.found.size);
  return html`<div class=${`egg-hunt ${n >= total ? 'won' : ''}`} title=${t('feast_hunt_hint')}>
    <ha-icon icon="mdi:egg-easter"></ha-icon> ${n} / ${total}
    ${
      n >= total
        ? html`<b>${t('feast_hunt_won')}</b
            ><button title=${t('feast_hunt_again')} @click=${() => hideAgain(card)}>
              <ha-icon icon="mdi:restart"></ha-icon>
            </button>`
        : nothing
    }
  </div>`;
}

// ------------------------------------------------------------ what is up now

/** The state of the light or switch the strings follow: null when they follow none (then they light at dusk). */
function lightsOf(card, settings) {
  const st = settings.christmas.entity && card._hass.states[settings.christmas.entity];
  return st && ['on', 'off'].includes(st.state) ? st.state === 'on' : null;
}

/** The feasts of the moment pushed to the view, and the show that is due started. Cheap when nothing changed. */
export function pushFestive(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !card._hass || !card._data || !card._config) return;
  if (!allowed(card)) {
    eng.setFestive(null);
    eng.stopFireworks();
    return;
  }
  const settings = festiveOf(card);
  const country = countryOf(card);
  const { moment, solar, doy, live } = feastMoment(card);
  const forced = card._feastEvent && card._feastEvent.until > Date.now() ? card._feastEvent.feast : '';
  const previewed = (card._preview && card._preview.feast) || '';
  let feasts = previewed ? FEASTS.filter((f) => f === previewed && f !== 'fireworks') : feastsAt(moment, settings);
  if (forced && !feasts.includes(forced)) feasts = [...feasts, forced];
  const paused = !!card._critical; // an alarm on the banner of the view: nothing is to distract from it
  const hunt = found(card, moment.year, settings.easter.eggs);
  const before = eng.eggCount;
  eng.setFestive({
    feasts,
    settings,
    seed: moment.year,
    lights: lightsOf(card, settings),
    paused,
    gone: hunt.found,
    all: !!card._editing && card._section === 'objects', // (what is only up at a feast can be put in place all year)
  });
  if (eng.eggCount !== before) card.requestUpdate();

  // the shows: at nightfall on the national day, at midnight for the New Year (festive.js)
  const show =
    previewed === 'fireworks'
      ? { key: 'preview', left: Infinity, colors: showColors(settings, country) }
      : card._preview || card._year
        ? null
        : showAt(moment, {
            // (a simulated clock runs fast: the show is due for an hour of it, not to be jumped over)
            settings: live ? settings : { ...settings, fireworks: { ...settings.fireworks, minutes: 60 } },
            country,
            latitude: card._climate.lat,
            solar,
            doy,
          });
  if (paused || !show) {
    // (an alarm, or the preview closed, stops it at once; started again for what is left when the alarm is dealt with)
    const playing = card._showKey || (eng.fireworks && eng.fireworks.playing); // (one started by hand is stopped too)
    if (paused ? playing : card._showKey === 'preview') eng.stopFireworks();
    card._showKey = null;
  } else if (show.key !== card._showKey) {
    card._showKey = show.key;
    eng.playFireworks(show.key === 'preview' ? 180 : live ? show.left * 60 : SHOW_SIM, show.colors, settings.fireworks.sound);
  }
  // midnight is not waited for with the clock of the card, which only comes round every 30 s
  clearTimeout(card._midnight);
  const ms = toMidnight(moment);
  if (live && ms < TICK_MS) card._midnight = setTimeout(() => pushFestive(card), ms + 100);
}

const showColors = (settings, country) => (settings.fireworks.national ? partyColors(country) : partyColors(''));

/** What `house_view.play_event` asked for: { event, duration (s) }. */
export function playEvent(card, ev) {
  if (!ev || !allowed(card) || !FEASTS.includes(ev.event) || !card._engine) return;
  const seconds = Number(ev.duration) > 0 ? Number(ev.duration) : EVENT_SECONDS;
  if (ev.event === 'fireworks') {
    if (!card._critical) card._engine.playFireworks(seconds, partyColors(countryOf(card)), festiveOf(card).fireworks.sound);
    return;
  }
  card._feastEvent = { feast: ev.event, until: Date.now() + seconds * 1000 };
  clearTimeout(card._feastTimer);
  card._feastTimer = setTimeout(() => pushFestive(card), seconds * 1000 + 50);
  pushFestive(card);
}

/** The events asked for by Home Assistant, listened to while the card is on the page. */
export function watchFestive(card) {
  const h = card._hass;
  if (card._feastUnsub || !h || !h.connection || !h.connection.subscribeMessage) return;
  const home = (card._api && card._api.home) || '';
  // (an integration from before this command refuses it: the feasts of the calendar are there all the same)
  card._feastUnsub = h.connection
    .subscribeMessage((ev) => playEvent(card, ev), { type: 'house_view/festive/subscribe', ...(home ? { home } : {}) })
    .catch(() => null);
}

export function unwatchFestive(card) {
  if (card._feastUnsub) card._feastUnsub.then((unsub) => unsub && unsub()).catch(() => null);
  card._feastUnsub = null;
  clearTimeout(card._feastTimer);
  clearTimeout(card._midnight);
}

// ------------------------------------------------------------ preview

/** The day (1..365) and the solar hour a feast is previewed at. */
export function feastPreview(card, feast) {
  const year = new Date().getFullYear();
  const m = previewMoment(feast, festiveOf(card), { country: countryOf(card), latitude: card._climate.lat, year });
  const two = (n) => String(n).padStart(2, '0');
  return { doy: dateToDoy(`${year}-${two(m.month)}-${two(m.day)}`), hour: m.hour };
}

/** The chips of the feasts in the panel of the preview. `chip(kind, key, label)`: the one of the card. */
export function renderFeastChips(card, chip) {
  if (!allowed(card)) return nothing;
  const t = card._t;
  return html`<label>${t('feasts')}</label>
    <div class="chips">${FEASTS.map((k) => chip('feast', k, t(`feast_${k}`)))}</div>`;
}

// ------------------------------------------------------------ editor

export function renderFestiveEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const edits = card._data.edits;
  const s = festiveOf(card);
  const country = countryOf(card);
  const year = new Date().getFullYear();
  const set = (feast, patch) => {
    // (only what differs from a feast left as it comes is of interest, but the whole is small: kept in full)
    edits.festive = normalizeFestive({ ...s, [feast]: { ...s[feast], ...patch } });
    card._edited(true);
    pushFestive(card);
    card.requestUpdate();
  };
  const check = (feast, key) =>
    html`<label class="chk"
      ><input type="checkbox" .checked=${s[feast][key]} @change=${(e) => set(feast, { [key]: e.target.checked })} />
      ${t(`feast_${feast}_${key}`)}</label
    >`;
  const number = (feast, key, [lo, hi]) =>
    html`<span>${t(`feast_${feast}_${key}`)}</span
      ><input type="number" min=${lo} max=${hi} .value=${String(s[feast][key])} @change=${(e) => set(feast, { [key]: e.target.value })} />`;
  const date = (feast, key) =>
    html`<span>${t(`feast_${key}`)}</span
      ><input
        type="date"
        .value=${`${year}-${s[feast][key]}`}
        @change=${(e) => e.target.value && set(feast, { [key]: e.target.value.slice(5) })}
      />`;
  const choice = (feast, key, values) =>
    html`<span>${t(`feast_${key}`)}</span
      ><select @change=${(e) => set(feast, { [key]: e.target.value })}>
        ${values.map((v) => html`<option value=${v} ?selected=${v === s[feast][key]}>${t(`feast_${key}_${v}`)}</option>`)}
      </select>`;
  /** Where the tree or the snowman stands: found by the view, or put with a click. */
  const place = (key) => {
    const tool = `feast-${key}`;
    const on = !!ed && !!ed.clickTool && ed.clickTool.key === tool;
    const field = `${key}_at`;
    return html`<div class="row">
      <span class="grow">${t(`feast_christmas_${key}`)} : ${t(s.christmas[field] ? 'feast_place_own' : 'feast_place_auto')}</span>
      <button
        class=${on ? 'on' : ''}
        @click=${() => {
          if (on) return ed.setClickTool(null);
          ed.setClickTool({
            key: tool,
            pick: (ev) => card._engine.pickPoint(ev),
            click: (hit) => {
              ed.setClickTool(null);
              set('christmas', { [field]: { at: [hit.point.x, hit.point.z].map((v) => Math.round(v * 100) / 100), frame: 'plan' } });
            },
          });
          card.requestUpdate();
        }}
      >
        📍 ${t('feast_place')}
      </button>
      ${s.christmas[field] ? html`<button title=${t('feast_place_auto')} @click=${() => set('christmas', { [field]: null })}>↺</button>` : nothing}
    </div>`;
  };
  const day = (md) =>
    new Date(`${year}-${md}T00:00:00Z`).toLocaleDateString(card._hass.language || 'en', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const nat = NATIONAL_DAYS[String(country).toUpperCase()];
  const body = {
    christmas: () =>
      html`<div class="grid">
          ${date('christmas', 'from')} ${date('christmas', 'to')} ${choice('christmas', 'colors', Object.keys(LIGHT_COLORS))}
          ${choice('christmas', 'mode', LIGHT_MODES)}
        </div>
        ${check('christmas', 'roof')} ${check('christmas', 'fence')} ${check('christmas', 'trees')} ${check('christmas', 'tree')}
        ${s.christmas.tree ? place('tree') : nothing} ${check('christmas', 'wreath')} ${check('christmas', 'snowman')}
        ${s.christmas.snowman ? place('snowman') : nothing}
        <div class="sub">${t('feast_entity')}</div>
        ${card._entityInput(s.christmas.entity, (id) => set('christmas', { entity: id || '' }), ['light', 'switch', 'input_boolean'], '')}
        <div class="hint">${t('feast_entity_hint')}</div>`,
    halloween: () =>
      html`<div class="grid">${date('halloween', 'from')} ${date('halloween', 'to')}</div>
        ${['pumpkins', 'webs', 'mist', 'bats', 'ghost'].map((k) => check('halloween', k))}`,
    easter: () =>
      html`<div class="grid">
          ${number('easter', 'before', EASTER_BEFORE)} ${number('easter', 'after', EASTER_AFTER)} ${number('easter', 'bunnies', BUNNIES)}
          ${number('easter', 'eggs', EGGS)}
        </div>
        ${check('easter', 'hunt')}`,
    fireworks: () =>
      html`${check('fireworks', 'national')}
        <div class="hint">${nat ? day(nat[0]) : t('feast_no_national')}</div>
        ${check('fireworks', 'new_year')}
        <div class="sub">${t('feast_days')}</div>
        ${s.fireworks.days.map(
          (d) =>
            html`<div class="row">
              <span class="grow">${day(d)}</span
              ><button title=${t('delete')} @click=${() => set('fireworks', { days: s.fireworks.days.filter((x) => x !== d) })}>✕</button>
            </div>`,
        )}
        <div class="row">
          <input
            type="date"
            @change=${(e) => {
              const d = cleanDay(e.target.value.slice(5));
              e.target.value = '';
              if (d) set('fireworks', { days: [...s.fireworks.days, d] });
            }}
          />
          <span class="grow">${t('feast_days_add')}</span>
        </div>
        <div class="grid">${number('fireworks', 'minutes', SHOW_MINUTES)}</div>
        ${check('fireworks', 'sound')}`,
  };
  const seen = card._preview && card._preview.feast;
  return html`<div class="hint">${t('feasts_hint')}</div>
    ${allowed(card) ? nothing : html`<div class="hint warn">${t('feasts_off')}</div>`}
    ${FEASTS.map(
      (f) =>
        html`<div class="row feast">
            <label class="chk grow"
              ><input type="checkbox" .checked=${s[f].on} @change=${(e) => set(f, { on: e.target.checked })} />
              <ha-icon .icon=${FEAST_ICONS[f]}></ha-icon> <b>${t(`feast_${f}`)}</b></label
            >
            <button class=${seen === f ? 'on' : ''} @click=${() => card._setPreview('feast', f)}>👁 ${t('feast_see')}</button>
          </div>
          ${s[f].on ? body[f]() : nothing}`,
    )}
    <div class="hint">${t('feasts_objects_hint')}</div>
    <div class="hint">${t('feasts_service_hint')}</div>`;
}
