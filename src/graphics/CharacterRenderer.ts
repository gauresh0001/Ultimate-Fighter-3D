import * as THREE from 'three';
import {
  AnimState,
  ArenaId,
  ATTACK_DATA,
  FIGHTERS,
  FighterId,
  FighterState,
  GraphicsQuality,
} from '../game/types';
import {
  getSharedFabricPbrMaps,
  getSharedMetalPbrMaps,
  getSharedSkinMicroMaps,
} from './noiseAndMaps';

export interface FighterShaderUniforms {
  uTime: { value: number };
  uRimColor: { value: THREE.Color };
  uRimIntensity: { value: number };
  uSssIntensity: { value: number };
  uWindStrength: { value: number };
}

export interface FighterRig {
  id: FighterId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  tripoHolder: THREE.Group;
  hasTripoModel: boolean;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  auraMesh: THREE.Mesh;
  blockShield: THREE.Mesh;
  scarfTail: THREE.Group | null;
  shadowPlane: THREE.Mesh;
  uniforms: FighterShaderUniforms;
  disposables: Array<{ dispose: () => void }>;
}

function attachAoUv(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.attributes.uv && !geo.attributes.uv1) {
    geo.setAttribute('uv1', geo.attributes.uv);
  }
  return geo;
}

/**
 * Injects view-dependent Fresnel rim lighting + optional SSS wrap approximation
 * + optional cloth vertex wind into a standard/physical PBR material while
 * preserving Three.js shadows, HDRI reflections, and normal mapping.
 */
function enhancePbrShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: FighterShaderUniforms,
  opts: { sss?: boolean; wind?: boolean; tag: string },
): void {
  mat.customProgramCacheKey = () => `uf3d_${opts.tag}_${opts.sss ? 'sss' : ''}_${opts.wind ? 'wind' : ''}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimIntensity = uniforms.uRimIntensity;
    shader.uniforms.uSssIntensity = uniforms.uSssIntensity;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;

    if (opts.wind) {
      shader.vertexShader = `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float windWeight = smoothstep(0.0, 0.35, abs(transformed.z) + abs(transformed.y) * 0.6);
        transformed.x += sin(uTime * 5.2 + transformed.z * 9.0 + transformed.y * 4.0) * 0.045 * uWindStrength * windWeight;
        transformed.y += cos(uTime * 3.8 + transformed.z * 6.0) * 0.02 * uWindStrength * windWeight;
        `,
      );
    }

    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimIntensity;\nuniform float uSssIntensity;\n` +
      shader.fragmentShader;

    const rimChunk = `
      vec3 fViewDir = normalize(vViewPosition);
      float fNdotV = max(dot(normalize(normal), fViewDir), 0.0);
      float fresnelTerm = pow(1.0 - fNdotV, 3.0);
      outgoingLight += uRimColor * fresnelTerm * uRimIntensity;
      ${
        opts.sss
          ? `
      // Mobile-friendly warm subsurface scattering wrap approximation on exposed skin
      float sssMask = pow(clamp(1.0 - fNdotV, 0.0, 1.0), 1.65);
      outgoingLight += vec3(0.95, 0.28, 0.14) * diffuseColor.rgb * sssMask * uSssIntensity;
      `
          : ''
      }
    `;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `${rimChunk}\n#include <opaque_fragment>`,
    );
  };
}

