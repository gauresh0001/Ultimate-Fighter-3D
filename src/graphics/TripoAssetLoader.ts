import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FighterId } from '../game/types';

export interface ImportedFighterModel {
  fighterId: FighterId;
  fileName: string;
  objectUrl: string;
  loadedAt: number;
}

const loader = new GLTFLoader();

/**
 * In-memory registry of user-imported Tripo-generated GLB/glTF fighter models.
 * No fake API endpoints are fabricated: models are loaded cleanly from local files.
 */
const importedModels = new Map<FighterId, ImportedFighterModel>();

export function registerTripoGlb(fighterId: FighterId, file: File): ImportedFighterModel {
  const prev = importedModels.get(fighterId);
  if (prev) {
    URL.revokeObjectURL(prev.objectUrl);
  }
  const entry: ImportedFighterModel = {
    fighterId,
    fileName: file.name,
    objectUrl: URL.createObjectURL(file),
    loadedAt: Date.now(),
  };
  importedModels.set(fighterId, entry);
  return entry;
}

export function clearTripoGlb(fighterId: FighterId): void {
  const prev = importedModels.get(fighterId);
  if (prev) {
    URL.revokeObjectURL(prev.objectUrl);
    importedModels.delete(fighterId);
  }
}

export function getImportedTripoModel(fighterId: FighterId): ImportedFighterModel | null {
  return importedModels.get(fighterId) || null;
}

export function listImportedTripoModels(): ImportedFighterModel[] {
  return Array.from(importedModels.values());
}

/**
 * Loads a registered Tripo GLB/glTF file, normalizes scale to ~1.9m fighter height,
 * grounds the bounding box bottom-center flush at y = 0, and enables PBR shadow flags.
 */
export async function loadNormalizedTripoGroup(
  objectUrl: string,
  targetHeight = 1.92,
  castShadow = true,
): Promise<THREE.Group> {
  const gltf = await loader.loadAsync(objectUrl);
  const root = new THREE.Group();
  const model = gltf.scene;

  model.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = castShadow;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = mat as THREE.MeshStandardMaterial;
          std.envMapIntensity = 1.15;
          if (std.normalMap) {
            std.normalScale.set(1.0, 1.0);
          }
        }
      });
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scaleFactor = size.y > 0.001 ? targetHeight / size.y : 1;
  model.scale.setScalar(scaleFactor);
  model.position.set(-center.x * scaleFactor, -box.min.y * scaleFactor, -center.z * scaleFactor);
  root.add(model);
  return root;
}
