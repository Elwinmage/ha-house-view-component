// Editor sections of the card: fences, rooms <-> areas, robot vacuum, watering. Plain functions of the card instance
// (they read card._t, card._editors and the feature tools) so that the card file stays readable.
import { html, nothing } from 'lit';
import { fenceThumb, fenceType, normalizeFence, sideCount } from './fences.js';
import { fenceBounds, fenceGroups, fenceKindName } from './fence-art.js';
import { colorRow, kindLabel, kindPicker } from './ui-terraces.js';
import { copingKindName, copingKinds } from './coping-art.js';
import { copingThumb } from './walls.js';
import { SPRINKLERS, SOILS, LINE_COLORS, sprinklerModel, smoothPath, isOn } from './irrigation.js';
import { normalizeBed, polygonArea, BED_MAX } from './flowerbeds.js';
import { PATH_W, normalizePath, pathLength, pathThumb, stairsKind } from './paths.js';
import { STEPS_MAX } from './stairs.js';
import { pathKind, pathKindName, pathKinds, pathWidth } from './path-art.js';
import { renderRoomOpenings } from './ui-openings.js';
import { GATE_OPEN, GATE_FILL, GATE_TOP, GATE_DOMAINS, normalizeGate } from './gates.js';
import { mapRoomsToAreas } from './ha-bridge.js';
import { renderMove } from './ui-pools.js';
import { ROOF_DY, ROOF_H, ROOF_H_DEFAULT, ROOF_PITCH, ROOF_SHAPES, normalizeRoof, roofPitch } from './roofs.js';
import {
  FIXTURES,
  LED_ANGLE,
  LED_BEAMS,
  LED_DEFAULT,
  LED_EVERY,
  LED_GLOW,
  LED_H,
  LED_KINDS,
  LED_W,
  fixtureModel,
  normalizeLed,
} from './leds.js';

/** Name of a kind of fence: the one of the catalog, else the translation of the kinds the card knows, else its id. */
const fenceLabel = (id, t) => kindLabel('fence', id, fenceKindName, t);
/** Colour a kind of path is drawn in on the overlay; grey when the kind is gone from the catalog. */
const pathDraft = (id) => (pathKind(id) || {}).draft || '#9aa0a6';
/** Its name: the one of the catalog, else the translation of the kinds the card knows, else the id. */
const pathLabel = (id, t) => pathKindName(id) || (t(`path_${id}`) === `path_${id}` ? id : t(`path_${id}`));
/** Width offered for a kind: its own bounds, else the ones of the card. */
const pathBounds = (id) => {
  const w = pathWidth(pathKind(id), { min: PATH_W[0], max: PATH_W[1] });
  return [w.min, w.max];
};
/** The kinds in the picker: the unbroken surfaces, then the ones set element by element. */
const pathGroups = (t) => {
  const kinds = pathKinds();
  const ids = Object.keys(kinds).sort((a, b) => pathLabel(a, t).localeCompare(pathLabel(b, t)));
  return [
    [t('path_surfaces'), ids.filter((id) => kinds[id].kind !== 'module')],
    [t('path_modules'), ids.filter((id) => kinds[id].kind === 'module')],
  ].filter(([, list]) => list.length);
};
/** Picking a kind keeps the width when it fits, else takes the usual one of that kind. */
const pathChoice = (id, w) => {
  const [min, max] = pathBounds(id);
  const def = pathWidth(pathKind(id), null);
  return { surface: id, w: w >= min && w <= max ? w : def ? def.default : Math.min(max, Math.max(min, w)) };
};

const num = (value, onChange, step = 0.1, min = undefined, max = undefined) =>
  html`<input
    type="number"
    step=${step}
    min=${min ?? nothing}
    max=${max ?? nothing}
    .value=${String(value)}
    @change=${(e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) onChange(v);
    }}
  />`;

const tool = (ed, key) => !!ed.clickTool && ed.clickTool.key === key;

// ---------------------------------------------------------------------------- gates

export function renderGates(card) {
  const t = card._t;
  const ed = card._editors;
  const gt = card._gateTools;
  const arming = gt.mode === 'add' && tool(ed, 'gate-pick');
  const chips = (g, i, list, field, prefix) =>
    html`<div class="chips">
      ${list.map((k) => html`<button class=${g[field] === k ? 'on' : ''} @click=${() => gt.edit(i, { [field]: k })}>${t(`${prefix}${k}`)}</button>`)}
    </div>`;
  return html`
    ${gt.fences.length ? nothing : html`<div class="hint">${t('gate_none')}</div>`}
    <div class="row">
      <button
        class=${arming && gt.mode === 'add' ? 'on' : ''}
        ?disabled=${!gt.fences.length}
        @click=${() => (arming && gt.mode === 'add' ? gt.cancel() : gt.startAdd())}
      >
        ${t('gate_add')}
      </button>
    </div>
    ${arming ? html`<div class="hint">${t('gate_add_hint')}</div>` : nothing}
    ${gt.gates.map((raw, i) => {
      const g = normalizeGate(raw);
      const on = gt.sel === i;
      const moving = ed.moving(`gate:${i}`);
      return html`<div class=${`ent ${on ? 'open' : ''}`}>
        <div @click=${() => gt.select(i)}>
          <b>${t('gate')} ${i + 1}</b>
          <span class="hint">${t(`gate_open_${g.open}`)} · ${g.w} m${gt.placed(i) ? '' : ` · ${t('gate_lost')}`}</span>
        </div>
        ${
          on
            ? html`<div class="hint">${t('gate_open')}</div>
                ${chips(g, i, GATE_OPEN, 'open', 'gate_open_')}
                <div class="hint">${t('gate_fill')}</div>
                ${chips(g, i, GATE_FILL, 'fill', 'gate_fill_')}
                <div class="hint">${t('gate_top')}</div>
                ${chips(g, i, GATE_TOP, 'top', 'gate_top_')}
                <div class="row">
                  <span>${t('gate_width')}</span>${num(g.w, (v) => gt.edit(i, { w: v }), 0.1, 0.6, 12)}
                  <span>${t('fence_h')}</span>${num(g.h, (v) => gt.edit(i, { h: v }), 0.1, 0.6, 3)}
                </div>
                <div class="row">
                  <span>${t('color')}</span><input type="color" .value=${g.c} @change=${(e) => gt.edit(i, { c: e.target.value })} />
                  <label
                    ><input
                      type="checkbox"
                      .checked=${g.pillars}
                      @change=${(e) => gt.edit(i, { pillars: e.target.checked })}
                    />${t('gate_pillars')}</label
                  >
                </div>
                <div class="row">
                  <label
                    ><input
                      type="checkbox"
                      .checked=${g.flip}
                      @change=${(e) => gt.edit(i, { flip: e.target.checked })}
                    />${t('gate_flip')}</label
                  >
                  ${
                    // a single leaf: which end of the opening it is hinged on, or slides toward
                    g.open === 'swing1' || g.open === 'slide1'
                      ? html`<button class=${g.mirror ? 'on' : ''} @click=${() => gt.edit(i, { mirror: !g.mirror })}>
                          ${t(g.open === 'slide1' ? 'gate_mirror_slide' : 'gate_mirror_swing')}
                        </button>`
                      : nothing
                  }
                </div>
                <div class="row">
                  <span>${t('gate_entity')}</span>${card._entityInput(g.entity, (id) => gt.edit(i, { entity: id }), GATE_DOMAINS)}
                </div>`
            : nothing
        }
        ${moving ? html`<div class="hint">${t('gate_move_hint')}</div>` : nothing}
        <div class="row">
          <button class=${moving ? 'on' : ''} @click=${() => (moving ? ed.setMoveTool(null) : gt.startMove(i))}>${t('gate_move')}</button>
          <button class=${gt.demo.has(g.id) ? 'on' : ''} @click=${() => gt.toggleDemo(g.id)}>${t('gate_try')}</button>
          <button @click=${() => gt.toggleHidden(i)}>${g.hidden ? t('show') : t('hide')}</button>
          <button @click=${() => gt.remove(i)}>${t('delete')}</button>
        </div>
      </div>`;
    })}
  `;
}

