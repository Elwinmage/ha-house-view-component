// General entities on the left, central alarm badge, and the zones a tap opens (media players, aquariums, links to
// a dashboard or a card): their
// rendering on the view and their editor sections. Plain functions of the card instance, like ui-sections.js.
// Links are shared with the placed entities (a pastille that opens a dashboard): what they open and the fields of
// their editor are in ui-links.js; the dialog of a card link is here, with the element of any Lovelace card.
import { html, nothing } from 'lit';
import { alarmKey, alarmList, alarmRoomFx, bannerAlarms, keptAcks, roomAlarms, roomOfAlarm, tapAction } from './alarms.js';
import { airingEntities, AIRING_ICON } from './airing.js';
import { areaOfEntity } from './ha-bridge.js';
import { vehicleAlarms } from './vehicles.js';
import { coldAlarmsOf } from './ui-objects.js';
import { camerasOf } from './ui-cameras.js';
import { co2Threshold, isCritical, viewAlarms } from './critical.js';
import { parseCardConfig, rectAt, aquariumSize, onFloor, boxOf, rectCorners, quadMatrix, keepRatio, fitRatio } from './zones.js';
import { linkOf } from './links.js';
import { linkIcon, openLinkTarget, renderLinkFields } from './ui-links.js';

/** Element of ha-reef-card that draws an aquarium of reeftank (its aquarium view). */
export const AQUARIUM_CARD = 'reef-aquarium-card';
/** Width in pixels of the picture of an aquarium laid on its zone (its height follows the zone). */
const THUMB_W = 360;
const ZONE_ICON = { media: 'mdi:play-box-outline', aquarium: 'mdi:fishbowl-outline', link: 'mdi:link-variant' };
const ZONE_LABEL = { media: 'zone_media', aquarium: 'zone_aquarium', link: 'zone_link' };

/** Home Assistant area of the room a zone stands in (undefined: the picker starts from the current room). */
function zoneArea(card, z) {
  const eng = card._engine;
  const at = z.shape === 'box' && z.box ? z.box.at : z.rect ? [z.rect.c[0], z.rect.c[2]] : null;
  const room = at && z.level && eng && eng.world ? eng.roomAt(z.level, at[0], at[1]) : null;
  return (room && card._areas && card._areas[room]) || undefined;
}

const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------------------------------------------------------------- general entities (left, under the levels)

/** Tap on a general entity: toggle it or open its dialog. */
function tapGeneral(card, g) {
  const action = tapAction(g.entity, g.tap);
  if (action === 'toggle') card._hass.callService('homeassistant', 'toggle', { entity_id: g.entity });
  else if (action === 'more-info') card._moreInfo(g.entity);
}

/** A button of the left column: icon, label, state; a tap toggles it or opens its dialog. */
function generalButton(card, g) {
  const hass = card._hass;
  const st = hass.states[g.entity];
  const on = st && ['on', 'open', 'unlocked', 'playing', 'home', 'heat', 'cool'].includes(st.state);
  const armed = st && g.entity.startsWith('alarm_control_panel.') && st.state.startsWith('armed');
  const label = g.label || (st && st.attributes.friendly_name) || g.entity;
  return html`<button
    class=${`gen ${on || armed ? 'on' : ''} ${st && st.state === 'triggered' ? 'alarm' : ''}`}
    title=${`${label} : ${card._stateText(st)}`}
    @click=${() => tapGeneral(card, g)}
  >
    <ha-state-icon .hass=${hass} .stateObj=${st} .icon=${g.icon || undefined}></ha-state-icon>
    <span class="v">${g.label ? html`<small>${g.label}</small> ` : nothing}${card._stateText(st)}</span>
  </button>`;
}

export function renderGeneral(card) {
  const list = (card._data && card._data.edits.panel) || [];
  if (!list.length) return nothing;
  return html`<div class="general">${list.filter((g) => g.entity).map((g) => generalButton(card, g))}</div>`;
}

export function renderGeneralEditor(card) {
  const t = card._t;
  const edits = card._data.edits;
  const list = edits.panel;
  const save = () => card._edited(true);
  const set = (g, patch) => {
    Object.assign(g, patch);
    save();
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    save();
  };
  const hass = card._hass;
  const name = (g) =>
    g.label || (hass.states[g.entity] && hass.states[g.entity].attributes.friendly_name) || g.entity || t('picker_choose');
  return html`<div class="hint">${t('general_hint')}</div>
    ${list.map((g, i) => {
      const open = card._genSel === g.id;
      return html`<div class=${`ent ${open ? 'open' : ''}`}>
        <div
          class="ent-head"
          @click=${() => {
            card._genSel = open ? null : g.id;
            card.requestUpdate();
          }}
        >
          <ha-state-icon .hass=${hass} .stateObj=${hass.states[g.entity]} .icon=${g.icon || undefined}></ha-state-icon>
          <span class="grow">${name(g)}</span>
          <span>${open ? '▾' : '▸'}</span>
        </div>
        ${
          open
            ? card._asWindow(
                name(g),
                html`<div class="grid">
                    <span>${t('vac_pos_entity')}</span>${card._entityInput(g.entity, (id) => set(g, { entity: id }), null, '')}
                    <span>${t('entity_label')}</span
                    ><input type="text" .value=${g.label || ''} @change=${(e) => set(g, { label: e.target.value.trim() })} />
                    <span>${t('entity_icon')}</span>${card._iconInput(g.icon, (icon) => set(g, { icon }))}
                    <span>${t('general_tap')}</span>
                    <select @change=${(e) => set(g, { tap: e.target.value })}>
                      ${['auto', 'toggle', 'more-info', 'none'].map(
                        (v) =>
                          html`<option value=${v} ?selected=${(g.tap || 'auto') === v}>${t(`general_tap_${v.replace('-', '_')}`)}</option>`,
                      )}
                    </select>
                  </div>
                  <div class="row">
                    <button ?disabled=${i === 0} @click=${() => move(i, -1)}>↑</button>
                    <button ?disabled=${i === list.length - 1} @click=${() => move(i, 1)}>↓</button>
                    <button
                      @click=${() => {
                        list.splice(i, 1);
                        save();
                      }}
                    >
                      ${t('delete')}
                    </button>
                  </div> `,
                () => {
                  card._genSel = null;
                },
              )
            : nothing
        }
      </div>`;
    })}
    <div class="row">
      <button
        @click=${() => {
          const g = { id: newId('g'), entity: '', tap: 'auto' };
          list.push(g);
          card._genSel = g.id; // its window opens at once
          save();
        }}
      >
        ${t('general_add')}
      </button>
    </div>`;
}

