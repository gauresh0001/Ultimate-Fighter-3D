import * as THREE from 'three';

/**
 * Deterministic 2D value noise + Fractal Brownian Motion (fBm)
 * plus Sobel height-to-tangent-space normal map generation.
 */
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, y: number, seed = 1337): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = smooth(xf);
  const v = smooth(yf);

  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm2D(x: number, y: number, octaves = 4, seed = 1337): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export function heightToNormalTexture(
  heights: Float32Array,
  size: number,
  strength: number,
  maxAnisotropy: number,
  repeat = 1,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sobel filter for tangent-space normal
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function scalarToLinearTexture(
  values: Float32Array,
  size: number,
  maxAnisotropy: number,
  repeat = 1,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface PbrMaterialMaps {
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
}

/**
 * Generates seamless tileable PBR fabric weave maps (normal, roughness, AO)
 * for martial arts uniforms, ninja wraps, and athletic gear.
 */
export function createFabricPbrMaps(size = 128, maxAnisotropy = 4): PbrMaterialMaps {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = x / size;
      const v = y / size;
      const warp = Math.sin(u * Math.PI * 32) * 0.5 + 0.5;
      const weft = Math.sin(v * Math.PI * 32) * 0.5 + 0.5;
      const weave = ((Math.floor(u * 16) + Math.floor(v * 16)) % 2 === 0 ? warp : weft);
      const grit = fbm2D(u * 8, v * 8, 3, 211);
      h[i] = weave * 0.65 + grit * 0.35;
      rough[i] = 0.68 + (1 - weave) * 0.22 + (grit - 0.5) * 0.08;
      ao[i] = 0.72 + weave * 0.28;
    }
  }

  const normalMap = heightToNormalTexture(h, size, 1.8, maxAnisotropy, 3);
  const roughnessMap = scalarToLinearTexture(rough, size, maxAnisotropy, 3);
  const aoMap = scalarToLinearTexture(ao, size, maxAnisotropy, 3);
  return {
    normalMap,
    roughnessMap,
    aoMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
    },
  };
}

/**
 * Generates brushed forged-metal PBR maps for armor, bracers, pauldrons, and arena rails.
 */
export function createBrushedMetalPbrMaps(size = 128, maxAnisotropy = 4): PbrMaterialMaps {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = x / size;
      const v = y / size;
      const streak = fbm2D(u * 3, v * 28, 3, 509);
      const scratch = fbm2D(u * 14, v * 14, 2, 919);
      h[i] = streak * 0.7 + scratch * 0.3;
      rough[i] = 0.18 + streak * 0.22 + scratch * 0.12;
      ao[i] = 0.8 + h[i] * 0.2;
    }
  }

  const normalMap = heightToNormalTexture(h, size, 1.35, maxAnisotropy, 2);
  const roughnessMap = scalarToLinearTexture(rough, size, maxAnisotropy, 2);
  const aoMap = scalarToLinearTexture(ao, size, maxAnisotropy, 2);
  return {
    normalMap,
    roughnessMap,
    aoMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
    },
  };
}

/**
 * Generates subtle micro-relief skin PBR maps (pores/subtle tonal variation).
 */
export function createSkinMicroMaps(size = 128, maxAnisotropy = 4): PbrMaterialMaps {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = x / size;
      const v = y / size;
      const fine = fbm2D(u * 22, v * 22, 3, 733);
      h[i] = fine;
      rough[i] = 0.44 + fine * 0.18;
      ao[i] = 0.88 + fine * 0.12;
    }
  }

  const normalMap = heightToNormalTexture(h, size, 0.55, maxAnisotropy, 2);
  const roughnessMap = scalarToLinearTexture(rough, size, maxAnisotropy, 2);
  const aoMap = scalarToLinearTexture(ao, size, maxAnisotropy, 2);
  return {
    normalMap,
    roughnessMap,
    aoMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
    },
  };
}

/**
 * Generates detailed arena floor PBR maps (normal, roughness, AO) matched to slab/stone grids.
 */
export function createFloorPbrMaps(
  kind: 'city' | 'temple',
  size = 256,
  maxAnisotropy = 4,
): PbrMaterialMaps {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  const tiles = 8;
  const octaves = size <= 128 ? 2 : 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = x / size;
      const v = y / size;
      const tu = (u * tiles) % 1;
      const tv = (v * tiles) % 1;
      const seam = tu < 0.04 || tu > 0.96 || tv < 0.04 || tv > 0.96;
      const n = fbm2D(u * 16, v * 16, octaves, kind === 'city' ? 401 : 809);
      const puddle = fbm2D(u * 5, v * 5, size <= 128 ? 2 : 3, 1201);

      if (kind === 'city') {
        h[i] = seam ? 0.1 : 0.45 + n * 0.45;
        // Subtle damp patches on rooftop concrete reflect neon/HDRI sky
        rough[i] = seam ? 0.92 : puddle > 0.58 ? 0.16 + n * 0.12 : 0.58 + n * 0.25;
        ao[i] = seam ? 0.32 : 0.78 + n * 0.22;
      } else {
        h[i] = seam ? 0.08 : 0.5 + n * 0.42;
        rough[i] = seam ? 0.96 : 0.65 + n * 0.26;
        ao[i] = seam ? 0.28 : 0.72 + n * 0.28;
      }
    }
  }

  const normalMap = heightToNormalTexture(h, size, kind === 'city' ? 2.6 : 3.2, maxAnisotropy, 1);
  const roughnessMap = scalarToLinearTexture(rough, size, maxAnisotropy, 1);
  const aoMap = scalarToLinearTexture(ao, size, maxAnisotropy, 1);
  return {
    normalMap,
    roughnessMap,
    aoMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
    },
  };
}

const pbrMapCache = new Map<string, PbrMaterialMaps>();

export function getSharedFabricPbrMaps(size = 128, maxAnisotropy = 4): PbrMaterialMaps {
  const key = `fabric:${size}`;
  let maps = pbrMapCache.get(key);
  if (!maps) {
    maps = createFabricPbrMaps(size, maxAnisotropy);
    pbrMapCache.set(key, maps);
  }
  return maps;
}

export function getSharedMetalPbrMaps(size = 128, maxAnisotropy = 4): PbrMaterialMaps {
  const key = `metal:${size}`;
  let maps = pbrMapCache.get(key);
  if (!maps) {
    maps = createBrushedMetalPbrMaps(size, maxAnisotropy);
    pbrMapCache.set(key, maps);
  }
  return maps;
}

export function getSharedSkinMicroMaps(size = 128, maxAnisotropy = 4): PbrMaterialMaps {
  const key = `skin:${size}`;
  let maps = pbrMapCache.get(key);
  if (!maps) {
    maps = createSkinMicroMaps(size, maxAnisotropy);
    pbrMapCache.set(key, maps);
  }
  return maps;
}

export function getSharedFloorPbrMaps(
  kind: 'city' | 'temple',
  size = 256,
  maxAnisotropy = 4,
): PbrMaterialMaps {
  const key = `floor:${kind}:${size}`;
  let maps = pbrMapCache.get(key);
  if (!maps) {
    maps = createFloorPbrMaps(kind, size, maxAnisotropy);
    pbrMapCache.set(key, maps);
  }
  return maps;
}

export function disposeSharedPbrCaches(): void {
  pbrMapCache.forEach((m) => m.dispose());
  pbrMapCache.clear();
}