// ---------------------------------------------------------------------------- flower beds

export function renderBeds(card) {
  const t = card._t;
  const ed = card._editors;
  const bt = card._bedTools;
  const drawing = !!bt.draw && tool(ed, 'bed-draw');
  return html`
    <div class="row">
      <button class=${drawing ? 'on' : ''} @click=${() => (drawing ? bt.cancel() : bt.startDraw())}>${t('bed_draw')}</button>
    </div>
    ${
      drawing
        ? html`<div class="hint">${t('bed_draw_hint')}</div>
            <div class="row">
              <button class="on" ?disabled=${bt.draw.pts.length < 3} @click=${() => bt.finishDraw()}>
                ${t('finish')} (${bt.draw.pts.length})
              </button>
              <button ?disabled=${!bt.draw.pts.length} @click=${() => bt.undoPoint()}>${t('undo_point')}</button>
            </div>`
        : nothing
    }
    ${bt.beds.map((raw, i) => {
      const b = normalizeBed(raw);
      const on = bt.sel === i;
      return html`<div class=${`ent ${on ? 'open' : ''}`}>
        <div @click=${() => bt.select(i)}>
          <b>${b.name || `${t('bed')} ${i + 1}`}</b>
          <span class="hint">${b.count} ${t('bed_flowers')} · ${Math.round(polygonArea(b.pts))} m²</span>
        </div>
        ${
          on
            ? html`<div class="row">
                  <span>${t('bed_count')}</span>${num(b.count, (v) => bt.edit(i, { count: v }), 5, 0, BED_MAX)}
                  <span>${t('bed_height')}</span>${num(b.h, (v) => bt.edit(i, { h: v }), 0.05, 0.1, 1.5)}
                </div>
                <div class="hint">${t('bed_colors')}</div>
                ${b.colors.map(
                  (c, k) =>
                    html`<div class="row">
                      <input type="color" .value=${c.c} @change=${(e) => bt.setColor(i, k, { c: e.target.value })} />
                      <span>${t('bed_weight')}</span>${num(c.w, (v) => bt.setColor(i, k, { w: v }), 1, 1, 100)}
                      <button ?disabled=${b.colors.length <= 1} @click=${() => bt.removeColor(i, k)}>−</button>
                    </div>`,
                )}
                <div class="row">
                  <button @click=${() => bt.setColor(i, b.colors.length, {})}>${t('bed_add_color')}</button>
                  <button @click=${() => bt.edit(i, { seed: Math.floor(Math.random() * 1e6) })}>${t('bed_reseed')}</button>
                </div>`
            : nothing
        }
        <div class="row">
          <button @click=${() => bt.toggleHidden(i)}>${b.hidden ? t('show') : t('hide')}</button>
          <button @click=${() => bt.remove(i)}>${t('delete')}</button>
        </div>
      </div>`;
    })}
  `;
}

// ---------------------------------------------------------------------------- roofs read from the surface model

export function renderRoofs(card) {
  const t = card._t;
  const ed = card._editors;
  const rt = card._roofTools;
  const drawing = !!rt.draw && tool(ed, 'roof-draw');
  const world = card._engine && card._engine.world;
  const read = (world && world.roofsRead && world.roofsRead.info) || [];
  const planColor = '#b5563c';
  const annexes = rt.annexes();
  return html`
    <div class="hint">${t(rt.hasModel ? 'roof_hint' : 'roof_none')}</div>
    <div class="hint">${t('roof_drawn_hint')}</div>
    <div class="row">
      <label title=${t('roof_plan_hint')}
        ><input type="checkbox" .checked=${rt.planRoof()} @change=${(e) => rt.setPlanRoof(e.target.checked)} />${t('roof_plan')}</label
      >
    </div>
    <div class="row">
      <button class=${drawing ? 'on' : ''} @click=${() => (drawing ? rt.cancel() : rt.startDraw())}>${t('roof_draw')}</button>
    </div>
    <div class="row">
      <button @click=${() => rt.fromPlan()}>${t('roof_from_plan')}</button>
      <span>${t('roof_overhang')}</span>${num(rt.overhang, (v) => rt.setOverhang(v), 0.05, 0, 1.5)}
    </div>
    <div class="row">${rt.building() ? html`<button @click=${() => rt.fromBuilding()}>${t('roof_from_building')}</button>` : nothing}</div>
    ${
      annexes.length
        ? html`<div class="row">
            ${annexes.map((a) => html`<button @click=${() => rt.fromLevel(a.id)}>${t('roof_from_level').replace('{name}', a.name)}</button>`)}
          </div>`
        : nothing
    }
    ${
      drawing
        ? html`<div class="hint">${t('roof_draw_hint')}</div>
            <div class="row">
              <button class="on" ?disabled=${rt.draw.pts.length < 3} @click=${() => rt.finishDraw()}>
                ${t('finish')} (${rt.draw.pts.length})
              </button>
              <button ?disabled=${!rt.draw.pts.length} @click=${() => rt.undoPoint()}>${t('undo_point')}</button>
            </div>`
        : nothing
    }
    ${rt.roofs.map((raw, i) => {
      const r = normalizeRoof(raw);
      const on = rt.sel === i;
      const info = read[i];
      return html`<div class=${`ent ${on ? 'open' : ''}`}>
        <div @click=${() => rt.select(i)}>
          <b>${r.name || `${t('roof')} ${i + 1}`}</b>
          <span class="hint"
            >${
              info
                ? t('roof_info')
                    .replace('{n}', String(info.planes))
                    .replace('{slope}', String(Math.round(info.slope)))
                    .replace('{rise}', info.rise.toFixed(1)) +
                  // several roofs read in one outline: the altitude of the eaves is what tells them apart
                  (r.at ? ` · ${info.eaves.toFixed(1)} m` : '')
                : t('roof_unread')
            }</span
          >
        </div>
        ${
          on
            ? html`<div class="row">
                  <span>${t('name')}</span
                  ><input type="text" .value=${r.name} @change=${(e) => rt.edit(i, { name: e.target.value.trim() })} />
                </div>
                <div class="row">
                  <span>${t('roof_shape')}</span>
                  <select @change=${(e) => rt.edit(i, { shape: e.target.value })}>
                    ${rt.hasModel ? html`<option value="" ?selected=${!r.shape}>${t('roof_shape_read')}</option>` : nothing}
                    ${ROOF_SHAPES.map((s) => html`<option value=${s} ?selected=${r.shape === s}>${t(`roof_shape_${s}`)}</option>`)}
                  </select>
                </div>
                ${
                  r.shape && r.shape !== 'flat'
                    ? html`<div class="row">
                        <span>${t('roof_pitch')}</span
                        >${num(roofPitch(r), (v) => rt.edit(i, { pitch: v }), 1, ROOF_PITCH[0], ROOF_PITCH[1])}
                        ${r.shape === 'hip' ? nothing : html`<button @click=${() => rt.turn(i)}>${t('roof_turn')}</button>`}
                      </div>`
                    : nothing
                }
                ${
                  r.shape && info && !info.carried
                    ? html`<div class="row">
                        <span>${t('roof_h')}</span>${num(r.h ?? ROOF_H_DEFAULT, (v) => rt.edit(i, { h: v }), 0.05, ROOF_H[0], ROOF_H[1])}
                      </div>`
                    : nothing
                }
                ${!r.shape && !info ? html`<div class="hint">${t('roof_unread_hint')}</div>` : nothing}
                <div class="row">
                  <span>${t('roof_dy')}</span>${num(r.dy, (v) => rt.edit(i, { dy: v }), 0.05, ROOF_DY[0], ROOF_DY[1])}
                  <span>${t('color')}</span
                  ><input type="color" .value=${r.c || planColor} @change=${(e) => rt.edit(i, { c: e.target.value })} />
                  ${r.c ? html`<button @click=${() => rt.edit(i, { c: '' })}>${t('roof_color_plan')}</button>` : nothing}
                </div>
                <div class="row">
                  <button @click=${() => rt.square(i)}>${t('roof_square')}</button>
                  <label
                    ><input type="checkbox" .checked=${r.open} @change=${(e) => rt.edit(i, { open: e.target.checked })} />${t(
                      'roof_open',
                    )}</label
                  >
                </div>
                ${
                  info && Number.isFinite(info.seat)
                    ? html`<div class="row">
                        <button ?disabled=${Math.abs(info.seat - r.dy) < 0.005} @click=${() => rt.edit(i, { dy: info.seat })}>
                          ${t('roof_seat')}
                        </button>
                      </div>`
                    : nothing
                }
                <div class="hint">${t(r.shape ? 'roof_drawn_edit_hint' : 'roof_edit_hint')}</div>`
            : nothing
        }
        <div class="row">
          <button @click=${() => rt.toggleHidden(i)}>${r.hidden ? t('show') : t('hide')}</button>
          <button @click=${() => rt.remove(i)}>${t('delete')}</button>
        </div>
      </div>`;
    })}
  `;
}