export function buildFighterRig(
  id: FighterId,
  shadowTexture: THREE.Texture,
  castShadow: boolean,
  maxAnisotropy = 4,
  quality: GraphicsQuality = 'high',
): FighterRig {
  const spec = FIGHTERS[id];
  const { palette, scale } = spec;
  const disposables: Array<{ dispose: () => void }> = [];
  const isLow = quality === 'low';
  const isHigh = quality === 'high';
  const aniso = isLow ? 1 : quality === 'medium' ? Math.min(4, maxAnisotropy) : maxAnisotropy;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    if (!isLow) attachAoUv(g);
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Shared cached PBR maps (not disposed when switching fighters)
  const fabricMaps = isLow ? null : getSharedFabricPbrMaps(128, aniso);
  const metalMaps = isLow ? null : getSharedMetalPbrMaps(128, aniso);
  const skinMaps = isLow ? null : getSharedSkinMicroMaps(128, aniso);

  const uniforms: FighterShaderUniforms = {
    uTime: { value: 0 },
    uRimColor: { value: new THREE.Color('#38bdf8') },
    uRimIntensity: { value: 0.42 },
    uSssIntensity: { value: 0.26 },
    uWindStrength: { value: 1.0 },
  };

  const makePrimary = (): THREE.MeshStandardMaterial => {
    if (isLow) {
      return new THREE.MeshStandardMaterial({
        color: palette.primary,
        roughness: id === 'titan' ? 0.5 : 0.82,
        metalness: id === 'titan' ? 0.42 : 0.06,
      });
    }
    const base = {
      color: palette.primary,
      roughness: id === 'titan' ? 0.55 : 0.85,
      metalness: id === 'titan' ? 0.42 : 0.06,
      normalMap: id === 'titan' ? metalMaps!.normalMap : fabricMaps!.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: id === 'titan' ? metalMaps!.roughnessMap : fabricMaps!.roughnessMap,
      aoMap: id === 'titan' ? metalMaps!.aoMap : fabricMaps!.aoMap,
      aoMapIntensity: 0.75,
    };
    return isHigh
      ? new THREE.MeshPhysicalMaterial({
          ...base,
          sheen: id === 'titan' ? 0.0 : 0.42,
          sheenRoughness: 0.65,
          sheenColor: new THREE.Color(palette.accent).lerp(new THREE.Color('#ffffff'), 0.4),
          clearcoat: id === 'titan' ? 0.35 : 0.0,
          clearcoatRoughness: 0.32,
        })
      : new THREE.MeshStandardMaterial(base);
  };

  const primaryMat = trackMat(makePrimary());
  if (!isLow) enhancePbrShader(primaryMat, uniforms, { tag: `${id}_pri` });

  const secondaryMat = trackMat(
    isLow
      ? new THREE.MeshStandardMaterial({
          color: palette.secondary,
          roughness: 0.76,
          metalness: id === 'shadow' ? 0.26 : 0.14,
        })
      : isHigh
        ? new THREE.MeshPhysicalMaterial({
            color: palette.secondary,
            roughness: 0.78,
            metalness: id === 'shadow' ? 0.26 : 0.14,
            normalMap: fabricMaps!.normalMap,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: fabricMaps!.roughnessMap,
            aoMap: fabricMaps!.aoMap,
            aoMapIntensity: 0.7,
            sheen: 0.3,
            sheenRoughness: 0.7,
          })
        : new THREE.MeshStandardMaterial({
            color: palette.secondary,
            roughness: 0.78,
            metalness: id === 'shadow' ? 0.26 : 0.14,
            normalMap: fabricMaps!.normalMap,
            roughnessMap: fabricMaps!.roughnessMap,
          }),
  );
  if (!isLow) enhancePbrShader(secondaryMat, uniforms, { tag: `${id}_sec` });

  const clothWindMat = trackMat(
    isLow
      ? new THREE.MeshStandardMaterial({
          color: id === 'blaze' ? palette.primary : palette.accent,
          roughness: 0.8,
          metalness: 0.05,
        })
      : isHigh
        ? new THREE.MeshPhysicalMaterial({
            color: id === 'blaze' ? palette.primary : palette.accent,
            roughness: 0.82,
            metalness: 0.05,
            normalMap: fabricMaps!.normalMap,
            normalScale: new THREE.Vector2(0.8, 0.8),
            sheen: 0.5,
          })
        : new THREE.MeshStandardMaterial({
            color: id === 'blaze' ? palette.primary : palette.accent,
            roughness: 0.82,
            metalness: 0.05,
            normalMap: fabricMaps!.normalMap,
          }),
  );
  if (!isLow) enhancePbrShader(clothWindMat, uniforms, { wind: true, tag: `${id}_wind` });

  const accentMat = trackMat(
    isLow
      ? new THREE.MeshStandardMaterial({
          color: palette.accent,
          roughness: 0.34,
          metalness: 0.82,
        })
      : isHigh
        ? new THREE.MeshPhysicalMaterial({
            color: palette.accent,
            roughness: 0.32,
            metalness: 0.84,
            normalMap: metalMaps!.normalMap,
            normalScale: new THREE.Vector2(0.55, 0.55),
            roughnessMap: metalMaps!.roughnessMap,
            aoMap: metalMaps!.aoMap,
            aoMapIntensity: 0.6,
            clearcoat: 0.45,
            clearcoatRoughness: 0.25,
          })
        : new THREE.MeshStandardMaterial({
            color: palette.accent,
            roughness: 0.32,
            metalness: 0.84,
            normalMap: metalMaps!.normalMap,
            roughnessMap: metalMaps!.roughnessMap,
          }),
  );
  if (!isLow) enhancePbrShader(accentMat, uniforms, { tag: `${id}_acc` });

  const skinMat = trackMat(
    isLow
      ? new THREE.MeshStandardMaterial({
          color: palette.skin,
          roughness: 0.64,
          metalness: 0.02,
        })
      : new THREE.MeshStandardMaterial({
          color: palette.skin,
          roughness: 0.62,
          metalness: 0.02,
          normalMap: skinMaps!.normalMap,
          normalScale: new THREE.Vector2(0.35, 0.35),
          roughnessMap: skinMaps!.roughnessMap,
          aoMap: skinMaps!.aoMap,
          aoMapIntensity: 0.5,
        }),
  );
  if (!isLow) enhancePbrShader(skinMat, uniforms, { sss: isHigh, tag: `${id}_skin` });

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.hair,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );
  if (!isLow) enhancePbrShader(hairMat, uniforms, { wind: id === 'nova', tag: `${id}_hair` });

  const metalMat = trackMat(
    isLow
      ? new THREE.MeshStandardMaterial({
          color: palette.metal,
          roughness: 0.26,
          metalness: 0.9,
        })
      : isHigh
        ? new THREE.MeshPhysicalMaterial({
            color: palette.metal,
            roughness: 0.24,
            metalness: 0.92,
            normalMap: metalMaps!.normalMap,
            normalScale: new THREE.Vector2(0.7, 0.7),
            roughnessMap: metalMaps!.roughnessMap,
            aoMap: metalMaps!.aoMap,
            aoMapIntensity: 0.65,
            clearcoat: 0.5,
            clearcoatRoughness: 0.18,
          })
        : new THREE.MeshStandardMaterial({
            color: palette.metal,
            roughness: 0.24,
            metalness: 0.92,
            normalMap: metalMaps!.normalMap,
            roughnessMap: metalMaps!.roughnessMap,
          }),
  );
  if (!isLow) enhancePbrShader(metalMat, uniforms, { tag: `${id}_met` });

  // Emissive HDR glow material (triggers selective bloom above threshold on GPU)
  const glowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.glow,
      emissive: palette.glow,
      emissiveIntensity: isLow ? 1.4 : 2.4,
      roughness: 0.15,
      metalness: 0.2,
      toneMapped: isLow,
    }),
  );

  const mkMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(trackGeo(geo), mat);
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    return m;
  };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Holder for optional user-imported Tripo GLB/glTF model
  const tripoHolder = new THREE.Group();
  tripoHolder.visible = false;
  bodyPivot.add(tripoHolder);

  // Soft contact AO + shadow disc grounded flush on mat
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.9 * scale.width, 1.3 * scale.bulk));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const hipHeight = 0.96 * scale.height;
  const hips = new THREE.Group();
  hips.position.y = hipHeight;
  bodyPivot.add(hips);

  const pelvis = mkMesh(new THREE.BoxGeometry(0.46 * scale.width, 0.22, 0.3 * scale.bulk), secondaryMat);
  hips.add(pelvis);

  const belt = mkMesh(new THREE.BoxGeometry(0.5 * scale.width, 0.08, 0.34 * scale.bulk), accentMat);
  belt.position.y = 0.07;
  hips.add(belt);

  const knot = mkMesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), accentMat);
  knot.position.set(0, 0.04, 0.19 * scale.bulk);
  hips.add(knot);
  const sashL = mkMesh(new THREE.BoxGeometry(0.06, 0.28, 0.03), clothWindMat);
  sashL.position.set(-0.05, -0.11, 0.19 * scale.bulk);
  sashL.rotation.z = 0.18;
  hips.add(sashL);
  const sashR = mkMesh(new THREE.BoxGeometry(0.06, 0.26, 0.03), clothWindMat);
  sashR.position.set(0.05, -0.1, 0.19 * scale.bulk);
  sashR.rotation.z = -0.22;
  hips.add(sashR);

  const torso = new THREE.Group();
  torso.position.y = 0.12;
  hips.add(torso);

  const waist = mkMesh(
    new THREE.CylinderGeometry(0.24 * scale.width, 0.2 * scale.width, 0.28, 12),
    id === 'blaze' ? skinMat : primaryMat,
  );
  waist.scale.set(1, 1, 0.72 * scale.bulk);
  waist.position.y = 0.14;
  torso.add(waist);

  const chest = mkMesh(new THREE.BoxGeometry(0.56 * scale.width, 0.38, 0.33 * scale.bulk), primaryMat);
  chest.position.y = 0.42;
  torso.add(chest);

  const lapelL = mkMesh(new THREE.BoxGeometry(0.1, 0.38, 0.06), secondaryMat);
  lapelL.position.set(-0.11 * scale.width, 0.42, 0.17 * scale.bulk);
  lapelL.rotation.z = -0.26;
  torso.add(lapelL);

  const lapelR = mkMesh(new THREE.BoxGeometry(0.1, 0.38, 0.06), secondaryMat);
  lapelR.position.set(0.11 * scale.width, 0.42, 0.17 * scale.bulk);
  lapelR.rotation.z = 0.26;
  torso.add(lapelR);

  const emblem = mkMesh(new THREE.OctahedronGeometry(id === 'titan' ? 0.1 : 0.072, 0), glowMat);
  emblem.scale.set(1, 1.15, 0.45);
  emblem.position.set(0, 0.45, 0.18 * scale.bulk);
  torso.add(emblem);

  const neck = mkMesh(new THREE.CylinderGeometry(0.08, 0.095, 0.12, 10), skinMat);
  neck.position.y = 0.65;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.8;
  torso.add(head);

  const skull = mkMesh(new THREE.BoxGeometry(0.24, 0.28, 0.25), id === 'shadow' ? secondaryMat : skinMat);
  skull.position.y = 0.04;
  head.add(skull);

  let scarfTail: THREE.Group | null = null;

  if (id === 'blaze') {
    const hair = mkMesh(new THREE.BoxGeometry(0.27, 0.12, 0.27), hairMat);
    hair.position.set(0, 0.17, -0.01);
    head.add(hair);
    for (let i = -1; i <= 1; i++) {
      const spike = mkMesh(new THREE.ConeGeometry(0.065, 0.16, 6), hairMat);
      spike.position.set(i * 0.075, 0.24, 0.02);
      spike.rotation.x = -0.3;
      head.add(spike);
    }
    const band = mkMesh(new THREE.BoxGeometry(0.265, 0.055, 0.275), primaryMat);
    band.position.set(0, 0.11, 0);
    head.add(band);
    scarfTail = new THREE.Group();
    scarfTail.position.set(0, 0.11, -0.14);
    const tail1 = mkMesh(new THREE.BoxGeometry(0.06, 0.04, 0.36), clothWindMat);
    tail1.position.set(-0.04, -0.04, -0.18);
    tail1.rotation.x = -0.3;
    const tail2 = mkMesh(new THREE.BoxGeometry(0.05, 0.04, 0.28), clothWindMat);
    tail2.position.set(0.05, -0.06, -0.14);
    tail2.rotation.x = -0.4;
    scarfTail.add(tail1, tail2);
    head.add(scarfTail);

    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.02, 0.02));
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#111827' }));
    const eL = new THREE.Mesh(eyeGeo, eyeMat);
    eL.position.set(-0.06, 0.04, 0.126);
    const eR = new THREE.Mesh(eyeGeo, eyeMat);
    eR.position.set(0.06, 0.04, 0.126);
    head.add(eL, eR);
  } else if (id === 'shadow') {
    const hood = mkMesh(new THREE.BoxGeometry(0.29, 0.31, 0.3), primaryMat);
    hood.position.set(0, 0.05, -0.01);
    head.add(hood);
    const visor = mkMesh(new THREE.BoxGeometry(0.22, 0.045, 0.05), glowMat);
    visor.position.set(0, 0.06, 0.145);
    head.add(visor);
    scarfTail = new THREE.Group();
    scarfTail.position.set(0, -0.09, -0.16);
    const tail = mkMesh(new THREE.BoxGeometry(0.14, 0.05, 0.58), clothWindMat);
    tail.position.set(0, -0.06, -0.28);
    tail.rotation.x = -0.22;
    scarfTail.add(tail);
    head.add(scarfTail);
  } else if (id === 'titan') {
    const flatTop = mkMesh(new THREE.BoxGeometry(0.26, 0.09, 0.27), hairMat);
    flatTop.position.set(0, 0.18, 0);
    head.add(flatTop);
    const jawGuard = mkMesh(new THREE.BoxGeometry(0.26, 0.1, 0.12), metalMat);
    jawGuard.position.set(0, -0.04, 0.09);
    head.add(jawGuard);
    const brow = mkMesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), glowMat);
    brow.position.set(0, 0.09, 0.125);
    head.add(brow);
  } else {
    const hairCap = mkMesh(new THREE.BoxGeometry(0.26, 0.14, 0.27), hairMat);
    hairCap.position.set(0, 0.15, -0.01);
    head.add(hairCap);
    const band = mkMesh(new THREE.BoxGeometry(0.265, 0.045, 0.27), glowMat);
    band.position.set(0, 0.09, 0.01);
    head.add(band);
    scarfTail = new THREE.Group();
    scarfTail.position.set(0, 0.16, -0.14);
    const pony = mkMesh(new THREE.ConeGeometry(0.08, 0.44, 7), hairMat);
    pony.rotation.x = -Math.PI * 0.68;
    pony.position.set(0, -0.06, -0.18);
    scarfTail.add(pony);
    head.add(scarfTail);
  }

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.34 * scale.width), 0.56, 0);
    torso.add(shoulder);

    const pauldron = mkMesh(
      new THREE.BoxGeometry(0.18 * scale.bulk, 0.15, 0.2 * scale.bulk),
      id === 'titan' ? metalMat : secondaryMat,
    );
    pauldron.position.y = 0.03;
    shoulder.add(pauldron);

    const upperArm = mkMesh(
      new THREE.CylinderGeometry(0.08 * scale.bulk, 0.068 * scale.bulk, 0.34, 10),
      id === 'blaze' || id === 'titan' ? skinMat : primaryMat,
    );
    upperArm.position.y = -0.18;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.34;
    shoulder.add(elbow);

    const forearm = mkMesh(
      new THREE.CylinderGeometry(0.072 * scale.bulk, 0.062 * scale.bulk, 0.3, 10),
      id === 'titan' ? metalMat : secondaryMat,
    );
    forearm.position.y = -0.15;
    elbow.add(forearm);

    const bracerRing = mkMesh(new THREE.BoxGeometry(0.14 * scale.bulk, 0.06, 0.14 * scale.bulk), accentMat);
    bracerRing.position.y = -0.25;
    elbow.add(bracerRing);

    const fist = mkMesh(
      new THREE.BoxGeometry(0.13 * scale.bulk, 0.13 * scale.bulk, 0.14 * scale.bulk),
      id === 'blaze' ? primaryMat : id === 'titan' ? accentMat : secondaryMat,
    );
    fist.position.set(0, -0.33, 0.02);
    elbow.add(fist);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * (0.14 * scale.width), -0.06, 0);
    hips.add(hip);

    const thigh = mkMesh(
      new THREE.CylinderGeometry(0.115 * scale.bulk, 0.09 * scale.bulk, 0.46 * scale.height, 10),
      primaryMat,
    );
    thigh.position.y = -0.23 * scale.height;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.45 * scale.height;
    hip.add(knee);

    const shin = mkMesh(
      new THREE.CylinderGeometry(0.09 * scale.bulk, 0.072 * scale.bulk, 0.42 * scale.height, 10),
      id === 'nova' ? metalMat : secondaryMat,
    );
    shin.position.y = -0.21 * scale.height;
    knee.add(shin);

    const guard = mkMesh(
      new THREE.BoxGeometry(0.12 * scale.bulk, 0.24 * scale.height, 0.07),
      accentMat,
    );
    guard.position.set(0, -0.2 * scale.height, 0.07 * scale.bulk);
    knee.add(guard);

    const boot = mkMesh(
      new THREE.BoxGeometry(0.15 * scale.bulk, 0.1, 0.27),
      id === 'nova' ? primaryMat : secondaryMat,
    );
    boot.position.set(0, -0.42 * scale.height, 0.065);
    knee.add(boot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // HDR emissive aura ring (triggers bloom on special attacks)
  const auraGeo = trackGeo(new THREE.TorusGeometry(0.88, 0.065, 10, 32));
  const auraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.glow).multiplyScalar(2.2),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.rotation.x = Math.PI / 2;
  auraMesh.position.y = 0.95;
  root.add(auraMesh);

  // Block energy shield
  const shieldGeo = trackGeo(new THREE.BoxGeometry(0.85, 1.35, 0.08));
  const shieldMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8').multiplyScalar(1.8),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const blockShield = new THREE.Mesh(shieldGeo, shieldMat);
  blockShield.position.set(0, 1.05, 0.56);
  bodyPivot.add(blockShield);

  return {
    id,
    root,
    bodyPivot,
    tripoHolder,
    hasTripoModel: false,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    auraMesh,
    blockShield,
    scarfTail,
    shadowPlane,
    uniforms,
    disposables,
  };
}

