// What the screen of a placed object shows while its entity is on (objects.js, engine/objects-3d.js): a television
// the input or the app it is on and, when it plays, the picture Home Assistant gives for it or moving colours; a
// computer a terminal, a game, a desktop, or the three in turn. Painted on a small canvas that the engine lays on
// the screen as a glowing texture. The painting itself takes any 2D context (unit-tested with a fake one); the
// canvas and the texture only exist in a browser.
import * as THREE from 'three';

/** Size of the picture of a screen, in pixels (16:9). */
export const SCREEN_W = 256;
export const SCREEN_H = 144;
/** Seconds each picture of a computer is shown when they take turns. */
export const CYCLE_S = 20;
/** What a computer shows in turn. */
export const CYCLE = ['terminal', 'game', 'desktop'];

/** The picture a screen of `kind` shows at `t` seconds: the kind itself, or the one whose turn it is. */
export const shownKind = (kind, t) => (kind === 'cycle' ? CYCLE[Math.floor(t / CYCLE_S) % CYCLE.length] : kind);

/** A number from 0 to 1 that only depends on `n` (the same lines, the same stars, every time). */
export function hash01(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const COMMANDS = [
  '$ ssh pi@homeassistant',
  '$ ha core check',
  'Command completed successfully.',
  '$ docker ps --format "{{.Names}}"',
  'homeassistant  mosquitto  esphome',
  '$ tail -f home-assistant.log',
  'INFO (MainThread) [homeassistant.core] Starting',
  '$ git pull --rebase',
  'Already up to date.',
  '$ npm run build',
  'built in 212ms',
  '$ pytest -q',
  '127 passed in 10.0s',
  '$ htop',
  'load average: 0.42 0.37 0.30',
  '$ ping -c 1 192.168.1.1',
  '64 bytes from 192.168.1.1: time=0.4 ms',
];

/** Line `n` of the terminal: the commands and their answers, over and over. */
export const terminalLine = (n) => COMMANDS[((n % COMMANDS.length) + COMMANDS.length) % COMMANDS.length];

/** How a picture of `w` x `h` covers the screen: [x, y, w, h], centred, cropped, slowly moving with `t`. */
export function coverRect(w, h, t = 0) {
  const k = Math.max(SCREEN_W / w, SCREEN_H / h) * (1.06 + 0.04 * Math.sin(t / 7));
  const dw = w * k;
  const dh = h * k;
  return [(SCREEN_W - dw) / 2 + Math.sin(t / 9) * (dw - SCREEN_W) * 0.4, (SCREEN_H - dh) / 2, dw, dh];
}

function label(g, text, x, y, size, color = '#ffffff', align = 'left') {
  g.font = `bold ${size}px sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** Moving colours: what a television shows while it plays without a picture of its own. */
function paintColours(g, t) {
  const sky = g.createLinearGradient(0, 0, SCREEN_W, SCREEN_H);
  const hue = (t * 12) % 360;
  sky.addColorStop(0, `hsl(${hue}, 60%, 35%)`);
  sky.addColorStop(1, `hsl(${(hue + 80) % 360}, 65%, 20%)`);
  g.fillStyle = sky;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  for (let i = 0; i < 5; i++) {
    const x = SCREEN_W * (0.5 + 0.45 * Math.sin(t * (0.3 + i * 0.07) + i * 1.7));
    const y = SCREEN_H * (0.5 + 0.4 * Math.cos(t * (0.23 + i * 0.05) + i));
    const r = 30 + 20 * hash01(i);
    g.fillStyle = `hsla(${(hue + i * 60) % 360}, 70%, 60%, 0.45)`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
}

/**
 * A television: on and waiting, the input or the app it is on in large; playing, its picture (or moving colours)
 * with the input or the app in a corner; paused, the picture dimmed under the pause sign.
 */
export function paintTv(g, t, st, picture = null) {
  const playing = st.mode === 'playing' || st.mode === 'paused';
  if (!playing) {
    const bg = g.createLinearGradient(0, 0, 0, SCREEN_H);
    bg.addColorStop(0, '#16233a');
    bg.addColorStop(1, '#0b1220');
    g.fillStyle = bg;
    g.fillRect(0, 0, SCREEN_W, SCREEN_H);
    label(g, st.label || st.title || '•', SCREEN_W / 2, SCREEN_H / 2 - 4, 26, '#ffffff', 'center');
    if (st.title && st.label) label(g, st.title, SCREEN_W / 2, SCREEN_H / 2 + 26, 12, '#9fb3d1', 'center');
    return;
  }
  if (picture && picture.width > 0) g.drawImage(picture, ...coverRect(picture.width, picture.height, t));
  else paintColours(g, t);
  if (st.label) {
    g.font = 'bold 12px sans-serif';
    const w = Math.min(SCREEN_W - 16, (g.measureText ? g.measureText(st.label).width : st.label.length * 7) + 14);
    g.fillStyle = 'rgba(0, 0, 0, 0.55)';
    g.fillRect(8, 8, w, 20);
    label(g, st.label, 15, 18, 12);
  }
  if (st.mode === 'paused') {
    g.fillStyle = 'rgba(0, 0, 0, 0.5)';
    g.fillRect(0, 0, SCREEN_W, SCREEN_H);
    g.fillStyle = '#ffffff';
    g.fillRect(SCREEN_W / 2 - 16, SCREEN_H / 2 - 20, 11, 40);
    g.fillRect(SCREEN_W / 2 + 5, SCREEN_H / 2 - 20, 11, 40);
  }
}

/** A terminal, green on black: commands and their answers scroll by, the cursor blinks. */
export function paintTerminal(g, t) {
  g.fillStyle = '#050805';
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const rows = 11;
  const step = SCREEN_H / (rows + 1);
  const first = Math.floor(t * 1.5);
  g.font = '10px monospace';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  for (let i = 0; i < rows; i++) {
    const text = terminalLine(first + i);
    g.fillStyle = text.startsWith('$') ? '#39ff6a' : '#1fae47';
    g.fillText(text, 6, step * (i + 1));
  }
  if (Math.floor(t * 2) % 2 === 0) {
    g.fillStyle = '#39ff6a';
    g.fillRect(6, step * (rows + 0.6), 7, 10);
  }
}

/** A game seen through the eyes of the player: the ground running toward the horizon, a weapon, the sight, the counters. */
export function paintGame(g, t) {
  const sway = Math.sin(t * 1.3) * 10;
  const horizon = SCREEN_H * 0.48 + Math.sin(t * 2.6) * 2;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#2b3d5c');
  sky.addColorStop(1, '#8a6b52');
  g.fillStyle = sky;
  g.fillRect(0, 0, SCREEN_W, horizon);
  g.fillStyle = '#3c3a2f';
  g.fillRect(0, horizon, SCREEN_W, SCREEN_H - horizon);
  // buildings on the horizon, moving as the player turns
  for (let i = 0; i < 9; i++) {
    const w = 18 + 22 * hash01(i);
    const h = 14 + 34 * hash01(i + 20);
    const x = ((i * 37 + sway * 3 + t * 8) % (SCREEN_W + 60)) - 40;
    g.fillStyle = i % 2 ? '#47424a' : '#3a3540';
    g.fillRect(x, horizon - h, w, h);
  }
  // the ground running toward the player
  g.strokeStyle = 'rgba(255, 220, 160, 0.25)';
  g.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const k = ((i + ((t * 1.8) % 1)) / 8) ** 2;
    const y = horizon + k * (SCREEN_H - horizon);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(SCREEN_W, y);
    g.stroke();
  }
  for (let i = -6; i <= 6; i++) {
    g.beginPath();
    g.moveTo(SCREEN_W / 2 + sway + i * 6, horizon);
    g.lineTo(SCREEN_W / 2 + i * 60, SCREEN_H);
    g.stroke();
  }
  // the weapon, bobbing as the player walks, a flash now and then
  const bob = Math.abs(Math.sin(t * 5)) * 4;
  if (t % 2.2 < 0.08) {
    g.fillStyle = '#ffd36b';
    g.beginPath();
    g.arc(SCREEN_W * 0.62, SCREEN_H * 0.66 + bob, 12, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#1d1f22';
  g.beginPath();
  g.moveTo(SCREEN_W * 0.6, SCREEN_H * 0.68 + bob);
  g.lineTo(SCREEN_W * 0.72, SCREEN_H * 0.66 + bob);
  g.lineTo(SCREEN_W * 0.86, SCREEN_H + 2);
  g.lineTo(SCREEN_W * 0.62, SCREEN_H + 2);
  g.closePath();
  g.fill();
  // the sight and the counters
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.5;
  const cx = SCREEN_W / 2;
  const cy = SCREEN_H / 2;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    g.beginPath();
    g.moveTo(cx + dx * 3, cy + dy * 3);
    g.lineTo(cx + dx * 8, cy + dy * 8);
    g.stroke();
  }
  label(g, `♥ ${100 - (Math.floor(t / 3) % 5) * 7}`, 8, SCREEN_H - 12, 12, '#ff6b6b');
  label(g, `${30 - (Math.floor(t / 2.2) % 30)} / 90`, SCREEN_W - 8, SCREEN_H - 12, 12, '#ffffff', 'right');
}

/** A desktop: its wallpaper, two windows, the taskbar with the clock, the mouse wandering. */
export function paintDesktop(g, t) {
  const bg = g.createLinearGradient(0, 0, SCREEN_W, SCREEN_H);
  bg.addColorStop(0, '#1c4e80');
  bg.addColorStop(1, '#6a3d8f');
  g.fillStyle = bg;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const win = (x, y, w, h, title) => {
    g.fillStyle = '#f1f3f5';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#3b4a5a';
    g.fillRect(x, y, w, 10);
    label(g, title, x + 4, y + 5, 7);
    g.fillStyle = '#c9d1d9';
    for (let i = 0; i < 4; i++) g.fillRect(x + 6, y + 16 + i * 9, (w - 12) * (0.5 + 0.5 * hash01(i + x)), 4);
  };
  win(20, 18, 120, 70, 'Home Assistant');
  win(110 + Math.sin(t / 5) * 6, 46, 110, 62, 'Terminal');
  g.fillStyle = 'rgba(10, 12, 16, 0.85)';
  g.fillRect(0, SCREEN_H - 14, SCREEN_W, 14);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = ['#4dabf7', '#69db7c', '#ffd43b', '#ff8787', '#b197fc'][i];
    g.fillRect(8 + i * 14, SCREEN_H - 11, 9, 9);
  }
  const minutes = Math.floor(t / 60) % 60;
  label(g, `12:${String(minutes).padStart(2, '0')}`, SCREEN_W - 6, SCREEN_H - 7, 8, '#ffffff', 'right');
  // the mouse
  const mx = SCREEN_W * (0.5 + 0.35 * Math.sin(t * 0.7));
  const my = SCREEN_H * (0.45 + 0.3 * Math.sin(t * 0.43 + 1));
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(mx, my);
  g.lineTo(mx, my + 10);
  g.lineTo(mx + 7, my + 7);
  g.closePath();
  g.fill();
}

/**
 * A camera shown on the screen: its picture across the whole screen (still, so that it reads as a camera and not as
 * a film), a red dot that blinks and its name in a corner; a dark screen with its name while the picture comes.
 */
export function paintCamera(g, t, st, picture = null) {
  g.fillStyle = '#05070a';
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (picture && picture.width > 0) {
    const k = Math.max(SCREEN_W / picture.width, SCREEN_H / picture.height);
    const w = picture.width * k;
    const h = picture.height * k;
    g.drawImage(picture, (SCREEN_W - w) / 2, (SCREEN_H - h) / 2, w, h);
  }
  if (Math.floor(t * 1.5) % 2 === 0) {
    g.fillStyle = '#ff3b30';
    g.beginPath();
    g.arc(10, 10, 4, 0, Math.PI * 2);
    g.fill();
  }
  label(g, st.label || '', 18, 14, 9, '#ffffff', 'left');
}

/** One picture of a screen: `st` its state ({ mode, kind, label, title }), `picture` the image of what it plays. */
export function paintScreen(g, t, st, picture = null) {
  const kind = shownKind(st.kind, t);
  if (kind === 'camera') paintCamera(g, t, st, picture);
  else if (kind === 'tv') paintTv(g, t, st, picture);
  else if (kind === 'terminal') paintTerminal(g, t);
  else if (kind === 'game') paintGame(g, t);
  else paintDesktop(g, t);
}

const pictures = new Map();

/** The image at `url`, loaded once (null while it loads, or when it cannot be). */
function pictureOf(url) {
  if (!url || typeof Image === 'undefined') return null;
  if (!pictures.has(url)) {
    // (the picture of a camera comes back every couple of seconds under a new address: the oldest are let go)
    if (pictures.size > 48) pictures.delete(pictures.keys().next().value);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => pictures.set(url, null);
    img.src = url;
    pictures.set(url, img);
  }
  const img = pictures.get(url);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * The picture of one screen: its canvas, the texture made of it, painted again at each `draw`, and the mean colour
 * of what it shows (the light it throws in the room). Outside a browser `texture` is null and nothing is painted.
 */
export class ScreenPainter {
  constructor() {
    const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    const g = c && c.getContext('2d');
    this.canvas = g ? c : null;
    this.g = g || null;
    if (this.canvas) {
      this.canvas.width = SCREEN_W;
      this.canvas.height = SCREEN_H;
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
    } else this.texture = null;
    this.mean = '#8fa8c8';
    this._probe = null;
    this._frozen = null;
  }

  /** Paint what the screen shows at `t` seconds. A paused screen keeps the picture of the moment it was paused. */
  draw(t, st) {
    if (!this.g) return;
    if (st.mode === 'paused') this._frozen ??= t;
    else this._frozen = null;
    // a camera: the last picture stays while the next one comes
    let picture = pictureOf(st.picture);
    if (st.kind === 'camera') {
      if (picture) this._last = picture;
      else picture = this._last || null;
    }
    paintScreen(this.g, this._frozen ?? t, st, picture);
    this.texture.needsUpdate = true;
  }

  /** The mean colour of the picture (a picture from elsewhere that cannot be read keeps the last one). */
  sample() {
    if (!this.canvas) return this.mean;
    try {
      if (!this._probe) {
        this._probe = document.createElement('canvas');
        this._probe.width = this._probe.height = 1;
      }
      const p = this._probe.getContext('2d');
      p.drawImage(this.canvas, 0, 0, 1, 1);
      const [r, g, b] = p.getImageData(0, 0, 1, 1).data;
      this.mean = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    } catch (e) {
      // (a picture of another site taints the canvas: its colours cannot be read back)
    }
    return this.mean;
  }

  dispose() {
    if (this.texture) this.texture.dispose();
  }
}