// ---------------------------------------------------------------------------- drives and paths

/** A path laid as a flight of steps: the tick, then the number of steps and what each one comes to on the ground. */
function renderStairs(card, i, p) {
  const t = card._t;
  const pt = card._pathTools;
  const can = stairsKind(p.surface);
  const size = p.stairs ? pt.flight(i) : null;
  const cm = (v) => String(Math.round(v * 100));
  return html`<div class="row">
      <label class="chk" title=${can ? '' : t('path_stairs_only')}
        ><input type="checkbox" .checked=${p.stairs} ?disabled=${!can} @change=${(e) => pt.edit(i, { stairs: e.target.checked })} />
        ${t('path_stairs')}</label
      >
    </div>
    ${
      p.stairs
        ? html`<div class="row">
              <span>${t('path_steps')}</span
              ><input
                type="number"
                min="1"
                max=${STEPS_MAX}
                step="1"
                placeholder=${t('path_steps_auto')}
                .value=${p.steps ? String(p.steps) : ''}
                @change=${(e) => pt.edit(i, { steps: e.target.value })}
              />
              ${
                size
                  ? html`<span class="hint"
                      >${t('path_steps_info').replace('{n}', String(size.n)).replace('{rise}', cm(size.rise)).replace('{going}', cm(size.going))}</span
                    >`
                  : nothing
              }
            </div>
            <div class="hint">${t('path_stairs_hint')}</div>`
        : nothing
    }`;
}

export function renderPaths(card) {
  const t = card._t;
  const ed = card._editors;
  const pt = card._pathTools;
  const drawing = pt.draw && tool(ed, 'path-draw') ? pt.draw : null;
  const draw = drawing
    ? html`<div class="hint">${t('path_draw_hint')}</div>
        <div class="row">
          <button class="on" ?disabled=${drawing.pts.length < 2} @click=${() => pt.finishDraw()}>
            ${t('finish')} (${drawing.pts.length})
          </button>
          <button ?disabled=${!drawing.pts.length} @click=${() => pt.undoPoint()}>${t('undo_point')}</button>
          <button @click=${() => pt.cancel()}>${t('cancel')}</button>
        </div>`
    : nothing;
  return html`
    <div class="hint">${t('paths_hint')}</div>
    <div class="row">
      <button class=${drawing && drawing.i === null ? 'on' : ''} ?disabled=${!!drawing} @click=${() => pt.startDraw()}>
        ${t('path_draw')}
      </button>
    </div>
    ${drawing && drawing.i === null ? draw : nothing}
    ${pt.paths.map((raw, i) => {
      const p = normalizePath(raw);
      const on = pt.sel === i;
      return html`<div class=${`ent ${on ? 'open' : ''}`}>
        <div @click=${() => pt.select(i)}>
          <i class="sw" style=${`background:${pathDraft(p.surface)}`}></i>
          <b>${p.name || `${t('path')} ${i + 1}`}</b>
          <span class="hint"
            >${pathLabel(p.surface, t)} · ${p.w} m · ${Math.round(pathLength(p.pts))} m${p.stairs ? ` · ${t('path_stairs_tag')}` : ''}</span
          >
        </div>
        ${
          on
            ? html`<div class="row">
                  <span>${t('name')}</span
                  ><input type="text" .value=${p.name || ''} @change=${(e) => pt.edit(i, { name: e.target.value.trim() })} />
                </div>
                ${pathGroups(t).map(
                  ([label, ids]) =>
                    html`<div class="sub">${label}</div>
                      <div class="pathpick">
                        ${ids.map(
                          (k) =>
                            html`<button
                              class=${p.surface === k ? 'on' : ''}
                              title=${pathLabel(k, t)}
                              @click=${() => pt.edit(i, pathChoice(k, p.w))}
                            >
                              ${pathThumb(k) ? html`<img src=${pathThumb(k)} alt="" />` : html`<i class="sw" style=${`background:${pathDraft(k)}`}></i>`}
                              <span>${pathLabel(k, t)}</span>
                            </button>`,
                        )}
                      </div>`,
                )}
                <div class="row">
                  <span>${t('path_w')}</span
                  >${num(p.w, (v) => pt.edit(i, { w: v }), 0.25, pathBounds(p.surface)[0], pathBounds(p.surface)[1])}
                  <label class="chk"
                    ><input
                      type="checkbox"
                      .checked=${p.edge}
                      ?disabled=${p.stairs}
                      @change=${(e) => pt.edit(i, { edge: e.target.checked })}
                    />
                    ${t('path_edge')}</label
                  >
                </div>
                ${renderStairs(card, i, p)} ${drawing && drawing.i === i ? draw : nothing}
                <div class="row">
                  <button ?disabled=${!!drawing} @click=${() => pt.startDraw(i, true)}>${t('path_extend')}</button>
                  <button ?disabled=${!!drawing} @click=${() => pt.startDraw(i)}>${t('path_redraw')}</button>
                </div>
                ${renderMove(card, `path:${i}`, () => pt.startMove(i))}`
            : nothing
        }
        <div class="row">
          <button @click=${() => pt.toggleHidden(i)}>${p.hidden ? t('show') : t('hide')}</button>
          <button @click=${() => pt.remove(i)}>${t('delete')}</button>
        </div>
      </div>`;
    })}
  `;
}