export function setRigTripoModel(rig: FighterRig, modelGroup: THREE.Group | null): void {
  while (rig.tripoHolder.children.length > 0) {
    rig.tripoHolder.remove(rig.tripoHolder.children[0]);
  }
  if (modelGroup) {
    rig.tripoHolder.add(modelGroup);
    rig.tripoHolder.visible = true;
    rig.hips.visible = false;
    rig.hasTripoModel = true;
  } else {
    rig.tripoHolder.visible = false;
    rig.hips.visible = true;
    rig.hasTripoModel = false;
  }
}

export function applyRigArenaLightingProfile(
  rig: FighterRig,
  arenaId: ArenaId,
  aoQuality: 'off' | 'low' | 'medium' | 'high',
): void {
  if (arenaId === 'night_city') {
    rig.uniforms.uRimColor.value.set('#38bdf8');
  } else {
    rig.uniforms.uRimColor.value.set('#f59e0b');
  }
  const shadowMat = rig.shadowPlane.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = aoQuality === 'off' ? 0.35 : aoQuality === 'low' ? 0.56 : aoQuality === 'medium' ? 0.72 : 0.86;
}

interface PoseTarget {
  hipsY: number;
  hipsZ: number;
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  headX: number;
  lShX: number;
  lShZ: number;
  lElX: number;
  rShX: number;
  rShZ: number;
  rElX: number;
  lHipX: number;
  lKneeX: number;
  rHipX: number;
  rKneeX: number;
  bodyRotX: number;
  bodyRotY: number;
}

