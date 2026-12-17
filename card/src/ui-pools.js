// Editor of the pools, spas and ponds drawn from the top: outline (rectangle from two corners, or free), kind, colour,
// depth, the entity of the cleaning robot, the lamps of the water, the waterfalls pouring into it, the aerators
// bubbling in it, the roller cover and, for a pond, its islands.
// The ground is dug when the world is rebuilt (an island keeps its ground, a little above the water).
import { html, nothing } from 'lit';
import {
  POOL_KINDS,
  ROBOT_DOMAINS,
  LAMP_DOMAINS,
  COVER_DOMAINS,
  detectDevices,
  detectEntitiesOf,
  detectedCover,
  newPool,
  newLamp,
  newCover,
  newSheet,
  SHEET_KINDS,
  SHEET_COLORS,
  newFall,
  FALL_COLOR,
  FALL_H,
  FALL_L,
  AERATOR_DOMAINS,
  AERATOR_SIZE,
  POOL_ROOM,
  newAerator,
  inPolygon,
  islandsOf,
  rectFromCorners,
  poolValid,
  sideFrame,
  nearestSide,
  rectSize,
  resizeRect,
  MIN_SIDE,
  MAX_UP,
  standsUp,
  shellOf,
} from './pools.js';
import { WHOLE, movedPts } from './move.js';
import { CUSTOM_PATTERNS, MAX_GROUP, fishThumb, groupVariety } from './fish.js';
import { localName } from './catalog-lib.js';

/** Icon of each kind of basin, in the list of the panel. */
const POOL_ICONS = { pool: 'mdi:pool', pond: 'mdi:fishbowl-outline', spa: 'mdi:hot-tub' };

