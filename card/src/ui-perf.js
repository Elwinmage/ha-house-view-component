// The corner of the view that tells how the display keeps up (option `show_fps`): frames per second and resolution
// and, once it is tapped, everything the probe of the engine measured (engine/probe.js) — where the time of a frame
// goes, what the scene holds, what the rebuilds cost, how often Home Assistant pushes its states — as a text that can
// be copied into a report. A button measures what a frame costs the graphics processor, for the devices whose browser
// cannot time it (the small ones). Nothing of the home is in that text: counts and times only. It is written in English
// whatever the language of the card, so that a report reads the same from everywhere. Plain functions of the card
// instance, like ui-general.js.
import { html, nothing } from 'lit';

import pkg from '../package.json';
import { formatReport } from './engine/probe.js';

const LINE_EVERY = 500; // ms between two writes of the line of the corner
const REPORT_EVERY = 1000; // ms between two writes of the report, while it is open

/** The first lines of the report: the card, the browser, the screen and the options that weigh on the frames. */
function head(card) {
  const c = card._config;
  const ed = card._data && card._data.edits;
  const editor = card._panel ? `${card._panel}${card._panel === 'edit' && card._section ? ` (${card._section})` : ''}` : 'closed';
  return [
    `House View ${pkg.version} · ${new Date().toISOString()}`,
    navigator.userAgent,
    `screen    ${screen.width}×${screen.height} ×${window.devicePixelRatio || 1} · ${navigator.hardwareConcurrency || '?'} threads` +
      `${navigator.deviceMemory ? ` · ${navigator.deviceMemory} GB` : ''}`,
    `options   adaptive_resolution ${c.adaptive_resolution !== false} · max_pixel_ratio ${c.max_pixel_ratio ?? 'none'} · keep_scene ${c.keep_scene ?? 'default'}` +
      ` · ${((ed && ed.entities) || []).length} placed entities · editor ${editor}`,
  ];
}

/** The report as a text; '' while nothing is measured. */
export function perfReport(card) {
  const perf = card._engine && card._engine.perf();
  if (!perf) return '';
  // (the memory of the scripts is only told by Chrome)
  const heap = performance.memory ? performance.memory.usedJSHeapSize : 0;
  return formatReport({ ...perf, heap, head: head(card) });
}

/** After each frame: the line of the corner twice a second, the report once a second while it is open and not held. */
export function tickPerf(card) {
  if (!card._config.show_fps || !card._engine) return;
  const now = performance.now();
  if (now - (card._fpsAt || 0) < LINE_EVERY) return;
  card._fpsAt = now;
  const root = card.renderRoot;
  const line = root && root.querySelector('.fps-line');
  if (!line) return;
  const e = card._engine;
  const id = card._config.browser ? card._config.browser.id : '';
  line.textContent = `${Math.round(e.fps)} fps · ×${e.pixelRatio.toFixed(2)}${id ? ` · ${id}` : ''}`;
  if (card._perfOpen && !card._perfHold && now - (card._perfAt || 0) >= REPORT_EVERY) write(card);
}

/** Write the report now (it is otherwise written after a frame, once a second). */
function write(card) {
  const pre = card.renderRoot.querySelector('.fps-report');
  if (pre) pre.textContent = perfReport(card);
  card._perfAt = performance.now();
}

async function toggle(card) {
  card._perfOpen = !card._perfOpen;
  card._perfHold = false;
  card.requestUpdate();
  await card.updateComplete;
  if (card._perfOpen) write(card);
}

/** The report stands still (to be read, or selected by hand), or follows the view again. */
function hold(card) {
  card._perfHold = !card._perfHold;
  card.requestUpdate();
}

/**
 * Measure what a frame costs the graphics processor (HouseEngine.gpuBench): the page is held meanwhile, so the
 * button is drawn as pressed first. The result is a row of the report.
 */
function bench(card) {
  if (!card._engine || card._perfBusy) return;
  card._perfBusy = true;
  card.requestUpdate();
  requestAnimationFrame(() =>
    setTimeout(() => {
      try {
        if (card._engine) card._engine.gpuBench();
      } finally {
        card._perfBusy = false;
        write(card);
        card.requestUpdate();
      }
    }, 30),
  );
}

/** A new measure starts: what was measured so far is forgotten. */
function reset(card) {
  if (card._engine) card._engine.probe.reset();
  card._perfHold = false;
  write(card);
  card.requestUpdate();
}

/**
 * Copy the report. Without the clipboard of the browser (a page served over plain http has none) the text is selected
 * and copied the old way; it then stands still, selected, ready to be copied by hand.
 */
async function copy(card) {
  const pre = card.renderRoot.querySelector('.fps-report');
  const text = perfReport(card);
  if (!pre || !text) return;
  pre.textContent = text; // what is copied is what is shown
  card._perfAt = performance.now();
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    card._perfHold = true;
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.selectAllChildren(pre);
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
  }
  card._perfCopied = ok;
  card.requestUpdate();
  clearTimeout(card._perfCopiedTimer);
  card._perfCopiedTimer = setTimeout(() => {
    card._perfCopied = false;
    card.requestUpdate();
  }, 1500);
}

/** The corner of the view: the line (a tap opens and closes the report) and, open, the report and its buttons. */
export function renderPerf(card) {
  if (!card._config.show_fps) return nothing;
  const t = card._t;
  const open = !!card._perfOpen;
  // (the panel of the editor takes the right of the view: the corner moves beside it, to be read while editing)
  const side = card._panel === 'builder' ? 'beside wide' : card._panel ? 'beside' : '';
  return html`<div class="fps ${open ? 'open' : ''} ${side}" @pointerdown=${(e) => e.stopPropagation()}>
    ${open ? html`<pre class="fps-report"></pre>` : nothing}
    <div class="fps-bar">
      ${
        open
          ? html`<button title=${card._perfCopied ? t('copied') : t('copy')} @click=${() => copy(card)}>
                <ha-icon icon=${card._perfCopied ? 'mdi:check' : 'mdi:content-copy'}></ha-icon></button
              ><button aria-pressed=${card._perfHold ? 'true' : 'false'} @click=${() => hold(card)}>
                <ha-icon icon=${card._perfHold ? 'mdi:play' : 'mdi:pause'}></ha-icon></button
              ><button title=${t('perf_bench')} aria-pressed=${card._perfBusy ? 'true' : 'false'} @click=${() => bench(card)}>
                <ha-icon icon="mdi:speedometer"></ha-icon></button
              ><button title=${t('reset')} @click=${() => reset(card)}><ha-icon icon="mdi:restart"></ha-icon></button>`
          : nothing
      }
      <button class="fps-line" @click=${() => toggle(card)}></button>
    </div>
  </div>`;
}
