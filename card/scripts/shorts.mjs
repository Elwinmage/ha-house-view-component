// Short videos of the card (vertical 1080x1920, for YouTube Shorts, Reels, TikTok): the demo home in a Chrome
// without a window, as for the screenshots of the documentation (scripts/shots.mjs), but filmed. The time of the page
// is driven by the recorder (shorts/clock.js): every picture is 1/FPS after the previous one however slow the
// software rendering is, then ffmpeg puts the pictures together. Nothing of a real home is involved.
// `npm run shorts` films them all; `SHORTS_ONLY=koi,pool npm run shorts` only those whose file name holds one of these texts.
// Written to card/.shorts/out/ (MP4, H.264, no sound).
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';

import { SHORTS, HELPERS, TWEAK } from './shorts/list.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CARD = join(HERE, '..');
const ROOT = join(CARD, '..');
const WORK = join(CARD, '.shorts');
const OUT = process.env.SHORTS_OUT || join(WORK, 'out');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const FPS = Number(process.env.SHORTS_FPS) || 30;
const END = 2.5; // seconds of the closing card
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.sh3d': 'application/octet-stream' };

/** The page the browser opens: the harness of the screenshots, the page of the shorts, the icons and the demo. */
async function prepare() {
  rmSync(join(WORK, 'site'), { recursive: true, force: true });
  mkdirSync(join(WORK, 'site', 'demo'), { recursive: true });
  await build({
    entryPoints: [join(HERE, 'shots', 'harness.js')],
    bundle: true,
    format: 'esm',
    outfile: join(WORK, 'site', 'harness.js'),
    logOverride: { 'duplicate-class-member': 'error', 'duplicate-object-key': 'error' },
  });
  copyFileSync(join(HERE, 'shorts', 'page.html'), join(WORK, 'site', 'page.html'));
  copyFileSync(join(HERE, 'shorts', 'fakes.js'), join(WORK, 'site', 'fakes.js'));
  for (const name of readdirSync(join(ROOT, 'custom_components', 'house_view', 'demo'))) {
    copyFileSync(join(ROOT, 'custom_components', 'house_view', 'demo', name), join(WORK, 'site', 'demo', name));
  }
  const dir = join(CARD, 'node_modules', '@mdi', 'svg', 'svg');
  const icons = {};
  for (const file of readdirSync(dir)) {
    const svg = readFileSync(join(dir, file), 'utf8');
    const path = /\sd="([^"]+)"/.exec(svg);
    if (path) icons[file.replace('.svg', '')] = path[1];
  }
  writeFileSync(join(WORK, 'site', 'icons.json'), JSON.stringify(icons));
  // the catalog the integration ships (trees, pond fish, sprinklers, vehicles...), as its websocket gives it
  const catalog = {};
  const pack = join(ROOT, 'custom_components', 'house_view');
  for (const dir of readdirSync(pack).filter((d) => d.startsWith('catalog_builtin'))) {
    const section = dir === 'catalog_builtin' ? 'trees' : dir.replace('catalog_builtin_', '');
    const items = (catalog[section] = {});
    const base = join(pack, dir, 'items');
    if (!existsSync(base)) continue;
    for (const id of readdirSync(base)) {
      const file = readdirSync(join(base, id)).find((f) => f.endsWith('.json'));
      if (file) items[id] = JSON.parse(readFileSync(join(base, id, file), 'utf8'));
    }
  }
  writeFileSync(join(WORK, 'site', 'catalog.json'), JSON.stringify(catalog));
}

function serve() {
  const server = createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'page.html';
    try {
      const body = readFileSync(join(WORK, 'site', name));
      res.writeHead(200, { 'Content-Type': TYPES[extname(name)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('no');
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, port: server.address().port })));
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A page with the card and the demo home up, the clock of the page in the hands of the recorder. */
async function openCard(browser, port, short) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text()));
  // laid out at 720x1280, drawn at 1.5: 1080x1920 pictures, the text of the card big enough for a phone
  await page.setViewport({ width: 720, height: 1280, deviceScaleFactor: 1.5 });
  await page.evaluateOnNewDocument(readFileSync(join(HERE, 'shorts', 'clock.js'), 'utf8'));
  await page.evaluateOnNewDocument(
    (opts) => {
      window.HARNESS = opts;
    },
    {
      language: 'en',
      catalog: true,
      keepShade: !!short.keepShade,
      keepCar: !!short.keepCar,
      dashboard: short.dashboard || null,
      tweaks: [TWEAK, short.docs].filter(Boolean).map((f) => f.toString()),
      config: {
        quality: 'high',
        fps_cap: 0,
        year_seconds: 10,
        show_entities: false,
        show_views: false,
        show_levels: false,
        ...(short.config || {}),
      },
    },
  );
  await page.goto(`http://127.0.0.1:${port}/page.html`, { waitUntil: 'domcontentloaded' });
  const started = Date.now();
  for (;;) {
    const state = await page.evaluate(() => window.card && { status: window.card._status, error: window.card._error });
    if (state && state.status === 'ready') break;
    if (state && (state.status === 'error' || state.status === 'empty')) throw new Error(`card ${state.status}: ${state.error || ''}`);
    if (Date.now() - started > 300000) throw new Error('the card did not come up');
    await wait(1000);
  }
  await wait(2000); // the first frames of the scene (the trees and the ground settle)
  await page.evaluate(HELPERS);
  // the film shows the scene: the list of the general entities is left out, the toolbar too unless asked for
  await page.evaluate(
    ([chrome, toolbar, top, left]) => {
      const style = document.createElement('style');
      // the editing films lay the window of the editor out as on a phone: a sheet over the bottom of the view
      // (`left`: the left column is kept, the panel of a room lives there; its chips of the general panel are not)
      style.textContent = chrome
        ? '.left, .panel { display: none !important; } .win { top: auto !important; left: 8px !important; right: 8px !important; width: auto !important; height: 44% !important; }'
        : `${left ? '.left .general, .left .levels { display: none !important; }' : '.left { display: none !important; }'}${toolbar ? '' : ' .toolbar { display: none !important; }'}`;
      document.getElementById('caption').classList.toggle('top', chrome || top);
      window.card.renderRoot.appendChild(style);
    },
    [!!short.chrome, !!short.toolbar, !!short.captionTop, !!short.left],
  );
  await page.evaluate(() => window.__clock.manual());
  return page;
}