const uid = () => `pool${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
const lampId = () => `lamp${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
const fallId = () => `fall${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
const aeratorId = () => `air${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** The aerators of a basin that were given a place (the others wait for a click on the water). */
const placedAerators = (pool) => (pool.aerators || []).filter((a) => a && Array.isArray(a.at));

/** Is a point of the plan in the water of a basin: inside its outline, on none of its islands? */
function inWaterOf(card, pool, x, z) {
  const ed = card._editors;
  const plan = (o) => {
    const toPlan = ed.toPlan(o);
    return o.pts.map(([px, pz]) => toPlan(px, pz));
  };
  return inPolygon(plan(pool), x, z) && !islandsOf(pool).some((isl) => inPolygon(plan({ ...isl, frame: isl.frame || pool.frame }), x, z));
}

/**
 * An aerator is put where the water of its basin is clicked, as a placed entity is: the next click there, and the
 * tool is left. A click anywhere else is not taken.
 */
function placeAerator(card, pool, aerator) {
  const ed = card._editors;
  ed.setClickTool({
    key: 'pool-aerator',
    aerator: aerator.id,
    click: (hit) => {
      if (!hit || hit.room !== `${POOL_ROOM}${pool.id}`) return;
      aerator.at = ed.fromPlan(pool)(hit.point.x, hit.point.z);
      ed.setClickTool(null);
      card._edited(true);
      ed.commit();
      card._pushPools();
      card.requestUpdate();
    },
  });
  card.requestUpdate();
}

/** The aerator waiting for its place in the view, if any (its id). */
const placingAerator = (card) => {
  const tool = card._editors && card._editors.clickTool;
  return tool && tool.key === 'pool-aerator' ? tool.aerator : null;
};

/**
 * Draw state of the card: { id, shape, pts (store frame), hover (plan point), island } while drawing an outline.
 * Without `island`: the outline of the pool. With `island` = 'rect' | 'free': a new island of the pond.
 */
function drawTool(card, pool, island = null) {
  const ed = card._editors;
  const D = (card._poolDraw = { id: pool.id, shape: island || pool.shape, pts: [], hover: null, island: !!island });
  const finish = () => {
    if (island) {
      const it = { shape: island, pts: D.pts, frame: ed.frame };
      if (poolValid(it)) (pool.islands = pool.islands || []).push(it);
    } else {
      pool.pts = D.pts;
      pool.frame = ed.frame;
    }
    card._poolDraw = null;
    ed.setClickTool(null);
    ed.commit();
    card.requestUpdate();
  };
  ed.setClickTool({
    key: 'pool-draw',
    hover: (hit) => {
      D.hover = hit && hit.point ? [hit.point.x, hit.point.z] : null;
      ed.drawDraft();
    },
    leave: () => {
      if (card._poolDraw === D) card._poolDraw = null;
    },
    undo: () => {
      // the last point of the outline being drawn is taken back
      if (!D.pts.length) return false;
      D.pts.pop();
      ed.drawDraft();
      card.requestUpdate();
      return true;
    },
    draft: (d) => {
      const toPlan = ed.toPlan({ frame: ed.frame });
      const P = D.pts.map(([x, z]) => toPlan(x, z));
      if (D.shape === 'rect' && P.length === 1 && D.hover) {
        const r = rectFromCorners(P[0], D.hover);
        d.ribbon([...r, r[0]], '#29d3e8', 0.12);
      } else if (P.length) d.ribbon(D.hover ? [...P, D.hover] : P, '#29d3e8', 0.12);
      for (const [x, z] of P) d.dot(x, z, '#ffffff');
    },
    click: (hit) => {
      if (D.shape === 'rect' && D.pts.length === 1) {
        // the rectangle is the one of the preview, square with the plan: its corners are stored one by one (the
        // stored frame, the one of the terrain grid, is turned against the plan)
        const first = ed.toPlan({ frame: ed.frame })(...D.pts[0]);
        D.pts = rectFromCorners(first, [hit.point.x, hit.point.z]).map(([x, z]) => ed.toStore(x, z));
        return finish();
      }
      D.pts.push(ed.toStore(hit.point.x, hit.point.z));
      ed.drawDraft();
      card.requestUpdate();
    },
  });
  D.finish = finish;
  card.requestUpdate();
}

/**
 * Move the outline of a basin (or of one of its islands): each point has a handle, and one more in the middle
 * takes the whole thing — the islands of a pond then follow it. Dragged in the view, or tapped and dropped.
 */
function moveTool(card, pool, island = null) {
  card._editors.setMoveTool(moveSpec(card, pool, island));
  card.requestUpdate();
}

/**
 * The points of the basin unfolded in the panel, dragged right away in the view (editors.js, setHandles); null
 * when none is, or while one is being drawn.
 */
export function poolHandles(card) {
  const pool = (card._data.edits.pools || []).find((p) => p.id === card._poolSel);
  if (!pool || card._poolDraw || !poolValid(pool)) return null;
  const ed = card._editors;
  const base = moveSpec(card, pool);
  // its aerators are dragged like its corners: their handles come after the points of the outline, which the
  // points tool goes on working on alone (`outline`)
  const air = () => {
    const toPlan = ed.toPlan(pool);
    return placedAerators(pool).map((a) => toPlan(a.at[0], a.at[1]));
  };
  return {
    ...base,
    key: `pool-pts:${pool.id}`,
    outline: base.points,
    points: () => [...base.points(), ...air()],
    move: (h, x, z, from) => {
      const corners = pool.pts.length;
      if (h.i < corners) return base.move(h, x, z, from);
      // an aerator stays in the water: it stops at the bank, and at the shore of an island
      const aerator = placedAerators(pool)[h.i - corners];
      if (aerator && inWaterOf(card, pool, x, z)) aerator.at = ed.fromPlan(pool)(x, z);
    },
  };
}

/** The outline of a basin (or of one of its islands) as handles: what the move tool works on. */
function moveSpec(card, pool, island = null) {
  const ed = card._editors;
  const target = island || pool;
  const pts = () => {
    const toPlan = ed.toPlan(target);
    return target.pts.map(([x, z]) => toPlan(x, z));
  };
  const shift = (o, dx, dz) => {
    const toPlan = ed.toPlan(o);
    const store = ed.fromPlan(o);
    o.pts = o.pts.map(([x, z]) => {
      const [a, b] = toPlan(x, z);
      return store(a + dx, b + dz);
    });
  };
  return {
    key: `pool:${pool.id}${island ? `:${(pool.islands || []).indexOf(island)}` : ''}`,
    closed: true,
    points: pts,
    move: (h, x, z, from) => {
      const store = ed.fromPlan(target);
      // (where its aerators are now, before the outline moves)
      const toPlan = ed.toPlan(pool);
      const air = h.i === WHOLE && !island ? placedAerators(pool).map((a) => [a, toPlan(a.at[0], a.at[1])]) : [];
      target.pts = movedPts(pts(), h, x, z, from).map(([a, b]) => store(a, b));
      // the whole basin moves with its islands, which are drawn in its water, and with the aerators lying in it
      if (h.i === WHOLE && !island) for (const isl of pool.islands || []) shift(isl, x - from[0], z - from[1]);
      for (const [a, [px, pz]] of air) a.at = store(px + x - from[0], pz + z - from[1]);
    },
    // a point more on a side, or one less (editors.js, setPointsTool): the outline is then a free shape
    insert: (i, x, z) => {
      target.pts.splice(i + 1, 0, ed.fromPlan(target)(x, z));
      target.shape = 'free';
    },
    remove: (i) => {
      target.pts.splice(i, 1);
      target.shape = 'free';
    },
    commit: () => {
      card._edited(true);
      ed.commit();
      card._pushPools();
      card.requestUpdate();
    },
  };
}

/** Outline of the selected pool on the ground (editor overlay). */
function outlineTool(card, pool) {
  const ed = card._editors;
  if (!pool || card._poolDraw || !poolValid(pool)) return;
  if (ed.clickTool && ed.clickTool.key !== 'pool-sel') return;
  if (ed.clickTool && ed.clickTool.pool === pool) return;
  const picking = () => (card._poolSide && card._poolSide.pool === pool.id ? card._poolSide : null);
  ed.setClickTool({
    key: 'pool-sel',
    pool,
    click: (hit, ev) => {
      const S = picking();
      if (S && hit && hit.point) {
        const toPlan = ed.toPlan(pool);
        S.set(nearestSide(pool.pts.map(([x, z]) => toPlan(x, z)), hit.point.x, hit.point.z)); // prettier-ignore
        card._poolSide = null;
        ed.drawDraft();
        card.requestUpdate();
        return;
      }
      // while a pool is open its editor takes every click of the view: a lamp, a cover, an aerator or another
      // pool clicked there opens the matching part of the editor
      const part = card._engine ? card._engine.pickPoolPart(ev) : null;
      if (part)
        card._poolPick(part.pool, part.lamp ? `lamp:${part.lamp}` : part.cover ? 'cover' : part.aerator ? `aerator:${part.aerator}` : null);
    },
    draft: (d) => {
      const toPlan = ed.toPlan(pool);
      const P = pool.pts.map(([x, z]) => toPlan(x, z));
      const S = picking();
      if (!S) return d.ribbon([...P, P[0]], pool.color || '#29d3e8', 0.15);
      // choosing a side: each one drawn on its own, the one in use lit up, a dot in its middle
      for (let i = 0; i < P.length; i++) {
        const a = P[i];
        const b = P[(i + 1) % P.length];
        const on = i === (S.side || 0);
        d.ribbon([a, b], on ? '#ffe14d' : '#7b8a95', on ? 0.3 : 0.12);
        d.dot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, on ? '#ffe14d' : '#ffffff');
      }
    },
  });
}

export function renderPools(card) {
  const t = card._t;
  const ed = card._editors;
  if (!ed || !card._data) return nothing;
  const list = card._data.edits.pools;
  const sel = list.find((p) => p.id === card._poolSel) || null;
  if (sel) outlineTool(card, sel);
  const add = (kind) => {
    const p = newPool(kind, uid());
    list.push(p);
    card._poolSel = p.id;
    card._edited(true);
    drawTool(card, p);
  };
  return html`<div class="hint">${t('pools_hint')}</div>
    <div class="row">${Object.keys(POOL_KINDS).map((k) => html`<button @click=${() => add(k)}>＋ ${t(`pool_${k}`)}</button>`)}</div>
    ${list.map(
      (p) =>
        html`<button
          class=${`row-btn ${card._poolSel === p.id ? 'on' : ''}`}
          @click=${() => {
            card._poolSel = card._poolSel === p.id ? null : p.id;
            if (!card._poolSel && ed.clickTool && ['pool-sel', 'pool-aerator'].includes(ed.clickTool.key)) ed.setClickTool(null);
            card.requestUpdate();
          }}
        >
          <ha-icon .icon=${POOL_ICONS[p.kind] || POOL_ICONS.pool}></ha-icon>
          <span>${p.name || t(`pool_${p.kind}`)}</span>
          <span class="swatch" style=${`background:${p.color}`}></span>
          ${poolValid(p) ? nothing : html`<span class="badge">!</span>`}
        </button>`,
    )}
    ${
      sel
        ? card._asWindow(sel.name || t(`pool_${sel.kind}`), renderPoolEditor(card, sel), () => {
            card._poolSel = null;
            card._poolSide = null;
            card._poolPart = null;
            card._poolDemoStop();
            if (ed.clickTool && ['pool-sel', 'pool-draw', 'pool-aerator'].includes(ed.clickTool.key)) ed.setClickTool(null);
            card._poolDraw = null;
          })
        : nothing
    }`;
}

function renderPoolEditor(card, p) {
  const t = card._t;
  const ed = card._editors;
  const list = card._data.edits.pools;
  const commit = () => {
    card._edited(true);
    ed.commit();
    card._pushPools();
    card.requestUpdate();
  };
  const D = card._poolDraw && card._poolDraw.id === p.id ? card._poolDraw : null;
  return html`<label
      >${t('pool_name')}
      <input
        .value=${p.name || ''}
        @change=${(e) => {
          p.name = e.target.value.trim() || undefined;
          card._edited(true);
          card.requestUpdate();
        }}
    /></label>
    <label
      >${t('pool_kind')}
      <select
        @change=${(e) => {
          p.kind = e.target.value;
          commit();
        }}
      >
        ${Object.keys(POOL_KINDS).map((k) => html`<option value=${k} ?selected=${p.kind === k}>${t(`pool_${k}`)}</option>`)}
      </select></label
    >
    <div class="sub">${t('pool_outline')}</div>
    <div class="row">
      ${['rect', 'free'].map(
        (s) =>
          html`<button
            class=${(D && !D.island ? D.shape : p.shape || 'rect') === s ? 'on' : ''}
            @click=${() => {
              p.shape = s;
              drawTool(card, p);
            }}
          >
            ${t(`pool_shape_${s}`)}
          </button>`,
      )}
    </div>
    ${
      D
        ? html`<div class="hint">${t(D.shape === 'rect' ? 'pool_draw_rect' : 'pool_draw_free')} (${D.pts.length})</div>
            ${
              D.shape === 'free'
                ? html`<div class="row">
                    <button
                      ?disabled=${!D.pts.length}
                      @click=${() => {
                        D.pts.pop();
                        ed.drawDraft();
                        card.requestUpdate();
                      }}
                    >
                      ${t('pool_undo')}
                    </button>
                    <button ?disabled=${D.pts.length < 3} @click=${() => D.finish()}>${t('pool_finish')}</button>
                  </div>`
                : nothing
            }`
        : poolValid(p)
          ? nothing
          : html`<div class="hint">${t('pool_no_outline')}</div>`
    }
    ${poolValid(p) ? renderMove(card, `pool:${p.id}`, () => moveTool(card, p)) : nothing} ${renderSize(card, p, commit)}
    ${
      p.kind === 'pond'
        ? html`<div class="sub">${t('pool_islands')}</div>
            <div class="row">
              ${['rect', 'free'].map(
                (s) =>
                  html`<button
                    class=${D && D.island && D.shape === s ? 'on' : ''}
                    ?disabled=${!poolValid(p)}
                    @click=${() => drawTool(card, p, s)}
                  >
                    ＋ ${t('pool_island')} (${t(`pool_shape_${s}`)})
                  </button>`,
              )}
            </div>
            ${(p.islands || []).map(
              (isl, i) =>
                html`<div class="row">
                  <span class="grow">${t('pool_island')} ${i + 1}</span>
                  <button
                    class=${card._editors.moving(`pool:${p.id}:${i}`) ? 'on' : ''}
                    title=${t('move')}
                    @click=${() => (card._editors.moving(`pool:${p.id}:${i}`) ? card._editors.setMoveTool(null) : moveTool(card, p, isl))}
                  >
                    ✥
                  </button>
                  ${['add', 'del'].map(
                    (m) =>
                      html`<button
                        class=${card._editors.pointsMode(`pool:${p.id}:${i}`) === m ? 'on' : ''}
                        title=${t(`terrace_pt_${m}`)}
                        @click=${() => card._editors.setPointsTool(m, moveSpec(card, p, isl))}
                      >
                        ${m === 'add' ? '＋' : '−'}
                      </button>`,
                  )}
                  <button
                    title=${t('delete')}
                    @click=${() => {
                      p.islands.splice(i, 1);
                      commit();
                    }}
                  >
                    🗑
                  </button>
                </div>`,
            )}
            <div class="hint">${t('pool_islands_hint')}</div>`
        : nothing
    }
    ${p.kind === 'pond' ? renderFishGroups(card, p, commit) : nothing}
    <label
      >${t('pool_color')}
      <input
        type="color"
        .value=${p.color || POOL_KINDS[p.kind].color}
        @change=${(e) => {
          p.color = e.target.value;
          commit();
        }}
    /></label>
    <label
      >${t('pool_depth')}
      <input
        type="number"
        min="0.2"
        max="6"
        step="0.1"
        .value=${String(p.depth)}
        @change=${(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) p.depth = Math.max(0.2, Math.min(6, v));
          commit();
        }}
    /></label>
    <label
      >${t('pool_up')}
      <input
        type="number"
        min="0"
        max=${MAX_UP}
        step="0.05"
        .value=${String(standsUp(p))}
        @change=${(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) p.up = Math.min(Math.max(v, 0), MAX_UP);
          commit();
        }}
    /></label>
    <div class="hint">${t('pool_up_hint')}</div>
    ${
      standsUp(p) > 0
        ? html`<label
            >${t('pool_shell')}
            <input
              type="color"
              .value=${shellOf(p)}
              @change=${(e) => {
                p.shell = e.target.value;
                commit();
              }}
          /></label>`
        : nothing
    }
    <div class="sub">${t('pool_robot')}</div>
    ${card._entityInput(
      p.robot || '',
      (v) => {
        p.robot = v;
        commit();
      },
      ROBOT_DOMAINS,
      '',
    )}
    <div class="hint">${t('pool_robot_hint')}</div>
    ${renderLamps(card, p, commit)} ${renderFalls(card, p, commit)} ${renderAerators(card, p, commit)}
    ${p.kind === 'pond' ? nothing : renderDetect(card, p, commit)} ${p.kind === 'pond' ? nothing : renderCover(card, p, commit)}
    ${p.kind === 'pond' ? nothing : renderSheet(card, p, commit)}
    <button
      class="danger"
      @click=${() => {
        list.splice(list.indexOf(p), 1);
        card._poolSel = null;
        card._poolDraw = null;
        ed.setClickTool(null);
        commit();
      }}
    >
      ${t('delete')}
    </button>`;
}

/** Button that turns the move tool `key` on and off, with a word on how it is used. */
export function renderMove(card, key, start) {
  const t = card._t;
  const ed = card._editors;
  const on = ed.moving(key);
  return html`<div class="row">
      <button class=${on ? 'on' : ''} @click=${() => (on ? ed.setMoveTool(null) : start())}>✥ ${t('move')}</button>
    </div>
    ${on ? html`<div class="hint">${t('move_hint')}</div>` : nothing}`;
}

/**
 * Length and width of a basin drawn as a rectangle, to the centimetre: a spa is given its size this way once it is
 * drawn. The rectangle keeps its middle and its orientation, so the lamps and the cover stay on their side.
 */
function renderSize(card, p, commit) {
  const t = card._t;
  const ed = card._editors;
  if (!poolValid(p) || p.pts.length !== 4) return nothing;
  const toPlan = ed.toPlan(p);
  const P = p.pts.map(([x, z]) => toPlan(x, z));
  const sz = rectSize(P);
  if (!sz) return nothing;
  const set = (l, w) => {
    const store = ed.fromPlan(p);
    p.pts = resizeRect(P, l, w).map(([a, b]) => store(a, b));
    commit();
  };
  const field = (label, value, apply) =>
    html`<label class="bnum"
      >${label}<input
        type="number"
        min=${MIN_SIDE}
        step="0.05"
        .value=${value.toFixed(2)}
        @change=${(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) apply(v);
        }}
    /></label>`;
  return html`<div class="sub">${t('pool_size')}</div>
    <div class="row">${field(t('pool_len'), sz.l, (v) => set(v, sz.w))} ${field(t('pool_wid'), sz.w, (v) => set(sz.l, v))}</div>`;
}

/** Sides of the outline, to choose where a lamp or the cover sits: [{ i, label }] (nothing without an outline). */
function sideOptions(p, t) {
  const pts = poolValid(p) ? p.pts : [];
  return pts.map((_, i) => ({
    i,
    label: t('pool_side_n')
      .replace('{n}', String(i + 1))
      .replace('{len}', sideFrame(pts, i).len.toFixed(1)),
  }));
}

/**
 * A side of the outline, chosen in a list — the sides are numbered as they were drawn, with their length — or
 * pointed at in the view: 🎯 lights the sides on the ground, and the next click takes the nearest one.
 */
function sideSelect(card, pool, key, sides, value, onPick) {
  const t = card._t;
  const S = card._poolSide && card._poolSide.pool === pool.id && card._poolSide.key === key ? card._poolSide : null;
  if (S) {
    S.set = onPick; // the list is rebuilt at each render: the view answers to the latest one
    S.side = value || 0;
  }
  return html`<div class="row">
    <label class="grow"
      >${t('pool_side')}
      <select @change=${(e) => onPick(Number(e.target.value))}>
        ${sides.map((s) => html`<option value=${s.i} ?selected=${(value || 0) === s.i}>${s.label}</option>`)}
      </select></label
    >
    <button
      class=${S ? 'on' : ''}
      title=${t('pool_side_pick')}
      ?disabled=${!sides.length}
      @click=${() => {
        card._poolSide = S ? null : { pool: pool.id, key, set: onPick, side: value || 0 };
        if (card._editors) card._editors.drawDraft();
        card.requestUpdate();
      }}
    >
      🎯
    </button>
  </div>`;
}

/**
 * Lamps of the water: each one is a projector sunk in the wall of a side of the outline, linked to a `light` (its
 * colour is taken from the entity) or to anything that switches on (the colour chosen here is then used). The
 * colour of the lamps that are on tints the water and the basin.
 */
function renderLamps(card, p, commit) {
  const t = card._t;
  const sides = sideOptions(p, t);
  const list = (p.lights = p.lights || []);
  const maxDepth = Math.max(0.2, (p.depth || 1.5) - 0.15);
  return html`<div class="sub">${t('pool_lamps')}</div>
    ${list.map((l, i) => {
      const set = (patch) => {
        Object.assign(l, patch);
        commit();
      };
      const seen = card._poolPart === `lamp:${l.id}`;
      return html`<div class="bbox" style=${seen ? 'outline:2px solid var(--primary-color);outline-offset:2px' : ''}>
        <div class="row">
          <span class="grow">${t('pool_lamp')} ${i + 1}</span>
          <label class="bnum"
            >${t('pool_lamp_color')}<input type="color" .value=${l.color || '#49e0ff'} @change=${(e) => set({ color: e.target.value })}
          /></label>
          <button
            class=${card._poolTest && card._poolTest.id === p.id && card._poolTest.lamps.has(l.id) ? 'on' : ''}
            title=${t('pool_test')}
            @click=${() => card._poolDemo(p.id, 'lamp', l.id)}
          >
            💡
          </button>
          <button
            title=${t('delete')}
            @click=${() => {
              list.splice(i, 1);
              card._poolDemoStop();
              commit();
            }}
          >
            🗑
          </button>
        </div>
        ${card._entityInput(l.entity || '', (v) => set({ entity: v }), LAMP_DOMAINS, '')}
        ${sideSelect(card, p, `lamp:${l.id}`, sides, l.side, (v) => set({ side: v }))}
        ${card._range(
          t('pool_lamp_pos'),
          l.t ?? 0.5,
          0,
          1,
          0.02,
          (v) => set({ t: v }),
          (v) => `${Math.round(v * 100)} %`,
        )}
        ${card._range(
          t('pool_lamp_depth'),
          Math.min(l.depth ?? 0.6, maxDepth),
          0.1,
          maxDepth,
          0.05,
          (v) => set({ depth: v }),
          (v) => `${v.toFixed(2)} m`,
        )}
      </div>`;
    })}
    <button
      ?disabled=${!poolValid(p)}
      @click=${() => {
        list.push(newLamp(lampId()));
        commit();
      }}
    >
      ＋ ${t('pool_lamp')}
    </button>
    <div class="hint">${t('pool_lamps_hint')}</div>`;
}

/**
 * Waterfalls: each one pours into the water from a lip over one side of the outline. Its colour, how long the
 * sheet is along that side and how high it falls from are chosen here; a basin may have as many as it likes. A
 * waterfall left without an entity pours all the time, one linked to a pump pours while that pump runs.
 */
function renderFalls(card, p, commit) {
  const t = card._t;
  const sides = sideOptions(p, t);
  const list = (p.falls = p.falls || []);
  return html`<div class="sub">${t('pool_falls')}</div>
    ${list.map((f, i) => {
      const set = (patch) => {
        Object.assign(f, patch);
        commit();
      };
      const seen = card._poolPart === `fall:${f.id}`;
      return html`<div class="bbox" style=${seen ? 'outline:2px solid var(--primary-color);outline-offset:2px' : ''}>
        <div class="row">
          <span class="grow">${t('pool_fall')} ${i + 1}</span>
          <label class="bnum"
            >${t('pool_fall_color')}<input type="color" .value=${f.color || FALL_COLOR} @change=${(e) => set({ color: e.target.value })}
          /></label>
          <button
            title=${t('delete')}
            @click=${() => {
              list.splice(i, 1);
              commit();
            }}
          >
            🗑
          </button>
        </div>
        ${card._entityInput(f.entity || '', (v) => set({ entity: v }), ROBOT_DOMAINS, '')}
        ${sideSelect(card, p, `fall:${f.id}`, sides, f.side, (v) => set({ side: v }))}
        ${card._range(
          t('pool_fall_pos'),
          f.t ?? 0.5,
          0,
          1,
          0.02,
          (v) => set({ t: v }),
          (v) => `${Math.round(v * 100)} %`,
        )}
        ${card._range(
          t('pool_fall_len'),
          f.length ?? 0.6,
          FALL_L[0],
          FALL_L[1],
          0.05,
          (v) => set({ length: v }),
          (v) => `${v.toFixed(2)} m`,
        )}
        ${card._range(
          t('pool_fall_h'),
          f.height ?? 0.5,
          FALL_H[0],
          FALL_H[1],
          0.05,
          (v) => set({ height: v }),
          (v) => `${v.toFixed(2)} m`,
        )}
      </div>`;
    })}
    <button
      ?disabled=${!poolValid(p)}
      @click=${() => {
        list.push(newFall(fallId()));
        commit();
      }}
    >
      ＋ ${t('pool_fall')}
    </button>
    <div class="hint">${t('pool_falls_hint')}</div>`;
}

/**
 * Aerators: an air stone lying on the bottom, put where the water is clicked and then dragged in the view like a
 * corner of the basin. It bubbles while its entity is on — what switches its air pump, or anything that tells the
 * pump runs — and a click on its bubbles in the view switches it. Running under the ice, it keeps a hole open.
 */
function renderAerators(card, p, commit) {
  const t = card._t;
  const ed = card._editors;
  const list = (p.aerators = p.aerators || []);
  const placing = placingAerator(card);
  const wet = (a) => {
    if (!Array.isArray(a.at) || !poolValid(p)) return false;
    const [x, z] = ed.toPlan(p)(a.at[0], a.at[1]);
    return inWaterOf(card, p, x, z);
  };
  return html`<div class="sub">${t('pool_aerators')}</div>
    ${list.map((a, i) => {
      const set = (patch) => {
        Object.assign(a, patch);
        commit();
      };
      const seen = card._poolPart === `aerator:${a.id}`;
      const tried = !!card._poolTest && card._poolTest.id === p.id && card._poolTest.aerators.has(a.id);
      return html`<div class="bbox" style=${seen ? 'outline:2px solid var(--primary-color);outline-offset:2px' : ''}>
        <div class="row">
          <span class="grow">${t('pool_aerator')} ${i + 1}</span>
          ${wet(a) ? nothing : html`<span class="badge" title=${t('pool_aerator_out')}>!</span>`}
          <button
            class=${placing === a.id ? 'on' : ''}
            title=${t('pool_aerator_place')}
            @click=${() => (placing === a.id ? ed.setClickTool(null) : placeAerator(card, p, a))}
          >
            📍
          </button>
          <button class=${tried ? 'on' : ''} title=${t('pool_test')} @click=${() => card._poolDemo(p.id, 'aerator', a.id)}>▶</button>
          <button
            title=${t('delete')}
            @click=${() => {
              list.splice(i, 1);
              if (placing === a.id) ed.setClickTool(null);
              card._poolDemoStop();
              commit();
            }}
          >
            🗑
          </button>
        </div>
        ${placing === a.id ? html`<div class="hint">${t('pool_aerator_place_hint')}</div>` : nothing}
        ${card._entityInput(a.entity || '', (v) => set({ entity: v }), AERATOR_DOMAINS, '')}
        ${card._range(
          t('pool_aerator_size'),
          Math.min(Math.max(a.size ?? 0.6, AERATOR_SIZE[0]), AERATOR_SIZE[1]),
          AERATOR_SIZE[0],
          AERATOR_SIZE[1],
          0.05,
          (v) => set({ size: v }),
          (v) => `${v.toFixed(2)} m`,
        )}
      </div>`;
    })}
    <button
      ?disabled=${!poolValid(p)}
      @click=${() => {
        const a = newAerator(aeratorId());
        list.push(a);
        card._edited(true);
        placeAerator(card, p, a);
      }}
    >
      ＋ ${t('pool_aerator')}
    </button>
    <div class="hint">${t('pool_aerators_hint')}</div>`;
}

/**
 * The device of the Pool Cover Detection integration (`pool_cover`) that watches the basin, offered only when the
 * integration is installed: its camera says whether a cover is on the water and which one, and the roller cover and
 * the laid sheet with no entity of their own follow it (detectCovers in pools.js). What it sees now is shown under it.
 */
function renderDetect(card, p, commit) {
  const t = card._t;
  const devices = detectDevices(card._hass);
  if (!devices.length && !p.detect) return nothing;
  const gone = !!p.detect && !devices.some((d) => d.id === p.detect);
  const seen = p.detect && card._hass ? detectedCover(card._hass.states, detectEntitiesOf(card._hass, p.detect)) : null;
  const what = !seen
    ? t('pool_detect_unknown')
    : !seen.on
      ? t('pool_detect_open')
      : t(`pool_detect_${['bubble', 'winter', 'shutter'].includes(seen.type) ? seen.type : 'other'}`);
  return html`<div class="sub">${t('pool_detect')}</div>
    <select
      @change=${(e) => {
        p.detect = e.target.value || undefined;
        commit();
      }}
    >
      <option value="" ?selected=${!p.detect}>${t('pool_detect_none')}</option>
      ${devices.map((d) => html`<option value=${d.id} ?selected=${p.detect === d.id}>${d.name}</option>`)}
      ${gone ? html`<option value=${p.detect} selected>${t('pool_detect_gone')}</option>` : nothing}
    </select>
    ${p.detect ? html`<div class="hint">${t('pool_detect_now')} <b>${what}</b></div>` : nothing}
    <div class="hint">${t('pool_detect_hint')}</div>`;
}

/** A line under a cover with no entity of its own, on a basin linked to a pool_cover device: it follows the camera. */
const followsDetect = (card, p, c) => (p.detect && !c.entity ? html`<div class="hint">${card._t('pool_detect_follows')}</div>` : nothing);

/**
 * Roller cover: a sheet of slats that unrolls over the water from one side of the outline. A `cover` entity gives
 * its position, any other entity only says open or closed (`on` taken as closed, which *Swap* turns around). A
 * click on the sheet in the view opens or closes it.
 */
function renderCover(card, p, commit) {
  const t = card._t;
  const sides = sideOptions(p, t);
  const c = p.cover || null;
  const set = (patch) => {
    p.cover = { ...newCover(), ...c, ...patch };
    commit();
  };
  return html`<div class="sub" style=${card._poolPart === 'cover' ? 'outline:2px solid var(--primary-color)' : ''}>${t('pool_cover')}</div>
    ${
      c
        ? html`${card._entityInput(c.entity || '', (v) => set({ entity: v }), COVER_DOMAINS, '')} ${followsDetect(card, p, c)}
            ${sideSelect(card, p, 'cover', sides, c.side, (v) => set({ side: v }))}
            <div class="row">
              <label class="bnum"
                >${t('pool_cover_color')}<input
                  type="color"
                  .value=${c.color || '#dfe4e8'}
                  @change=${(e) => set({ color: e.target.value })}
              /></label>
              <label class="chk"
                ><input type="checkbox" .checked=${!!c.invert} @change=${(e) => set({ invert: e.target.checked })} />
                ${t('pool_cover_invert')}</label
              >
            </div>
            <label
              >${t('pool_cover_roller')}
              <select @change=${(e) => set({ roller: e.target.value })}>
                ${['deck', 'water'].map(
                  (k) => html`<option value=${k} ?selected=${(c.roller || 'deck') === k}>${t(`pool_cover_roller_${k}`)}</option>`,
                )}
              </select></label
            >
            <div class="row">
              <button
                class=${card._poolTest && card._poolTest.id === p.id && card._poolTest.cover !== null ? 'on' : ''}
                @click=${() => card._poolDemo(p.id, 'cover')}
              >
                ▶ ${t('pool_test')}
              </button>
              <button
                @click=${() => {
                  card._poolDemoStop();
                  p.cover = undefined;
                  commit();
                }}
              >
                ${t('delete')}
              </button>
            </div>`
        : html`<button ?disabled=${!poolValid(p)} @click=${() => set({})}>＋ ${t('pool_cover')}</button>`
    }
    <div class="hint">${t('pool_cover_hint')}</div>`;
}

/**
 * Fish of a pond: groups of a fish of the catalog, of one variety (or of colours of one's own), with a count and a
 * size. Each fish of a group gets a robe of its own.
 */
function renderFishGroups(card, p, commit) {
  const t = card._t;
  const lang = (card._hass && card._hass.language) || 'en';
  const catalog = (card._catalog && card._catalog.pond_fish) || {};
  const ids = Object.keys(catalog).sort();
  const groups = (p.fish = p.fish || []);
  const add = () => {
    const species = ids[0];
    const first = catalog[species].varieties[0];
    groups.push({ id: `f${Date.now().toString(36)}`, species, variety: first.id, count: 3 });
    commit();
  };
  return html`<div class="sub">${t('fish')}</div>
    ${groups.map((g, i) => {
      const fish = catalog[g.species];
      const set = (patch) => {
        Object.assign(g, patch);
        commit();
      };
      return html`<div class="bbox">
        <div class="row">
          <select @change=${(e) => set({ species: e.target.value, variety: catalog[e.target.value].varieties[0].id })}>
            ${ids.map((id) => html`<option value=${id} ?selected=${id === g.species}>${localName(catalog[id].name, lang, id)}</option>`)}
            ${fish ? nothing : html`<option selected>${g.species} ?</option>`}
          </select>
          <input
            type="number"
            min="1"
            max=${MAX_GROUP}
            step="1"
            title=${t('fish_count')}
            style="width:56px"
            .value=${String(g.count)}
            @change=${(e) => set({ count: Math.min(Math.max(Math.round(Number(e.target.value) || 1), 1), MAX_GROUP) })}
          />
          <button
            title=${t('delete')}
            @click=${() => {
              groups.splice(i, 1);
              commit();
            }}
          >
            🗑
          </button>
        </div>
        ${
          fish
            ? html`<div class="fishpick">
                ${[...fish.varieties, groupVariety({ ...g, variety: 'custom', patch: g.patch || '#d3301f' }, fish)].map((v) => {
                  const name = v.id === 'custom' ? t('fish_custom') : localName(v.name, lang, v.id);
                  return html`<button
                    class=${v.id === g.variety ? 'on' : ''}
                    title=${name}
                    @click=${() => set(v.id === 'custom' ? { variety: 'custom', patch: g.patch || '#d3301f' } : { variety: v.id })}
                  >
                    <img src=${fishThumb(v, fish.body)} alt="" />
                    <span>${name.replace(/\s*\(.*\)\s*$/, '')}</span>
                  </button>`;
                })}
              </div>`
            : nothing
        }
        ${
          g.variety === 'custom'
            ? html`<div class="row">
                  <label class="bnum"
                    >${t('fish_base')}<input type="color" .value=${g.base || '#f6f2ea'} @change=${(e) => set({ base: e.target.value })}
                  /></label>
                  <label class="bnum"
                    >${t('fish_patch')}<input type="color" .value=${g.patch || '#d3301f'} @change=${(e) => set({ patch: e.target.value })}
                  /></label>
                </div>
                <div class="row">
                  <select @change=${(e) => set({ pattern: e.target.value, patch: g.patch || '#d3301f' })}>
                    ${Object.keys(CUSTOM_PATTERNS).map(
                      (k) => html`<option value=${k} ?selected=${(g.pattern || 'large') === k}>${t(`fish_pattern_${k}`)}</option>`,
                    )}
                  </select>
                  <label class="chk"
                    ><input type="checkbox" .checked=${!!g.metallic} @change=${(e) => set({ metallic: e.target.checked })} />
                    ${t('fish_metallic')}</label
                  >
                </div>`
            : nothing
        }
        ${
          fish
            ? html`<label class="bnum"
                >${t('fish_length')}<input
                  type="number"
                  min=${fish.length.min}
                  max=${fish.length.max}
                  step="0.05"
                  .value=${String(g.length || fish.length.default)}
                  @change=${(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) set({ length: Math.min(Math.max(v, fish.length.min), fish.length.max) });
                  }}
              /></label>`
            : html`<div class="hint">${t('fish_unknown')}</div>`
        }
      </div>`;
    })}
    ${ids.length ? html`<button @click=${add}>＋ ${t('fish_add')}</button>` : html`<div class="hint">${t('fish_none')}</div>`}
    <div class="hint">${t('fish_hint')}</div>`;
}

/**
 * Sheet laid over the water by hand: a bubble (solar) cover or a winter cover, with no roller. Any open / closed
 * entity puts it on; linked to the pool_cover integration, which tells which cover lies on the water, it shows only
 * when the camera sees its own kind — so a pool closed both ways draws the right one.
 */
function renderSheet(card, p, commit) {
  const t = card._t;
  const c = p.sheet || null;
  const set = (patch) => {
    p.sheet = { ...newSheet(), ...c, ...patch };
    commit();
  };
  const testing = card._poolTest && card._poolTest.id === p.id && card._poolTest.sheet;
  return html`<div class="sub">${t('pool_sheet')}</div>
    ${
      c
        ? html`${card._entityInput(c.entity || '', (v) => set({ entity: v }), COVER_DOMAINS, '')} ${followsDetect(card, p, c)}
            <div class="row">
              <label
                >${t('pool_sheet_kind')}
                <select
                  @change=${(e) => {
                    const kind = e.target.value;
                    // a colour still at the default of the old kind follows the new one
                    const color = c.color === SHEET_COLORS[c.kind] ? SHEET_COLORS[kind] : c.color;
                    set({ kind, color });
                  }}
                >
                  ${SHEET_KINDS.map(
                    (k) => html`<option value=${k} ?selected=${(c.kind || 'bubble') === k}>${t(`pool_sheet_kind_${k}`)}</option>`,
                  )}
                </select></label
              >
              <label class="bnum"
                >${t('pool_sheet_color')}<input
                  type="color"
                  .value=${c.color || SHEET_COLORS[c.kind] || SHEET_COLORS.bubble}
                  @change=${(e) => set({ color: e.target.value })}
              /></label>
              <label class="chk"
                ><input type="checkbox" .checked=${!!c.invert} @change=${(e) => set({ invert: e.target.checked })} />
                ${t('pool_cover_invert')}</label
              >
            </div>
            <div class="row">
              <button class=${testing ? 'on' : ''} @click=${() => card._poolDemo(p.id, 'sheet')}>▶ ${t('pool_test')}</button>
              <button
                @click=${() => {
                  card._poolDemoStop();
                  p.sheet = undefined;
                  commit();
                }}
              >
                ${t('delete')}
              </button>
            </div>`
        : html`<button ?disabled=${!poolValid(p)} @click=${() => set({})}>＋ ${t('pool_sheet')}</button>`
    }
    <div class="hint">${t('pool_sheet_hint')}</div>`;
}