function getPose(state: AnimState, t: number, hipBaseY: number): PoseTarget {
  const breathe = Math.sin(t * 4.5);
  const walkSin = Math.sin(t * 9.5);
  const runSin = Math.sin(t * 14);

  const base: PoseTarget = {
    hipsY: hipBaseY + Math.abs(breathe) * 0.025,
    hipsZ: 0,
    torsoX: 0.08,
    torsoY: 0.22,
    torsoZ: 0,
    headX: -0.05,
    lShX: -1.15,
    lShZ: -0.22,
    lElX: -1.35,
    rShX: -0.95,
    rShZ: 0.25,
    rElX: -1.55,
    lHipX: -0.18,
    lKneeX: 0.34,
    rHipX: 0.22,
    rKneeX: 0.22,
    bodyRotX: 0,
    bodyRotY: 0,
  };

  switch (state) {
    case 'idle':
      return {
        ...base,
        lShX: -1.15 + breathe * 0.06,
        rShX: -0.95 - breathe * 0.06,
        torsoX: 0.08 + breathe * 0.03,
      };
    case 'walk':
      return {
        ...base,
        hipsY: hipBaseY + Math.abs(walkSin) * 0.04,
        torsoX: 0.14,
        lHipX: walkSin * 0.55,
        lKneeX: Math.max(0.08, -walkSin * 0.55 + 0.18),
        rHipX: -walkSin * 0.55,
        rKneeX: Math.max(0.08, walkSin * 0.55 + 0.18),
        lShX: -1.05 - walkSin * 0.25,
        rShX: -0.95 + walkSin * 0.25,
      };
    case 'run':
      return {
        ...base,
        hipsY: hipBaseY - 0.04 + Math.abs(runSin) * 0.07,
        torsoX: 0.36,
        lHipX: runSin * 0.85,
        lKneeX: Math.max(0.15, -runSin * 0.8 + 0.25),
        rHipX: -runSin * 0.85,
        rKneeX: Math.max(0.15, runSin * 0.8 + 0.25),
        lShX: -0.6 - runSin * 0.5,
        rShX: -0.6 + runSin * 0.5,
      };
    case 'back':
      return {
        ...base,
        torsoX: -0.06,
        lHipX: -walkSin * 0.42,
        lKneeX: 0.32,
        rHipX: walkSin * 0.42,
        rKneeX: 0.32,
      };
    case 'punch': {
      const d = ATTACK_DATA.punch;
      const ext = t < d.startup ? t / d.startup : t < d.startup + d.active ? 1 : Math.max(0, 1 - (t - d.startup - d.active) / d.recovery);
      return {
        ...base,
        torsoY: -0.58 * ext,
        torsoX: 0.16 + 0.12 * ext,
        lShX: -1.55 * ext - 0.85 * (1 - ext),
        lElX: -0.15 * ext - 1.3 * (1 - ext),
        rShX: -0.85,
        rElX: -1.75,
        lHipX: -0.35 * ext,
        rHipX: 0.35 * ext,
      };
    }
    case 'heavy_punch': {
      const d = ATTACK_DATA.heavy_punch;
      const total = d.startup + d.active + d.recovery;
      const p = Math.min(1, t / total);
      const windup = p < 0.3;
      const strike = p >= 0.3 && p < 0.62;
      return {
        ...base,
        torsoY: windup ? -0.75 : strike ? 0.92 : 0.22,
        torsoX: strike ? 0.32 : 0.05,
        hipsZ: strike ? 0.18 : -0.1,
        rShX: windup ? -0.45 : strike ? -1.65 : -0.95,
        rShZ: windup ? 0.65 : 0.05,
        rElX: windup ? -1.6 : strike ? -0.08 : -1.45,
        lShX: -1.1,
        lElX: -1.85,
        lHipX: strike ? -0.52 : -0.18,
        rHipX: strike ? 0.52 : 0.2,
      };
    }
    case 'kick': {
      const d = ATTACK_DATA.kick;
      const ext = t < d.startup ? t / d.startup : t < d.startup + d.active ? 1 : Math.max(0, 1 - (t - d.startup - d.active) / d.recovery);
      return {
        ...base,
        torsoX: -0.28 * ext,
        torsoY: -0.45 * ext,
        rHipX: -1.55 * ext,
        rKneeX: 0.05 * ext + 0.3 * (1 - ext),
        lHipX: 0.2 * ext,
        lKneeX: 0.18,
        lShX: -0.8,
        rShX: -0.35,
      };
    }
    case 'heavy_kick': {
      const d = ATTACK_DATA.heavy_kick;
      const total = d.startup + d.active + d.recovery;
      const p = Math.min(1, t / total);
      const spin = p < 0.68 ? Math.sin(p * Math.PI * 1.4) : 0;
      return {
        ...base,
        bodyRotY: p < 0.72 ? p * Math.PI * 1.85 : 0,
        torsoX: -0.42 * spin,
        rHipX: -1.92 * Math.max(0.2, spin),
        rKneeX: 0.08,
        lHipX: 0.28,
        lKneeX: 0.12,
        lShX: -0.65,
        rShX: -0.25,
      };
    }
    case 'special': {
      const d = ATTACK_DATA.special;
      const total = d.startup + d.active + d.recovery;
      const p = Math.min(1, t / total);
      const charge = p < 0.3;
      return {
        ...base,
        hipsY: hipBaseY + (charge ? -0.14 : 0.18 * Math.sin(p * Math.PI)),
        torsoX: charge ? 0.35 : -0.12,
        torsoY: charge ? -0.8 : 0.6,
        lShX: charge ? -0.4 : -1.75,
        rShX: charge ? -0.4 : -1.75,
        lElX: charge ? -1.9 : -0.12,
        rElX: charge ? -1.9 : -0.12,
        lHipX: -0.4,
        rHipX: 0.35,
      };
    }
    case 'block':
      return {
        ...base,
        hipsY: hipBaseY - 0.08,
        torsoX: 0.18,
        torsoY: 0,
        lShX: -1.55,
        lShZ: 0.35,
        lElX: -1.65,
        rShX: -1.55,
        rShZ: -0.35,
        rElX: -1.65,
        lHipX: -0.32,
        lKneeX: 0.56,
        rHipX: 0.26,
        rKneeX: 0.48,
      };
    case 'jump':
      return {
        ...base,
        torsoX: 0.2,
        lHipX: -0.85,
        lKneeX: 1.35,
        rHipX: -0.55,
        rKneeX: 1.15,
        lShX: -1.45,
        rShX: -1.15,
      };
    case 'jump_attack':
      return {
        ...base,
        torsoX: -0.22,
        rHipX: -1.62,
        rKneeX: 0.08,
        lHipX: -0.75,
        lKneeX: 1.45,
        lShX: -0.7,
        rShX: -0.4,
      };
    case 'hit':
      return {
        ...base,
        torsoX: -0.38,
        headX: -0.42,
        lShX: -0.55,
        rShX: -0.45,
        lElX: -0.6,
        rElX: -0.5,
      };
    case 'knockback':
      return {
        ...base,
        hipsY: hipBaseY + 0.22,
        bodyRotX: -0.88,
        torsoX: -0.25,
        lHipX: -0.45,
        rHipX: -0.25,
        lShX: -2.2,
        rShX: -2.0,
      };
    case 'ko':
      return {
        ...base,
        hipsY: 0.22,
        bodyRotX: -Math.PI / 2,
        torsoX: 0,
        lShX: -0.25,
        lShZ: -0.85,
        rShX: -0.15,
        rShZ: 0.72,
        lElX: -0.3,
        rElX: -0.2,
        lHipX: 0.1,
        rHipX: -0.15,
        lKneeX: 0.22,
        rKneeX: 0.12,
      };
    case 'victory':
      return {
        ...base,
        torsoX: -0.05,
        torsoY: -0.15 + Math.sin(t * 2) * 0.08,
        rShX: -2.85,
        rShZ: 0.28,
        rElX: -0.22,
        lShX: -0.45,
        lShZ: -0.38,
        lElX: -1.1,
        lHipX: -0.15,
        rHipX: 0.15,
      };
  }
}