export function alarmsOf(card) {
  // the alerts of Window Airing are shown on the windows themselves: not counted with the smoke and the leaks
  let skip = null;
  if (card._config.show_airing !== false) {
    const registry = card._hass.entities;
    if (!card._airingIds || card._airingIds.registry !== registry) card._airingIds = { registry, ids: airingEntities(registry) };
    skip = card._airingIds.ids;
  }
  // a vehicle that reports a problem is an alarm, whatever the kind of the entity that says it
  const cars = card._data ? vehicleAlarms(card._data.edits.vehicles, card._hass.states) : null;
  // a fridge whose door stayed open, or whose temperature went up: the entity that says it is the alarm
  const cold = coldAlarmsOf(card).map((a) => a.entity);
  // the alarms the view raises itself: too much CO2, a window open in the rain, someone seen while nobody is home
  const own = viewAlarms(card._hass.states, {
    cams: card._data ? camerasOf(card) : [],
    raining: !!card._raining,
    co2: co2Threshold(card._config),
  });
  card._alarmWhy = own.why;
  card._criticalIds = new Set([...cold, ...own.ids]);
  return alarmList(card._hass.states, card._data ? card._data.edits.alarms : null, skip, [...(cars || []), ...cold, ...own.ids]);
}

/** The raised alarms worth the banner: the critical ones (critical.js), with the choices made in the list. */
export function criticalOf(card, raised) {
  const overrides = (card._data && card._data.edits.alarms && card._data.edits.alarms.banner) || null;
  return raised.filter((st) => isCritical(st, card._criticalIds, overrides));
}

/** Why the view raised an alarm itself, in words ('' for those Home Assistant raises). */
export function alarmWhy(card, st) {
  const why = card._alarmWhy && card._alarmWhy[st.entity_id];
  return why ? card._t(`alarm_why_${why}`) : '';
}

/** Badge of the toolbar: a green tick when all is well, a red bell and the count of raised alarms otherwise. */
export function renderAlarmBadge(card) {
  if (card._config.show_alarms === false || !card._data) return nothing;
  const t = card._t;
  const { raised } = alarmsOf(card);
  const n = raised.length;
  return html`<button
    class=${`tb alarm ${n ? 'raised' : 'ok'} ${card._alarmOpen ? 'on' : ''}`}
    title=${n ? `${t('alarms_raised')} (${n})` : t('alarms_none')}
    @click=${() => {
      card._alarmOpen = !(card._alarmOpen && !card._alarmRoom);
      card._alarmRoom = null;
      card.requestUpdate();
    }}
  >
    <ha-icon icon=${n ? 'mdi:bell-ring' : 'mdi:check-bold'}></ha-icon>
    ${n ? html`<span class="count">(${n})</span>` : nothing}
  </button>`;
}

