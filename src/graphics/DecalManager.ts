import * as THREE from 'three';

export type DecalKind = 'scuff' | 'scorch' | 'crack' | 'dust';

function createDecalTexture(kind: DecalKind): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  if (kind === 'scuff') {
    const grad = ctx.createRadialGradient(c, c, 4, c, c, c * 0.85);
    grad.addColorStop(0, 'rgba(15, 18, 24, 0.55)');
    grad.addColorStop(0.5, 'rgba(20, 22, 26, 0.25)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c, c, 46, 20, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'dust') {
    const grad = ctx.createRadialGradient(c, c, 6, c, c, c * 0.9);
    grad.addColorStop(0, 'rgba(210, 205, 195, 0.42)');
    grad.addColorStop(0.6, 'rgba(150, 145, 138, 0.16)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (kind === 'scorch') {
    // Blood-free impact scorch / energy blast mark
    const grad = ctx.createRadialGradient(c, c, 4, c, c, c * 0.9);
    grad.addColorStop(0, 'rgba(12, 10, 14, 0.85)');
    grad.addColorStop(0.45, 'rgba(234, 88, 12, 0.45)');
    grad.addColorStop(0.75, 'rgba(30, 24, 28, 0.2)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else {
    // Radial combat floor crack lines
    ctx.strokeStyle = 'rgba(8, 10, 14, 0.78)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const len = 26 + Math.random() * 32;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.cos(a) * len * 0.5 + (Math.random() - 0.5) * 10, c + Math.sin(a) * len * 0.5);
      ctx.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c, c, 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DecalEntry {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  baseOpacity: number;
}

/**
 * Ring-buffered 3D decal system positioned flush on the arena mat using
 * polygonOffset to prevent Z-fighting while capping active GPU draw calls.
 */
export class DecalManager {
  private readonly group = new THREE.Group();
  private readonly textures: Record<DecalKind, THREE.CanvasTexture>;
  private readonly geometry = new THREE.PlaneGeometry(1, 1);
  private readonly pool: DecalEntry[] = [];
  private cursor = 0;
  private readonly maxDecals = 26;
  private activeCap = 26;

  constructor(scene: THREE.Scene) {
    this.textures = {
      scuff: createDecalTexture('scuff'),
      scorch: createDecalTexture('scorch'),
      crack: createDecalTexture('crack'),
      dust: createDecalTexture('dust'),
    };
    scene.add(this.group);

    for (let i = 0; i < this.maxDecals; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.scuff,
        transparent: true,
        depthWrite: false,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.geometry, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.015;
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({ mesh, age: 0, maxAge: 14, baseOpacity: 0.7 });
    }
  }

  public setQuality(quality: 'low' | 'medium' | 'high'): void {
    this.activeCap = quality === 'low' ? 10 : quality === 'medium' ? 18 : this.maxDecals;
    if (this.cursor >= this.activeCap) this.cursor = 0;
    for (let i = this.activeCap; i < this.maxDecals; i++) {
      this.pool[i].mesh.visible = false;
    }
  }

  public spawn(kind: DecalKind, x: number, z: number, scale: number, maxAge = 16): void {
    const entry = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.activeCap;

    const mat = entry.mesh.material as THREE.MeshBasicMaterial;
    // Swapping between pre-bound CanvasTextures does NOT require mat.needsUpdate = true
    mat.map = this.textures[kind];

    entry.baseOpacity = kind === 'dust' ? 0.55 : kind === 'scorch' ? 0.88 : 0.72;
    mat.opacity = entry.baseOpacity;
    entry.age = 0;
    entry.maxAge = maxAge;
    entry.mesh.position.set(x, 0.016 + this.cursor * 0.0002, z);
    entry.mesh.rotation.z = Math.random() * Math.PI * 2;
    entry.mesh.scale.set(scale, scale, 1);
    entry.mesh.visible = true;
  }

  public seedArenaWear(arenaId: 'night_city' | 'temple'): void {
    this.clear();
    const wearPositions: Array<{ x: number; z: number; s: number; k: DecalKind }> = [
      { x: -3.2, z: -0.4, s: 1.5, k: 'scuff' },
      { x: 2.9, z: 0.5, s: 1.4, k: 'scuff' },
      { x: -0.6, z: 0.1, s: 2.2, k: arenaId === 'temple' ? 'crack' : 'scuff' },
      { x: 4.5, z: -1.1, s: 1.8, k: 'dust' },
      { x: -5.1, z: 0.9, s: 1.6, k: 'dust' },
    ];
    for (const w of wearPositions) {
      this.spawn(w.k, w.x, w.z, w.s, 999);
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.activeCap; i++) {
      const entry = this.pool[i];
      if (!entry.mesh.visible || entry.maxAge > 500) continue;
      entry.age += dt;
      if (entry.age >= entry.maxAge) {
        entry.mesh.visible = false;
        continue;
      }
      const fadeStart = entry.maxAge * 0.6;
      if (entry.age > fadeStart) {
        const t = (entry.age - fadeStart) / (entry.maxAge - fadeStart);
        (entry.mesh.material as THREE.MeshBasicMaterial).opacity = entry.baseOpacity * (1 - t);
      }
    }
  }

  public clear(): void {
    for (const entry of this.pool) {
      entry.mesh.visible = false;
      entry.age = 0;
    }
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.geometry.dispose();
    Object.values(this.textures).forEach((t) => t.dispose());
    this.pool.forEach((e) => (e.mesh.material as THREE.Material).dispose());
  }
}