/**
 * The actions of an editing film, on a timeline: a click on a button of the card or on a point of the world, done
 * with the mouse of the browser (the editor of the card takes them as it takes those of a user), the pointer
 * gliding there just before; or a step done in the page (`page`), the pointer pointing at a button meanwhile.
 */
function plan(actions) {
  const out = [];
  for (const a of actions) {
    const glide = a.glide ?? 0.5;
    if (a.button || a.ground || a.point || a.marker) {
      out.push({ ...a, t: a.t - glide, kind: 'aim', glide });
      out.push({ ...a, kind: a.page ? 'page' : 'click' });
    } else out.push({ ...a, kind: a.page ? 'page' : 'aim', glide });
  }
  return out.sort((x, y) => x.t - y.t);
}

/** Where an action lands on the page: a button of the card, a point of the world, or a page point. */
function target(page, a) {
  if (a.point) return a.point;
  if (a.marker) return page.evaluate(([x, z]) => window.reel.marker(x, z), a.marker);
  if (a.button) return page.evaluate((spec) => window.reel.button(spec), a.button);
  return page.evaluate(([x, z, up]) => window.reel.screen(x, window.reel.ground(x, z) + up, z), [a.ground[0], a.ground[1], a.up || 0]);
}

async function act(page, a, t) {
  if (a.kind === 'page') {
    if (a.button || a.ground || a.point || a.marker) {
      const at = await target(page, a);
      if (at) await page.evaluate(([x, y, tt]) => window.reel.ring(x, y, tt), [at[0], at[1], t]);
    }
    await page.evaluate(a.page, a.args || {});
    return;
  }
  const at = await target(page, a);
  if (!at) {
    console.log('  action target not found:', JSON.stringify(a.button || a.ground || a.point || a.marker));
    return;
  }
  if (a.kind === 'aim') {
    await page.evaluate(([x, y, tt, d]) => window.reel.pointTo(x, y, tt, d), [at[0], at[1], t, a.glide]);
    return;
  }
  await page.mouse.click(at[0], at[1]);
  await page.evaluate(([x, y, tt]) => window.reel.ring(x, y, tt), [at[0], at[1], t]);
}

async function film(browser, port, short) {
  const page = await openCard(browser, port, short);
  const frames = join(WORK, 'frames', short.file);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  await page.evaluate((title) => window.reel.title(title), short.title);
  await page.evaluate(short.setup);
  // a few frames before the film starts: what the setup moved settles (the camera, the lights)
  for (let i = 0; i < (short.warm ?? 20); i++) await page.evaluate((dt) => window.__clock.step(dt), 1000 / FPS);
  await page.evaluate(short.play);
  const total = Math.round((short.seconds + END) * FPS);
  const t0 = Date.now();
  const acts = plan(short.actions || []);
  for (let i = 0; i < total; i++) {
    const t = i / FPS;
    while (acts.length && acts[0].t <= t + 1e-6) await act(page, acts.shift(), t);
    await page.evaluate(
      (t, dt, film, captions) => {
        window.reel.end(t >= film);
        window.reel.tickPointer(t);
        const c = captions.find((x) => t >= x[0] && t < x[1]);
        window.reel.caption(c ? c[2] : '');
        if (t < film && window.__short) window.__short.frame(t);
        window.__clock.step(dt);
      },
      t,
      1000 / FPS,
      short.seconds,
      short.captions || [],
    );
    await page.screenshot({ path: join(frames, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
    if (i % FPS === 0) console.log(`  ${short.file}: ${i}/${total} (${Math.round((Date.now() - t0) / 1000)} s)`);
  }
  await page.close();
  mkdirSync(OUT, { recursive: true });
  const mp4 = join(OUT, `${short.file}.mp4`);
  const ff = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-framerate',
      String(FPS),
      '-i',
      join(frames, 'f%05d.jpg'),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      mp4,
    ],
    { stdio: 'inherit' },
  );
  if (ff.status !== 0) throw new Error(`ffmpeg failed for ${short.file}`);
  console.log('  wrote', mp4);
}

async function main() {
  await prepare();
  const { server, port } = await serve();
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    dumpio: !!process.env.SHORTS_DEBUG,
    protocolTimeout: 600000,
    args: [
      '--no-sandbox',
      '--disable-gpu', // SwiftShader draws it, as for the screenshots
      '--enable-unsafe-swiftshader',
      '--disable-gpu-watchdog',
      '--max-active-webgl-contexts=32',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
    ],
  });
  const only = process.env.SHORTS_ONLY || '';
  // several names separated by commas: the films whose name holds any of them
  const wanted = only.split(',').filter(Boolean);
  for (const short of SHORTS.filter((s) => !wanted.length || wanted.some((w) => s.file.includes(w)))) {
    if (process.env.SHORTS_SKIP_DONE && existsSync(join(OUT, `${short.file}.mp4`))) continue;
    await film(browser, port, short);
  }
  await browser.close();
  server.close();
}

await main();
