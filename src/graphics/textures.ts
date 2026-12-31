import * as THREE from 'three';
import { fbm2D } from './noiseAndMaps';

export function getTextureResolution(quality: 'low' | 'medium' | 'high'): number {
  return quality === 'low' ? 256 : quality === 'medium' ? 512 : 1024;
}

export function createCityFloorTexture(
  maxAnisotropy: number,
  size = 1024,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const s = size / 1024;

  // fBm weathered concrete base
  const img = ctx.createImageData(size, size);
  const octaves = size <= 256 ? 2 : 4;
  const dampOct = size <= 256 ? 2 : 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D((x / size) * 14, (y / size) * 14, octaves, 311);
      const damp = fbm2D((x / size) * 5, (y / size) * 5, dampOct, 1201);
      const wear = damp > 0.58 ? 0.8 : 1.0;
      const base = (19 + n * 24) * wear;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(base);
      img.data[idx + 1] = Math.round(base + 5);
      img.data[idx + 2] = Math.round(base + 14);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Structural concrete slab joints
  ctx.strokeStyle = 'rgba(8, 11, 18, 0.92)';
  ctx.lineWidth = Math.max(1.5, 4 * s);
  const step = size / 8;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Helipad center ring & hazard stripes
  const cx = size / 2;
  const cy = size / 2;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = Math.max(2, 10 * s);
  ctx.beginPath();
  ctx.arc(cx, cy, 290 * s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.lineWidth = Math.max(2, 8 * s);
  ctx.setLineDash([28 * s, 18 * s]);
  ctx.beginPath();
  ctx.arc(cx, cy, 340 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center emblem chevron H
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.lineWidth = Math.max(2, 14 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 110 * s, cy - 110 * s);
  ctx.lineTo(cx - 110 * s, cy + 110 * s);
  ctx.moveTo(cx + 110 * s, cy - 110 * s);
  ctx.lineTo(cx + 110 * s, cy + 110 * s);
  ctx.moveTo(cx - 110 * s, cy);
  ctx.lineTo(cx + 110 * s, cy);
  ctx.stroke();

  // Outer caution border
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
  ctx.lineWidth = Math.max(2, 12 * s);
  ctx.strokeRect(28 * s, 28 * s, size - 56 * s, size - 56 * s);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingWindowTexture(maxAnisotropy: number, tint: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1018';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 14; y < 500; y += 22) {
    const floorLit = Math.random() > 0.22;
    for (let x = 12; x < 244; x += 26) {
      const lit = floorLit && Math.random() > 0.38;
      if (lit) {
        ctx.fillStyle = Math.random() > 0.7 ? tint : 'rgba(255, 224, 178, 0.78)';
        ctx.fillRect(x, y, 16, 10);
      } else {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
        ctx.fillRect(x, y, 16, 10);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTempleFloorTexture(
  maxAnisotropy: number,
  size = 1024,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const s = size / 1024;

  // fBm sandstone courtyard base
  const img = ctx.createImageData(size, size);
  const octaves = size <= 256 ? 2 : 4;
  const grimeOct = size <= 256 ? 2 : 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D((x / size) * 16, (y / size) * 16, octaves, 809);
      const grime = fbm2D((x / size) * 6, (y / size) * 6, grimeOct, 277);
      const shade = 38 + n * 24 - grime * 10;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(shade + 16);
      img.data[idx + 1] = Math.round(shade + 7);
      img.data[idx + 2] = Math.round(shade);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Carved stone paving joints
  ctx.strokeStyle = 'rgba(18, 12, 9, 0.85)';
  ctx.lineWidth = Math.max(2, 6 * s);
  const block = size / 8;
  for (let i = 0; i <= size; i += block) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Center crimson & gold martial medallion
  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = 'rgba(127, 29, 29, 0.56)';
  ctx.beginPath();
  ctx.arc(cx, cy, 295 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
  ctx.lineWidth = Math.max(2, 10 * s);
  ctx.beginPath();
  ctx.arc(cx, cy, 295 * s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
  ctx.lineWidth = Math.max(1.5, 6 * s);
  ctx.beginPath();
  ctx.arc(cx, cy, 185 * s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.38)';
  ctx.lineWidth = Math.max(1.5, 5 * s);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 60 * s, cy + Math.sin(a) * 60 * s);
    ctx.lineTo(cx + Math.cos(a) * 290 * s, cy + Math.sin(a) * 290 * s);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(180, 83, 9, 0.68)';
  ctx.lineWidth = Math.max(2, 16 * s);
  ctx.strokeRect(24 * s, 24 * s, size - 48 * s, size - 48 * s);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

const arenaTexCache = new Map<string, THREE.CanvasTexture>();

export function getSharedCityFloorTexture(maxAnisotropy: number, size: number): THREE.CanvasTexture {
  const key = `city_floor:${size}`;
  let tex = arenaTexCache.get(key);
  if (!tex) {
    tex = createCityFloorTexture(maxAnisotropy, size);
    arenaTexCache.set(key, tex);
  }
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function getSharedTempleFloorTexture(maxAnisotropy: number, size: number): THREE.CanvasTexture {
  const key = `temple_floor:${size}`;
  let tex = arenaTexCache.get(key);
  if (!tex) {
    tex = createTempleFloorTexture(maxAnisotropy, size);
    arenaTexCache.set(key, tex);
  }
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function getSharedWindowTexture(maxAnisotropy: number, tint: string): THREE.CanvasTexture {
  const key = `win:${tint}`;
  let tex = arenaTexCache.get(key);
  if (!tex) {
    tex = createBuildingWindowTexture(maxAnisotropy, tint);
    arenaTexCache.set(key, tex);
  }
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function disposeSharedArenaTextureCaches(): void {
  arenaTexCache.forEach((t) => t.dispose());
  arenaTexCache.clear();
}
