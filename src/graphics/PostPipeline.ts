import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ArenaId, TierOption } from '../game/types';

export interface ColorGradingProfile {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number; // -1 cool .. +1 warm
  shadowLift: number;
  highlightTrim: number;
  vignette: number;
}

export const COLOR_GRADING_PROFILES: Record<string, ColorGradingProfile> = {
  night_city: {
    exposure: 1.06,
    contrast: 1.09,
    saturation: 1.12,
    temperature: -0.1,
    shadowLift: 0.015,
    highlightTrim: 0.96,
    vignette: 0.24,
  },
  temple: {
    exposure: 1.08,
    contrast: 1.07,
    saturation: 1.1,
    temperature: 0.14,
    shadowLift: 0.02,
    highlightTrim: 0.95,
    vignette: 0.22,
  },
  menu: {
    exposure: 1.04,
    contrast: 1.12,
    saturation: 1.08,
    temperature: -0.04,
    shadowLift: 0.01,
    highlightTrim: 0.94,
    vignette: 0.34,
  },
  select: {
    exposure: 1.1,
    contrast: 1.05,
    saturation: 1.14,
    temperature: 0.02,
    shadowLift: 0.022,
    highlightTrim: 0.97,
    vignette: 0.2,
  },
};

const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.06 },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.1 },
    uTemperature: { value: 0.0 },
    uShadowLift: { value: 0.015 },
    uHighlightTrim: { value: 0.96 },
    uVignette: { value: 0.24 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uTemperature;
    uniform float uShadowLift;
    uniform float uHighlightTrim;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb * uExposure;

      // Shadow lift & highlight rolloff
      col = col + vec3(uShadowLift) * (1.0 - smoothstep(0.0, 0.35, dot(col, vec3(0.299, 0.587, 0.114))));
      col = col / (vec3(1.0) + max(vec3(0.0), col - uHighlightTrim) * 0.45);

      // Contrast around mid-gray
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0));

      // Warm / cool color temperature shift
      col.r *= (1.0 + uTemperature * 0.16);
      col.b *= (1.0 - uTemperature * 0.16);

      // Saturation adjustment
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Subtle cinematic edge vignette
      vec2 d = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.32, 0.88, dot(d, d) * 2.4) * uVignette;
      col *= vig;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

export interface PostPipelineHandle {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  gradingPass: ShaderPass;
  setBloom: (tier: TierOption) => void;
  setGrading: (profileKey: 'night_city' | 'temple' | 'menu' | 'select') => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  dispose: () => void;
}

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  bloomTier: TierOption,
  arenaId: ArenaId,
): PostPipelineHandle {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  // Half-resolution bloom target for smooth mobile GPU performance
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.42,
    0.35,
    0.88,
  );
  composer.addPass(bloomPass);

  const gradingPass = new ShaderPass(ColorGradingShader);
  composer.addPass(gradingPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let activeBloomScale = 0.5;
  const setBloom = (tier: TierOption) => {
    if (tier === 'off') {
      bloomPass.enabled = false;
    } else if (tier === 'low') {
      bloomPass.enabled = true;
      activeBloomScale = 0.25;
      bloomPass.strength = 0.24;
      bloomPass.radius = 0.25;
      bloomPass.threshold = 0.94;
    } else if (tier === 'medium') {
      bloomPass.enabled = true;
      activeBloomScale = 0.35;
      bloomPass.strength = 0.38;
      bloomPass.radius = 0.32;
      bloomPass.threshold = 0.88;
    } else {
      bloomPass.enabled = true;
      activeBloomScale = 0.5;
      bloomPass.strength = 0.54;
      bloomPass.radius = 0.42;
      bloomPass.threshold = 0.82;
    }
  };

  const setGrading = (key: 'night_city' | 'temple' | 'menu' | 'select') => {
    const p = COLOR_GRADING_PROFILES[key] || COLOR_GRADING_PROFILES.night_city;
    gradingPass.uniforms.uExposure.value = p.exposure;
    gradingPass.uniforms.uContrast.value = p.contrast;
    gradingPass.uniforms.uSaturation.value = p.saturation;
    gradingPass.uniforms.uTemperature.value = p.temperature;
    gradingPass.uniforms.uShadowLift.value = p.shadowLift;
    gradingPass.uniforms.uHighlightTrim.value = p.highlightTrim;
    gradingPass.uniforms.uVignette.value = p.vignette;
  };

  setBloom(bloomTier);
  setGrading(arenaId);

  return {
    composer,
    bloomPass,
    gradingPass,
    setBloom,
    setGrading,
    resize: (w: number, h: number, pr: number) => {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloomPass.resolution.set(
        Math.max(1, Math.floor(w * activeBloomScale)),
        Math.max(1, Math.floor(h * activeBloomScale)),
      );
    },
    dispose: () => {
      bloomPass.dispose();
      composer.dispose();
    },
  };
}