/** List of the raised alarms (and of those left out), opened by the badge. */
export function renderAlarmList(card) {
  if (!card._alarmOpen || !card._data) return nothing;
  const t = card._t;
  const hass = card._hass;
  const cfg = card._data.edits.alarms;
  let { raised, ignored } = alarmsOf(card);
  const admin = card._canEdit;
  // opened from the badge of a room: the alarms of its area only
  const room = card._alarmRoom && card._engine && card._engine.rooms.find((r) => r.id === card._alarmRoom);
  const area = room && card._areas && card._areas[room.id];
  if (area) {
    const here = (st) => areaOfEntity(hass, st.entity_id) === area;
    raised = raised.filter(here);
    ignored = ignored.filter(here);
  }
  const toggleIgnore = (id, on) => {
    cfg.ignored = on ? [...new Set([...cfg.ignored, id])] : cfg.ignored.filter((x) => x !== id);
    card._edited(true);
  };
  const overrides = () => (cfg.banner && typeof cfg.banner === 'object' ? cfg.banner : {});
  const critical = (st) => isCritical(st, card._criticalIds, overrides());
  // the banner is kept for the critical alarms; each one can be put on it or taken off it by hand
  const toggleBanner = (st) => {
    const now = !critical(st);
    const next = { ...overrides() };
    delete next[st.entity_id];
    if (isCritical(st, card._criticalIds, next) !== now) next[st.entity_id] = now;
    cfg.banner = next;
    card._edited(true);
  };
  const since = (st) => {
    const d = new Date(st.last_changed);
    return Number.isNaN(+d) ? '' : d.toLocaleString(hass.language || undefined, { dateStyle: 'short', timeStyle: 'short' });
  };
  const row = (st, left) =>
    // (not `left`: the class of the left column of the card, held in its corner)
    html`<div class=${`al ${left ? 'ignored' : ''}`}>
      <button class="name" @click=${() => card._moreInfo(st.entity_id)}>
        <ha-state-icon .hass=${hass} .stateObj=${st}></ha-state-icon>
        <span
          >${st.attributes.friendly_name || st.entity_id}<br /><small
            >${since(st)} · ${alarmWhy(card, st) || card._stateText(st)}</small
          ></span
        >
      </button>
      ${
        admin && !left
          ? html`<button
              class=${`ign ${critical(st) ? 'crit' : ''}`}
              title=${t(critical(st) ? 'alarms_banner_off' : 'alarms_banner_on')}
              @click=${() => toggleBanner(st)}
            >
              <ha-icon icon=${critical(st) ? 'mdi:alarm-light' : 'mdi:alarm-light-off-outline'}></ha-icon>
            </button>`
          : nothing
      }
      ${
        admin
          ? html`<button
              class="ign"
              title=${t(left ? 'alarms_count_again' : 'alarms_ignore')}
              @click=${() => toggleIgnore(st.entity_id, !left)}
            >
              <ha-icon icon=${left ? 'mdi:bell-plus' : 'mdi:bell-off'}></ha-icon>
            </button>`
          : nothing
      }
    </div>`;
  return html`<div class="alarm-list" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="head">
      <b>${room ? `${room.name || room.id} · ` : ''}${raised.length ? `${t('alarms_raised')} (${raised.length})` : t('alarms_none')}</b>
      ${
        room
          ? html`<button
              class="all"
              @click=${() => {
                card._alarmRoom = null;
                card.requestUpdate();
              }}
            >
              ${t('alarms_all')}
            </button>`
          : nothing
      }
      <button
        class="x"
        @click=${() => {
          card._alarmOpen = false;
          card._alarmRoom = null;
          card.requestUpdate();
        }}
      >
        ✕
      </button>
    </div>
    <div class="body">
      ${raised.map((st) => row(st, false))}
      ${
        ignored.length
          ? html`<details>
              <summary>${t('alarms_ignored')} (${ignored.length})</summary>
              ${ignored.map((st) => row(st, true))}
            </details>`
          : nothing
      }
    </div>
  </div>`;
}

export function renderAlarmsEditor(card) {
  const t = card._t;
  const cfg = card._data.edits.alarms;
  const save = () => card._edited(true);
  return html`<label class="chk"
      ><input
        type="checkbox"
        .checked=${cfg.auto !== false}
        @change=${(e) => {
          cfg.auto = e.target.checked;
          save();
        }}
      />
      ${t('alarms_auto')}</label
    >
    <div class="hint">${t('alarms_auto_hint')}</div>
    <label class="chk"
      ><input
        type="checkbox"
        .checked=${cfg.rooms !== false}
        @change=${(e) => {
          cfg.rooms = e.target.checked;
          save();
        }}
      />
      ${t('alarms_rooms')}</label
    >
    <div class="hint">${t('alarms_rooms_hint')}</div>
    <b class="sub">${t('alarms_extra')}</b>
    ${cfg.extra.map(
      (id, i) =>
        html`<div class="row">
          ${card._entityInput(
            id,
            (v) => {
              cfg.extra[i] = v;
              save();
            },
            null,
            '',
          )}
          <button
            @click=${() => {
              cfg.extra.splice(i, 1);
              save();
            }}
          >
            ✕
          </button>
        </div>`,
    )}
    <div class="row">
      ${card._entityInput(
        '',
        (v) => {
          if (v && !cfg.extra.includes(v)) cfg.extra.push(v);
          save();
        },
        null,
        '',
      )}
    </div>
    <b class="sub">${t('alarms_ignored')}</b>
    ${
      cfg.ignored.length
        ? cfg.ignored.map(
            (id) =>
              html`<div class="row">
                <span>${(card._hass.states[id] && card._hass.states[id].attributes.friendly_name) || id}</span>
                <button
                  @click=${() => {
                    cfg.ignored = cfg.ignored.filter((x) => x !== id);
                    save();
                  }}
                >
                  ✕
                </button>
              </div>`,
          )
        : html`<div class="hint">${t('alarms_ignored_none')}</div>`
    }`;
}

// ---------------------------------------------------------------- zones: media players and aquariums

/**
 * Aquariums of reeftank: [{ id, name, dims, views }] (dims: its dimensions in cm, or null; views: [{ id, name }], its
 * default view first), [] without reeftank.
 */
