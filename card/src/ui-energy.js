// The flow of energy (energy.js) over the view: a small diagram in a corner — the sun, the grid, the battery and the
// house, with dashes running along what goes from one to another, faster when more goes — and its section of the
// editor. Plain functions of the card instance, like ui-general.js.
import { html, nothing, svg } from 'lit';

import { POWER_DOMAINS, cleanEnergy, energyFlows, energyNow, energySensors, flowPace, powerText } from './energy.js';
import { TEMPO_COLORS, bestStart, priceNow, priceText } from './pricing.js';

/** The settings of the energy dashboard of Home Assistant, asked once. */
export async function loadEnergyPrefs(card) {
  const h = card._realHass || card._hass;
  if (card._energyPrefsAsked || !h || !h.callWS) return;
  card._energyPrefsAsked = true;
  try {
    card._energyPrefs = await h.callWS({ type: 'energy/get_prefs' });
  } catch (err) {
    card._energyPrefs = null; // no energy dashboard set up: the sensors chosen by hand only
  }
  if (card._energyShown === undefined) card._energyShown = cleanEnergy(card._data && card._data.edits.energy).show;
  card.requestUpdate();
}

const cfgOf = (card) => (card._data && card._data.edits.energy) || {};

/** The sensors of the flow that exist in Home Assistant. */
function liveSensors(card) {
  const ids = energySensors(cfgOf(card), card._energyPrefs);
  return Object.values(ids).filter((id) => id && card._hass && card._hass.states[id]);
}

/** The sensors of the price that exist in Home Assistant. */
function priceSensors(card) {
  const c = cleanEnergy(cfgOf(card));
  return [c.price, c.tempo_today, c.tempo_tomorrow, c.offpeak].filter((id) => id && card._hass && card._hass.states[id]);
}
const hasPrice = (card) => priceSensors(card).length > 0 || !!cleanEnergy(cfgOf(card)).offpeak_hours;

/** Every entity the flow follows. */
export function energyWatched(card) {
  if (!card._hass) return [];
  if (!card._energyPrefsAsked) loadEnergyPrefs(card);
  return card._energyShown ? [...liveSensors(card), ...priceSensors(card)] : [];
}

/** Is there anything to show: a sensor of the sun, the grid or the battery, or a price? */
export const energyAvailable = (card) => liveSensors(card).length > 0 || hasPrice(card);

const LEVEL_COLORS = { cheap: '#43a047', normal: '#fb8c00', expensive: '#e53935' };
const hhmm = (ms) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The price now, the colours of Tempo, and when to start a big appliance. */
function renderPrice(card) {
  if (!hasPrice(card)) return nothing;
  const t = card._t;
  const cfg = cleanEnergy(cfgOf(card));
  const states = card._hass.states;
  // the moment shown: going back in time, its moment; the demo, the hour of its day
  let now = card._replay && card._replay.t ? new Date(card._replay.t) : new Date();
  if (card._demo && card._sim && !card._replay) {
    now = new Date();
    now.setHours(Math.floor(card._sim.hour), Math.round((card._sim.hour % 1) * 60), 0, 0);
  }
  const p = priceNow(cfg, states, now);
  const best = bestStart(cfg, states, now);
  const dot = (c, label) =>
    c
      ? html`<span class="tempo" title=${label}><i style=${`background:${TEMPO_COLORS[c]}`}></i>${label} ${t(`price_tempo_${c}`)}</span>`
      : nothing;
  return html`<div class="eh-price">
    ${
      p.price !== null || p.level
        ? html`<span class="lvl" style=${p.level ? `color:${LEVEL_COLORS[p.level]}` : ''}>
            <ha-icon icon="mdi:currency-eur"></ha-icon>
            ${p.price !== null ? priceText(p.price, p.unit) : ''} ${p.level ? t(`price_${p.level}`) : ''}
          </span>`
        : nothing
    }
    ${p.offpeak !== null ? html`<span>${t(p.offpeak ? 'price_offpeak' : 'price_peak')}</span>` : nothing} ${dot(p.tempo, t('price_today'))}
    ${dot(p.tomorrow, t('price_tomorrow'))}
    ${
      best
        ? html`<span class="best"
            ><ha-icon icon="mdi:washing-machine"></ha-icon> ${t('price_best').replace('{time}', hhmm(best.at))}${
              best.saving ? ` (−${Math.round(best.saving * 100)} %)` : best.offpeak ? ` (${t('price_offpeak')})` : ''
            }</span
          >`
        : nothing
    }
    ${p.tempo === 'red' && p.level === 'expensive' ? html`<span class="warn">${t('price_red_warning')}</span>` : nothing}
  </div>`;
}

export function toggleEnergy(card) {
  card._energyShown = !card._energyShown;
  card.requestUpdate();
}

const NODES = {
  solar: { x: 110, y: 26, icon: 'mdi:solar-power-variant', color: '#ffb300' },
  grid: { x: 30, y: 104, icon: 'mdi:transmission-tower', color: '#8e9aaf' },
  battery: { x: 190, y: 104, icon: 'mdi:home-battery', color: '#43a047' },
  home: { x: 110, y: 172, icon: 'mdi:home', color: '#29b6f6' },
};
/** The ways a flow takes: from, to, and the path between their circles (r = 20). */
const WAYS = {
  solar_home: ['solar', 'home', 'M110 60 L110 150'],
  solar_grid: ['solar', 'grid', 'M92 38 Q52 52 38 82'],
  solar_battery: ['solar', 'battery', 'M128 38 Q168 52 182 82'],
  grid_home: ['grid', 'home', 'M42 136 Q58 166 88 170'],
  grid_battery: ['grid', 'battery', 'M52 100 L168 100'],
  battery_home: ['battery', 'home', 'M178 136 Q162 166 132 170'],
  battery_grid: ['battery', 'grid', 'M168 108 L52 108'],
};