// ---------------------------------------------------------------------------- fences

/** The coping laid on the walls the brush draws: none, or one of the catalog with a colour of the user's own. */
function fenceCoping(t, ft) {
  const kinds = copingKinds();
  const label = (k) => (k ? kindLabel('coping', k, copingKindName, t) : t('wall_coping_none'));
  const ids = Object.keys(kinds).sort((a, b) => label(a).localeCompare(label(b)));
  const on = kinds[ft.brush.cap] ? ft.brush.cap : '';
  return html`<div class="sub">${t('fence_coping')}</div>
    ${kindPicker(['', ...ids], {
      on,
      thumb: (k) => (k ? copingThumb(k) : null),
      draft: (k) => (k ? kinds[k].surface.color : 'transparent'),
      label,
      pick: (k) => ft.setBrush({ cap: k }),
    })}
    ${on ? colorRow(t, ft.brush.capc, kinds[on].surface.color, (c) => ft.setBrush({ capc: c })) : nothing}`;
}

export function renderFences(card) {
  const t = card._t;
  const ed = card._editors;
  const ft = card._fenceTools;
  const picking = !!ed.parcelSel;
  const drawing = !!ft.draw && tool(ed, 'fence-draw');
  const editing = ft.edit && tool(ed, 'fence-edit') ? ft.edit : null;
  // every kind is shown by a picture of it; the dot beside its name is the colour its sides take on the view while
  // the fence is edited, which is how they are told apart there
  const palette = () =>
    html`${fenceGroups((k) => fenceLabel(k, t)).map(
      ([family, ids]) =>
        html`<div class="sub">${t(`fence_family_${family}`)}</div>
          ${kindPicker(ids, {
            on: ft.brush.s,
            thumb: fenceThumb,
            draft: (k) => fenceType(k).draft,
            label: (k) => fenceLabel(k, t),
            pick: (k) => ft.setBrush({ s: k }),
            dot: true,
          })}`,
    )}
    ${
      ft.brush.s === 'none'
        ? nothing
        : html`<div class="row">
            <span>${t('fence_h')}</span>${num(ft.brush.h, (v) => ft.setBrush({ h: v }), 0.1, ...fenceBounds(fenceType(ft.brush.s)))}
            <span>${t('color')}</span
            ><input type="color" .value=${ft.brush.c || fenceType(ft.brush.s).color} @change=${(e) => ft.setBrush({ c: e.target.value })} />
          </div>`
    }
    ${fenceType(ft.brush.s).cap && ft.brush.s !== 'none' ? fenceCoping(t, ft) : nothing}`;
  const create = () =>
    card._try(() => {
      const n = ed.fenceSelected();
      card._msg = n ? `${t('fence_created')} (${n})` : t('fence_failed');
    });
  return html`
    <div class="row">
      ${
        ed.parcels.length
          ? html`<button
              class=${picking ? 'on' : ''}
              @click=${() => card._try(() => (picking ? ed.cancelParcelPick() : ed.startParcelPick()))}
            >
              ${t('fence_parcel')}
            </button>`
          : nothing
      }
      <button class=${drawing ? 'on' : ''} @click=${() => (drawing ? ft.cancel() : ft.startDraw())}>${t('fence_draw')}</button>
    </div>
    ${ed.parcels.length ? nothing : html`<div class="hint">${t('fence_needs_parcels')}</div>`}
    ${
      picking
        ? html`<div class="hint">${t('fence_pick_hint')}</div>
            <div class="hint">
              <b>${ed.parcelSel.size} ${t('fence_parcels')}</b> ${[...ed.parcelSel].map((k) => ed.parcels[k].id || '?').join(', ')}
            </div>
            <div class="row">
              <button class="on" ?disabled=${!ed.parcelSel.size} @click=${create}>${t('fence_create')}</button>
            </div>`
        : nothing
    }
    ${
      drawing
        ? html`<div class="hint">${t('fence_draw_hint')}</div>
            ${palette()}
            <div class="row">
              <button class="on" ?disabled=${ft.draw.pts.length < 2} @click=${() => ft.finishDraw(false)}>
                ${t('finish')} (${ft.draw.pts.length})
              </button>
              <button ?disabled=${ft.draw.pts.length < 3} @click=${() => ft.finishDraw(true)}>${t('fence_close')}</button>
              <button ?disabled=${!ft.draw.pts.length} @click=${() => ft.undoPoint()}>${t('undo_point')}</button>
            </div>`
        : nothing
    }
    ${ft.fences.map((raw, i) => {
      const f = normalizeFence(raw);
      const on = !!editing && editing.i === i;
      const ids = f.parcels && f.parcels.length ? ` · ${f.parcels.join(', ')}` : '';
      const kinds = [...new Set(f.segs.map((s) => s.s))].map((k) => fenceLabel(k, t)).join(', ');
      return html`<div class=${`ent ${on ? 'open' : ''}`}>
        <div><b>${t('fence')} ${i + 1}${ids}</b> <span class="hint">${sideCount(f)} ${t('fence_sides')} · ${kinds}</span></div>
        <div class="row">
          <button class=${on ? 'on' : ''} @click=${() => (on ? ft.cancel() : ft.startEdit(i))}>${t('fence_edit')}</button>
          <button
            class=${ed.moving(`fence:${i}`) ? 'on' : ''}
            @click=${() => (ed.moving(`fence:${i}`) ? ed.setMoveTool(null) : ft.startMove(i))}
          >
            ✥ ${t('move')}
          </button>
          <button @click=${() => ft.toggleHidden(i)}>${f.hidden ? t('show') : t('hide')}</button>
          <button @click=${() => ft.remove(i)}>${t('delete')}</button>
        </div>
        ${ed.moving(`fence:${i}`) ? html`<div class="hint">${t('move_hint')}</div>` : nothing}
        ${
          on
            ? html`<div class="chips">
                  ${['paint', 'cut', 'unpoint'].map(
                    (k) =>
                      html`<button class=${editing.tool === k ? 'on' : ''} @click=${() => ft.setTool(k)}>${t(`fence_tool_${k}`)}</button>`,
                  )}
                </div>
                ${editing.tool === 'paint' ? palette() : nothing} ${editing.tool === 'gate' ? gateForm(card) : nothing}
                <div class="hint">${t(`fence_hint_${editing.tool}`)}</div>`
            : nothing
        }
      </div>`;
    })}
  `;
}

// ---------------------------------------------------------------------------- rooms <-> Home Assistant areas

