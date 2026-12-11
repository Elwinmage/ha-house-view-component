/**
 * Bluetooth in the card: the scanners of the home and their state (the editor), what they hear of the equipment to
 * find again (ble_locate.py of the integration), and where that puts it on the plan (ble.js).
 */
import { html, nothing } from 'lit';
import { BLE_STATUS_COLORS, bleKind, keepReadings, locate, median, normalizeBle, rssiMetres, scannerSpots } from './ble.js';
import { findsOf } from './ui-find.js';
import { planRooms } from './ui-people.js';

export const BLE_COLOR = '#64b5f6';
/** A place older than this is not drawn any more (ms). */
const STALE_MS = 60000;
const SCANNERS_TTL = 30000;

export const bleSettings = (card) => normalizeBle(card._data && card._data.edits.ble);

/** Ask the integration for its scanners (again when the list is older than half a minute, or when forced). */
export async function loadScanners(card, force = false) {
  const h = card._realHass;
  if (!h || !h.callWS || card._demo) return;
  const B = card._bleScan;
  if (!force && B && (B.loading || Date.now() - B.t < SCANNERS_TTL)) return;
  card._bleScan = { ...(B || { bluetooth: false, scanners: [] }), loading: true, t: Date.now() };
  try {
    const r = await h.callWS({ type: 'house_view/ble/scanners' });
    card._bleScan = { bluetooth: !!r.bluetooth, scanners: r.scanners || [], loading: false, t: Date.now() };
  } catch (err) {
    card._bleScan = { bluetooth: false, scanners: [], loading: false, t: Date.now(), error: true };
  }
  card.requestUpdate();
}

/** Where each device stands: the first of its entities placed, else the middle of the room of its area (approx). */
function deviceSpots(card) {
  const hass = card._hass;
  const reg = (hass && hass.entities) || {};
  const out = {};
  for (const raw of (card._data && card._data.edits.entities) || []) {
    if (!raw || !raw.entity || !raw.at || raw.mount === 'hud') continue;
    const dev = reg[raw.entity] && reg[raw.entity].device_id;
    if (dev && !out[dev]) out[dev] = { pos: card._anchorOf(raw).pos, level: raw.level || null, approx: false };
  }
  const rooms = planRooms(card);
  for (const [id, d] of Object.entries((hass && hass.devices) || {})) {
    if (out[id] || !d || !d.area_id) continue;
    const r = rooms.find((rm) => card._areas && card._areas[rm.id] === d.area_id);
    if (r) out[id] = { pos: [r.centre[0], r.y + 1, r.centre[1]], level: r.level, approx: true };
  }
  return out;
}

export const bleSpotsOfScanners = (card) =>
  scannerSpots((card._bleScan && card._bleScan.scanners) || [], deviceSpots(card), bleSettings(card));

/** The equipment to find again that can be heard: those with an entity. */
const targetsOf = (card) =>
  findsOf(card)
    .filter((f) => f.entity)
    .map((f) => ({ id: f.id, entity: f.entity }));

/** Listen to the integration while there is something to find (and Bluetooth is not turned off on this card). */
export function ensureBle(card) {
  const h = card._realHass;
  const targets = card._config && card._config.show_ble === false ? [] : targetsOf(card);
  const sig = JSON.stringify(targets);
  if (!h || !h.connection || card._demo || card._status !== 'ready') return;
  if (sig === card._bleSig) return;
  stopBle(card);
  card._bleSig = sig;
  if (!targets.length) return;
  loadScanners(card, true);
  card._bleHist = {};
  h.connection
    .subscribeMessage((msg) => onHeard(card, msg.heard || {}), { type: 'house_view/ble/subscribe', targets })
    .then((unsub) => {
      if (card._bleSig === sig) card._bleUnsub = unsub;
      else unsub();
    })
    .catch(() => {
      card._bleUnsub = null; // an integration too old: nothing heard
    });
}

export function stopBle(card) {
  if (card._bleUnsub) card._bleUnsub();
  card._bleUnsub = null;
  card._bleSig = null;
}

/** What was heard: the readings kept, each thing placed again. */
export function onHeard(card, heard, now = Date.now()) {
  const settings = bleSettings(card);
  const spots = bleSpotsOfScanners(card);
  const hist = (card._bleHist ||= {});
  const places = (card._bleSpots ||= {});
  const eng = card._engine;
  for (const [id, h] of Object.entries(heard)) {
    hist[id] = keepReadings(hist[id], h.seen, now);
    const tx = Number.isFinite(h.tx) ? h.tx : settings.tx;
    const readings = Object.entries(hist[id])
      .filter(([src]) => spots[src])
      .map(([src, list]) => ({ ...spots[src], d: rssiMetres(median(list.map((r) => r.rssi)), tx, settings.n) }));
    const at = locate(readings);
    if (!at) continue;
    const lv = eng && eng.world && at.level ? eng.world.levelsById[at.level] : null;
    const y = lv ? lv.elevation : Math.max(0, at.pos[1] - 1);
    const r2 = (v) => Math.round(v * 100) / 100;
    places[id] = {
      pos: [r2(at.pos[0]), y, r2(at.pos[2])],
      level: at.level,
      radius: r2(at.radius),
      count: at.count,
      room: eng && eng.world && at.level ? eng.roomAt(at.level, at.pos[0], at.pos[2]) : null,
      t: now,
    };
  }
  card.requestUpdate();
}

