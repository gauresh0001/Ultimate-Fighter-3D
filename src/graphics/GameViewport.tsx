import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioManager } from '../audio/AudioManager';
import { CombatEngine } from '../game/CombatEngine';
import {
  ArenaId,
  CombatEvent,
  EMPTY_INPUT,
  FIGHTER_ULTIMATES,
  FighterId,
  FighterRuntimeInput,
  GameSettings,
  MatchSnapshot,
} from '../game/types';
import { ArenaBuild, buildArena } from './ArenaRenderer';
import {
  applyRigArenaLightingProfile,
  buildFighterRig,
  disposeFighterRig,
  FighterRig,
  setRigTripoModel,
  updateFighterRig,
} from './CharacterRenderer';
import { DecalManager } from './DecalManager';
import { buildArenaHdriEnvironment } from './hdriEnvironment';
import { disposeSharedPbrCaches } from './noiseAndMaps';
import { createPostPipeline, PostPipelineHandle } from './PostPipeline';
import { createContactShadowTexture, disposeSharedArenaTextureCaches } from './textures';
import { getImportedTripoModel, loadNormalizedTripoGroup } from './TripoAssetLoader';

const MAX_PARTICLES = 64;

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface GameViewportProps {
  mode: 'showcase_menu' | 'showcase_select' | 'combat';
  arenaId: ArenaId;
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  settings: GameSettings;
  tripoRevision: number;
  engineRef: React.MutableRefObject<CombatEngine | null>;
  p1InputRef: React.MutableRefObject<FighterRuntimeInput>;
  p2InputRef: React.MutableRefObject<FighterRuntimeInput>;
  isOnlineHost?: boolean;
  isOnlineGuest?: boolean;
  onSnapshot?: (snapshot: MatchSnapshot) => void;
  onHostBroadcast?: (snapshot: MatchSnapshot) => void;
  onGuestSendInput?: (input: FighterRuntimeInput) => void;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _ptDummy = new THREE.Object3D();
const _ptColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function GameViewport({
  mode,
  arenaId,
  p1Fighter,
  p2Fighter,
  settings,
  tripoRevision,
  engineRef,
  p1InputRef,
  p2InputRef,
  isOnlineHost = false,
  isOnlineGuest = false,
  onSnapshot,
  onHostBroadcast,
  onGuestSendInput,
}: GameViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    mode,
    arenaId,
    p1Fighter,
    p2Fighter,
    settings,
    tripoRevision,
    isOnlineHost,
    isOnlineGuest,
    onSnapshot,
    onHostBroadcast,
    onGuestSendInput,
  });

  propsRef.current = {
    mode,
    arenaId,
    p1Fighter,
    p2Fighter,
    settings,
    tripoRevision,
    isOnlineHost,
    isOnlineGuest,
    onSnapshot,
    onHostBroadcast,
    onGuestSendInput,
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && propsRef.current.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const getPixelRatio = (s: GameSettings) => {
      if (isSoftwareGl) return 1;
      const maxDpr = s.graphicsQuality === 'low' ? 1.0 : s.graphicsQuality === 'medium' ? 1.5 : 2.0;
      const base = Math.min(window.devicePixelRatio || 1, maxDpr);
      return Math.max(0.5, base * s.renderScale);
    };

    const applyRendererSettings = (s: GameSettings) => {
      const pr = getPixelRatio(s);
      renderer.setPixelRatio(pr);
      renderer.shadowMap.enabled = !isSoftwareGl && s.shadowQuality !== 'off';
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (postPipeline) {
        postPipeline.setBloom(s.bloomQuality);
        postPipeline.resize(Math.max(1, mount.clientWidth), Math.max(1, mount.clientHeight), pr);
      }
    };

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 150);
    camera.position.set(0, 3.2, 10.5);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();

    // Neutral fallback studio environment (used when HDR Environment setting is off)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const fallbackEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    let activeHdriEnv: THREE.Texture | null = null;
    const applyEnvironment = (aId: ArenaId, useHdr: boolean) => {
      if (activeHdriEnv) {
        activeHdriEnv.dispose();
        activeHdriEnv = null;
      }
      if (useHdr) {
        activeHdriEnv = buildArenaHdriEnvironment(renderer, aId);
        scene.environment = activeHdriEnv;
      } else {
        scene.environment = fallbackEnv;
      }
    };

    const initSettings = propsRef.current.settings;
    let currentArenaId: ArenaId = propsRef.current.arenaId;
    let currentP1Id: FighterId = propsRef.current.p1Fighter;
    let currentP2Id: FighterId = propsRef.current.p2Fighter;
    let prevShadow = initSettings.shadowQuality;
    let prevAo = initSettings.aoQuality;
    let prevBloom = initSettings.bloomQuality;
    let prevHdr = initSettings.hdrEnvironment;
    let prevTex = initSettings.textureQuality;
    let prevScale = initSettings.renderScale;
    let prevFx = initSettings.effectsQuality;
    let prevQuality = initSettings.graphicsQuality;
    let currentTripoRev = propsRef.current.tripoRevision;
    let currentGradingKey: 'night_city' | 'temple' | 'menu' | 'select' = currentArenaId;

    // Post-processing composer (Bloom + Color Grading) only active when needed on real GPUs
    let postPipeline: PostPipelineHandle | null = null;
    const syncPostPipeline = (s: GameSettings) => {
      const needPost = !isSoftwareGl && s.bloomQuality !== 'off';
      if (needPost && !postPipeline) {
        postPipeline = createPostPipeline(
          renderer,
          scene,
          camera,
          Math.max(1, mount.clientWidth),
          Math.max(1, mount.clientHeight),
          s.bloomQuality,
          currentArenaId,
        );
        postPipeline.setGrading(currentGradingKey);
      } else if (!needPost && postPipeline) {
        postPipeline.dispose();
        postPipeline = null;
      }
    };

    syncPostPipeline(initSettings);
    applyRendererSettings(initSettings);
    applyEnvironment(currentArenaId, prevHdr);

    const decalManager = new DecalManager(scene);
    decalManager.setQuality(prevQuality);
    decalManager.seedArenaWear(currentArenaId);

    const buildCurrentArena = () =>
      buildArena(
        scene,
        currentArenaId,
        maxAnisotropy,
        isSoftwareGl ? 'off' : propsRef.current.settings.shadowQuality,
        propsRef.current.settings.textureQuality,
        propsRef.current.settings.effectsQuality,
        propsRef.current.settings.graphicsQuality,
      );

    let arena: ArenaBuild = buildCurrentArena();
    let p1Rig: FighterRig = buildFighterRig(
      currentP1Id,
      shadowTex,
      !isSoftwareGl && initSettings.shadowQuality !== 'off',
      maxAnisotropy,
      initSettings.graphicsQuality,
    );
    let p2Rig: FighterRig = buildFighterRig(
      currentP2Id,
      shadowTex,
      !isSoftwareGl && initSettings.shadowQuality !== 'off',
      maxAnisotropy,
      initSettings.graphicsQuality,
    );
    applyRigArenaLightingProfile(p1Rig, currentArenaId, initSettings.aoQuality);
    applyRigArenaLightingProfile(p2Rig, currentArenaId, initSettings.aoQuality);
    scene.add(p1Rig.root);
    scene.add(p2Rig.root);

    const syncTripoModels = () => {
      const cast = !isSoftwareGl && propsRef.current.settings.shadowQuality !== 'off';
      const m1 = getImportedTripoModel(p1Rig.id);
      if (m1) {
        void loadNormalizedTripoGroup(m1.objectUrl, 1.92, cast).then((g) => {
          if (!disposed) setRigTripoModel(p1Rig, g);
        });
      } else {
        setRigTripoModel(p1Rig, null);
      }

      const m2 = getImportedTripoModel(p2Rig.id);
      if (m2) {
        void loadNormalizedTripoGroup(m2.objectUrl, 1.92, cast).then((g) => {
          if (!disposed) setRigTripoModel(p2Rig, g);
        });
      } else {
        setRigTripoModel(p2Rig, null);
      }
    };
    syncTripoModels();

    // Pooled GPU-instanced impact particles (single draw call, zero per-hit allocations!)
    const particleGeo = new THREE.OctahedronGeometry(0.11, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      toneMapped: false,
    });
    const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    particleMesh.frustumCulled = false;
    particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const particlePool: PooledParticle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.35,
    }));
    _ptDummy.position.set(0, -100, 0);
    _ptDummy.scale.setScalar(0);
    _ptDummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particleMesh.setMatrixAt(i, _ptDummy.matrix);
      particleMesh.setColorAt(i, _ptColor.set('#ffffff'));
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
    scene.add(particleMesh);
    let particleCursor = 0;
    let particlesDirty = false;

    const spawnBurst = (x: number, y: number, color: string, baseCount: number, speed = 6.5) => {
      const fx = propsRef.current.settings.effectsQuality;
      const count = Math.max(3, Math.round(baseCount * (fx === 'low' ? 0.4 : fx === 'medium' ? 0.72 : 1)));
      const mult = fx === 'low' ? 1.15 : 1.75;
      _ptColor.set(color).multiplyScalar(mult);
      for (let i = 0; i < count; i++) {
        const pt = particlePool[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        const angle = Math.random() * Math.PI * 2;
        const mag = (0.4 + Math.random() * 0.8) * speed;
        pt.active = true;
        pt.x = x;
        pt.y = y;
        pt.z = (Math.random() - 0.5) * 0.5;
        pt.vx = Math.cos(angle) * mag;
        pt.vy = Math.sin(angle) * mag + 1.5;
        pt.vz = (Math.random() - 0.5) * mag * 0.7;
        pt.life = 0;
        pt.maxLife = 0.24 + Math.random() * 0.22;
        particleMesh.setColorAt(particleCursor === 0 ? MAX_PARTICLES - 1 : particleCursor - 1, _ptColor);
      }
      if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
      particlesDirty = true;
    };

    const handleCombatEvents = (events: CombatEvent[]) => {
      for (const ev of events) {
        if (ev.type === 'hit') {
          audioManager.playHit(ev.attackType || 'punch', false);
          const color =
            ev.attackType === 'special'
              ? FIGHTER_ULTIMATES[ev.fighterId || 'blaze'].auraSecondary
              : ev.attackType === 'heavy_punch' || ev.attackType === 'heavy_kick'
                ? '#facc15'
                : '#ffffff';
          spawnBurst(ev.x, ev.y, color, ev.attackType === 'special' ? 20 : 10, ev.attackType === 'special' ? 9 : 6);
          if (ev.attackType === 'special') {
            decalManager.spawn('scorch', ev.x, (Math.random() - 0.5) * 0.4, 2.4, 20);
          } else if (ev.attackType === 'heavy_punch' || ev.attackType === 'heavy_kick') {
            decalManager.spawn('crack', ev.x, (Math.random() - 0.5) * 0.4, 1.5, 16);
          } else {
            decalManager.spawn('scuff', ev.x, (Math.random() - 0.5) * 0.5, 0.9, 10);
          }
          shakeIntensity = Math.max(
            shakeIntensity,
            ev.attackType === 'special'
              ? 0.42
              : ev.attackType === 'heavy_punch' || ev.attackType === 'heavy_kick'
                ? 0.22
                : 0.09,
          );
        } else if (ev.type === 'block') {
          audioManager.playHit(ev.attackType || 'punch', true);
          spawnBurst(ev.x, ev.y, '#38bdf8', 7, 5);
          shakeIntensity = Math.max(shakeIntensity, 0.06);
        } else if (ev.type === 'energy_ready') {
          audioManager.playEnergyReady();
          const ult = FIGHTER_ULTIMATES[ev.fighterId || 'blaze'];
          spawnBurst(ev.x, ev.y, ult.auraSecondary, 14, 5.2);
        } else if (ev.type === 'special') {
          audioManager.playSpecialCast();
          const ult = FIGHTER_ULTIMATES[ev.fighterId || 'blaze'];
          spawnBurst(ev.x, ev.y, ult.auraPrimary, 12, 4.8);
          shakeIntensity = Math.max(shakeIntensity, 0.14);
        } else if (ev.type === 'special_charge') {
          audioManager.playSpecialCharge();
          const ult = FIGHTER_ULTIMATES[ev.fighterId || 'blaze'];
          spawnBurst(ev.x, ev.y, ult.particleColor, 18, 3.6);
          shakeIntensity = Math.max(shakeIntensity, 0.18);
        } else if (ev.type === 'special_burst') {
          audioManager.playSpecialBurst();
          const ult = FIGHTER_ULTIMATES[ev.fighterId || 'blaze'];
          spawnBurst(ev.x, ev.y, ult.auraSecondary, 28, 10.5);
          decalManager.spawn('scorch', ev.x, 0, 3.2, 24);
          shakeIntensity = Math.max(shakeIntensity, 0.48);
        } else if (ev.type === 'special_ultimate') {
          audioManager.playUltimateMove(ev.fighterId || 'blaze');
          const ult = FIGHTER_ULTIMATES[ev.fighterId || 'blaze'];
          spawnBurst(ev.x, ev.y, ult.particleColor, 20, 8.2);
          if (ev.fighterId === 'titan') {
            decalManager.spawn('crack', ev.x, 0, 3.4, 28);
            shakeIntensity = Math.max(shakeIntensity, 0.56);
          } else {
            shakeIntensity = Math.max(shakeIntensity, 0.28);
          }
        } else if (ev.type === 'jump') {
          audioManager.playJump();
          decalManager.spawn('dust', ev.x, 0, 1.2, 5);
        } else if (ev.type === 'land') {
          audioManager.playLand();
          spawnBurst(ev.x, 0.1, '#94a3b8', 5, 2.5);
          decalManager.spawn('dust', ev.x, 0, 1.45, 7);
        } else if (ev.type === 'countdown' || ev.type === 'fight') {
          audioManager.playCountdown(ev.countdownVal ?? 0);
        } else if (ev.type === 'ko') {
          audioManager.playKO();
          shakeIntensity = 0.52;
          spawnBurst(ev.x, 1.2, '#f43f5e', 24, 10);
          decalManager.spawn('crack', ev.x, 0, 2.3, 25);
        } else if (ev.type === 'victory') {
          const eng = engineRef.current;
          if (eng?.winner === 1) audioManager.playVictory();
          else audioManager.playDefeat();
        }
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const pr = getPixelRatio(propsRef.current.settings);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      postPipeline?.resize(w, h, pr);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let shakeIntensity = 0;
    let lastHudPush = 0;
    let lastNetSend = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const onVisibilityChange = () => {
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const tick = () => {
      if (disposed) return;

      // Pause heavy rendering and simulation when tab is backgrounded / screen locked
      if (document.hidden) {
        frameId = window.setTimeout(tick, 250);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const p = propsRef.current;
      const s = p.settings;

      // Zero-allocation selective hot-apply of graphics settings
      const scaleChanged = s.renderScale !== prevScale;
      const bloomChanged = s.bloomQuality !== prevBloom;
      const hdrChanged = s.hdrEnvironment !== prevHdr;
      const aoChanged = s.aoQuality !== prevAo;
      const shadowChanged = s.shadowQuality !== prevShadow;
      const texChanged = s.textureQuality !== prevTex;
      const fxChanged = s.effectsQuality !== prevFx;
      const qualityChanged = s.graphicsQuality !== prevQuality;

      if (scaleChanged || bloomChanged || shadowChanged || qualityChanged) {
        syncPostPipeline(s);
        applyRendererSettings(s);
        prevScale = s.renderScale;
        prevBloom = s.bloomQuality;
      }
      if (hdrChanged) {
        prevHdr = s.hdrEnvironment;
        applyEnvironment(currentArenaId, prevHdr);
      }
      if (aoChanged || qualityChanged) {
        prevAo = s.aoQuality;
        decalManager.setQuality(s.graphicsQuality);
        applyRigArenaLightingProfile(p1Rig, currentArenaId, prevAo);
        applyRigArenaLightingProfile(p2Rig, currentArenaId, prevAo);
      }
      if (shadowChanged || texChanged || fxChanged || qualityChanged) {
        prevTex = s.textureQuality;
        prevFx = s.effectsQuality;
        arena.dispose();
        arena = buildCurrentArena();
      }
      if (qualityChanged || shadowChanged) {
        prevQuality = s.graphicsQuality;
        prevShadow = s.shadowQuality;
        scene.remove(p1Rig.root);
        scene.remove(p2Rig.root);
        disposeFighterRig(p1Rig);
        disposeFighterRig(p2Rig);
        const cast = !isSoftwareGl && prevShadow !== 'off';
        p1Rig = buildFighterRig(currentP1Id, shadowTex, cast, maxAnisotropy, prevQuality);
        p2Rig = buildFighterRig(currentP2Id, shadowTex, cast, maxAnisotropy, prevQuality);
        applyRigArenaLightingProfile(p1Rig, currentArenaId, prevAo);
        applyRigArenaLightingProfile(p2Rig, currentArenaId, prevAo);
        scene.add(p1Rig.root);
        scene.add(p2Rig.root);
        syncTripoModels();
      }

      if (p.arenaId !== currentArenaId) {
        currentArenaId = p.arenaId;
        arena.dispose();
        arena = buildCurrentArena();
        applyEnvironment(currentArenaId, s.hdrEnvironment);
        decalManager.seedArenaWear(currentArenaId);
        applyRigArenaLightingProfile(p1Rig, currentArenaId, s.aoQuality);
        applyRigArenaLightingProfile(p2Rig, currentArenaId, s.aoQuality);
      }

      // Per-screen / per-arena color grading profile
      const targetGrade: 'night_city' | 'temple' | 'menu' | 'select' =
        p.mode === 'showcase_menu' ? 'menu' : p.mode === 'showcase_select' ? 'select' : currentArenaId;
      if (targetGrade !== currentGradingKey) {
        currentGradingKey = targetGrade;
        postPipeline?.setGrading(targetGrade);
      }

      if (p.p1Fighter !== currentP1Id) {
        currentP1Id = p.p1Fighter;
        scene.remove(p1Rig.root);
        disposeFighterRig(p1Rig);
        p1Rig = buildFighterRig(
          currentP1Id,
          shadowTex,
          !isSoftwareGl && s.shadowQuality !== 'off',
          maxAnisotropy,
          s.graphicsQuality,
        );
        applyRigArenaLightingProfile(p1Rig, currentArenaId, s.aoQuality);
        scene.add(p1Rig.root);
        syncTripoModels();
      }
      if (p.p2Fighter !== currentP2Id) {
        currentP2Id = p.p2Fighter;
        scene.remove(p2Rig.root);
        disposeFighterRig(p2Rig);
        p2Rig = buildFighterRig(
          currentP2Id,
          shadowTex,
          !isSoftwareGl && s.shadowQuality !== 'off',
          maxAnisotropy,
          s.graphicsQuality,
        );
        applyRigArenaLightingProfile(p2Rig, currentArenaId, s.aoQuality);
        scene.add(p2Rig.root);
        syncTripoModels();
      }
      if (p.tripoRevision !== currentTripoRev) {
        currentTripoRev = p.tripoRevision;
        syncTripoModels();
      }

      arena.update(elapsed);
      decalManager.update(dt);

      if (p.mode === 'showcase_menu' || p.mode === 'showcase_select') {
        p2Rig.root.visible = p.mode === 'showcase_select';
        const showX = p.mode === 'showcase_menu' ? 1.85 : -1.55;
        updateFighterRig(
          p1Rig,
          {
            id: p.p1Fighter,
            playerName: 'PLAYER 1',
            x: showX,
            y: 0,
            vx: 0,
            vy: 0,
            facing: 1,
            health: 100,
            displayHealth: 100,
            energy: p.mode === 'showcase_select' ? 100 : 25,
            energyReady: p.mode === 'showcase_select',
            state: p.mode === 'showcase_menu' && Math.sin(elapsed * 0.7) > 0.7 ? 'punch' : 'idle',
            stateTime: elapsed,
            activeAttack: null,
            attackVariant: 0,
            attackHitApplied: false,
            specialHitsApplied: 0,
            specialPhase: 'none',
            specialTimer: 0,
            specialDuration: 0,
            auraIntensity: p.mode === 'showcase_select' ? 'idle' : 'off',
            auraLevel: p.mode === 'showcase_select' ? 0.85 : 0,
            attackCooldown: 0,
            hitstun: 0,
            comboCount: 0,
            comboTimer: 0,
            lastDamageDealt: 0,
            damageFlash: 0,
            roundsWon: 0,
          },
          dt,
          true,
        );
        p1Rig.bodyPivot.rotation.y = Math.sin(elapsed * 0.55) * 0.42 - (p.mode === 'showcase_menu' ? 0.35 : -0.35);

        if (p.mode === 'showcase_select') {
          updateFighterRig(
            p2Rig,
            {
              id: p.p2Fighter,
              playerName: 'OPPONENT',
              x: 1.55,
              y: 0,
              vx: 0,
              vy: 0,
              facing: -1,
              health: 100,
              displayHealth: 100,
              energy: 100,
              energyReady: true,
              state: 'idle',
              stateTime: elapsed + 1.2,
              activeAttack: null,
              attackVariant: 0,
              attackHitApplied: false,
              specialHitsApplied: 0,
              specialPhase: 'none',
              specialTimer: 0,
              specialDuration: 0,
              auraIntensity: 'idle',
              auraLevel: 0.85,
              attackCooldown: 0,
              hitstun: 0,
              comboCount: 0,
              comboTimer: 0,
              lastDamageDealt: 0,
              damageFlash: 0,
              roundsWon: 0,
            },
            dt,
            true,
          );
          p2Rig.bodyPivot.rotation.y = -Math.sin(elapsed * 0.5) * 0.4 - 0.38;
        }

        _camDesired.set(
          p.mode === 'showcase_menu' ? -0.35 + Math.sin(elapsed * 0.25) * 0.4 : 0,
          p.mode === 'showcase_menu' ? 1.85 : 1.75,
          p.mode === 'showcase_menu' ? 5.9 : 6.4,
        );
        _camTarget.set(p.mode === 'showcase_menu' ? 0.55 : 0, 1.12, 0);
        camera.position.lerp(_camDesired, 1 - Math.exp(-5 * dt));
        camera.lookAt(_camTarget);
      } else {
        p2Rig.root.visible = true;
        const engine = engineRef.current;
        if (engine) {
          if (p.isOnlineGuest) {
            if (now - lastNetSend > 32) {
              lastNetSend = now;
              p.onGuestSendInput?.(p2InputRef.current);
            }
          } else {
            const events = engine.step(dt, p1InputRef.current, p2InputRef.current ?? EMPTY_INPUT);
            if (events.length > 0) handleCombatEvents(events);
            if (p.isOnlineHost && now - lastNetSend > 33) {
              lastNetSend = now;
              p.onHostBroadcast?.(engine.getSnapshot());
            }
          }

          updateFighterRig(p1Rig, engine.p1, dt, false);
          updateFighterRig(p2Rig, engine.p2, dt, false);

          // Subtle trailing aura particles behind moving/running/special fighters
          if (Math.random() < dt * 16) {
            if (engine.p1.auraLevel > 0.9 && (Math.abs(engine.p1.vx) > 2.2 || engine.p1.specialPhase === 'attack')) {
              const u1 = FIGHTER_ULTIMATES[engine.p1.id];
              spawnBurst(engine.p1.x - engine.p1.facing * 0.35, engine.p1.y + 0.95, u1.particleColor, 2, 2.2);
            }
            if (engine.p2.auraLevel > 0.9 && (Math.abs(engine.p2.vx) > 2.2 || engine.p2.specialPhase === 'attack')) {
              const u2 = FIGHTER_ULTIMATES[engine.p2.id];
              spawnBurst(engine.p2.x - engine.p2.facing * 0.35, engine.p2.y + 0.95, u2.particleColor, 2, 2.2);
            }
          }

          const midX = (engine.p1.x + engine.p2.x) * 0.5;
          const sep = Math.abs(engine.p1.x - engine.p2.x);
          const avgY = Math.max(engine.p1.y, engine.p2.y) * 0.35;
          const isKO = engine.phase === 'round_over' || engine.phase === 'match_over';
          const desiredZ = isKO ? 6.2 : THREE.MathUtils.clamp(6.8 + sep * 0.92, 6.8, 13.8);
          const desiredY = Math.max(1.4, (isKO ? 2.1 : 2.35) + avgY + sep * 0.08);

          _camDesired.set(THREE.MathUtils.clamp(midX, -3.5, 3.5), desiredY, desiredZ);
          _camTarget.set(THREE.MathUtils.clamp(midX, -4.5, 4.5), 1.1 + avgY * 0.5, 0);

          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 7.5, dt);
          camera.position.y = Math.max(1.25, THREE.MathUtils.damp(camera.position.y, _camDesired.y, 7.5, dt));
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 6.5, dt);

          if (shakeIntensity > 0.005) {
            camera.position.x += (Math.random() - 0.5) * shakeIntensity;
            camera.position.y = Math.max(1.2, camera.position.y + (Math.random() - 0.5) * shakeIntensity * 0.8);
            shakeIntensity = Math.max(0, shakeIntensity - dt * 2.2);
          }

          camera.lookAt(_camTarget);

          const hudInterval = s.graphicsQuality === 'low' ? 66 : 48;
          if (now - lastHudPush > hudInterval) {
            lastHudPush = now;
            p.onSnapshot?.(engine.getSnapshot());
          }
        }
      }

      let anyActive = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = particlePool[i];
        if (!pt.active) continue;
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          pt.active = false;
          _ptDummy.position.set(0, -100, 0);
          _ptDummy.scale.setScalar(0);
          _ptDummy.updateMatrix();
          particleMesh.setMatrixAt(i, _ptDummy.matrix);
          particlesDirty = true;
          continue;
        }
        anyActive = true;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        pt.vy -= 14 * dt;
        const fade = 1 - pt.life / pt.maxLife;
        _ptDummy.position.set(pt.x, pt.y, pt.z);
        _ptDummy.scale.setScalar(fade * 1.15);
        _ptDummy.updateMatrix();
        particleMesh.setMatrixAt(i, _ptDummy.matrix);
        particlesDirty = true;
      }
      if (particlesDirty) {
        particleMesh.instanceMatrix.needsUpdate = true;
        if (!anyActive) particlesDirty = false;
      }

      if (postPipeline) {
        postPipeline.composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      arena.dispose();
      decalManager.dispose(scene);
      disposeFighterRig(p1Rig);
      disposeFighterRig(p2Rig);
      scene.remove(particleMesh);
      particleGeo.dispose();
      particleMat.dispose();
      shadowTex.dispose();
      fallbackEnv.dispose();
      activeHdriEnv?.dispose();
      postPipeline?.dispose();
      disposeSharedPbrCaches();
      disposeSharedArenaTextureCaches();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [engineRef, p1InputRef, p2InputRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-0"
      aria-label="Ultimate Fighter 3D Arena Viewport"
    />
  );
}
