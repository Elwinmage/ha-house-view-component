// Pictures of the objects of the catalog in the lists of the editor: their faces seen from three quarters.
import { describe, expect, it } from 'vitest';

import { objectFaces, objectSvg, objectThumb, turn, unitFaces } from '../src/object-art.js';

const cube = { parts: [{ shape: 'box', width: 1, height: 1, depth: 1, color: '#808080', tint: true }] };

describe('object pictures', () => {
  it('has the faces of every solid, turned outward', () => {
    expect(unitFaces('box')).toHaveLength(6);
    expect(unitFaces('cylinder')).toHaveLength(14);
    expect(unitFaces('cone')).toHaveLength(13);
    expect(unitFaces('sphere')).toHaveLength(72);
    expect(unitFaces('torus')).toEqual([]);
  });

  it('turns a part as the format says: yaw toward +x, pitch toward the front, roll toward -x', () => {
    const near = (p, q) => p.forEach((v, i) => expect(v).toBeCloseTo(q[i], 6));
    near(turn([0, 0, 1], { yaw: 90 }), [1, 0, 0]);
    near(turn([0, 1, 0], { pitch: 90 }), [0, 0, 1]);
    near(turn([0, 1, 0], { roll: 90 }), [-1, 0, 0]);
    near(turn([1, 2, 3], {}), [1, 2, 3]);
  });

  it('shows the three faces of a cube turned to the eye, the top the brightest', () => {
    const faces = objectFaces(cube);
    expect(faces).toHaveLength(3);
    const tinted = objectFaces(cube, '#ff0000');
    expect(tinted.every((f) => /^#[0-9a-f]{2}0000$/.test(f.fill))).toBe(true);
    const lum = (f) => parseInt(f.fill.slice(1, 3), 16);
    expect(Math.max(...faces.map(lum))).toBeGreaterThan(Math.min(...faces.map(lum)));
    // a part not tinted keeps its colour; an unreadable colour is grey
    expect(objectFaces({ parts: [{ ...cube.parts[0], tint: false, color: 'nope' }] }, '#ff0000')[0].fill).toMatch(/^#([0-9a-f]{2})\1\1$/);
    expect(objectFaces(null)).toEqual([]);
  });

  it('draws the farthest faces first', () => {
    const two = {
      parts: [
        { shape: 'box', width: 1, height: 1, depth: 1, z: -3, color: '#000000' },
        { shape: 'box', width: 1, height: 1, depth: 1, z: 3, color: '#ffffff' },
      ],
    };
    const faces = objectFaces(two);
    expect(faces[0].fill).toBe('#000000');
    expect(faces[faces.length - 1].fill).not.toBe('#000000');
  });

  it('fills a square, and is kept as a data URL', () => {
    const svg = objectSvg(cube, '', 64);
    expect(svg).toContain('viewBox="0 0 64 64"');
    expect((svg.match(/<polygon/g) || []).length).toBe(3);
    const xs = [...svg.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(64);
    expect(objectSvg({ parts: [] })).not.toContain('polygon');
    const url = objectThumb(cube);
    expect(url.startsWith('data:image/svg+xml')).toBe(true);
    expect(objectThumb(cube)).toBe(url);
    expect(objectThumb(cube, '#ff0000')).not.toBe(url);
    expect(objectThumb(null)).toBe('');
    // the colour of each part given by a function, kept under the key given
    const green = objectThumb(cube, () => '#00ff00', 'green');
    expect(decodeURIComponent(green)).toMatch(/#00[0-9a-f]{2}00/);
    expect(objectThumb(cube, () => '#ff0000', 'green')).toBe(green);
    expect(objectThumb(cube, () => '#ff0000')).toBe(url);
    // a pitched and a turned part are drawn too
    expect(
      objectFaces({ parts: [{ shape: 'cylinder', width: 0.4, height: 0.1, depth: 0.4, pitch: 90, color: '#888888' }] }).length,
    ).toBeGreaterThan(3);
    expect(objectFaces({ parts: [{ shape: 'cone', width: 1, height: 1, depth: 1, yaw: 30, color: '#888888' }] }).length).toBeGreaterThan(3);
    expect(objectFaces({ parts: [{ shape: 'sphere', width: 1, height: 1, depth: 1, color: '#888888' }] }).length).toBeGreaterThan(20);
  });
});