export function renderRooms(card) {
  const t = card._t;
  const eng = card._engine;
  const hass = card._hass;
  const explicit = card._data.edits.room_areas;
  const auto = mapRoomsToAreas(eng.rooms, hass.areas, {});
  const areas = Object.values(hass.areas || {}).sort((a, b) => a.name.localeCompare(b.name));
  const name = (id) => (hass.areas[id] ? hass.areas[id].name : id);
  const set = (id, v) => {
    if (v) explicit[id] = v;
    else delete explicit[id];
    card._lastLive = '';
    card._pushLive();
    card._edited(true);
  };
  // zoomed on a room, only that one is shown: the editor works on it alone, as the list of its entities does
  const shown = (lv) => lv.rooms.filter((r) => !card._focus || r.id === card._focus);
  return html`<div class="hint">${t('rooms_hint')}</div>
    ${eng.world.sd.levels
      .filter((lv) => shown(lv).length)
      .map(
        (lv) =>
          html`<b>${lv.name || lv.id}</b> ${shown(lv).map(
              (r) =>
                html`<div class="roomblk">
                  <div class="row">
                    <span
                      class="grow ell"
                      @pointerenter=${() => eng.setHighlight(new Set([r.id]))}
                      @pointerleave=${() => card._vacuumSync()}
                      >${r.name || r.id}</span
                    >
                    <select @change=${(e) => set(r.id, e.target.value)}>
                      <option value="" ?selected=${!explicit[r.id]}>
                        ${t('area_auto')} : ${auto[r.id] ? name(auto[r.id]) : t('area_none')}
                      </option>
                      <option value="-" ?selected=${explicit[r.id] === '-'}>— ${t('area_none')} —</option>
                      ${areas.map((a) => html`<option value=${a.area_id} ?selected=${explicit[r.id] === a.area_id}>${a.name}</option>`)}
                    </select>
                  </div>
                  ${renderRoomOpenings(card, r.id)}
                </div>`,
            )}`,
      )}`;
}

// ---------------------------------------------------------------------------- robot vacuum