export async function loadAquariums(card) {
  const h = card._hass;
  if (!h || !h.callWS) return [];
  try {
    const list = await h.callWS({ type: 'reeftank/aquarium/list' });
    return await Promise.all(
      (list || []).map(async (a) => {
        let dims = null;
        let views = [];
        try {
          const doc = await h.callWS({ type: 'reeftank/aquarium/get', aquarium_id: a.id });
          const d = (doc && doc.document) || {};
          dims = d.dimensions_cm || null;
          views = Object.entries(d.views || {}).map(([id, v]) => ({ id, name: (v && v.name) || id }));
          const first = views.findIndex((v) => v.id === d.default_view);
          if (first > 0) views.unshift(...views.splice(first, 1));
        } catch (err) {
          // an aquarium that cannot be read keeps its name: its zone is sized by hand, its default view is shown
        }
        return { id: a.id, name: a.name, dims, views };
      }),
    );
  } catch (err) {
    return []; // no reeftank
  }
}

/** The engine draws (while editing) and taps the zones. */
export function pushZones(card) {
  const eng = card._engine;
  if (!eng || !eng.world || !card._data) return;
  const show = card._panel === 'edit' && card._section === 'zones';
  eng.setZones(card._data.edits.zones, { show, sel: card._zoneSel });
  eng.zoneDrag = show ? zoneDrag(card) : null;
  if (!show) eng.setTarget(null);
}

/** Moving a zone with the pointer, on its own surface (its wall, its floor), while the zones are edited. */
function zoneDrag(card) {
  const find = (id) => card._data.edits.zones.find((x) => x.id === id);
  return {
    start(id) {
      const z = find(id);
      if (!z) return null;
      card._zoneSel = id;
      card.requestUpdate();
      if (z.shape === 'rect' && z.rect) return { point: z.rect.c, normal: z.rect.n };
      if (z.shape === 'box' && z.box) return { point: [z.box.at[0], z.box.y0, z.box.at[1]], normal: [0, 1, 0] };
      return null;
    },
    move(id, p) {
      const z = find(id);
      if (!z) return;
      if (z.shape === 'rect') z.rect = { ...z.rect, c: p };
      else z.box = { ...z.box, at: [p[0], p[2]] };
      card._engine.setZones(card._data.edits.zones, { show: true, sel: id });
    },
    end() {
      card._edited(true);
      card.requestUpdate();
    },
  };
}

/** A tap on a zone: the dialog of the media player, what a link names (ui-links.js), or the view of the aquarium. */
export function openZone(card, id) {
  const z = card._data && card._data.edits.zones.find((x) => x.id === id);
  if (!z || card._panel === 'edit') return;
  if (z.kind === 'media') {
    if (z.entity) card._moreInfo(z.entity);
    return;
  }
  if (z.kind === 'link') {
    openLinkTarget(card, z);
    return;
  }
  card._aquariumOpen = z;
  card.requestUpdate();
}

/**
 * Dialog of a card link (any Lovelace card), opened by a tap on its zone or its pastille, like the view of an
 * aquarium. The card is made by the card helpers of Home Assistant and kept between renders. A link that names
 * nothing yet (no dashboard chosen, no address) says so here: the other links open full screen (ui-links.js).
 */
export function renderLinkDialog(card) {
  const z = card._linkOpen;
  if (!z) return nothing;
  const t = card._t;
  const close = () => {
    card._linkOpen = null;
    card.requestUpdate();
  };
  const hass = card._realHass || card._hass;
  const kind = linkOf(z, hass && hass.panels).kind;
  let body;
  if (kind === 'card') {
    const cfg = parseCardConfig(z.card);
    body = cfg ? linkCardElement(card, z, cfg) : html`<div class="hint">${t('zone_link_bad_card')}</div>`;
  } else body = html`<div class="hint">${t(kind === 'url' ? 'zone_link_no_url' : 'zone_link_no_path')}</div>`;
  return html`<div class="dialog" @pointerdown=${(e) => e.stopPropagation()} @click=${(e) => e.target === e.currentTarget && close()}>
    <div class=${kind === 'card' ? 'box wide' : 'box'}>
      <div class="head"><b>${z.name || t('zone_link')}</b><button class="x" @click=${close}>✕</button></div>
      ${body}
    </div>
  </div>`;
}

/** The element of a card of a link zone (a placeholder until the card helpers have made it). */
function linkCardElement(card, z, cfg) {
  return cardElement(card, z.id, cfg, card._t('zone_link_bad_card'));
}

/**
 * Any Lovelace card of Home Assistant, built by its card helpers and kept between renders: a placeholder stands in
 * the meantime, and `wrong` is shown when the card cannot be made. Used by the link zones and by the window of a
 * camera (ui-cameras.js).
 */
export function cardElement(card, id, cfg, wrong) {
  card._linkEls = card._linkEls || new Map();
  const key = `${id}|${JSON.stringify(cfg)}`;
  let el = card._linkEls.get(key);
  if (!el) {
    el = document.createElement('div');
    card._linkEls.set(key, el);
    const make = window.loadCardHelpers ? window.loadCardHelpers() : Promise.reject(new Error('no card helpers'));
    make
      .then((h) => h.createCardElement(cfg))
      .then((c) => {
        el._card = c;
        c.hass = card._realHass || card._hass;
        el.replaceChildren(c);
      })
      .catch(() => {
        el.textContent = wrong;
      });
  }
  if (el._card) el._card.hass = card._realHass || card._hass;
  return el;
}

