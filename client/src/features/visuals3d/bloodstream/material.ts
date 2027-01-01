import * as THREE from 'three';
import type { SceneSettings } from './settings';

export interface MembraneUniforms {
  uMembrane: { value: THREE.DataTexture };
  uTextureScale: { value: number };
  uTextureStrength: { value: number };
  uScatter: { value: number };
}

/**
 * Physical red blood cell membrane material with triplanar procedural noise
 * relief, vertex AO, clearcoat sheen, and Fresnel subsurface backlighting.
 */
export function createMembraneMaterial(
  settings: SceneSettings,
  membraneTexture: THREE.DataTexture,
): THREE.MeshPhysicalMaterial {
  const uniforms: MembraneUniforms = {
    uMembrane: { value: membraneTexture },
    uTextureScale: { value: settings.cell.textureScale },
    uTextureStrength: { value: settings.cell.texture },
    uScatter: { value: settings.cell.scatter },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: settings.cell.color,
    roughness: settings.cell.roughness,
    metalness: 0,
    clearcoat: settings.cell.clearcoat,
    clearcoatRoughness: 0.3,
    sheen: settings.cell.sheen,
    sheenColor: new THREE.Color('#f76579'),
    sheenRoughness: 0.6,
    envMapIntensity: settings.light.reflection,
    vertexColors: true,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMembranePosition;
        varying vec3 vMembraneNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMembranePosition = position;
        vMembraneNormal = normal;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMembrane;
        uniform float uTextureScale;
        uniform float uTextureStrength;
        uniform float uScatter;
        varying vec3 vMembranePosition;
        varying vec3 vMembraneNormal;
        float membraneNoise(vec3 p) {
          vec3 weights = pow(abs(normalize(vMembraneNormal)), vec3(4.0));
          weights /= max(dot(weights, vec3(1.0)), 0.0001);
          return texture2D(uMembrane, p.yz).r * weights.x
            + texture2D(uMembrane, p.xz).r * weights.y
            + texture2D(uMembrane, p.xy).r * weights.z;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float membraneColor = membraneNoise(vMembranePosition * uTextureScale * 0.23);
        diffuseColor.rgb *= mix(1.0, 0.72 + membraneColor * 0.5, min(uTextureStrength * 3.0, 1.0));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float height = membraneNoise(vMembranePosition * uTextureScale);
        vec3 surfQ0 = dFdx(-vViewPosition);
        vec3 surfQ1 = dFdy(-vViewPosition);
        vec3 surfR1 = cross(surfQ1, normal);
        vec3 surfR2 = cross(normal, surfQ0);
        float surfDet = dot(surfQ0, surfR1) * faceDirection;
        vec3 surfGradient = sign(surfDet) * (dFdx(height) * surfR1 + dFdy(height) * surfR2);
        normal = normalize(abs(surfDet) * normal - uTextureStrength * surfGradient);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        float membraneFresnel = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
        float membraneBacklight = pow(saturate(dot(-normal, normalize(vec3(0.6, 0.8, -0.5)))), 2.0);
        outgoingLight += vec3(0.7, 0.018, 0.035) * uScatter
          * (membraneFresnel * 0.4 + membraneBacklight * 0.24);
        #include <opaque_fragment>`,
      );
  };

  material.customProgramCacheKey = () => 'blood-membrane-v1';
  material.userData.uniforms = uniforms;
  return material;
}

/** Final post-processing color grading shader: subtle chromatic aberration, saturation, vignette, and film grain. */
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignette: { value: 0.36 },
    uGrain: { value: 0.025 },
    uSaturation: { value: 1.08 },
    uChromatic: { value: 0.0006 },
    uTime: { value: 0 },
  },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette, uGrain, uSaturation, uChromatic, uTime;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      vec2 offset = (uv - 0.5) * uChromatic;
      vec3 color = texture2D(tDiffuse, uv).rgb;
      color.r = texture2D(tDiffuse, uv + offset).r;
      color.b = texture2D(tDiffuse, uv - offset).b;
      float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(luminance), color, uSaturation);
      float vignette = smoothstep(0.18, 0.73, length((uv - 0.5) * vec2(1.05, 1.0)));
      color *= 1.0 - vignette * uVignette;
      float noise = fract(sin(dot(gl_FragCoord.xy + mod(uTime, 127.0), vec2(12.9898, 78.233))) * 43758.5453);
      color += (noise - 0.5) * uGrain * 0.25;
      gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
    }`,
};
