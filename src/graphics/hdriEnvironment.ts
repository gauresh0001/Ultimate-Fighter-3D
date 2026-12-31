import * as THREE from 'three';
import { ArenaId } from '../game/types';

/**
 * Generates true HDR equirectangular environment maps (RGBA FloatDataTexture)
 * per arena so PBR metals, armor, clearcoat, and wet concrete receive realistic
 * colored skyline / dusk-lantern image-based lighting (IBL) with zero external HDR downloads.
 */
export function buildArenaHdriEnvironment(
  renderer: THREE.WebGLRenderer,
  arenaId: ArenaId,
): THREE.Texture {
  const width = 128;
  const height = 64;
  const data = new Float32Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height; // 0 = bottom (-Y), 1 = top (+Y)
    const theta = (1 - v) * Math.PI; // polar angle from +Y
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = u * Math.PI * 2;
      const dx = sinTheta * Math.cos(phi);
      const dy = cosTheta;
      const dz = sinTheta * Math.sin(phi);

      let r = 0;
      let g = 0;
      let b = 0;

      if (arenaId === 'night_city') {
        // Dark indigo zenith transitioning to luminous urban horizon haze
        const skyT = Math.max(0, dy);
        const horizon = Math.exp(-Math.abs(dy) * 7.5);
        r = 0.04 + horizon * 0.22 + (1 - skyT) * 0.05;
        g = 0.07 + horizon * 0.32 + (1 - skyT) * 0.06;
        b = 0.16 + horizon * 0.58;

        // Warm rooftop key softbox light lobe (HDR > 1.0)
        const keyDot = Math.max(0, dx * 0.48 + dy * 0.72 + dz * 0.5);
        const keyGlow = Math.pow(keyDot, 16) * 5.2;
        r += keyGlow * 1.0;
        g += keyGlow * 0.88;
        b += keyGlow * 0.72;

        // Cool electric cyan neon skyline bounce on left horizon
        const cyanDot = Math.max(0, -dx * 0.82 + (0.12 - Math.abs(dy)) * 1.1 - dz * 0.45);
        const cyanGlow = Math.pow(cyanDot, 10) * 3.4;
        r += cyanGlow * 0.15;
        g += cyanGlow * 0.72;
        b += cyanGlow * 1.15;

        // Warm amber city beacon bounce on right horizon
        const amberDot = Math.max(0, dx * 0.85 + (0.08 - Math.abs(dy)) * 1.1 - dz * 0.4);
        const amberGlow = Math.pow(amberDot, 10) * 2.8;
        r += amberGlow * 1.15;
        g += amberGlow * 0.56;
        b += amberGlow * 0.12;

        // Dark grounded bounce from wet asphalt deck
        if (dy < 0) {
          const bounce = 0.35;
          r *= bounce;
          g *= bounce;
          b *= bounce;
        }
      } else {
        // MARTIAL ARTS TEMPLE: golden dusk sky, low orange sun disc, crimson lantern bounce
        const horizon = Math.exp(-Math.abs(dy) * 5.5);
        const zenith = Math.max(0, dy);
        r = 0.18 + horizon * 0.78 + (1 - zenith) * 0.15;
        g = 0.10 + horizon * 0.34;
        b = 0.16 + zenith * 0.18;

        // Low blazing sunset solar disc behind torii gate
        const sunDot = Math.max(0, dy * 0.25 - dz * 0.96);
        const sunDisc = Math.pow(sunDot, 48) * 9.5 + Math.pow(sunDot, 6) * 1.6;
        r += sunDisc * 1.25;
        g += sunDisc * 0.62;
        b += sunDisc * 0.18;

        // Warm key directional skylight
        const keyDot = Math.max(0, dx * 0.55 + dy * 0.65 + dz * 0.52);
        const keyGlow = Math.pow(keyDot, 14) * 3.8;
        r += keyGlow * 1.05;
        g += keyGlow * 0.78;
        b += keyGlow * 0.48;

        // Subtle warm sandstone floor indirect bounce (GI approximation)
        if (dy < 0) {
          r = r * 0.45 + 0.12;
          g = g * 0.38 + 0.06;
          b = b * 0.28 + 0.03;
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const hdrTex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  hdrTex.mapping = THREE.EquirectangularReflectionMapping;
  hdrTex.magFilter = THREE.LinearFilter;
  hdrTex.minFilter = THREE.LinearFilter;
  hdrTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envMap = pmrem.fromEquirectangular(hdrTex).texture;
  hdrTex.dispose();
  pmrem.dispose();
  return envMap;
}