/** Dialog with the view of an aquarium (ha-reef-card), opened by a tap on its zone. */
export function renderAquariumDialog(card) {
  const z = card._aquariumOpen;
  if (!z) return nothing;
  const t = card._t;
  const close = () => {
    card._aquariumOpen = null;
    card.requestUpdate();
  };
  const ok = !!customElements.get(AQUARIUM_CARD);
  return html`<div class="dialog" @pointerdown=${(e) => e.stopPropagation()} @click=${(e) => e.target === e.currentTarget && close()}>
    <div class="box">
      <div class="head"><b>${z.name || t('zone_aquarium')}</b><button class="x" @click=${close}>✕</button></div>
      ${ok ? aquariumElement(card, z.aquarium, 'dialog', z.view) : html`<div class="hint">${t('zone_no_reef_card')}</div>`}
    </div>
  </div>`;
}

/**
 * An aquarium card, kept between renders (it subscribes to its aquarium). One element per place (`place`: the dialog,
 * or the zone it is laid on): an element lives in one place of the page only, the dialog would take it from its zone.
 */
function aquariumElement(card, aquarium, place, view) {
  card._aqEls = card._aqEls || new Map();
  // a new view gives a new element: the aquarium card reads its view when it is configured
  const key = `${place}|${aquarium}|${view || ''}`;
  let el = card._aqEls.get(key);
  if (!el) {
    el = document.createElement(AQUARIUM_CARD);
    el.setConfig(view ? { aquarium, view } : { aquarium });
    card._aqEls.set(key, el);
  }
  // the real hass, not the demo one (card._hass hides the devices and the states of the real home): the aquarium
  // is not part of the simulated home, its elements (sensors, pictures of the lamps) need the devices and entities
  el.hass = card._realHass || card._hass;
  return el;
}

/** Pictures of the aquariums laid on their zones (fish moving), placed on every frame by placeZones. */
export function renderZoneThumbs(card) {
  if (!card._data || card._status !== 'ready') return nothing;
  const shown = (z) => z.thumb !== false && z.shape === 'rect' && z.rect;
  const aq = customElements.get(AQUARIUM_CARD);
  const zones = card._data.edits.zones.filter((z) => shown(z) && ((aq && z.kind === 'aquarium' && z.aquarium) || z.kind === 'link'));
  if (!zones.length) return nothing;
  return html`<div class="anchors">
    ${zones.map((z) => {
      if (z.kind === 'link') {
        // a tile on its surface: the tap is taken by the zone (engine), the tile is only seen
        const H = Math.round((THUMB_W * z.rect.h) / z.rect.w);
        return html`<div class="zthumb zlink" data-zone=${z.id} style=${`width:${THUMB_W}px;height:${H}px`}>
          <ha-icon icon=${linkIcon(z)}></ha-icon>
          <span>${z.name || ''}</span>
        </div>`;
      }
      const W = THUMB_W;
      const H = Math.round((THUMB_W * z.rect.h) / z.rect.w);
      // the picture keeps the proportions of the tank inside the zone (never stretched)
      const a = (card._aquariums || []).find((x) => x.id === z.aquarium);
      const size = a && aquariumSize(a.dims, onFloor(z.rect));
      const [fw, fh] = fitRatio(W, H, size ? size[0] / size[1] : 0);
      const el = aquariumElement(card, z.aquarium, `zone:${z.id}`, z.view);
      el.style.width = `${Math.round(fw)}px`;
      el.style.height = `${Math.round(fh)}px`;
      return html`<div class="zthumb" data-zone=${z.id} style=${`width:${W}px;height:${H}px`}>${el}</div>`;
    })}
  </div>`;
}

// ---------------------------------------------------------------- alarms of the rooms

/** Badges of the rooms with raised alarms: a red bell and their count, a tap opens the list of the room. */
export function renderRoomAlarms(card) {
  const eng = card._engine;
  card._roomAlarms = [];
  if (card._config.show_alarms === false || !card._data || card._status !== 'ready' || !eng || !eng.world || !card._areas) {
    pushAlarmFx(card, []);
    return nothing;
  }
  const rooms = eng.world.sd.levels.flatMap((l) => l.rooms.map((r) => ({ id: r.id, level: l.id, y: l.elevation, poly: r.poly })));
  const list = roomAlarms(alarmsOf(card).raised, rooms, card._areas, (id) => areaOfEntity(card._hass, id));
  card._roomAlarms = list;
  // the floor of a room in alarm flashes red, badges or not
  pushAlarmFx(card, card._config.room_alarm_blink === false ? [] : list);
  if (card._data.edits.alarms.rooms === false || !list.length) return nothing;
  const t = card._t;
  return html`<div class="anchors">
    ${list.map(
      (r) =>
        html`<button
          class="ralarm"
          data-room=${r.room}
          title=${`${t('alarms_raised')} : ${r.alarms.map((st) => st.attributes.friendly_name || st.entity_id).join(', ')}`}
          @click=${() => {
            card._alarmRoom = r.room;
            card._alarmOpen = true;
            card.requestUpdate();
          }}
        >
          <ha-icon icon="mdi:bell-ring"></ha-icon><span>${r.alarms.length}</span>
        </button>`,
    )}
  </div>`;
}