/** The diagram of the flow, in the corner of the view. */
export function renderEnergy(card) {
  if (!card._energyShown || card._status !== 'ready' || !card._hass) return nothing;
  const now = energyNow(cfgOf(card), card._energyPrefs, card._hass.states);
  const flows = energyFlows(now);
  const t = card._t;
  const value = { solar: now.solar, grid: now.grid, battery: now.battery, home: now.home };
  const shown = (k) => k === 'home' || value[k] !== null;
  const flowsShown = liveSensors(card).length > 0;
  return html`<div class="energy-hud" @pointerdown=${(e) => e.stopPropagation()}>
    ${flowsShown ? svgOf() : nothing} ${renderPrice(card)}
    <div class="eh-foot">
      ${now.grid !== null ? html`<span>${t(now.grid >= 0 ? 'energy_buying' : 'energy_selling')}</span>` : nothing}
      ${now.soc !== null ? html`<span><ha-icon icon="mdi:battery"></ha-icon> ${Math.round(now.soc)} %</span>` : nothing}
      <button class="x" title=${t('close')} @click=${() => toggleEnergy(card)}>✕</button>
    </div>
  </div>`;

  function svgOf() {
    return html`<svg viewBox="0 0 220 196" width="220" height="196">
      ${Object.entries(WAYS).map(([key, [from, to, d]]) => {
        if (!shown(from) || !shown(to)) return nothing;
        const pace = flowPace(flows[key]);
        return svg`<path class="way" d=${d}></path>${
          pace
            ? svg`<path class="flow" d=${d} style=${`stroke:${NODES[from].color};animation-duration:${pace.toFixed(2)}s`}><title>${powerText(flows[key])}</title></path>`
            : nothing
        }`;
      })}
      ${Object.entries(NODES).map(([k, n]) =>
        shown(k)
          ? svg`<g class="node"><circle cx=${n.x} cy=${n.y} r="20" style=${`stroke:${n.color}`}></circle>
              <foreignObject x=${n.x - 11} y=${n.y - 11} width="22" height="22"><ha-icon icon=${n.icon} style=${`color:${n.color}`}></ha-icon></foreignObject>
              <text x=${k === 'grid' ? n.x : k === 'battery' ? n.x : n.x + 24} y=${k === 'grid' || k === 'battery' ? n.y - 25 : n.y + 4} text-anchor=${k === 'grid' || k === 'battery' ? 'middle' : 'start'}>${k === 'grid' && value.grid !== null ? powerText(Math.abs(value.grid)) : k === 'battery' && value.battery !== null ? powerText(Math.abs(value.battery)) : powerText(value[k])}</text></g>`
          : nothing,
      )}
    </svg>`;
  }
}

export function renderEnergyEditor(card) {
  const t = card._t;
  const edits = card._data.edits;
  const cfg = cleanEnergy(edits.energy);
  const fromDash = energySensors({}, card._energyPrefs);
  const set = (patch) => {
    edits.energy = { ...cleanEnergy(edits.energy), ...patch };
    card._edited(true);
    card.requestUpdate();
  };
  if (!card._energyPrefsAsked) loadEnergyPrefs(card);
  const row = (key) =>
    html`<span>${t(`energy_${key}`)}</span> ${card._entityInput(cfg[key], (id) => set({ [key]: id || '' }), POWER_DOMAINS, '')}
      ${fromDash[key] && !cfg[key] ? html`<span></span><small class="hint">${t('energy_from_dashboard')} : ${fromDash[key]}</small>` : nothing}`;
  return html`<div class="hint">${t('energy_hint')}</div>
    <div class="grid">
      ${['solar', 'grid', 'battery', 'home'].map(row)}
      <span>${t('energy_battery_soc')}</span>
      ${card._entityInput(cfg.battery_soc, (id) => set({ battery_soc: id || '' }), ['sensor'], '')}
    </div>
    <label class="chk"
      ><input type="checkbox" .checked=${cfg.grid_invert} @change=${(e) => set({ grid_invert: e.target.checked })} />
      ${t('energy_grid_invert')}</label
    >
    <label class="chk"
      ><input type="checkbox" .checked=${cfg.battery_invert} @change=${(e) => set({ battery_invert: e.target.checked })} />
      ${t('energy_battery_invert')}</label
    >
    <label class="chk"
      ><input type="checkbox" .checked=${cfg.show} @change=${(e) => set({ show: e.target.checked })} /> ${t('energy_show')}</label
    >
    <b>${t('price_section')}</b>
    <div class="hint">${t('price_hint')}</div>
    <div class="grid">
      <span>${t('price_entity')}</span>${card._entityInput(cfg.price, (id) => set({ price: id || '' }), ['sensor', 'input_number'], '')}
      <span>${t('price_tempo_today_entity')}</span
      >${card._entityInput(cfg.tempo_today, (id) => set({ tempo_today: id || '' }), ['sensor', 'select', 'input_select'], '')}
      <span>${t('price_tempo_tomorrow_entity')}</span
      >${card._entityInput(cfg.tempo_tomorrow, (id) => set({ tempo_tomorrow: id || '' }), ['sensor', 'select', 'input_select'], '')}
      <span>${t('price_offpeak_entity')}</span
      >${card._entityInput(cfg.offpeak, (id) => set({ offpeak: id || '' }), ['binary_sensor', 'input_boolean', 'switch'], '')}
      <span>${t('price_offpeak_hours')}</span
      ><input
        type="text"
        placeholder="22:00-06:00"
        .value=${cfg.offpeak_hours}
        @change=${(e) => set({ offpeak_hours: e.target.value.trim() })}
      />
    </div>`;
}
