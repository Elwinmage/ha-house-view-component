// Screenshots of the documentation (doc/images/): the card is loaded with the demo home in a Chrome without a
// window, driven to the view or the editor panel each picture needs, and what it draws is written to a PNG.
// Run it with `npm run shots` after a change that the pictures of the documentation show. Nothing of a real home
// is involved: the demo house, its terrain and its entities are the ones the integration ships.
// `SHOTS_ONLY=voiture npm run shots` writes only the pictures whose file name holds that text (each of those sets
// its own view up; the pictures of an editor panel follow one another and are taken together).
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';

import { SHOTS } from './shots/list.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CARD = join(HERE, '..');
const ROOT = join(CARD, '..');
const WORK = join(CARD, '.shots');
const OUT = join(ROOT, 'doc', 'images');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.sh3d': 'application/octet-stream' };

/** The page the browser opens: the card bundled with its harness, the icons and the demo documents. */
async function prepare() {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(join(WORK, 'demo'), { recursive: true });
  await build({
    entryPoints: [join(HERE, 'shots', 'harness.js')],
    bundle: true,
    format: 'esm',
    outfile: join(WORK, 'harness.js'),
    logOverride: { 'duplicate-class-member': 'error', 'duplicate-object-key': 'error' },
  });
  copyFileSync(join(HERE, 'shots', 'page.html'), join(WORK, 'page.html'));
  for (const name of readdirSync(join(ROOT, 'custom_components', 'house_view', 'demo'))) {
    copyFileSync(join(ROOT, 'custom_components', 'house_view', 'demo', name), join(WORK, 'demo', name));
  }
  const dir = join(CARD, 'node_modules', '@mdi', 'svg', 'svg');
  const icons = {};
  for (const file of readdirSync(dir)) {
    const svg = readFileSync(join(dir, file), 'utf8');
    const path = /\sd="([^"]+)"/.exec(svg);
    if (path) icons[file.replace('.svg', '')] = path[1];
  }
  writeFileSync(join(WORK, 'icons.json'), JSON.stringify(icons));
}

function serve() {
  const server = createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'page.html';
    try {
      const body = readFileSync(join(WORK, name));
      res.writeHead(200, { 'Content-Type': TYPES[extname(name)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('no');
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, port: server.address().port })));
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await prepare();
  const { server, port } = await serve();
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    dumpio: !!process.env.SHOTS_DEBUG,
    args: [
      '--no-sandbox',
      '--disable-gpu', // SwiftShader draws it: the llvmpipe of this machine falls over on the scene
      '--enable-unsafe-swiftshader',
      '--disable-gpu-watchdog',
      '--max-active-webgl-contexts=32',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
    ],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text()));
  await page.setViewport({ width: 1280, height: 760, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${port}/page.html`, { waitUntil: 'domcontentloaded' });
  const started = Date.now();
  let ready = false;
  while (!ready && Date.now() - started < 300000) {
    const state = await page.evaluate(() => window.card && { status: window.card._status, error: window.card._error });
    if (state && state.status === 'ready') ready = true;
    else if (state && (state.status === 'error' || state.status === 'empty')) throw new Error(`card ${state.status}: ${state.error || ''}`);
    else await wait(2000);
  }
  if (!ready) throw new Error('the card did not come up');
  console.log(`  the demo home is up (${Math.round((Date.now() - started) / 1000)} s)`);
  await wait(1500); // the first frames of the scene (the trees and the ground settle)
  mkdirSync(OUT, { recursive: true });
  const only = process.env.SHOTS_ONLY || '';
  for (const shot of SHOTS.filter((s) => s.file.includes(only))) {
    await page.evaluate(shot.setup, shot.args || {});
    await wait(shot.settle || 900);
    const box = shot.clip ? await page.evaluate(shot.clip, { machine: shot.machine || '', up: shot.up || 0 }) : null;
    await page.screenshot({ path: join(OUT, shot.file), clip: box || undefined, type: 'jpeg', quality: 86 });
    console.log('  wrote', shot.file);
  }
  await browser.close();
  server.close();
}

await main();