function placeRoomAlarms(card, root, eng) {
  for (const el of root.querySelectorAll('.ralarm')) {
    const r = (card._roomAlarms || []).find((x) => x.room === el.dataset.room);
    let p = null;
    if (r && eng.visibility.levels[r.level] !== false)
      // under the roof the badge hides with its room, as the labels of the vacuum do
      p = eng.visibility.roof ? eng.anchorScreen(`ralarm:${r.room}`, r.pos, null, r.level) : eng.project(...r.pos);
    el.style.display = p ? '' : 'none';
    if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -50%)`;
  }
}

// ---------------------------------------------------------------- windows in alert (Window Airing)

/**
 * Pictograms of the windows in alert: a red open window over the one to close, rain over the one open in the rain.
 * A tap opens the room sensor of Window Airing (its reasons, its temperatures); in the demo it closes the window, as
 * a tap on any simulated entity switches it.
 */
export function renderWindowAlerts(card) {
  const list = card._winAlerts || [];
  if (!list.length || card._status !== 'ready' || !card._hass) return nothing;
  const t = card._t;
  const name = (id) => {
    const st = card._hass.states[id];
    return (st && st.attributes && st.attributes.friendly_name) || id;
  };
  return html`<div class="anchors">
    ${list.map(
      (a) =>
        html`<button
          class=${`walert ${a.kind}`}
          data-key=${a.key}
          title=${`${t(`airing_${a.kind}`)} : ${name(a.contact)}`}
          @click=${() => card._moreInfo(card._demo ? a.contact : a.source)}
        >
          <ha-icon icon=${AIRING_ICON[a.kind]}></ha-icon>
        </button>`,
    )}
  </div>`;
}

/**
 * Each pictogram stands just over its window, and flashes in step with it (the view gives the beat). It is not
 * hidden behind the walls: an alert is worth seeing from any side of the house, as a pin on a map; it only goes away
 * with its level.
 */
function placeWindowAlerts(root, eng) {
  const els = root.querySelectorAll('.walert');
  if (!els.length) return;
  const fx = eng.world.openings;
  const at = new Map(fx.alerts().map((a) => [a.key, a]));
  const lit = fx.flash >= 0.5;
  for (const el of els) {
    const a = at.get(el.dataset.key);
    const p = a && eng.visibility.levels[a.level] !== false ? eng.project(...a.pos) : null;
    el.classList.toggle('lit', lit);
    el.style.display = p ? '' : 'none';
    if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -100%)`;
  }
}

/** On every frame: each picture follows its rectangle, hidden with its level or behind a wall. */
export function placeZones(card) {
  const root = card.renderRoot;
  const eng = card._engine;
  if (!root || !eng || !eng.world || !card._data) return;
  placeRoomAlarms(card, root, eng);
  placeWindowAlerts(root, eng);
  for (const el of root.querySelectorAll('.zthumb')) {
    const z = card._data.edits.zones.find((x) => x.id === el.dataset.zone);
    let m = null;
    if (z && z.rect && (!z.level || eng.visibility.levels[z.level] !== false)) {
      // hidden when behind a wall (a rectangle on a wall also when the wall is seen from behind)
      if (eng.rectScreen(`zone:${z.id}`, z.rect, z.level)) {
        const q = rectCorners(z.rect).map((p) => eng.projectAny(...p));
        if (q.every(Boolean)) m = quadMatrix(el.offsetWidth || THUMB_W, el.offsetHeight || THUMB_W / 2, q);
      }
    }
    el.style.display = m ? '' : 'none';
    if (m) el.style.transform = m;
  }
}

