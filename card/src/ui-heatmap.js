// The maps of the rooms (heatmap.js) on the card: the button among the levels that goes from one measure to the
// next, the legend of the measure shown, and the values written in the tooltip of a room. Plain functions of the
// card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { METRICS, availableLayers, metricColor, metricText, nextLayer } from './heatmap.js';

/** The button of the maps: the icon of the measure shown (or of the thermometer when none), a tap shows the next. */
export function renderLayerChip(card) {
  const eng = card._engine;
  if (!eng || !eng.world) return nothing;
  const layers = availableLayers(eng.metrics);
  if (layers.length < 2) return nothing;
  const t = card._t;
  const cur = eng.layer;
  const icon = cur !== 'none' && METRICS[cur] ? METRICS[cur].icon : 'mdi:thermometer';
  return html`<button
    class=${`heatchip ${cur !== 'none' ? 'on' : ''}`}
    title=${`${t('heat_title')} : ${t(`heat_${cur}`)}`}
    @click=${() => {
      eng.setLayer(nextLayer(cur, eng.metrics));
      card._rev++;
      card.requestUpdate();
    }}
  >
    <ha-icon .icon=${icon}></ha-icon>
  </button>`;
}

/** Legend of the map shown: its colours from the lowest value to the highest, with the values of the ends. */
export function renderLegendOf(metric, t) {
  const m = METRICS[metric];
  if (!m) return nothing;
  const lo = m.stops[0][0];
  const hi = m.stops[m.stops.length - 1][0];
  const steps = 8;
  const colours = Array.from({ length: steps + 1 }, (_, i) => metricColor(metric, lo + ((hi - lo) * i) / steps));
  return html`<div class="heatlegend">
    <b>${t(`heat_${metric}`)}</b>
    <div class="bar" style=${`background:linear-gradient(90deg,${colours.join(',')})`}></div>
    <div class="ends"><span>${metricText(metric, lo)}</span><span>${metricText(metric, hi)}</span></div>
  </div>`;
}

export function renderLayerLegend(card) {
  const eng = card._engine;
  if (!eng || eng.layer === 'none') return nothing;
  return renderLegendOf(eng.layer, card._t);
}

/** What the sensors of a room measure, for its tooltip: "21.5 °C · 48 % · 620 ppm" (null when none says). */
export function roomMeasures(metrics, roomId) {
  const parts = Object.keys(METRICS)
    .map((k) => metrics && metrics[k] && metrics[k][roomId])
    .map((v, i) => (v === undefined || v === null ? '' : metricText(Object.keys(METRICS)[i], v)))
    .filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