export function updateFighterRig(
  rig: FighterRig,
  state: FighterState,
  dt: number,
  isShowcase = false,
): void {
  const spec = FIGHTERS[rig.id];
  const hipBaseY = 0.96 * spec.scale.height;

  rig.uniforms.uTime.value += dt;
  // Boost Fresnel rim intensity dramatically during Special Attack or high energy
  const targetRim = state.state === 'special' ? 1.55 : state.energy >= 50 ? 0.68 : 0.42;
  rig.uniforms.uRimIntensity.value = THREE.MathUtils.damp(
    rig.uniforms.uRimIntensity.value,
    targetRim,
    10,
    dt,
  );
  rig.uniforms.uWindStrength.value = 0.8 + Math.min(1.8, Math.abs(state.vx) * 0.35);

  rig.root.position.set(state.x, state.y, 0);

  if (!isShowcase) {
    const targetYaw = state.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, targetYaw, 18, dt);
  }

  rig.shadowPlane.position.y = -state.y + 0.024;
  const shadowScale = Math.max(0.45, 1 - state.y * 0.18);
  rig.shadowPlane.scale.set(shadowScale, shadowScale, 1);

  if (!rig.hasTripoModel) {
    const pose = getPose(state.state, state.stateTime, hipBaseY);
    const k =
      state.state === 'punch' ||
      state.state === 'heavy_punch' ||
      state.state === 'kick' ||
      state.state === 'heavy_kick' ||
      state.state === 'special'
        ? 26
        : 14;

    rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, pose.hipsY, k, dt);
    rig.hips.rotation.z = THREE.MathUtils.damp(rig.hips.rotation.z, pose.hipsZ, k, dt);
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, pose.bodyRotX, k, dt);
    if (!isShowcase) {
      const spinTarget = (state.facing === 1 ? Math.PI / 2 : -Math.PI / 2) + pose.bodyRotY;
      rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, spinTarget, k, dt);
    }

    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, pose.torsoX, k, dt);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, pose.torsoY, k, dt);
    rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, pose.torsoZ, k, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, pose.headX, k, dt);

    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, pose.lShX, k, dt);
    rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, pose.lShZ, k, dt);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, pose.lElX, k, dt);

    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, pose.rShX, k, dt);
    rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, pose.rShZ, k, dt);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, pose.rElX, k, dt);

    rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, pose.lHipX, k, dt);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, pose.lKneeX, k, dt);
    rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, pose.rHipX, k, dt);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, pose.rKneeX, k, dt);

    if (rig.scarfTail) {
      rig.scarfTail.rotation.x = Math.sin(state.stateTime * 7.5) * 0.16 + Math.abs(state.vx) * 0.06;
      rig.scarfTail.rotation.y = Math.cos(state.stateTime * 5.2) * 0.1;
    }
  } else {
    // Simple breathing/lunge motion for imported un-rigged GLB static Tripo meshes
    rig.tripoHolder.position.y = Math.abs(Math.sin(state.stateTime * 4.5)) * 0.03;
    rig.bodyPivot.rotation.x = state.state === 'ko' ? -Math.PI / 2 : 0;
  }

  const auraMat = rig.auraMesh.material as THREE.MeshBasicMaterial;
  const targetAuraOpacity = state.state === 'special' ? 0.92 : state.energy >= 50 ? 0.24 : 0;
  auraMat.opacity = THREE.MathUtils.damp(auraMat.opacity, targetAuraOpacity, 12, dt);
  const auraScale = state.state === 'special' ? 1.25 + Math.sin(state.stateTime * 22) * 0.35 : 0.92;
  rig.auraMesh.scale.set(auraScale, auraScale, 1);
  rig.auraMesh.position.y = state.state === 'special' ? 1.05 : 0.15;

  const shieldMat = rig.blockShield.material as THREE.MeshBasicMaterial;
  shieldMat.opacity = THREE.MathUtils.damp(shieldMat.opacity, state.state === 'block' ? 0.38 : 0, 18, dt);
}

export function disposeFighterRig(rig: FighterRig): void {
  rig.disposables.forEach((d) => d.dispose());
}