export function renderZonesEditor(card) {
  const t = card._t;
  const ed = card._editors;
  const edits = card._data.edits;
  const list = edits.zones;
  const aquariums = card._aquariums || [];
  const save = () => {
    card._edited(true);
    pushZones(card);
  };
  const sel = list.find((z) => z.id === card._zoneSel) || null;
  const choose = (id) => {
    card._zoneSel = card._zoneSel === id ? null : id;
    pushZones(card);
    card.requestUpdate();
  };
  const tool = ed.clickTool && ed.clickTool.key;
  // aquarium: the zone takes its size (front on a wall, top on a floor)
  const sizeOf = (z, floor) => {
    const a = z.kind === 'aquarium' && aquariums.find((x) => x.id === z.aquarium);
    return (a && aquariumSize(a.dims, floor)) || [1, 0.6];
  };
  const eng = card._engine;
  const color = (z) => (z.kind === 'aquarium' ? '#29d3e8' : z.kind === 'link' ? '#ffb347' : '#b47cff');
  const placeRect = (z) =>
    ed.setClickTool({
      key: 'zone-rect',
      wall: true,
      hover: (hit) => {
        if (!hit || !hit.mesh) return eng.setTarget(null);
        const [w, h] = sizeOf(z, !hit.normal);
        eng.setTarget({ hit, rect: rectAt(hit, w, h), color: color(z) });
      },
      leave: () => eng.setTarget(null),
      click: (hit) => {
        const floor = !hit.normal;
        const [w, h] = sizeOf(z, floor);
        Object.assign(z, { shape: 'rect', rect: rectAt(hit, w, h), level: hit.level || null, box: undefined });
        ed.setClickTool(null);
        save();
      },
    });
  const pickObject = (z) =>
    ed.setClickTool({
      key: 'zone-box',
      furniture: true,
      hover: (p) => eng.setTarget(p ? { box: p.box } : null),
      leave: () => eng.setTarget(null),
      click: (p) => {
        Object.assign(z, {
          shape: 'box',
          box: boxOf(p.item, card._engine.world.levelsById[p.level].elevation),
          level: p.level,
          rect: undefined,
        });
        if (!z.name && p.item.name) z.name = p.item.name;
        ed.setClickTool(null);
        save();
      },
    });
  const add = (kind) => {
    const z = { id: newId('z'), kind, name: '', thumb: true };
    if (kind === 'aquarium' && aquariums.length) Object.assign(z, { aquarium: aquariums[0].id, name: aquariums[0].name });
    if (kind === 'link') Object.assign(z, { link: 'dashboard', dashboard: '', view: '', path: '', url: '', card: '' });
    list.push(z);
    card._zoneSel = z.id;
    save();
  };
  const where = (z) =>
    !z.shape ? t('zone_unplaced') : z.shape === 'box' ? t('zone_on_object') : onFloor(z.rect) ? t('zone_on_floor') : t('zone_on_wall');
  const rng = (label, value, min, max, step, apply, fmt) => card._range(label, value, min, max, step, apply, fmt, true);
  // an aquarium keeps its proportions (those of the tank, else the current ones): its picture is never stretched
  const setRect = (z, patch) => {
    let ratio = null;
    if (z.kind === 'aquarium' && ('w' in patch || 'h' in patch)) {
      const a = aquariums.find((x) => x.id === z.aquarium);
      const size = a && aquariumSize(a.dims, onFloor(z.rect));
      ratio = size ? size[0] / size[1] : z.rect.w / z.rect.h;
    }
    z.rect = keepRatio(z.rect, patch, ratio);
    save();
  };
  // view of the aquarium shown on the zone and opened by a tap ('' = its default view)
  const viewSelect = (z) => {
    const a = aquariums.find((x) => x.id === z.aquarium);
    if (!a || a.views.length < 2) return nothing;
    return html`<span>${t('zone_view')}</span>
      <select
        @change=${(e) => {
          z.view = e.target.value;
          save();
        }}
      >
        <option value="" ?selected=${!z.view}>${t('zone_view_default')} (${a.views[0].name})</option>
        ${a.views.map((v) => html`<option value=${v.id} ?selected=${v.id === z.view}>${v.name}</option>`)}
      </select>`;
  };
  const kindFields = (z) => {
    if (z.kind === 'media')
      return html`<span>${t('zone_player')}</span>${card._entityInput(
          z.entity,
          (id) => {
            z.entity = id;
            save();
          },
          ['media_player'],
          zoneArea(card, z),
        )}`;
    if (z.kind === 'link')
      return html`${renderLinkFields(card, z, (patch) => {
          Object.assign(z, patch);
          save();
        })} <span>${t('zone_link_icon')}</span>${card._iconInput(z.icon, (icon) => {
          z.icon = icon || undefined;
          save();
        })}`;
    return html`<span>${t('zone_aquarium')}</span>
      <select
        @change=${(e) => {
          const a = aquariums.find((x) => x.id === e.target.value);
          z.aquarium = e.target.value;
          if (a && (!z.name || aquariums.some((x) => x.name === z.name))) z.name = a.name;
          if (a && z.rect) {
            const size = aquariumSize(a.dims, onFloor(z.rect));
            if (size) z.rect = { ...z.rect, w: size[0], h: size[1] };
          }
          z.view = ''; // the views belong to an aquarium
          save();
        }}
      >
        ${aquariums.map((a) => html`<option value=${a.id} ?selected=${a.id === z.aquarium}>${a.name}</option>`)}
      </select>
      ${viewSelect(z)}`;
  };
  const body = (z) => {
    const floor = z.rect && onFloor(z.rect);
    return html`<div class="grid">
        <span>${t('zone_name')}</span
        ><input
          type="text"
          .value=${z.name || ''}
          @change=${(e) => {
            z.name = e.target.value.trim();
            save();
          }}
        />
        ${kindFields(z)}
      </div>
      <div class="row">
        <button class=${tool === 'zone-rect' ? 'on' : ''} @click=${() => (tool === 'zone-rect' ? ed.setClickTool(null) : placeRect(z))}>
          ${t('zone_draw')}
        </button>
        ${
          z.kind !== 'aquarium'
            ? html`<button
                class=${tool === 'zone-box' ? 'on' : ''}
                @click=${() => (tool === 'zone-box' ? ed.setClickTool(null) : pickObject(z))}
              >
                ${t('zone_pick_object')}
              </button>`
            : nothing
        }
      </div>
      ${tool === 'zone-rect' ? html`<div class="hint">${t('zone_draw_hint')}</div>` : nothing}
      ${tool === 'zone-box' ? html`<div class="hint">${t('zone_pick_hint')}</div>` : nothing}
      ${
        z.shape === 'rect' && z.rect
          ? html`${rng(
              t('zone_width'),
              z.rect.w * 100,
              10,
              600,
              1,
              (x) => setRect(z, { w: x / 100 }),
              (x) => `${Math.round(x)} cm`,
            )}
            ${rng(
              t('zone_height'),
              z.rect.h * 100,
              10,
              400,
              1,
              (x) => setRect(z, { h: x / 100 }),
              (x) => `${Math.round(x)} cm`,
            )}
            ${
              floor
                ? rng(
                    t('zone_rot'),
                    z.rect.rot || 0,
                    -180,
                    180,
                    1,
                    (x) => setRect(z, { rot: x }),
                    (x) => `${Math.round(x)}°`,
                  )
                : rng(
                    t('zone_lift'),
                    z.rect.c[1] * 100,
                    (z.rect.c[1] - 3) * 100,
                    (z.rect.c[1] + 3) * 100,
                    1,
                    (x) => setRect(z, { c: [z.rect.c[0], x / 100, z.rect.c[2]] }),
                    (x) => `${(x / 100).toFixed(2)} m`,
                  )
            }
            ${
              z.kind === 'aquarium'
                ? html`<label class="chk"
                    ><input
                      type="checkbox"
                      .checked=${z.thumb !== false}
                      @change=${(e) => {
                        z.thumb = e.target.checked;
                        save();
                      }}
                    />
                    ${t('zone_thumb')}</label
                  >`
                : nothing
            }`
          : nothing
      }
      <div class="row">
        <button
          @click=${() => {
            list.splice(list.indexOf(z), 1);
            card._zoneSel = null;
            ed.setClickTool(null);
            save();
          }}
        >
          ${t('delete')}
        </button>
      </div>`;
  };
  return html`<div class="hint">${t('zones_hint')}</div>
    ${list.map(
      (z) =>
        html`<div class=${`zone ${sel === z ? 'open' : ''}`}>
          <div class="ent-head" @click=${() => choose(z.id)}>
            <ha-icon icon=${ZONE_ICON[z.kind] || ZONE_ICON.aquarium}></ha-icon>
            <b>${z.name || (z.kind === 'media' ? z.entity : '') || t(ZONE_LABEL[z.kind] || 'zone_aquarium')}</b>
            <small>${where(z)}</small>
          </div>
          ${
            sel === z
              ? card._asWindow(z.name || t(ZONE_LABEL[z.kind] || 'zone_aquarium'), body(z), () => {
                  card._zoneSel = null;
                  ed.setClickTool(null);
                  pushZones(card);
                })
              : nothing
          }
        </div>`,
    )}
    <div class="row">
      <button @click=${() => add('media')}>${t('zone_add_media')}</button>
      <button @click=${() => add('link')}>${t('zone_add_link')}</button>
      ${aquariums.length ? html`<button @click=${() => add('aquarium')}>${t('zone_add_aquarium')}</button>` : nothing}
    </div>
    ${aquariums.length || !card._aquariumsLoaded ? nothing : html`<div class="hint">${t('zone_no_reeftank')}</div>`}
    ${aquariums.length && !customElements.get(AQUARIUM_CARD) ? html`<div class="hint">${t('zone_no_reef_card')}</div>` : nothing}`;
}

