// What the parts of a placed object may be covered with (`materials` section of the house catalog, doc/format.md):
// a wood, a fabric, a leather, a stone, a metal, each one a painted surface (surface-lib.js) and how much it mirrors
// its surroundings. Pure: no three.js, no DOM, unit-tested.
import { drawableSurface, kindRegistry } from './surface-lib.js';

/** Families of the materials, in the order the lists show them. */
export const MATERIAL_FAMILIES = ['wood', 'fabric', 'leather', 'stone', 'metal', 'ceramic', 'plastic', 'paint', 'other'];

/** A material the card can draw: a painted surface. */
export const drawableMaterial = (entry) => !!entry && drawableSurface(entry.surface);

// (no built-in material: a part keeps its plain colour until the catalog is read)
const registry = kindRegistry({}, (entry) => (drawableMaterial(entry) ? entry : null));

/** Take the `materials` section of the house catalog. */
export const setMaterialCatalog = (items, lang) => registry.set(items, lang);
/** Every material, by id. */
export const materialKinds = () => registry.all();
/** One material, by id; null when it is unknown (not read yet, removed). */
export const materialKind = (id) => (id ? registry.get(id) : null);
/** Name of a material of the catalog. */
export const materialName = (id) => registry.name(id) || id;
/** How much a material mirrors its surroundings (0 when it does not say). */
export const metalnessOf = (entry) => (entry && Number.isFinite(entry.metalness) ? Math.min(1, Math.max(0, entry.metalness)) : 0);
/** How rough a material is (its surface says; matt by default). */
export const roughnessOf = (entry) =>
  entry && entry.surface && Number.isFinite(entry.surface.roughness) ? Math.min(1, Math.max(0, entry.surface.roughness)) : 0.8;

/** The materials sorted by family then by name, for a list: [[id, entry]]. */
export function materialList() {
  const rank = (e) => {
    const i = MATERIAL_FAMILIES.indexOf(e.category);
    return i < 0 ? MATERIAL_FAMILIES.length : i;
  };
  return Object.entries(materialKinds()).sort((a, b) => rank(a[1]) - rank(b[1]) || materialName(a[0]).localeCompare(materialName(b[0])));
}