export function renderVacuumSetup(card) {
  const t = card._t;
  const ed = card._editors;
  const vt = card._vacTools;
  const ctl = card._vac;
  const eng = card._engine;
  const v = ctl.cfg;
  const st = card._hass.states[card._vacuum];
  const src = ctl.source();
  const dock = v.dock && v.dock.at ? v.dock : null;
  const where = () => {
    if (!dock) return t('entity_unplaced');
    const lv = eng.world.sd.levels.find((l) => l.id === dock.level);
    return (lv && (lv.name || lv.id)) || t('outside');
  };
  const save = (patch, rebuild = false) => {
    vt.set(patch, rebuild);
    ctl.refresh();
  };
  const capture = () =>
    card._try(async () => {
      const ok = await ctl.captureOrigin();
      card._msg = ok ? t('vac_origin_ok') : `${t('vac_no_pos')} ${ctl.msg}`;
      card._edited(ok);
    });
  const calib = () =>
    card._try(async () => {
      await ctl.readRaw();
      if (!ctl.raw) {
        card._msg = `${t('vac_no_pos')} ${ctl.msg}`;
        card.requestUpdate();
        return;
      }
      vt.calibrate((at) => {
        const r = ctl.solve(at);
        card._msg = !r
          ? t('vac_calib_near')
          : `${t('rot')} ${r.rot}°${Math.abs(r.ratio - 1) > 0.2 ? ` · ${t('vac_calib_ratio')} ×${r.ratio.toFixed(2)}` : ''}`;
        ctl.refresh();
        card._edited(!!r);
      });
    });
  const mode = ['dock', 'dock-aim', 'calib', 'map-pin'].find((k) => tool(ed, k)) || null;
  const turn = (deg) => {
    vt.turnDock(deg);
    ctl.refresh();
  };
  // picture of the robot's map laid over the plan: turned (and, without calibration points, pinned and sized) until
  // its walls follow those of the plan
  const m = ctl.mapCfg;
  const mapEntity = ctl.mapEntity();
  const calibrated = !!ctl.mapCalibration();
  const saveMap = (patch) => save({ map: { ...(v.map || {}), ...patch } });
  const pin = () =>
    vt.pinMap((at) => {
      ctl.pinMap(at);
      card._edited(true);
    });
  const nudge = (dx, dz) => {
    if (ctl.nudgeMap(dx, dz)) card._edited(true);
  };
  const mapWhy = !dock
    ? 'vac_map_need_dock'
    : !mapEntity
      ? 'vac_map_none'
      : ctl.mapMsg === 'error'
        ? 'vac_map_error'
        : calibrated && !v.origin && !ctl.charger
          ? 'vac_map_need_origin'
          : '';
  const arrow = (label, dx, dz) => html`<button @click=${() => nudge(dx, dz)}>${label}</button>`;
  const mapBlock = () => html`
    <label class="chk"
      ><input
        type="checkbox"
        .checked=${ctl.mapOn}
        @change=${(e) => {
          ctl.showMap(e.target.checked);
          card.requestUpdate();
        }}
      />
      ${t('vac_map_show')}</label
    >
    ${
      !ctl.mapOn
        ? nothing
        : html`<div class="grid">
              <span>${t('vac_map_entity')}</span
              >${card._entityInput(m.entity || mapEntity || '', (id) => saveMap({ entity: id }), ['image', 'camera'])}
            </div>
            ${
              mapWhy
                ? html`<div class="hint"><span class="err">${t(mapWhy)}</span></div>`
                : html`${card._range(
                      t('vac_rot'),
                      v.rot || 0,
                      -180,
                      180,
                      0.5,
                      (x) => save({ rot: x }),
                      (x) => `${Number(x).toFixed(1)}°`,
                      true,
                    )}
                    ${
                      calibrated
                        ? nothing
                        : html`${card._range(
                              t('vac_map_res'),
                              m.res * 1000,
                              2,
                              60,
                              0.1,
                              (x) => saveMap({ res: x / 1000 }),
                              (x) => `${Number(x).toFixed(1)} mm`,
                              true,
                            )}
                            <div class="row">
                              <button class=${mode === 'map-pin' ? 'on' : ''} @click=${() => (mode === 'map-pin' ? vt.cancel() : pin())}>
                                ${t('vac_map_pin')}
                              </button>
                            </div>
                            <div class="row">
                              <span>${t('vac_map_nudge')}</span>
                              ${arrow('←', -0.05, 0)}${arrow('↑', 0, -0.05)}${arrow('↓', 0, 0.05)}${arrow('→', 0.05, 0)}
                            </div>`
                    }
                    ${card._range(
                      t('vac_map_opacity'),
                      m.opacity,
                      0.1,
                      1,
                      0.05,
                      (x) => saveMap({ opacity: x }),
                      (x) => `${Math.round(x * 100)} %`,
                      true,
                    )}
                    <div class="hint">
                      ${t(mode === 'map-pin' ? 'vac_map_pin_click' : calibrated ? 'vac_map_hint_calib' : 'vac_map_hint')}
                    </div>`
            }`
    }
  `;
  // every vacuum of Home Assistant can be set up; the one chosen is the one of the toolbar too
  const robots = Object.keys(card._hass.states).filter((e) => e.startsWith('vacuum.'));
  const shown = card._vacuumIds;
  const choose = (id) => {
    vt.cancel();
    ctl.showMap(false);
    card._vacCur = id;
    if (!shown.includes(id)) card._vacCfg(id, true).hidden = false; // set up here: shown from now on
    card._edited(true);
  };
  return html`
    <div class="grid">
      <span>${t('vac_robot')}</span>
      <select @change=${(e) => choose(e.target.value)}>
        ${robots.map(
          (id) =>
            html`<option value=${id} ?selected=${id === card._vacuum}>
              ${card._hass.states[id].attributes.friendly_name || id}${shown.includes(id) ? '' : ` (${t('vac_robot_hidden')})`}
            </option>`,
        )}
      </select>
    </div>
    <label class="chk"
      ><input
        type="checkbox"
        .checked=${!v.hidden}
        ?disabled=${!v.hidden && shown.length <= 1}
        @change=${(e) => {
          card._vacCfg(card._vacuum, true).hidden = !e.target.checked;
          card._edited(true);
        }}
      />
      ${t('vac_robot_show')}</label
    >
    <div class="hint">${(st && st.attributes.friendly_name) || card._vacuum} · ${card._stateText(st)}</div>
    <div class="row">
      <button class=${mode === 'dock' ? 'on' : ''} @click=${() => (mode === 'dock' ? vt.cancel() : vt.placeDock())}>
        ${t('vac_place_dock')}
      </button>
      <span class="hint">${where()}</span>
    </div>
    ${mode === 'dock' ? html`<div class="hint">${t('vac_dock_hint')}</div>` : nothing}
    ${
      dock
        ? html`<div class="row">
              <span>${t('vac_dock_dir')}</span
              >${num(dock.dir ?? 90, (x) => save({ dock: { ...dock, dir: ((x % 360) + 360) % 360 } }, true), 5)}
              <button title="-90°" @click=${() => turn(-90)}>⟲</button>
              <button title="+90°" @click=${() => turn(90)}>⟳</button>
              <button class=${mode === 'dock-aim' ? 'on' : ''} @click=${() => (mode === 'dock-aim' ? vt.cancel() : vt.aimDock())}>
                ${t('vac_dock_aim')}
              </button>
            </div>
            <div class="hint">${t(mode === 'dock-aim' ? 'vac_dock_aim_hint' : 'vac_dock_dir_hint')}</div>`
        : nothing
    }
    <div class="grid">
      <span>${t('vac_source')}</span>
      <select @change=${(e) => save({ source: e.target.value })}>
        ${['auto', 'roborock', 'entity', 'none'].map((k) => html`<option value=${k} ?selected=${(v.source || 'auto') === k}>${t(`vac_src_${k}`)}</option>`)}
      </select>
      ${
        v.source === 'entity' || (src === 'entity' && v.pos_entity)
          ? html`<span>${t('vac_pos_entity')}</span
              >${card._entityInput(v.pos_entity, (id) => save({ pos_entity: id }), ['camera', 'image', 'sensor', 'vacuum'])}`
          : nothing
      }
    </div>
    <div class="hint">
      ${t('vac_using')} : ${t(`vac_src_${src}`)}${src === 'entity' ? ` (${ctl.posEntity() || '?'})` : ''}
      ${ctl.raw ? html`<br />${t('vac_raw')} : ${Math.round(ctl.raw.x)}, ${Math.round(ctl.raw.y)}` : nothing}
      ${ctl.msg ? html`<br /><span class="err">${ctl.msg}</span>` : nothing}
    </div>
    ${
      src === 'none'
        ? html`<div class="hint">${t('vac_sim_hint')}</div>`
        : html`<div class="row">
              <button @click=${capture}>${t('vac_capture')}</button>
              <span class="hint">${v.origin ? `${Math.round(v.origin[0])}, ${Math.round(v.origin[1])}` : '—'}</span>
            </div>
            <div class="grid">
              <span>${t('vac_rot')}</span>${num(v.rot || 0, (x) => save({ rot: x }), 1, -180, 180)} <span>${t('vac_scale')}</span>${num(
                v.scale,
                (x) => save({ scale: x }),
                0.0001,
              )}
            </div>
            <label class="chk"
              ><input type="checkbox" .checked=${v.flip !== false} @change=${(e) => save({ flip: e.target.checked })} />
              ${t('vac_flip')}</label
            >
            <button class=${mode === 'calib' ? 'on' : ''} @click=${() => (mode === 'calib' ? vt.cancel() : calib())}>
              ${t('vac_calib')}
            </button>
            <div class="hint">${t(mode === 'calib' ? 'vac_calib_click' : 'vac_calib_hint')}</div>
            ${mapBlock()}`
    }
    <div class="grid">
      <span>${t('vac_color')}</span>
      <span class="row">
        <input type="color" .value=${v.color} @change=${(e) => save({ color: e.target.value })} />
        <button @click=${() => save({ color: '#f2f2f2' })}>${t('white')}</button>
        <button @click=${() => save({ color: '#1d1f23' })}>${t('black')}</button>
      </span>
      <span>${t('vac_room_color')}</span
      ><input type="color" .value=${v.room_color} @change=${(e) => save({ room_color: e.target.value })} />
      <span>${t('vac_size')}</span>${num(v.size, (x) => save({ size: Math.min(Math.max(x, 0.5), 4) }, true), 0.1, 0.5, 4)}
    </div>
    <label class="chk"
      ><input type="checkbox" .checked=${v.trail !== false} @change=${(e) => save({ trail: e.target.checked })} /> ${t('vac_trail')}</label
    >
    <div class="grid">
      <span>${t('vac_pick_view')}</span>
      <select @change=${(e) => save({ view: e.target.value })}>
        <option value="" ?selected=${!v.view}>${t('vac_pick_view_none')}</option>
        ${eng.views.map((w, i) => html`<option value=${w.id} ?selected=${w.id === v.view}>${card._views[i]}</option>`)}
      </select>
    </div>
    <div class="hint">${t('vac_pick_view_hint')}</div>
    <div class="row">
      <button class=${ctl.demo ? 'on' : ''} @click=${() => (ctl.demo ? ctl.stopDemo() : ctl.startDemo(false))}>${t('vac_demo')}</button>
      <button ?disabled=${!!ctl.demo} @click=${() => ctl.startDemo(true)}>${t('vac_demo_err')}</button>
    </div>
  `;
}

// ---------------------------------------------------------------------------- watering