/** The things heard, for the markers of the plan (ui-people.js). */
export function blePlaced(card, now = Date.now()) {
  if (card._config && card._config.show_ble === false) return [];
  const finds = new Map(findsOf(card).map((f) => [f.id, f]));
  const out = [];
  for (const [id, s] of Object.entries(card._bleSpots || {})) {
    const f = finds.get(id);
    if (!f || now - s.t > STALE_MS) continue;
    out.push({ id: `ble:${id}`, kind: bleKind(f.icon), color: BLE_COLOR, pos: s.pos, level: s.level, radius: s.radius, name: f.name });
  }
  return out;
}

/** Where an equipment was heard last (for "Where is…?"), null when not lately. */
export function bleSpotOf(card, id, now = Date.now()) {
  const s = card._bleSpots && card._bleSpots[id];
  return s && now - s.t <= STALE_MS ? s : null;
}

function placeScanner(card, source) {
  const ed = card._editors;
  ed.setClickTool({
    key: 'ble-anchor',
    pick: (ev) => card._engine.pickPoint(ev),
    click: (hit) => {
      if (!hit) return;
      const edits = card._data.edits;
      const b = (edits.ble ||= {});
      const r3 = (v) => Math.round(v * 1000) / 1000;
      b.anchors = {
        ...(b.anchors || {}),
        [source]: { at: [r3(hit.point.x), r3(hit.point.z)], level: hit.level || null, y: r3(hit.floorY ?? hit.point.y) },
      };
      card._edited(true);
      ed.setClickTool(null);
      card.requestUpdate();
    },
  });
  card.requestUpdate();
}

async function enableShelly(card, entryId) {
  try {
    await card._realHass.callWS({ type: 'house_view/ble/enable_shelly', entry_id: entryId, mode: 'passive' });
  } catch (err) {
    card._bleMsg = `${card._t('error')} : ${(err && err.message) || err}`;
  }
  card.requestUpdate();
  // the Shelly starts its scanner again: a few seconds
  setTimeout(() => loadScanners(card, true), 6000);
}

/** The editor section: the scanners, their state and their place; the settings of the distances. */
export function renderBleEditor(card) {
  const t = card._t;
  loadScanners(card);
  const B = card._bleScan;
  const settings = bleSettings(card);
  const spots = bleSpotsOfScanners(card);
  const set = (patch) => {
    card._data.edits.ble = { ...(card._data.edits.ble || {}), ...patch };
    card._edited(true);
    card.requestUpdate();
  };
  const list = (B && B.scanners) || [];
  const ok = list.filter((s) => s.status === 'ok' && s.source && spots[s.source]).length;
  return html`<div class="hint">${t('ble_hint')}</div>
    ${card._demo ? html`<div class="hint">${t('ble_demo')}</div>` : nothing}
    ${B && !B.loading && !B.bluetooth && !card._demo ? html`<div class="hint warn">${t('ble_no_bluetooth')}</div>` : nothing}
    ${B && B.bluetooth ? html`<div class="hint">${t('ble_count').replace('{n}', String(ok))}</div>` : nothing}
    ${list.map((s) => {
      const spot = s.source ? spots[s.source] : null;
      const color = BLE_STATUS_COLORS[s.status] || '#9e9e9e';
      return html`<div class="row ble-row">
        <span class="dot" style=${`background:${color}`}></span>
        <span class="grow"
          >${s.name}<br /><small
            >${t(`ble_status_${s.status}`)}${s.mode ? ` · ${s.mode}` : ''}${s.heard ? ` · ${t('ble_heard').replace('{n}', String(s.heard))}` : ''}
            · ${spot ? t(spot.approx ? 'ble_place_room' : 'ble_place_ok') : t('ble_place_none')}</small
          ></span
        >
        ${s.status === 'disabled' && s.entry_id ? html`<button @click=${() => enableShelly(card, s.entry_id)}>${t('ble_enable')}</button>` : nothing}
        ${s.source ? html`<button title=${t('ble_place_hint')} @click=${() => placeScanner(card, s.source)}>📍</button>` : nothing}
        ${
          s.source && settings.anchors[s.source]
            ? html`<button
                title=${t('ble_place_clear')}
                @click=${() => {
                  const anchors = { ...settings.anchors };
                  delete anchors[s.source];
                  set({ anchors });
                }}
              >
                ✕
              </button>`
            : nothing
        }
      </div>`;
    })}
    ${card._bleMsg ? html`<div class="hint warn">${card._bleMsg}</div>` : nothing}
    <div class="grid">
      <span>${t('ble_tx')}</span
      ><input type="number" min="-100" max="-30" .value=${String(settings.tx)} @change=${(e) => set({ tx: +e.target.value })} />
      <span>${t('ble_n')}</span
      ><input type="number" min="1.5" max="5" step="0.1" .value=${String(settings.n)} @change=${(e) => set({ n: +e.target.value })} />
    </div>
    <div class="hint">${t('ble_targets_hint')}</div>`;
}
