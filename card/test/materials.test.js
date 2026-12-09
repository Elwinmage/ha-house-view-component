// Materials of the house catalog: what the parts of a placed object may be covered with.
import { afterEach, describe, expect, it } from 'vitest';

import {
  drawableMaterial,
  materialKind,
  materialKinds,
  materialList,
  materialName,
  metalnessOf,
  roughnessOf,
  setMaterialCatalog,
} from '../src/materials.js';

const oak = { name: { en: 'Oak', fr: 'Chêne' }, category: 'wood', surface: { color: '#c9a46c', roughness: 0.7, tile: 0.6 } };
const steel = { name: { en: 'Steel', fr: 'Acier' }, category: 'metal', metalness: 0.9, surface: { color: '#b4b9be' } };
const linen = { name: { en: 'Linen', fr: 'Lin' }, category: 'fabric', surface: { color: '#d6c8ad', roughness: 7 } };
const odd = { name: { en: 'Odd' }, category: 'nonsense', metalness: -1, surface: { color: '#000000' } };

afterEach(() => setMaterialCatalog({}));

describe('materials', () => {
  it('takes the drawable entries of the catalog, named in the language of the user', () => {
    setMaterialCatalog({ oak, steel, linen, odd, broken: { surface: { color: 'x' } }, none: null }, 'fr');
    expect(Object.keys(materialKinds()).sort()).toEqual(['linen', 'oak', 'odd', 'steel']);
    expect(materialKind('oak')).toBe(oak);
    expect(materialKind('nope')).toBeNull();
    expect(materialKind('')).toBeNull();
    expect(materialName('oak')).toBe('Chêne');
    expect(materialName('gone')).toBe('gone');
    expect(drawableMaterial(null)).toBe(false);
    // sorted by family, then by name
    expect(materialList().map(([id]) => id)).toEqual(['oak', 'linen', 'steel', 'odd']);
  });

  it('says how a material catches the light', () => {
    expect(metalnessOf(steel)).toBe(0.9);
    expect(metalnessOf(oak)).toBe(0);
    expect(metalnessOf(odd)).toBe(0);
    expect(metalnessOf(null)).toBe(0);
    expect(roughnessOf(oak)).toBe(0.7);
    expect(roughnessOf(linen)).toBe(1);
    expect(roughnessOf(steel)).toBe(0.8);
    expect(roughnessOf(null)).toBe(0.8);
  });
});
