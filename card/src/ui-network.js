// The network of the home on the card (network.js): a filter of the view, off until asked — the devices offline
// marked in red where they stand, the most unstable ones of the last week, and the Zigbee mesh drawn between the
// devices of the plan. Each layer is switched on its own. Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { devicePositions, flakiest, offlineDevices, OFFLINE_COLOR, reportedQuality, zhaLinks } from './network.js';
import { objectsOf } from './ui-objects.js';
import { planRooms } from './ui-people.js';
import { buildTimeline } from './replay.js';

/** Where the entities of the plan stand: { entity: [x, y, z] } (placed labels and objects linked to an entity). */
export function placedPositions(card) {
  const out = {};
  for (const raw of (card._data && card._data.edits.entities) || []) {
    if (!raw || !raw.entity || !raw.at || raw.hidden || raw.mount === 'hud') continue;
    out[raw.entity] = card._anchorOf(raw).pos;
  }
  for (const o of objectsOf(card)) if (o.entity && o.at && !out[o.entity]) out[o.entity] = [o.at[0], (o.base || 0) + 0.5, o.at[1]];
  return out;
}

/** The middle of the room of each area: { areaId: [x, y, z] }. */
function areaSpots(card) {
  const out = {};
  for (const r of planRooms(card)) {
    const area = card._areas && card._areas[r.id];
    if (area && !out[area]) out[area] = [r.centre[0], r.y + 1, r.centre[1]];
  }
  return out;
}

/** Open the filter (or close it): the offline devices and the mesh on, the history and the mesh read once. */
export async function toggleNetwork(card) {
  if (card._net) {
    card._net = null;
    if (card._engine) card._engine.setNetwork(null);
    card.requestUpdate();
    return;
  }
  const N = (card._net = { offline: true, mesh: true, flaky: null, zha: null });
  card.requestUpdate();
  const h = card._realHass;
  if (!h || !h.callWS || card._demo) {
    N.flaky = [];
    card.requestUpdate();
    return;
  }
  try {
    N.zha = await h.callWS({ type: 'zha/devices' });
  } catch (err) {
    N.zha = null; // no ZHA (Zigbee2MQTT tells its link quality on sensors)
  }
  try {
    const to = Date.now();
    const answer = await h.callWS({
      type: 'history/history_during_period',
      start_time: new Date(to - 7 * 24 * 3600000).toISOString(),
      end_time: new Date(to).toISOString(),
      entity_ids: Object.keys(placedPositions(card)),
      significant_changes_only: false,
      minimal_response: true,
      no_attributes: true,
    });
    N.flaky = flakiest(buildTimeline(answer), h.entities || {}, h.devices || {}).filter((d) => d.drops > 1);
  } catch (err) {
    N.flaky = [];
  }
  card.requestUpdate();
}

/** The layers of the filter pushed to the view. */
export function pushNetwork(card) {
  const eng = card._engine;
  if (!eng || !eng.world) return;
  const N = card._net;
  if (!N || !card._hass) {
    eng.setNetwork(null);
    return;
  }
  const h = card._hass;
  const placed = placedPositions(card);
  const marks = [];
  let links = [];
  if (N.mesh) {
    const pos = devicePositions(placed, h.entities || {}, h.devices || {}, areaSpots(card));
    if (N.zha) links = zhaLinks(N.zha, pos);
    for (const q of reportedQuality(h.states, h.entities || {}, pos)) marks.push({ pos: q.pos, color: q.color, pulse: false });
  }
  if (N.offline)
    for (const d of offlineDevices(h.states, placed, h.entities || {}, h.devices || {}))
      marks.push({ pos: d.pos, color: OFFLINE_COLOR, pulse: true });
  N.offlineNow = N.offline ? offlineDevices(h.states, placed, h.entities || {}, h.devices || {}) : [];
  N.links = links.length;
  eng.setNetwork({ links, marks });
}

export function renderNetwork(card) {
  const N = card._net;
  if (!N || card._status !== 'ready') return nothing;
  const t = card._t;
  const flip = (k) => {
    N[k] = !N[k];
    pushNetwork(card);
    card.requestUpdate();
  };
  return html`<div class="summary-box net-box" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="sb-head">
      <b>${t('net_title')}</b>
      <button class="x" @click=${() => toggleNetwork(card)}>✕</button>
    </div>
    <label class="chk"><input type="checkbox" .checked=${N.offline} @change=${() => flip('offline')} /> ${t('net_offline')}</label>
    <label class="chk"><input type="checkbox" .checked=${N.mesh} @change=${() => flip('mesh')} /> ${t('net_mesh')}</label>
    ${
      N.offline
        ? html`<div class="sub">${t('net_offline_now')} (${(N.offlineNow || []).length})</div>
            ${(N.offlineNow || []).map((d) => html`<div class="sb-line"><ha-icon icon="mdi:lan-disconnect"></ha-icon><span>${d.name}</span></div>`)}
            <div class="sub">${t('net_flaky')}</div>
            ${
              N.flaky === null
                ? html`<div class="hint">${t('replay_loading')}</div>`
                : N.flaky.length
                  ? N.flaky.map(
                      (d) =>
                        html`<div class="sb-line">
                          <ha-icon icon="mdi:chart-timeline-variant"></ha-icon
                          ><span>${d.name} · ${t('net_drops').replace('{n}', String(d.drops))}</span>
                        </div>`,
                    )
                  : html`<div class="hint">${t('net_flaky_none')}</div>`
            }`
        : nothing
    }
    ${
      N.mesh
        ? html`<div class="hint">${N.zha ? t('net_zha').replace('{n}', String(N.links || 0)) : t('net_no_zha')} ${t('net_legend')}</div>`
        : nothing
    }
  </div>`;
}
