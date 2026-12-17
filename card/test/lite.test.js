import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { liteCompile, liteRenderers, liteShader } from '../src/engine/lite.js';

const standard = () => ({ fragmentShader: THREE.ShaderLib.standard.fragmentShader, vertexShader: THREE.ShaderLib.standard.vertexShader });

describe('the simple light of the low quality', () => {
  it('lights a standard material as a matte one, and leaves the rest of its shader as it is', () => {
    const before = THREE.ShaderLib.standard.fragmentShader;
    const after = liteShader(before);
    expect(after).not.toContain('lights_physical');
    expect(after).toContain('#include <lights_lambert_fragment>');
    expect(after).toContain('#define RE_Direct RE_Direct_Lambert');
    expect(after).not.toContain('varying vec3 vViewPosition;\nstruct LambertMaterial'); // (declared once, by the standard shader)
    // the maps, the shadows, the fog and the output are untouched
    for (const chunk of [
      '<map_fragment>',
      '<shadowmap_pars_fragment>',
      '<fog_fragment>',
      '<emissivemap_fragment>',
      '<lights_fragment_begin>',
    ])
      expect(after).toContain(chunk);
    expect(liteShader(THREE.ShaderLib.basic.fragmentShader)).toBe(THREE.ShaderLib.basic.fragmentShader);
  });

  it('is used by the renderers of the low quality only, and never on a physical material', () => {
    const low = {};
    const high = {};
    liteRenderers.add(low);
    const mat = new THREE.MeshStandardMaterial();
    let shader = standard();
    mat.onBeforeCompile(shader, high);
    expect(shader.fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
    mat.onBeforeCompile(shader, low);
    expect(shader.fragmentShader).toContain('RE_Direct_Lambert');
    shader = { fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    new THREE.MeshPhysicalMaterial().onBeforeCompile(shader, low);
    expect(shader.fragmentShader).toBe(THREE.ShaderLib.physical.fragmentShader);
    shader = standard();
    liteCompile(new THREE.MeshLambertMaterial(), shader, low);
    expect(shader.fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
    liteCompile(mat, shader, null);
    expect(shader.fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
  });
});