/** The rooms in alarm handed to the engine (their floor flashes), only when they changed. */
function pushAlarmFx(card, list) {
  const eng = card._engine;
  if (!eng || !eng.world) return;
  const sig = list.map((r) => r.room).join('|');
  if (sig === card._alarmFxSig) return;
  card._alarmFxSig = sig;
  eng.setRoomFx(alarmRoomFx(list), 'alarms');
}

// ---------------------------------------------------------------- banner of the new alarms

/**
 * Banner at the top of the view when an alarm goes off: what it is, the room it is in, a button that leads to that
 * room and one that hides the banner (the alarm stays counted on the badge). The next one not yet seen follows.
 */
export function renderAlarmBanner(card) {
  card._critical = false; // (read by the decorations of the feasts, which keep still while the banner is up)
  if (card._config.show_alarms === false || card._config.show_alarm_banner === false || !card._data || card._status !== 'ready')
    return nothing;
  const raised = criticalOf(card, alarmsOf(card).raised);
  card._alarmAck = keptAcks(raised, card._alarmAck);
  const list = bannerAlarms(raised, card._alarmAck);
  if (!list.length) return nothing;
  card._critical = true;
  const t = card._t;
  const st = list[0];
  const room = roomOfAlarm(st, card._roomAlarms);
  const roomName = room && ((card._engine.rooms.find((r) => r.id === room) || {}).name || room);
  const ack = (all = false) => {
    for (const a of all ? list : [st]) card._alarmAck.add(alarmKey(a));
    card.requestUpdate();
  };
  return html`<div class="alarm-banner" @pointerdown=${(e) => e.stopPropagation()}>
    <ha-icon class="bell" icon="mdi:alarm-light"></ha-icon>
    <button class="what" @click=${() => card._moreInfo(st.entity_id)}>
      <b>${st.attributes.friendly_name || st.entity_id}</b>
      <small
        >${roomName ? `${roomName} · ` : ''}${alarmWhy(card, st) || card._stateText(st)}${list.length > 1 ? ` · +${list.length - 1}` : ''}</small
      >
    </button>
    ${
      room
        ? html`<button
            class="go"
            @click=${() => {
              ack();
              card._goToRoom(room);
            }}
          >
            <ha-icon icon="mdi:crosshairs-gps"></ha-icon> ${t('alarm_go')}
          </button>`
        : nothing
    }
    <button class="ok" title=${t('alarm_ack')} @click=${() => ack(false)}>✓</button>
    ${list.length > 1 ? html`<button class="ok" title=${t('alarm_ack_all')} @click=${() => ack(true)}>✓✓</button>` : nothing}
  </div>`;
}