export function renderIrrigation(card) {
  const t = card._t;
  const ed = card._editors;
  const it = card._irrTools;
  const hass = card._hass;
  const irr = it.irr;
  const eng = card._engine;
  const drawing = it.draw && tool(ed, 'drip') ? it.draw : null;
  const mode = it.mode && (tool(ed, 'head-place') || tool(ed, 'head-aim')) ? it.mode : null;
  const open = (id) => {
    it.sel = it.sel === id ? null : id;
    card.requestUpdate();
  };
  const stateOf = (o) =>
    it.testing(o.id) ? t('irr_preview_on') : o.entity && hass.states[o.entity] ? (isOn(hass.states[o.entity]) ? 'ON' : 'off') : '—';
  const length = (ln) => {
    if (!ln.pts || ln.pts.length < 2 || !eng.world) return 0;
    const toPlan = ed.toPlan(ln);
    const p = smoothPath(
      ln.pts.map(([x, z]) => toPlan(x, z)),
      0.3,
    );
    return p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  };
  const previewBtn = (o) =>
    html`<button class=${it.demo && !it.demo.all && it.testing(o.id) ? 'on' : ''} @click=${() => card._irrDemo([o.id])}>
      ${t('irr_test')}
    </button>`;
  const line = (ln, i) => {
    const on = it.sel === ln.id;
    const isDraw = drawing && drawing.id === ln.id;
    return html`<div class=${`ent ${on ? 'open' : ''}`}>
      <div class="ent-head" @click=${() => open(ln.id)}>
        <i class="sw" style=${`background:${LINE_COLORS[ln.color] || 'transparent'};border:1px solid #888`}></i>
        <span class="grow">${ln.name || `${t('irr_line')} ${i + 1}`}</span>
        <span class="hint">${length(ln).toFixed(1)} m · ${stateOf(ln)}</span>
        <span>${on ? '▾' : '▸'}</span>
      </div>
      ${
        on
          ? card._asWindow(
              ln.name || `${t('irr_line')} ${i + 1}`,
              html`<div class="grid">
                  <span>${t('name')}</span
                  ><input type="text" .value=${ln.name || ''} @change=${(e) => it.editLine(ln.id, { name: e.target.value })} />
                  <span>${t('irr_color')}</span>
                  <select @change=${(e) => it.editLine(ln.id, { color: e.target.value })}>
                    ${['black', 'brown', 'green', 'none'].map((k) => html`<option value=${k} ?selected=${(ln.color || 'black') === k}>${t(`irr_color_${k}`)}</option>`)}
                  </select>
                  <span>${t('irr_flow')}</span>${num(ln.flow || 2, (v) => it.editLine(ln.id, { flow: Math.max(v, 0.1) }), 0.1, 0.1)}
                  <span>${t('irr_spacing')}</span
                  >${num(ln.spacing || 0.3, (v) => it.editLine(ln.id, { spacing: Math.max(v, 0.1) }), 0.05, 0.1)}
                </div>
                <label>${t('irr_switch')}</label>
                ${card._entityInput(ln.entity, (id) => it.editLine(ln.id, { entity: id }), ['switch', 'valve', 'input_boolean'])}
                ${
                  isDraw
                    ? html`<div class="hint">${t('irr_draw_hint')}</div>
                        <div class="row">
                          <button class="on" ?disabled=${drawing.pts.length < 2} @click=${() => it.finishLine()}>
                            ${t('finish')} (${drawing.pts.length})
                          </button>
                          <button ?disabled=${!drawing.pts.length} @click=${() => it.undoPoint()}>${t('undo_point')}</button>
                          <button @click=${() => it.cancel()}>${t('cancel_pick')}</button>
                        </div>`
                    : html`<div class="row">
                        <button @click=${() => it.drawLine(ln.id)}>${t('irr_redraw')}</button>
                        ${ln.pts.length > 1 ? html`<button @click=${() => it.drawLine(ln.id, true)}>${t('irr_extend')}</button>` : nothing}
                        ${previewBtn(ln)}
                        <button @click=${() => it.removeLine(ln.id)}>${t('delete')}</button>
                      </div>`
                }`,
              () => open(ln.id),
            )
          : nothing
      }
    </div>`;
  };
  // one head at a time: a circuit of ten would otherwise be a wall of settings, and the one unfolded is the one
  // ringed in red in the view
  const head = (c, h, k) => {
    const m = sprinklerModel(h.model);
    const on = it.selHead === h.id;
    const set = (patch) => it.editHead(c.id, h.id, patch);
    const is = (kind) => mode && mode.kind === kind && mode.hid === h.id;
    return html`<div class=${`ent ${on ? 'open pick' : ''}`}>
      <div
        class="ent-head"
        @click=${() => {
          it.selectHead(c.id, h.id);
          card.requestUpdate();
        }}
      >
        <ha-icon icon="mdi:sprinkler"></ha-icon>
        <span class="grow">${t('irr_head')} ${k + 1}</span>
        <span class="hint">${h.at ? m.name : t('entity_unplaced')}</span>
        <span>${on ? '▾' : '▸'}</span>
      </div>
      ${
        !on
          ? nothing
          : html`<div class="grid">
                <span>${t('irr_model')}</span>
                <select @change=${(e) => set({ model: e.target.value })}>
                  ${SPRINKLERS.map((s) => html`<option value=${s.id} ?selected=${s.id === m.id}>${s.brand ? `${s.brand} ` : ''}${s.name}</option>`)}
                </select>
                ${
                  irr.circuits.length < 2
                    ? nothing
                    : html`<span>${t('irr_circuit')}</span>
                        <select
                          @change=${(e) => {
                            it.moveHead(c.id, h.id, e.target.value);
                            card.requestUpdate();
                          }}
                        >
                          ${irr.circuits.map(
                            (o, j) =>
                              html`<option value=${o.id} ?selected=${o.id === c.id}>${o.name || `${t('irr_circuit')} ${j + 1}`}</option>`,
                          )}
                        </select>`
                }
                <span>${t('irr_rmin')}</span>${num(h.rMin, (v) => set({ rMin: v }), 0.1, 0)}
                <span>${t('irr_rmax')} (${m.rRange[0]}–${m.rRange[1]} m)</span>${num(h.rMax, (v) => set({ rMax: v }), 0.1, 0.5)}
                <span>${t('irr_dir')}</span>${num(h.dir, (v) => set({ dir: ((v % 360) + 360) % 360 }), 5)}
                <span>${t('irr_arc')} (${m.arc[0]}–${m.arc[1]}°)</span
                >${num(h.arc, (v) => set({ arc: Math.min(Math.max(v, 1), 360) }), 5, 1, 360)}
              </div>
              <div class="row">
                <button class=${is('place') ? 'on' : ''} @click=${() => (is('place') ? it.cancel() : it.placeHead(c.id, h.id))}>
                  ${t('irr_place')}
                </button>
                <button
                  class=${is('aim') ? 'on' : ''}
                  ?disabled=${!h.at}
                  @click=${() => (is('aim') ? it.cancel() : it.aimHead(c.id, h.id))}
                >
                  ${t('irr_aim')}
                </button>
                <button @click=${() => it.removeHead(c.id, h.id)}>${t('delete')}</button>
              </div>
              ${is('place') ? html`<div class="hint">${t('irr_place_hint')}</div>` : is('aim') ? html`<div class="hint">${t('irr_aim_hint')}</div>` : nothing}`
      }
    </div>`;
  };
  // opening a circuit rings its heads in the view; closing it takes the overlay away
  const openCircuit = (c) => {
    const was = it.sel === c.id;
    it.sel = was ? null : c.id;
    it.selHead = null;
    if (was) it.cancel();
    else it.showHeads(c.id);
    card.requestUpdate();
  };
  const circuit = (c, i) => {
    const on = it.sel === c.id;
    return html`<div class=${`ent ${on ? 'open' : ''}`}>
      <div class="ent-head" @click=${() => openCircuit(c)}>
        <ha-icon icon="mdi:sprinkler-variant"></ha-icon>
        <span class="grow">${c.name || `${t('irr_circuit')} ${i + 1}`}</span>
        <span class="hint">${c.heads.length} ${t('irr_heads')} · ${stateOf(c)}</span>
        <span>${on ? '▾' : '▸'}</span>
      </div>
      ${
        on
          ? card._asWindow(
              c.name || `${t('irr_circuit')} ${i + 1}`,
              html`<div class="grid">
                  <span>${t('name')}</span
                  ><input type="text" .value=${c.name || ''} @change=${(e) => it.editCircuit(c.id, { name: e.target.value })} />
                </div>
                <label>${t('irr_switch')}</label>
                ${card._entityInput(c.entity, (id) => it.editCircuit(c.id, { entity: id }), ['switch', 'valve', 'input_boolean'])}
                ${c.heads.map((h, k) => head(c, h, k))}
                <div class="row">
                  <button @click=${() => it.addHead(c.id)}>＋ ${t('irr_head')}</button>
                  ${previewBtn(c)}
                  <button @click=${() => it.removeCircuit(c.id)}>${t('irr_del_circuit')}</button>
                </div>`,
              () => openCircuit(c),
            )
          : nothing
      }
    </div>`;
  };
  return html`
    <div class="grid">
      <span>${t('irr_soil')}</span>
      <select @change=${(e) => it.setSoil(e.target.value)}>
        ${Object.keys(SOILS).map((k) => html`<option value=${k} ?selected=${(irr.soil || 'loam') === k}>${t(`soil_${k}`)}</option>`)}
      </select>
    </div>
    <div class="row">
      <button
        class=${it.demo && it.demo.all ? 'on' : ''}
        ?disabled=${!irr.lines.length && !irr.circuits.length}
        @click=${() => card._irrDemo()}
      >
        ${t('irr_demo')}
      </button>
    </div>
    <div class="hint">${t('irr_demo_hint')}</div>
    <b>${t('irr_drip')}</b>
    <div class="hint">${t('irr_drip_hint')}</div>
    ${irr.lines.map(line)}
    <button @click=${() => it.addLine()}>＋ ${t('irr_line')}</button>
    <b>${t('irr_sprinklers')}</b>
    <div class="hint">${t('irr_sprinklers_hint')}</div>
    ${irr.circuits.map(circuit)}
    <button @click=${() => it.addCircuit()}>＋ ${t('irr_circuit')}</button>
  `;
}

// ---------------------------------------------------------------------------- RGB LED strips

export function renderLeds(card) {
  const t = card._t;
  const ed = card._editors;
  const lt = card._ledTools;
  const drawing = lt.draw && tool(ed, 'led-draw') ? lt.draw : null;
  return html`
    <div class="hint">${t('leds_hint')}</div>
    <div class="row">
      <button class=${drawing && drawing.i === null ? 'on' : ''} ?disabled=${!!drawing} @click=${() => lt.startDraw()}>
        ${t('led_draw')}
      </button>
      <label class="chk"
        ><input type="checkbox" .checked=${lt.snap} @change=${(e) => lt.setSnap(e.target.checked)} />${t('led_snap')}</label
      >
    </div>
    ${
      drawing
        ? html`<div class="hint">${t('led_draw_hint')}</div>
            <div class="row">
              <button class="on" ?disabled=${drawing.pts.length < 2} @click=${() => lt.finishDraw()}>
                ${t('finish')} (${drawing.pts.length})
              </button>
              <button ?disabled=${!drawing.pts.length} @click=${() => lt.undoPoint()}>${t('undo_point')}</button>
              <button @click=${() => lt.cancel()}>${t('cancel')}</button>
            </div>`
        : nothing
    }
    ${lt.leds.map((raw, i) => {
      const l = normalizeLed(raw);
      const on = lt.sel === i;
      return html`<div class=${`ent ${on ? 'open' : ''}`}>
        <div @click=${() => lt.select(i)}>
          <i class="sw" style=${`background:${l.c}`}></i>
          <b>${l.name || `${t(`led_kind_${l.kind}`)} ${i + 1}`}</b>
          <span class="hint">
            ${t(`led_kind_${l.kind}`)} · ${Math.round(lt.length(i) * 10) / 10} m · ${l.entity || t('led_no_entity')}
          </span>
        </div>
        ${
          on
            ? html`<div class="row">
                  <span>${t('name')}</span
                  ><input type="text" .value=${l.name || ''} @change=${(e) => lt.edit(i, { name: e.target.value.trim() })} />
                </div>
                <div class="row">
                  <span>${t('led_entity')}</span>${card._entityInput(l.entity, (v) => lt.edit(i, { entity: v }), ['light', 'switch'], '')}
                </div>
                <div class="row">
                  ${LED_KINDS.map(
                    (k) =>
                      html`<button class=${l.kind === k ? 'on' : ''} @click=${() => lt.edit(i, { kind: k })}>
                        ${t(`led_kind_${k}`)}
                      </button>`,
                  )}
                </div>
                <div class="row">
                  <span>${t('led_y')}</span>${num(l.y, (v) => lt.edit(i, { y: v }), 0.05, 0, 20)}
                  <span>${t(l.kind === 'spots' ? 'led_size' : 'led_w')}</span
                  >${num(l.w, (v) => lt.edit(i, { w: v }), 0.01, LED_W[0], LED_W[1])}
                </div>
                ${
                  l.kind === 'spots'
                    ? html`<div class="row">
                          <span>${t('led_model')}</span>
                          <select @change=${(e) => lt.setModel(i, e.target.value)}>
                            ${FIXTURES.map(
                              (f) =>
                                html`<option value=${f.id} ?selected=${f.id === l.model}>
                                  ${f.brand ? `${f.brand} ` : ''}${t(`led_fixture_${f.id}`) === `led_fixture_${f.id}` ? f.name : t(`led_fixture_${f.id}`)}
                                </option>`,
                            )}
                          </select>
                        </div>
                        <div class="row">
                          <span>${t('led_every')}</span>${num(l.every, (v) => lt.edit(i, { every: v }), 0.1, LED_EVERY[0], LED_EVERY[1])}
                          <span>${t('led_h')}</span>${num(l.h, (v) => lt.edit(i, { h: v }), 0.05, LED_H[0], LED_H[1])}
                        </div>
                        <div class="row">
                          <span>${t('led_angle')}</span>${num(l.angle, (v) => lt.edit(i, { angle: v }), 5, LED_ANGLE[0], LED_ANGLE[1])}
                          <label class="chk"
                            ><input type="checkbox" .checked=${l.cone} @change=${(e) => lt.edit(i, { cone: e.target.checked })} />${t(
                              'led_cone',
                            )}</label
                          >
                        </div>
                        <div class="row">
                          <span>${t('led_beam')}</span>
                          ${LED_BEAMS.map(
                            (b) =>
                              html`<button class=${l.beam === b ? 'on' : ''} @click=${() => lt.edit(i, { beam: b })}>
                                ${t(`led_beam_${b}`)}
                              </button>`,
                          )}
                        </div>`
                    : nothing
                }
                <div class="row">
                  <span>${t('led_glow')}</span>${num(l.glow, (v) => lt.edit(i, { glow: v }), 0.5, LED_GLOW[0], LED_GLOW[1])}
                </div>
                ${colorRow(t, l.c, LED_DEFAULT.c, (c) => lt.edit(i, { c }))}
                <div class="row">
                  <button class=${lt.testing(i) ? 'on' : ''} @click=${() => card._ledTest(i)}>${t('led_test')}</button>
                  <button @click=${() => lt.startDraw(i, false)}>${t('led_redraw')}</button>
                  <button @click=${() => lt.startDraw(i, true)}>${t('led_extend')}</button>
                  <button @click=${() => lt.startMove(i)}>${t('move')}</button>
                </div>
                <div class="row">
                  <button @click=${() => lt.toggleHidden(i)}>${t(l.hidden ? 'show' : 'hide')}</button>
                  <button @click=${() => lt.remove(i)}>${t('delete')}</button>
                </div>`
            : nothing
        }
      </div>`;
    })}
  `;
}
