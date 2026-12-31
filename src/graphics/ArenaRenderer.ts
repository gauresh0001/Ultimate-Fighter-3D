import * as THREE from 'three';
import { ArenaId, GraphicsQuality, TextureQuality, TierOption } from '../game/types';
import { getSharedFloorPbrMaps, getSharedMetalPbrMaps } from './noiseAndMaps';
import {
  getSharedCityFloorTexture,
  getSharedTempleFloorTexture,
  getSharedWindowTexture,
  getTextureResolution,
} from './textures';

export interface ArenaBuild {
  group: THREE.Group;
  dispose: () => void;
  update: (elapsed: number) => void;
}

const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();

export function buildArena(
  scene: THREE.Scene,
  arenaId: ArenaId,
  maxAnisotropy: number,
  shadowQuality: TierOption,
  textureQuality: TextureQuality,
  effectsQuality: 'low' | 'medium' | 'high',
  graphicsQuality: GraphicsQuality = 'high',
): ArenaBuild {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const animatedObjects: Array<(elapsed: number) => void> = [];
  const isLow = graphicsQuality === 'low';
  const aniso = isLow ? 1 : graphicsQuality === 'medium' ? Math.min(4, maxAnisotropy) : maxAnisotropy;
  const enableShadows = shadowQuality !== 'off';
  const shadowMapSize = shadowQuality === 'high' ? 2048 : shadowQuality === 'medium' ? 1024 : 512;
  const texRes = getTextureResolution(textureQuality);
  const pbrRes = textureQuality === 'low' ? 128 : 256;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    if (!isLow && g.attributes.uv && !g.attributes.uv1) {
      g.setAttribute('uv1', g.attributes.uv);
    }
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Shared cached PBR metal maps (not disposed per arena rebuild)
  const metalMaps = isLow ? null : getSharedMetalPbrMaps(128, aniso);

  const windTime = { value: 0 };

  if (arenaId === 'night_city') {
    scene.background = new THREE.Color('#080d17');
    scene.fog = new THREE.FogExp2('#0b1222', 0.0175);

    // Global Illumination approximation: sky/ground hemisphere + directional color-bleed bounce
    const hemi = new THREE.HemisphereLight('#60a5fa', '#1e293b', 0.85);
    group.add(hemi);

    const key = new THREE.DirectionalLight('#fff0d6', 2.25);
    key.position.set(8, 15, 11);
    key.castShadow = enableShadows;
    if (enableShadows) {
      key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      key.shadow.camera.left = -11;
      key.shadow.camera.right = 11;
      key.shadow.camera.top = 10;
      key.shadow.camera.bottom = -10;
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 36;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.025;
      key.shadow.radius = shadowQuality === 'high' ? 4 : 2.5;
    }
    group.add(key);

    // Cool neon skyline rim + indirect floor bounce lights (GI approximation)
    const rim = new THREE.DirectionalLight('#38bdf8', 1.45);
    rim.position.set(-10, 7, -10);
    group.add(rim);

    if (!isLow) {
      const bounceWarm = new THREE.PointLight('#f59e0b', 28, 24, 2);
      bounceWarm.position.set(7.5, 3.2, -3.5);
      group.add(bounceWarm);

      const bounceCool = new THREE.PointLight('#38bdf8', 28, 24, 2);
      bounceCool.position.set(-7.5, 3.2, -3.5);
      group.add(bounceCool);
    }

    // PBR rooftop concrete deck (cached textures; simplified shader on low)
    const floorTex = getSharedCityFloorTexture(aniso, texRes);
    const floorMaps = isLow ? null : getSharedFloorPbrMaps('city', pbrRes, aniso);
    const platform = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(17.5, 1.2, 8.6)),
      trackMat(
        new THREE.MeshStandardMaterial(
          isLow
            ? {
                map: floorTex,
                roughness: 0.72,
                metalness: 0.24,
              }
            : {
                map: floorTex,
                normalMap: floorMaps!.normalMap,
                normalScale: new THREE.Vector2(1.2, 1.2),
                roughnessMap: floorMaps!.roughnessMap,
                aoMap: floorMaps!.aoMap,
                aoMapIntensity: 0.72,
                roughness: 1.0,
                metalness: 0.28,
              },
        ),
      ),
    );
    platform.position.y = -0.6;
    platform.receiveShadow = enableShadows;
    group.add(platform);

    const railMat = trackMat(
      new THREE.MeshStandardMaterial(
        isLow
          ? {
              color: '#253145',
              roughness: 0.42,
              metalness: 0.85,
            }
          : {
              color: '#253145',
              normalMap: metalMaps!.normalMap,
              roughnessMap: metalMaps!.roughnessMap,
              aoMap: metalMaps!.aoMap,
              roughness: 0.4,
              metalness: 0.88,
            },
      ),
    );
    // HDR Emissive strips (triggers bloom pass crisply)
    const stripBlue = trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#38bdf8').multiplyScalar(2.4), toneMapped: false }),
    );
    const stripAmber = trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#f59e0b').multiplyScalar(2.2), toneMapped: false }),
    );

    for (const side of [-1, 1]) {
      const sideRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.9, 8.6)), railMat);
      sideRail.position.set(side * 8.6, 0.45, 0);
      group.add(sideRail);

      const beacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.8, 0.18)), railMat);
      beacon.position.set(side * 8.2, 1.4, -3.8);
      group.add(beacon);

      const lightCap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.32)),
        side === -1 ? stripBlue : stripAmber,
      );
      lightCap.position.set(side * 8.2, 2.85, -3.8);
      group.add(lightCap);
    }

    const backStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.4, 0.08, 0.08)), stripBlue);
    backStrip.position.set(0, 0.04, -4.3);
    group.add(backStrip);

    // GPU-INSTANCED perimeter safety bollards & glowing tops (1 draw call each!)
    const bollardCount = isLow ? 10 : 16;
    const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.72, isLow ? 6 : 8));
    const bollards = new THREE.InstancedMesh(bollardGeo, railMat, bollardCount);
    const capGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.14));
    const bollardCaps = new THREE.InstancedMesh(
      capGeo,
      trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })),
      bollardCount,
    );
    for (let i = 0; i < bollardCount; i++) {
      const t = i / (bollardCount - 1);
      const x = -7.8 + t * 15.6;
      const z = -4.15;
      _dummy.position.set(x, 0.36, z);
      _dummy.scale.set(1, 0.92 + (i % 3) * 0.06, 1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      bollards.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, 0.74, z);
      _dummy.updateMatrix();
      bollardCaps.setMatrixAt(i, _dummy.matrix);
      _tint.set(i % 2 === 0 ? '#38bdf8' : '#f59e0b').multiplyScalar(isLow ? 1.2 : 1.9);
      bollardCaps.setColorAt(i, _tint);
    }
    bollards.instanceMatrix.needsUpdate = true;
    bollardCaps.instanceMatrix.needsUpdate = true;
    if (bollardCaps.instanceColor) bollardCaps.instanceColor.needsUpdate = true;
    bollards.computeBoundingSphere();
    bollardCaps.computeBoundingSphere();
    group.add(bollards, bollardCaps);

    // GPU-INSTANCED background skyline skyscrapers (single draw call variation)
    const winTexA = getSharedWindowTexture(aniso, 'rgba(56, 189, 248, 0.92)');
    const towerMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: winTexA,
        emissiveMap: winTexA,
        emissive: '#ffffff',
        emissiveIntensity: 0.95,
        roughness: 0.42,
        metalness: 0.55,
      }),
    );
    const towerCount = isLow ? 12 : 18;
    const towerGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
    for (let i = 0; i < towerCount; i++) {
      const spread = -36 + (i / (towerCount - 1)) * 72;
      const depth = -16 - (i % 4) * 5.2;
      const h = 22 + ((i * 13) % 28);
      const w = 4.6 + ((i * 7) % 3.5);
      _dummy.position.set(spread, h * 0.35 - 12, depth);
      _dummy.scale.set(w, h, w * 0.88);
      _dummy.rotation.set(0, ((i % 3) - 1) * 0.14, 0);
      _dummy.updateMatrix();
      towers.setMatrixAt(i, _dummy.matrix);
      _tint.setHSL(0.58 + (i % 3) * 0.08, 0.35, 0.72 + (i % 2) * 0.18);
      towers.setColorAt(i, _tint);
    }
    towers.instanceMatrix.needsUpdate = true;
    if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
    towers.computeBoundingSphere();
    group.add(towers);

    // GPU-INSTANCED drifting urban rain streaks
    const rainCount = effectsQuality === 'low' ? 20 : effectsQuality === 'medium' ? 60 : 110;
    const rainGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.65, 0.022));
    const rainMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainMesh.frustumCulled = false;
    const rainSeeds = Array.from({ length: rainCount }, () => ({
      x: (Math.random() - 0.5) * 22,
      y: Math.random() * 14,
      z: (Math.random() - 0.5) * 14 - 2,
      s: 9 + Math.random() * 6,
    }));
    group.add(rainMesh);
    animatedObjects.push((elapsed) => {
      for (let i = 0; i < rainCount; i++) {
        const rs = rainSeeds[i];
        const y = ((rs.y - elapsed * rs.s) % 14 + 14) % 14;
        _dummy.position.set(rs.x + Math.sin(elapsed * 0.4) * 0.3, y, rs.z);
        _dummy.rotation.set(0, 0, 0.08);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    });

    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      }),
    );
    const beam = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 26, 12, 1, true)), beamMat);
    beam.position.set(-10, 10, -18);
    group.add(beam);
    animatedObjects.push((elapsed) => {
      beam.rotation.z = Math.sin(elapsed * 0.45) * 0.38;
    });

    const lowerGrid = new THREE.GridHelper(120, 48, '#1e3a5f', '#0f172a');
    lowerGrid.position.y = -6;
    group.add(lowerGrid);
  } else {
    // MARTIAL ARTS TEMPLE (Warm Dusk Courtyard + Bamboo Wind + Embers)
    scene.background = new THREE.Color('#231612');
    scene.fog = new THREE.FogExp2('#2b1a14', 0.019);

    const hemi = new THREE.HemisphereLight('#fbbf24', '#3f1d14', 0.92);
    group.add(hemi);

    const key = new THREE.DirectionalLight('#ffd599', 2.3);
    key.position.set(9, 13, 9);
    key.castShadow = enableShadows;
    if (enableShadows) {
      key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      key.shadow.camera.left = -11;
      key.shadow.camera.right = 11;
      key.shadow.camera.top = 10;
      key.shadow.camera.bottom = -10;
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 36;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.025;
      key.shadow.radius = shadowQuality === 'high' ? 4 : 2.5;
    }
    group.add(key);

    // Warm crimson/amber indirect bounce lighting simulating temple sunset GI
    const rim = new THREE.DirectionalLight('#fb7185', 1.25);
    rim.position.set(-8, 6, -9);
    group.add(rim);

    const floorTex = getSharedTempleFloorTexture(aniso, texRes);
    const floorMaps = isLow ? null : getSharedFloorPbrMaps('temple', pbrRes, aniso);
    const platform = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(17.8, 1.4, 8.8)),
      trackMat(
        new THREE.MeshStandardMaterial(
          isLow
            ? {
                map: floorTex,
                roughness: 0.84,
                metalness: 0.06,
              }
            : {
                map: floorTex,
                normalMap: floorMaps!.normalMap,
                normalScale: new THREE.Vector2(1.45, 1.45),
                roughnessMap: floorMaps!.roughnessMap,
                aoMap: floorMaps!.aoMap,
                aoMapIntensity: 0.78,
                roughness: 1.0,
                metalness: 0.08,
              },
        ),
      ),
    );
    platform.position.y = -0.7;
    platform.receiveShadow = enableShadows;
    group.add(platform);

    const outerGround = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(110, 110)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#1b1412', roughness: 0.95, metalness: 0.02 })),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -2.2;
    group.add(outerGround);

    const crimsonWood = trackMat(new THREE.MeshStandardMaterial({ color: '#8f1d1d', roughness: 0.62, metalness: 0.06 }));
    const darkWood = trackMat(new THREE.MeshStandardMaterial({ color: '#2b1e19', roughness: 0.78, metalness: 0.05 }));
    const goldMat = trackMat(
      new THREE.MeshStandardMaterial(
        isLow
          ? { color: '#d97706', roughness: 0.3, metalness: 0.84 }
          : {
              color: '#d97706',
              normalMap: metalMaps!.normalMap,
              roughness: 0.28,
              metalness: 0.85,
            },
      ),
    );
    const lanternGlow = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#f59e0b').multiplyScalar(isLow ? 1.5 : 2.6),
        toneMapped: isLow,
      }),
    );

    const gateZ = -6.8;
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 6.8, 12)), crimsonWood);
      pillar.position.set(side * 4.9, 3.2, gateZ);
      pillar.castShadow = enableShadows;
      group.add(pillar);

      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.8, 1.3)), darkWood);
      base.position.set(side * 4.9, 0.1, gateZ);
      group.add(base);
    }
    const lowerBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.55, 0.6)), crimsonWood);
    lowerBeam.position.set(0, 5.2, gateZ);
    group.add(lowerBeam);

    const upperBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.4, 0.72, 0.85)), darkWood);
    upperBeam.position.set(0, 6.5, gateZ);
    group.add(upperBeam);

    const goldPlaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 1.1, 0.25)), goldMat);
    goldPlaque.position.set(0, 5.8, gateZ + 0.35);
    group.add(goldPlaque);

    // Vertex-wind animated cloth banners hanging from Torii gate (static on low)
    const bannerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#b91c1c',
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    if (!isLow) {
      bannerMat.customProgramCacheKey = () => 'uf3d_temple_banner_wind';
      bannerMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windTime;
        shader.vertexShader = `uniform float uWindTime;\n` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float hang = clamp(0.5 - transformed.y * 0.45, 0.0, 1.0);
          transformed.z += sin(uWindTime * 3.2 + transformed.y * 2.8) * 0.28 * hang;
          transformed.x += cos(uWindTime * 2.1 + transformed.y * 1.9) * 0.12 * hang;
          `,
        );
      };
    }
    const bannerGeo = trackGeo(new THREE.PlaneGeometry(0.68, 2.4, isLow ? 1 : 4, isLow ? 1 : 12));
    for (const bx of [-3.6, -2.1, 2.1, 3.6]) {
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(bx, 3.9, gateZ + 0.28);
      group.add(banner);
    }

    // GPU-INSTANCED swaying bamboo grove flanking the courtyard
    const bambooCount = isLow ? 16 : 26;
    const bambooGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 7.5, isLow ? 5 : 6, isLow ? 1 : 6));
    const bambooMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3f6212', roughness: 0.65 }));
    if (!isLow) {
      bambooMat.customProgramCacheKey = () => 'uf3d_bamboo_wind';
      bambooMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windTime;
        shader.vertexShader = `uniform float uWindTime;\n` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float sway = smoothstep(-3.75, 3.75, transformed.y);
          transformed.x += sin(uWindTime * 1.8 + transformed.y * 0.5) * 0.26 * sway;
          `,
        );
      };
    }
    const bamboo = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
    for (let i = 0; i < bambooCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const idx = Math.floor(i / 2);
      _dummy.position.set(side * (9.5 + (idx % 4) * 1.35), 2.2, -5.5 - (idx * 0.85));
      _dummy.scale.set(0.85 + (idx % 3) * 0.16, 0.85 + (idx % 4) * 0.18, 0.85 + (idx % 3) * 0.16);
      _dummy.rotation.set(0, idx * 0.7, side * 0.04);
      _dummy.updateMatrix();
      bamboo.setMatrixAt(i, _dummy.matrix);
      _tint.setHSL(0.24 + (idx % 3) * 0.025, 0.5, 0.35 + (idx % 2) * 0.1);
      bamboo.setColorAt(i, _tint);
    }
    bamboo.instanceMatrix.needsUpdate = true;
    if (bamboo.instanceColor) bamboo.instanceColor.needsUpdate = true;
    bamboo.computeBoundingSphere();
    group.add(bamboo);

    // GPU-INSTANCED glowing dusk embers rising slowly
    const emberCount = effectsQuality === 'low' ? 12 : effectsQuality === 'medium' ? 36 : 68;
    const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));
    const emberMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#fb923c').multiplyScalar(isLow ? 1.4 : 2.2),
        toneMapped: isLow,
      }),
    );
    const embers = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
    embers.frustumCulled = false;
    const emberSeeds = Array.from({ length: emberCount }, () => ({
      x: (Math.random() - 0.5) * 18,
      y: Math.random() * 8,
      z: (Math.random() - 0.5) * 10 - 2,
      speed: 0.45 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
    }));
    group.add(embers);
    animatedObjects.push((elapsed) => {
      for (let i = 0; i < emberCount; i++) {
        const es = emberSeeds[i];
        const y = ((es.y + elapsed * es.speed) % 8.5) + 0.2;
        _dummy.position.set(
          es.x + Math.sin(elapsed * 1.1 + es.phase) * 0.45,
          y,
          es.z + Math.cos(elapsed * 0.8 + es.phase) * 0.25,
        );
        const pulse = 0.7 + 0.5 * Math.sin(elapsed * 4 + es.phase);
        _dummy.scale.setScalar(pulse);
        _dummy.updateMatrix();
        embers.setMatrixAt(i, _dummy.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;
    });

    const lanterns: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 3.6, 8)), darkWood);
      post.position.set(side * 8.1, 1.8, -3.5);
      group.add(post);

      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 12, 10)), lanternGlow);
      bulb.scale.set(1, 1.25, 1);
      bulb.position.set(side * 8.1, 3.85, -3.5);
      group.add(bulb);
      lanterns.push(bulb);

      if (!isLow) {
        const pLight = new THREE.PointLight('#f59e0b', 24, 20, 2);
        pLight.position.set(side * 8.1, 3.85, -3.0);
        group.add(pLight);
      }

      const stoneWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.8, 8.6)), darkWood);
      stoneWall.position.set(side * 8.8, 0.4, 0);
      group.add(stoneWall);
    }

    const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1f1310', roughness: 0.95 }));
    for (let i = -3; i <= 3; i++) {
      const ridge = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8 + Math.abs(i) * 2, 14 + (i % 2) * 5, 5)), ridgeMat);
      ridge.position.set(i * 9.5, 4.5, -24 - Math.abs(i) * 2);
      group.add(ridge);
    }

    const sun = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(7.2, 32)),
      trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color('#f97316').multiplyScalar(1.55), transparent: true, opacity: 0.85, toneMapped: false })),
    );
    sun.position.set(0, 7.5, -32);
    group.add(sun);

    animatedObjects.push((elapsed) => {
      lanterns.forEach((l, idx) => {
        l.position.y = 3.85 + Math.sin(elapsed * 2.1 + idx * 1.4) * 0.05;
      });
    });
  }

  scene.add(group);

  return {
    group,
    update: (elapsed: number) => {
      windTime.value = elapsed;
      animatedObjects.forEach((fn) => fn(elapsed));
    },
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
