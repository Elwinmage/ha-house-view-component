// The simple light of the low quality (option `quality: low`): the materials of the scene keep their colours,
// textures, transparency and shadows, but are lit as a matte surface (Lambert) rather than with the reflections of a
// physically based one. On a small graphics processor the lighting of the materials is a third of what a frame costs
// (a Raspberry Pi: 26 ms instead of 40), and the low quality is chosen for those. The shader of the standard material
// is changed as it is made, so that every material (and the code that changes its colour or its texture) stays as it
// is: only the renderers of a low quality are told (liteRenderers).
import { MeshStandardMaterial } from 'three';

/** The renderers whose standard materials are drawn in the simple light. */
export const liteRenderers = new WeakSet();

// the lighting of three.js's Lambert material, without the varying the standard shader declares itself
const PARS = `
struct LambertMaterial {
  vec3 diffuseColor;
  float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
  reflectedLight.directDiffuse += dotNL * directLight.color * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;
const MATERIAL = 'float specularStrength = 1.0;\n#include <lights_lambert_fragment>';

/** The fragment shader of a standard material, lit as a matte one. Left as it is when it is not one. */
export function liteShader(fragment) {
  if (!fragment.includes('#include <lights_physical_pars_fragment>') || !fragment.includes('#include <lights_physical_fragment>'))
    return fragment;
  return fragment.replace('#include <lights_physical_pars_fragment>', PARS).replace('#include <lights_physical_fragment>', MATERIAL);
}

/**
 * Change the shader of a material as it is made, when the renderer draws in the simple light. Called by every standard
 * material (the prototype below), and by those with an onBeforeCompile of their own (catalog.js). The physical
 * material (clearcoat, glass that lets light through) keeps its own lighting: it needs it.
 */
export function liteCompile(material, shader, renderer) {
  if (renderer && liteRenderers.has(renderer) && material.isMeshStandardMaterial && !material.isMeshPhysicalMaterial)
    shader.fragmentShader = liteShader(shader.fragmentShader);
}

// (a program of three.js is kept by a key: one renderer is drawn in one light, so the key needs no word of it)
MeshStandardMaterial.prototype.onBeforeCompile = function onBeforeCompile(shader, renderer) {
  liteCompile(this, shader, renderer);
};
