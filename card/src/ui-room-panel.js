// The panel of the room zoomed on (room-panel.js), in the left column under the general entities: the button that
// switches the whole room, and the entities of its area in folding lists by kind, over a see-through background.
// Plain functions of the card instance, like ui-general.js.
import { html, nothing } from 'lit';

import { areaOfEntity } from './ha-bridge.js';
import { POWER_DOMAINS, isOn, roomGroups, roomPower, tapCall, tapOf } from './room-panel.js';

/** Name of an entity in the list: its friendly name, without the name of the room it starts with. */
function shortName(st, roomName) {
  const full = (st.attributes && st.attributes.friendly_name) || st.entity_id;
  const r = String(roomName || '').trim();
  if (r && full.toLowerCase().startsWith(`${r.toLowerCase()} `) && full.length > r.length + 1) return full.slice(r.length + 1);
  return full;
}

/** The room the panel is about: the one zoomed on, when it is linked to an area and nothing else takes the view. */
function panelRoom(card) {
  if (card._config.room_panel === false || card._status !== 'ready' || !card._focus || card._editing || card._vacMode) return null;
  const area = card._areas && card._areas[card._focus];
  if (!area) return null;
  const room = card._engine.rooms.find((r) => r.id === card._focus);
  return { id: card._focus, area, name: (room && room.name) || card._focus };
}

export function renderRoomPanel(card) {
  const room = panelRoom(card);
  if (!room) return nothing;
  const hass = card._hass;
  const t = card._t;
  const groups = roomGroups(hass, room.area, (id) => areaOfEntity(hass, id));
  const domains =
    Array.isArray(card._config.room_power_domains) && card._config.room_power_domains.length
      ? card._config.room_power_domains
      : POWER_DOMAINS;
  const power = roomPower(hass, groups, domains);
  card._rpOpen = card._rpOpen || new Set();
  const call = (c) => c && hass.callService(c[0], c[1], c[2]);
  const line = (id) => {
    const st = hass.states[id];
    const act = tapOf(id);
    return html`<div class=${`rp-line ${isOn(st) ? 'on' : ''}`}>
      <button
        class="rp-main"
        title=${t(`rp_tap_${act.replace('-', '_')}`)}
        @click=${() => (act === 'more-info' ? card._moreInfo(id) : call(tapCall(id)))}
      >
        <ha-state-icon .hass=${hass} .stateObj=${st}></ha-state-icon>
        <span class="n">${shortName(st, room.name)}</span>
        <span class="v">${card._stateText(st)}</span>
      </button>
      ${act !== 'more-info' ? html`<button class="rp-info" @click=${() => card._moreInfo(id)}>⋯</button>` : nothing}
    </div>`;
  };
  return html`<div class="room-panel" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="rp-head">
      <b>${room.name}</b>
      ${
        power.call
          ? html`<button
              class=${`rp-power ${power.on ? 'on' : ''}`}
              title=${t(power.on ? 'rp_all_off' : 'rp_all_on')}
              @click=${() => call(power.call)}
            >
              <ha-icon icon="mdi:power"></ha-icon>
            </button>`
          : nothing
      }
    </div>
    ${
      groups.length
        ? groups.map((g) => {
            const on = g.ids.filter((id) => isOn(hass.states[id])).length;
            return html`<details
              ?open=${card._rpOpen.has(g.key)}
              @toggle=${(e) => (e.target.open ? card._rpOpen.add(g.key) : card._rpOpen.delete(g.key))}
            >
              <summary>
                <ha-icon .icon=${g.icon}></ha-icon>
                <span>${t(`rp_${g.key}`)}</span>
                <small>${['light', 'switch', 'cover', 'media'].includes(g.key) ? `${on}/${g.ids.length}` : g.ids.length}</small>
              </summary>
              <div class="rp-list">${g.ids.map(line)}</div>
            </details>`;
          })
        : html`<small class="rp-empty">${t('rp_empty')}</small>`
    }
  </div>`;
}
