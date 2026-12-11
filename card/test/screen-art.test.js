// What the screens of the placed objects show: painted on any 2D context (here a fake one that records the calls).
import { describe, expect, it } from 'vitest';

import {
  CYCLE_S,
  SCREEN_H,
  SCREEN_W,
  ScreenPainter,
  coverRect,
  hash01,
  paintDesktop,
  paintGame,
  paintScreen,
  paintTerminal,
  paintTv,
  shownKind,
  terminalLine,
} from '../src/screen-art.js';

/** A 2D context that records what is drawn. */
function fakeContext() {
  const calls = [];
  const gradient = { addColorStop: () => undefined };
  const g = new Proxy(
    { calls, measureText: (s) => ({ width: s.length * 6 }), createLinearGradient: () => gradient },
    {
      get(target, key) {
        if (key in target) return target[key];
        return (...args) => calls.push([key, ...args]);
      },
      set(target, key, value) {
        calls.push([`=${String(key)}`, value]);
        return true;
      },
    },
  );
  return g;
}
const texts = (g) => g.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);

describe('screen pictures', () => {
  it('take turns on a computer, and are the same each time', () => {
    expect(shownKind('tv', 99)).toBe('tv');
    expect([0, CYCLE_S, 2 * CYCLE_S, 3 * CYCLE_S].map((t) => shownKind('cycle', t))).toEqual(['terminal', 'game', 'desktop', 'terminal']);
    expect(hash01(3)).toBe(hash01(3));
    expect(hash01(3)).toBeGreaterThanOrEqual(0);
    expect(hash01(3)).toBeLessThan(1);
    expect(terminalLine(0)).toMatch(/^\$/);
    expect(terminalLine(-1)).toBe(terminalLine(16));
  });

  it('cover the screen with a picture, cropped and centred', () => {
    const [x, y, w, h] = coverRect(100, 100, 0);
    expect(w).toBeGreaterThanOrEqual(SCREEN_W);
    expect(h).toBeGreaterThanOrEqual(SCREEN_H);
    expect(y).toBeCloseTo((SCREEN_H - h) / 2, 6);
    expect(x).toBeLessThanOrEqual(0);
  });

  it('show the input or the app of a television, and its picture when it plays', () => {
    let g = fakeContext();
    paintTv(g, 1, { mode: 'on', label: 'HDMI 1', title: 'Menu' });
    expect(texts(g)).toEqual(['HDMI 1', 'Menu']);
    g = fakeContext();
    paintTv(g, 1, { mode: 'on', label: '', title: '' });
    expect(texts(g)).toEqual(['•']);
    g = fakeContext();
    paintTv(g, 1, { mode: 'playing', label: 'Netflix' }, { width: 640, height: 360 });
    expect(g.calls.some((c) => c[0] === 'drawImage')).toBe(true);
    expect(texts(g)).toEqual(['Netflix']);
    g = fakeContext();
    paintTv(g, 1, { mode: 'paused', label: '' });
    expect(g.calls.some((c) => c[0] === 'arc')).toBe(true); // moving colours, no picture
    expect(g.calls.filter((c) => c[0] === 'fillRect').length).toBeGreaterThanOrEqual(4); // dimmed, the two bars
    g = fakeContext();
    delete g.measureText;
    paintTv(g, 1, { mode: 'playing', label: 'Plex' }, { width: 0, height: 0 });
    expect(texts(g)).toEqual(['Plex']);
  });

  it('paint a terminal, a game and a desktop', () => {
    let g = fakeContext();
    paintTerminal(g, 0);
    expect(texts(g)[0]).toBe(terminalLine(0));
    expect(g.calls.some((c) => c[0] === 'fillRect' && c[3] === 7)).toBe(true); // the cursor
    g = fakeContext();
    paintTerminal(g, 0.6);
    expect(g.calls.some((c) => c[0] === 'fillRect' && c[3] === 7)).toBe(false);
    for (const t of [0, 1.01]) {
      g = fakeContext();
      paintGame(g, t);
      expect(texts(g).some((s) => s.includes('/ 90'))).toBe(true);
    }
    g = fakeContext();
    paintDesktop(g, 125);
    expect(texts(g)).toContain('12:02');
    // a camera: its picture across the screen, its name, the red dot every other moment
    g = fakeContext();
    paintScreen(g, 0, { kind: 'camera', label: 'Porte' }, { width: 640, height: 360 });
    expect(g.calls.some((c) => c[0] === 'drawImage')).toBe(true);
    expect(texts(g)).toContain('Porte');
    expect(g.calls.some((c) => c[0] === 'arc')).toBe(true);
    g = fakeContext();
    paintScreen(g, 0.7, { kind: 'camera' });
    expect(g.calls.some((c) => c[0] === 'drawImage' || c[0] === 'arc')).toBe(false);
    for (const kind of ['tv', 'terminal', 'game', 'desktop', 'cycle']) {
      g = fakeContext();
      paintScreen(g, 0, { kind, mode: 'on', label: 'x' });
      expect(g.calls.length).toBeGreaterThan(3);
    }
  });

  it('has no canvas outside a browser', () => {
    const p = new ScreenPainter();
    expect(p.texture).toBeNull();
    p.draw(1, { kind: 'tv', mode: 'paused' });
    p.draw(1, { kind: 'camera', mode: 'playing', picture: '' });
    expect(p.sample()).toBe('#8fa8c8');
    p.dispose();
  });
});
