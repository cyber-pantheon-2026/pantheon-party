import gsap from 'gsap';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import * as THREE from 'three';
import {
  createSafeWebGLRenderer,
  resolveSafeMsaaSamples,
} from './webglFactory';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getBoardForMap, type BoardDefinition } from '../../shared/data/board';
import type { GameState, MapId, TileNode } from '../../shared/types';
import {
  StandeeCharacter3D,
  type StandeeKind,
} from './StandeeCharacter3D';
import type { StandeeExpression } from '../systems/artAssets';
import { ParticleSystem3D } from './ParticleSystem3D';
import {
  buildQuantumLabArchitecture,
  createQuantumCoreMonument,
  createQuantumFloorTexture,
  type AnimatedQuantumCoreHandle,
} from './QuantumLabProps3D';
import {
  createArmillaryMonument,
  createRoundedGiftBox,
  createRoundedStarDie,
  createTempleBillboard,
  createTempleColumn,
  createTempleLantern,
  createWarpChalice,
  getWarmLanternGlowTex,
  type AnimatedArmillaryHandle,
  type GiftBoxPalette,
  type TempleLanternHandle,
} from './TempleProps3D';
import {
  TILE_STYLE_MAP,
  createBoardTexturePack,
  type BoardTexturePack,
} from './tileTextures';
import { mergeStaticWorldByPBR } from './mergeStatic';

export type GraphicsQuality = 'fast' | 'balanced' | 'ultra';

export interface ScenePerfMetrics {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  quality: GraphicsQuality;
  pixelRatio: number;
  fps: number;
  avgFrameMs: number;
}

export interface CameraControlApi {
  recenter: () => void;
  pan: (dx: number, dz: number) => void;
  zoom: (delta: number) => void;
  focusCloseUp: (seatIndex?: number) => void;
  previewExpression?: (seatIndex: number, expr: StandeeExpression) => void;
  getPerfMetrics?: () => ScenePerfMetrics;
}

export interface ForkScreenPosition {
  tileId: number;
  x: number;
  y: number;
  visible: boolean;
}

export interface BoardSceneCallbacks {
  onChooseBranch: (nextTileId: number) => void;
  onForkProjections?: (positions: ForkScreenPosition[]) => void;
}

export function tileToWorld(tile: TileNode): THREE.Vector3 {
  const x = (tile.x / 1000) * 36 - 18;
  const z = (tile.y / 680) * 25 - 12.5;
  // Honor TileNode.elevation (0.0 / 0.7 / 1.4 / 2.0 / 2.6) directly in 3D world Y!
  const y = tile.elevation ?? 0;
  return new THREE.Vector3(x, y, z);
}

interface TilePadController {
  tile: TileNode;
  basePos: THREE.Vector3;
  scale: number;
  rimMesh: THREE.InstancedMesh;
  rimIdx: number;
  bezelMesh: THREE.InstancedMesh;
  bezelIdx: number;
  topMesh: THREE.InstancedMesh;
  topIdx: number;
  haloIdx: number;
  yOffset: number;
  lastAppliedY: number;
  yVel: number;
  occupied: boolean;
  flashStrength: number;
  lastAppliedHaloScale: number;
}

interface ChibiActor {
  id: string;
  rigKind: StandeeKind;
  isBoss: boolean;
  isMob: boolean;
  group: THREE.Group;
  rig: StandeeCharacter3D;
  shadow: THREE.Mesh;
  bossAura?: THREE.Mesh;
  tileId: number;
  // Position & GSAP hop state
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  hopState: {
    x: number;
    y: number;
    z: number;
    hopY: number;
    scaleX: number;
    scaleY: number;
    active: boolean;
  };
  hopTimeline: gsap.core.Timeline | null;
  facingYaw: number;
  targetYaw: number;
  isKo: boolean;
  skillAnimTimer: number;
  lastSkillUsed: boolean;
  lastLevel: number;
  lastCoins: number;
  lastHp: number;
  lastHandCount: number;
  initializedStats: boolean;
}

interface EdgeVisual {
  fromId: number;
  toId: number;
  instIndex: number;
  midPos: THREE.Vector3;
  dir: THREE.Vector3;
  quat: THREE.Quaternion;
  baseY: number;
  scale: number;
  isRamp: boolean;
}

interface ForkMarker {
  tileId: number;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  arrow: THREE.Mesh;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
}

interface TrapMarker {
  id: string;
  tileId: number;
  kind: 'bomb' | 'tax' | 'freeze';
  group: THREE.Group;
  spinner: THREE.Object3D;
}

interface ActiveDieAnim {
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  ringMat: THREE.MeshBasicMaterial;
  timeline: gsap.core.Timeline;
  spinAxis: THREE.Vector3;
  spinSpeed: number;
  spinning: boolean;
  targetQuat: THREE.Quaternion;
  settleFactor: number;
}

const CAMERA_BASE_OFFSET = new THREE.Vector3(3.5, 14.5, 14.5);
const DEFAULT_CAMERA_DIST = CAMERA_BASE_OFFSET.length(); // ~20.80
const PORTRAIT_DEFAULT_CAMERA_DIST = 26.5;
const CAMERA_DIR_UNIT = CAMERA_BASE_OFFSET.clone().normalize();
const MIN_USER_DIST = 10.5;
const MAX_USER_DIST = 29.0;
const PORTRAIT_MAX_USER_DIST = 36.0;
const PAN_CLAMP_X = 16.5;
const PAN_CLAMP_Z = 11.8;

// Exact Euler to place face `value` facing UP (+Y) for BoxGeometry material indices:
// 0:+X(3), 1:-X(4), 2:+Y(1), 3:-Y(6), 4:+Z(2), 5:-Z(5)
function getDieTopQuaternion(value: number, yawRad: number): THREE.Quaternion {
  const baseEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  switch (value) {
    case 1:
      baseEuler.set(0, 0, 0);
      break;
    case 6:
      baseEuler.set(Math.PI, 0, 0);
      break;
    case 2:
      baseEuler.set(-Math.PI / 2, 0, 0);
      break;
    case 5:
      baseEuler.set(Math.PI / 2, 0, 0);
      break;
    case 3:
      baseEuler.set(0, 0, Math.PI / 2);
      break;
    case 4:
      baseEuler.set(0, 0, -Math.PI / 2);
      break;
    default:
      baseEuler.set(0, 0, 0);
  }
  const faceQ = new THREE.Quaternion().setFromEuler(baseEuler);
  const yawQ = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    yawRad
  );
  return yawQ.multiply(faceQ);
}

function pointToSegmentDistSq2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return wx * wx + wz * wz;
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) {
    const dx = px - bx;
    const dz = pz - bz;
    return dx * dx + dz * dz;
  }
  const t = c1 / c2;
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  const dx = px - projX;
  const dz = pz - projZ;
  return dx * dx + dz * dz;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export class BoardScene3D {
  private container: HTMLElement;
  private callbacks: BoardSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: MapControls;
  private composer: EffectComposer | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private envMap: THREE.Texture | null = null;
  private textures: BoardTexturePack;
  private particles: ParticleSystem3D;
  private lastV2ArtRevision = 0;
  private lastGamePhase: string | null = null;

  private quality: GraphicsQuality = 'balanced';
  private mapId: MapId = 'starlight-temple';
  private boardDef: BoardDefinition = getBoardForMap('starlight-temple');
  private vignetteEffect: VignetteEffect | null = null;
  private keyDirLight: THREE.DirectionalLight | null = null;
  private quantumCore: AnimatedQuantumCoreHandle | null = null;
  private quantumFloorTex: THREE.CanvasTexture | null = null;
  private speed: 1 | 2 = 1;
  private disposed = false;
  private rafId = 0;
  private lastFrameTs = 0;
  private elapsedTime = 0;
  private width = 800;
  private height = 600;
  private resizeObserver: ResizeObserver | null = null;

  // Rolling 60-frame telemetry & zero-GC scratch objects
  private frameTimesMs = new Float32Array(60);
  private frameTimeIdx = 0;
  private frameTimeCount = 0;
  private lastRenderCalls = 0;
  private lastRenderTriangles = 0;
  private readonly instDummyObj = new THREE.Object3D();
  private readonly instColor = new THREE.Color();
  private readonly flatXQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-Math.PI / 2, 0, 0)
  );
  private readonly identityQuat = new THREE.Quaternion();
  private readonly scratchMat4 = new THREE.Matrix4();
  private readonly scratchScale = new THREE.Vector3(1, 1, 1);

  // Board geometry metrics & batched InstancedMesh tile pads / chevrons / rings
  private tilePositions = new Map<number, THREE.Vector3>();
  private tileControllers = new Map<number, TilePadController>();
  private tileRadius = 0.88;
  private tileHitMeshes: THREE.Mesh[] = [];
  private pressHaloInstMesh: THREE.InstancedMesh | null = null;
  private chevronInstMesh: THREE.InstancedMesh | null = null;
  private edgeVisuals: EdgeVisual[] = [];
  private pillarRingInstMesh: THREE.InstancedMesh | null = null;
  private pillarRingData: Array<{
    x: number;
    z: number;
    baseY: number;
    radius: number;
    speed: number;
    phase: number;
    rotZ: number;
  }> = [];
  private animatedProps: Array<{
    mesh: THREE.Object3D;
    baseY: number;
    phase: number;
    spin: number;
  }> = [];
  private armillaryMonument: AnimatedArmillaryHandle | null = null;
  private templeLanterns: TempleLanternHandle[] = [];
  private chaliceSpots: Array<{ x: number; y: number; z: number; swirlRotZ: number; coneRotY: number }> = [];
  private chaliceSwirlInst: THREE.InstancedMesh | null = null;
  private chaliceConeInst: THREE.InstancedMesh | null = null;
  private chaliceConeMat: THREE.MeshBasicMaterial | null = null;
  private chalicePoolMat: THREE.MeshStandardMaterial | null = null;
  private staticWorldRoot = new THREE.Group();
  private billboardTextures: THREE.CanvasTexture[] = [];

  // Dynamic gameplay layers
  private actorsGroup = new THREE.Group();
  private actors = new Map<string, ChibiActor>();
  private trapsGroup = new THREE.Group();
  private trapMarkers = new Map<string, TrapMarker>();
  private forksGroup = new THREE.Group();
  private forkMarkers = new Map<number, ForkMarker>();
  private diceGroup = new THREE.Group();
  private activeDice: ActiveDieAnim[] = [];

  // Active player spotlight rig
  private spotlightGroup = new THREE.Group();
  private spotlightRingInner: THREE.Mesh;
  private spotlightRingOuter: THREE.Mesh;
  private spotlightBeam: THREE.Mesh;
  private spotlightMarker: THREE.Mesh;
  private activePlayerId: string | null = null;

  // Boss Jensen laser target line + reticle
  private bossLaserLine: THREE.Line;
  private bossLaserGeom: THREE.BufferGeometry;
  private bossLaserMat: THREE.LineDashedMaterial;
  private bossTargetReticle: THREE.Mesh;

  // Camera GSAP tween & follow state
  private cameraTween: gsap.core.Timeline | null = null;
  private userPanPausedFollow = false;
  private closeUpActive = false;
  private lastActivePlayerIndex = -1;
  private lastActivePlayerTileId = -1;
  private lastPhase: GameState['phase'] | null = null;
  private lastBossSpawned = false;
  private lastDiceSeq = -1;
  private currentState: GameState | null = null;
  private humanPlayerId = '';

  // Click-vs-drag raycasting & mobile touch pan/pinch tracking
  private pointerDownPos = { x: 0, y: 0 };
  private pointerMovedSq = 0;
  private activePointerIds = new Set<number>();
  private gestureHadMultiTouch = false;
  private pointerTouchActive = false;
  private touchFallbackMode: 'none' | 'pan' | 'pinch' = 'none';
  private touchFallbackLastPos = { x: 0, y: 0 };
  private touchFallbackLastPinchDist = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Pre-allocated scratch vectors (zero per-frame GC!)
  private readonly scratchVec = new THREE.Vector3();
  private readonly scratchVec2 = new THREE.Vector3();
  private readonly scratchVec3 = new THREE.Vector3();
  private readonly scratchCurvePts: THREE.Vector3[] = Array.from(
    { length: 29 },
    () => new THREE.Vector3()
  );

  // Shared geometries
  private sharedShadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
  private sharedDiceGeo = new RoundedBoxGeometry(0.96, 0.96, 0.96, 4, 0.14);

  constructor(
    container: HTMLElement,
    callbacks: BoardSceneCallbacks,
    initialQuality: GraphicsQuality = 'balanced',
    mapId: MapId = 'starlight-temple'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = initialQuality;
    this.mapId = mapId;
    this.boardDef = getBoardForMap(mapId);

    const rect = container.getBoundingClientRect();
    this.width = Math.max(2, Math.floor(rect.width || container.clientWidth || 800));
    this.height = Math.max(2, Math.floor(rect.height || container.clientHeight || 600));

    const wantAA = this.quality !== 'fast';
    const { renderer } = createSafeWebGLRenderer(wantAA);
    this.renderer = renderer;
    this.renderer.setPixelRatio(this.resolvePixelRatio());
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping =
      this.quality === 'fast' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    // Static temple soft shadow map: baked ONCE on scene build (0ms per-frame shadow pass!)
    this.renderer.shadowMap.enabled = this.quality !== 'fast';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    // Manual per-frame info reset so getPerfMetrics() accumulates ALL EffectComposer passes accurately
    this.renderer.info.autoReset = false;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.dataset.testid = 'game-board-canvas';
    this.container.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    if (this.mapId === 'quantum-lab') {
      this.scene.background = new THREE.Color('#061021');
      this.scene.fog = new THREE.FogExp2('#08162b', 0.0068);
    } else {
      this.scene.background = new THREE.Color('#150e30');
      this.scene.fog = new THREE.FogExp2('#181038', 0.0072);
    }

    // Real PMREM RoomEnvironment IBL for crisp brass/marble/clearcoat specular highlights!
    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      pmremGenerator.compileEquirectangularShader();
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      this.envMap = this.envRenderTarget.texture;
      this.scene.environment = this.envMap;
      this.scene.environmentIntensity = 0.72;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      this.envRenderTarget = null;
      this.envMap = null;
    }

    this.camera = new THREE.PerspectiveCamera(40, this.width / this.height, 0.4, 180);
    const initialCamDist = this.getDefaultCameraDist();
    this.camera.position.copy(CAMERA_DIR_UNIT).multiplyScalar(initialCamDist);
    this.camera.position.y += 0.5;
    if (this.width >= this.height) {
      this.camera.position.copy(CAMERA_BASE_OFFSET);
    }
    this.camera.lookAt(0, 0.5, 0);

    // Mature Battle-Tested MapControls for silky RTS Pan & Zoom (Desktop + Mobile Touch!)
    this.controls = new MapControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = false;
    this.controls.enableRotate = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.minDistance = 4.8;
    this.controls.maxDistance = this.getMaxCameraDist();
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.24;
    this.controls.target.set(0, 0.5, 0);
    this.controls.update();

    this.controls.addEventListener('start', this.handleControlsStart);

    // Textures and 3D particle engine
    this.textures = createBoardTexturePack();
    this.particles = new ParticleSystem3D(
      this.textures.starParticleTexture,
      this.textures.softShadowTexture
    );

    // Merged pmndrs/postprocessing EffectComposer (Bloom + Vignette + ACES Filmic)
    this.setupPostProcessing();

    // Vibrant cel-friendly lighting
    this.setupLights();

    // Build 3-tier dynamic 56-tile neon board world
    this.computeBoardMetrics();
    this.buildSunburstFloor();
    this.buildTrackPlatformsAndCrystalPillars();
    this.buildSpringTilePads();
    this.buildPlazaMedallion();
    this.buildDecorativeProps();

    // Collapse ALL static temple tracks, columns, lanterns, chalices, billboards, gifts & dice into ~6 draw calls!
    const mergedWorld = mergeStaticWorldByPBR(this.staticWorldRoot);
    this.scene.add(mergedWorld);
    const tempWorldGeos = new Set<THREE.BufferGeometry>();
    this.staticWorldRoot.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry && !tempWorldGeos.has(o.geometry)) {
        tempWorldGeos.add(o.geometry);
        o.geometry.dispose();
      }
    });
    this.staticWorldRoot.clear();

    // Bake the crisp 1024x1024 temple soft shadow map ONCE right after all static architecture is added!
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    // Add particle system & dynamic gameplay layers
    this.scene.add(this.particles.group);
    this.scene.add(this.actorsGroup);
    this.scene.add(this.trapsGroup);
    this.scene.add(this.forksGroup);
    this.scene.add(this.diceGroup);

    // Active spotlight rig
    const { ringInner, ringOuter, beam, marker } = this.buildActiveSpotlightRig();
    this.spotlightRingInner = ringInner;
    this.spotlightRingOuter = ringOuter;
    this.spotlightBeam = beam;
    this.spotlightMarker = marker;
    this.spotlightGroup.visible = false;
    this.scene.add(this.spotlightGroup);

    // Boss laser & target reticle
    this.bossLaserGeom = new THREE.BufferGeometry().setFromPoints(
      this.scratchCurvePts
    );
    this.bossLaserMat = new THREE.LineDashedMaterial({
      color: 0xff2a55,
      dashSize: 0.6,
      gapSize: 0.35,
      transparent: true,
      opacity: 0.94,
    });
    this.bossLaserLine = new THREE.Line(this.bossLaserGeom, this.bossLaserMat);
    this.bossLaserLine.visible = false;
    this.scene.add(this.bossLaserLine);

    const reticleGeo = new THREE.RingGeometry(
      this.tileRadius * 1.12,
      this.tileRadius * 1.38,
      36
    );
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0xff2452,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.bossTargetReticle = new THREE.Mesh(reticleGeo, reticleMat);
    this.bossTargetReticle.rotation.x = -Math.PI / 2;
    this.bossTargetReticle.visible = false;
    this.scene.add(this.bossTargetReticle);

    // Fork raycast pointer listeners & ResizeObserver
    this.bindInputListeners();
    this.setupResizeObserver();

    // Start 60fps loop
    this.lastFrameTs = performance.now();
    this.rafId = requestAnimationFrame(this.animate);
  }

  private resolvePixelRatio(): number {
    const raw = window.devicePixelRatio || 1;
    if (this.quality === 'fast') return 1;
    if (this.quality === 'balanced') return Math.min(raw, 1.25);
    return Math.min(raw, 1.5);
  }

  private setupPostProcessing(): void {
    // Query actual WebGL2 hardware gl.MAX_SAMPLES (clamped to <= 4); fall back cleanly to SMAA/0 if unsupported
    const msaaSamples = resolveSafeMsaaSamples(this.renderer, 4);

    const buildComposer = (
      frameBufferType: THREE.TextureDataType,
      multisampling: number,
      useSmaaFallback: boolean
    ): EffectComposer => {
      const composer = new EffectComposer(this.renderer, {
        frameBufferType,
        multisampling,
      });
      const renderPass = new RenderPass(this.scene, this.camera);
      // Half-resolution 4-level mipmapBlur Bloom: silky glow at minimal GPU fillrate!
      const bloomEffect = new BloomEffect({
        mipmapBlur: true,
        resolutionScale: 0.5,
        levels: 4,
        luminanceThreshold: 0.82,
        intensity: 0.42,
        radius: 0.42,
      });
      const vignetteEffect = new VignetteEffect({
        eskil: false,
        offset: 0.38,
        darkness: this.quality === 'ultra' ? 0.34 : 0.16,
      });
      const toneMappingEffect = new ToneMappingEffect({
        mode: ToneMappingMode.ACES_FILMIC,
      });
      const effectPass = useSmaaFallback
        ? new EffectPass(
            this.camera,
            new SMAAEffect({ preset: SMAAPreset.MEDIUM }),
            bloomEffect,
            vignetteEffect,
            toneMappingEffect
          )
        : new EffectPass(
            this.camera,
            bloomEffect,
            vignetteEffect,
            toneMappingEffect
          );
      composer.addPass(renderPass);
      composer.addPass(effectPass);
      composer.setSize(this.width, this.height, false);
      this.vignetteEffect = vignetteEffect;
      return composer;
    };

    try {
      this.composer = buildComposer(
        THREE.HalfFloatType,
        msaaSamples,
        msaaSamples === 0
      );
      return;
    } catch {
      this.vignetteEffect = null;
    }

    try {
      // Driver rejected HalfFloatType or MSAA renderbuffers: fall back safely to 8-bit + SMAA
      this.composer = buildComposer(THREE.UnsignedByteType, 0, true);
      return;
    } catch {
      this.vignetteEffect = null;
    }

    // Ultimate fallback: direct renderer path with ACES Filmic tone mapping
    this.composer = null;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }

  private setupLights(): void {
    // Deep astral indigo hemisphere bounce so shadows keep rich cool depth
    const hemi = new THREE.HemisphereLight(0xd9d4ff, 0x22144b, 1.0);
    this.scene.add(hemi);

    // Shadow-casting moonlight key DirectionalLight (1024x1024 baked static PCFShadowMap)
    const keyDir = new THREE.DirectionalLight(0xf6f2ff, 1.9);
    keyDir.position.set(16, 30, 18);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.left = -24;
    keyDir.shadow.camera.right = 24;
    keyDir.shadow.camera.top = 24;
    keyDir.shadow.camera.bottom = -24;
    keyDir.shadow.camera.near = 4;
    keyDir.shadow.camera.far = 76;
    keyDir.shadow.bias = -0.0006;
    keyDir.shadow.normalBias = 0.035;
    this.keyDirLight = keyDir;
    this.scene.add(keyDir);

    // Cool astral cyan rim light for clean silhouette separation
    const rimDir = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    rimDir.position.set(-18, 16, -15);
    this.scene.add(rimDir);

    // Single warm-gold celestial zenith accent over the Armillary Sky-Plaza (only 1 PointLight!)
    const skyPlazaAccent = new THREE.PointLight(0xffdca8, 3.2, 22, 1.5);
    skyPlazaAccent.position.set(0, 6.4, 0);
    this.scene.add(skyPlazaAccent);
  }

  private computeBoardMetrics(): void {
    this.tilePositions.clear();
    const tiles = this.boardDef.tiles;
    for (const tile of tiles) {
      this.tilePositions.set(tile.id, tileToWorld(tile));
    }

    let minDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < tiles.length; i++) {
      const a = this.tilePositions.get(tiles[i].id)!;
      for (let j = i + 1; j < tiles.length; j++) {
        const b = this.tilePositions.get(tiles[j].id)!;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d > 0.1 && d < minDist) {
          minDist = d;
        }
      }
    }
    if (!Number.isFinite(minDist)) minDist = 2.8;
    this.tileRadius = Math.min(1.02, Math.max(0.7, minDist * 0.365));
  }

  private buildSunburstFloor(): void {
    const isQuantum = this.mapId === 'quantum-lab';
    if (isQuantum) {
      this.quantumFloorTex = createQuantumFloorTexture();
    }
    const floorGeo = new THREE.CircleGeometry(54, 72);
    const floorMat = new THREE.MeshStandardMaterial({
      map: isQuantum && this.quantumFloorTex ? this.quantumFloorTex : this.textures.sunburstFloorTexture,
      roughness: isQuantum ? 0.42 : 0.72,
      metalness: isQuantum ? 0.35 : 0.12,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.82;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Outer perimeter ring (cryo-cyan conduit in Quantum Lab, antique-brass in Starry Temple)
    const outerRingGeo = new THREE.TorusGeometry(24.8, 0.16, 12, 84);
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0x22d3ee : 0xd9ad4e,
      emissive: isQuantum ? 0x0891b2 : 0x000000,
      emissiveIntensity: isQuantum ? 0.85 : 0,
      roughness: 0.26,
      metalness: 0.82,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.76;
    outerRing.receiveShadow = true;
    this.staticWorldRoot.add(outerRing);
  }

  private buildTrackPlatformsAndCrystalPillars(): void {
    const isQuantum = this.mapId === 'quantum-lab';
    const tiles = this.boardDef.tiles;
    const tileMap = this.boardDef.tileMap;

    // Distinct architectural materials: Cryo-Circuit Cyan/Violet for Quantum Lab vs Marble/Brass for Temple
    const deckTopMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0x0d213d : 0x3d2e78,
      roughness: isQuantum ? 0.25 : 0.28,
      metalness: isQuantum ? 0.42 : 0.16,
    });
    const highDeckTopMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0x1a2e63 : 0x4c3796,
      emissive: isQuantum ? 0x082f49 : 0x000000,
      emissiveIntensity: isQuantum ? 0.32 : 0,
      roughness: isQuantum ? 0.22 : 0.24,
      metalness: isQuantum ? 0.48 : 0.2,
    });
    const deckSideMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0x071326 : 0x1e1542,
      roughness: isQuantum ? 0.36 : 0.42,
      metalness: isQuantum ? 0.52 : 0.24,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0x22d3ee : 0xe8bc56,
      emissive: isQuantum ? 0x06b6d4 : 0x000000,
      emissiveIntensity: isQuantum ? 0.72 : 0,
      roughness: 0.21,
      metalness: isQuantum ? 0.55 : 0.85,
    });
    const pearlTrimMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0xa78bfa : 0xe6e1f7,
      emissive: isQuantum ? 0x5b21b6 : 0x000000,
      emissiveIntensity: isQuantum ? 0.38 : 0,
      roughness: 0.2,
      metalness: isQuantum ? 0.42 : 0.18,
    });
    const pillarStoneMat = new THREE.MeshStandardMaterial({
      color: isQuantum ? 0x0f1f3a : 0x2a1f59,
      roughness: 0.28,
      metalness: isQuantum ? 0.52 : 0.2,
    });
    // Localized emissive strictly for inner shrine crystal gem core!
    const crystalGemMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.2,
    });
    const energyRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const staticTrackRoot = new THREE.Group();
    const hubRadius = this.tileRadius * 1.42;
    const slabWidth = this.tileRadius * 1.94;
    const deckTopHeight = 0.22;
    const deckSkirtHeight = 0.46;

    // Smooth chamfered LatheGeometry junction hub (18 segs for ultra-crisp silhouette & lean triangles)
    const hubTopPts: THREE.Vector2[] = [
      new THREE.Vector2(hubRadius * 1.03, -deckTopHeight),
      new THREE.Vector2(hubRadius * 1.03, -0.055),
      new THREE.Vector2(hubRadius * 0.99, -0.015),
      new THREE.Vector2(hubRadius * 0.94, 0.0),
      new THREE.Vector2(0.0, 0.0),
    ];
    const hubTopGeo = new THREE.LatheGeometry(hubTopPts, 18);

    const hubSkirtPts: THREE.Vector2[] = [
      new THREE.Vector2(hubRadius * 1.1, -deckSkirtHeight),
      new THREE.Vector2(hubRadius * 1.07, -deckSkirtHeight * 0.15),
      new THREE.Vector2(hubRadius * 1.04, 0.0),
    ];
    const hubSkirtGeo = new THREE.LatheGeometry(hubSkirtPts, 18);
    const hubTrimGeo = new THREE.TorusGeometry(hubRadius * 1.04, 0.048, 6, 18);

    // 1. Junction hubs + Architectural Crystal-Core Shrine Pillars under elevated decks
    let pillarIdx = 0;
    for (const tile of tiles) {
      const pos = this.tilePositions.get(tile.id)!;
      const elev = tile.elevation ?? 0;
      const isHome = tile.type === 'home';
      const isHighTier = elev >= 1.9;
      const scale = isHome ? 1.15 : isHighTier ? 1.08 : 1.0;

      const topHub = new THREE.Mesh(
        hubTopGeo,
        elev >= 1.3 ? highDeckTopMat : deckTopMat
      );
      topHub.position.set(pos.x, pos.y, pos.z);
      topHub.scale.set(scale, 1, scale);
      topHub.castShadow = true;
      topHub.receiveShadow = true;
      staticTrackRoot.add(topHub);

      const skirtHub = new THREE.Mesh(hubSkirtGeo, deckSideMat);
      skirtHub.position.set(pos.x, pos.y - deckTopHeight + 0.02, pos.z);
      skirtHub.scale.set(scale, 1, scale);
      skirtHub.castShadow = true;
      skirtHub.receiveShadow = true;
      staticTrackRoot.add(skirtHub);

      const trim = new THREE.Mesh(
        hubTrimGeo,
        isHighTier || isHome ? brassTrimMat : pearlTrimMat
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.set(pos.x, pos.y - deckTopHeight * 0.92, pos.z);
      trim.scale.set(scale, scale, 1);
      trim.castShadow = false;
      trim.receiveShadow = true;
      staticTrackRoot.add(trim);

      // Architectural marble-and-brass shrine support with localized inner crystal gem!
      if (elev >= 0.65) {
        const floorY = -0.82;
        const pillarTopY = pos.y - deckTopHeight - deckSkirtHeight * 0.65;
        const pillarH = pillarTopY - floorY;
        if (pillarH > 0.25) {
          const coreRad = elev >= 2.0 ? 0.36 : 0.27;

          const basePts: THREE.Vector2[] = [
            new THREE.Vector2(coreRad * 1.72, 0.0),
            new THREE.Vector2(coreRad * 1.66, 0.12),
            new THREE.Vector2(coreRad * 1.35, 0.24),
            new THREE.Vector2(coreRad * 1.25, 0.34),
          ];
          const baseCollar = new THREE.Mesh(
            new THREE.LatheGeometry(basePts, 16),
            pillarStoneMat
          );
          baseCollar.position.set(pos.x, floorY, pos.z);
          baseCollar.castShadow = true;
          baseCollar.receiveShadow = true;
          staticTrackRoot.add(baseCollar);

          const topCollar = new THREE.Mesh(
            new THREE.TorusGeometry(coreRad * 1.15, 0.055, 8, 18),
            brassTrimMat
          );
          topCollar.rotation.x = Math.PI / 2;
          topCollar.position.set(pos.x, pillarTopY - 0.06, pos.z);
          topCollar.castShadow = false;
          staticTrackRoot.add(topCollar);

          const ribGeo = new THREE.CylinderGeometry(0.045, 0.055, pillarH * 0.88, 6);
          for (let r = 0; r < 4; r++) {
            const a = (r * Math.PI) / 2 + Math.PI / 4;
            const rib = new THREE.Mesh(ribGeo, pillarStoneMat);
            rib.position.set(
              pos.x + Math.cos(a) * coreRad * 1.02,
              floorY + pillarH * 0.5,
              pos.z + Math.sin(a) * coreRad * 1.02
            );
            rib.castShadow = false;
            rib.receiveShadow = true;
            staticTrackRoot.add(rib);
          }

          const crystalCore = new THREE.Mesh(
            new THREE.CylinderGeometry(coreRad * 0.52, coreRad * 0.62, pillarH * 0.84, 8),
            crystalGemMat
          );
          crystalCore.position.set(pos.x, floorY + pillarH * 0.5, pos.z);
          crystalCore.castShadow = false;
          staticTrackRoot.add(crystalCore);

          // Record floating orbiting energy rings (batched into 1 InstancedMesh below!)
          const ringCount = elev >= 2.0 ? 2 : 1;
          for (let r = 0; r < ringCount; r++) {
            const ry =
              floorY + pillarH * (ringCount === 2 ? 0.35 + r * 0.34 : 0.52);
            this.pillarRingData.push({
              x: pos.x,
              z: pos.z,
              baseY: ry,
              radius: coreRad * 1.72,
              speed: (r % 2 === 0 ? 1 : -1) * 1.25,
              phase: pillarIdx * 0.9 + r * 2.1,
              rotZ: 0,
            });
          }
          pillarIdx++;
        }
      }
    }

    // 2. Rounded Walkway Slabs, Smooth Brass Guardrails with Spherical Finials, Rivets & Batched Chevrons
    const rivetMatrices: THREE.Matrix4[] = [];
    const rivetPos = new THREE.Vector3();
    const rivetQuat = new THREE.Quaternion();
    const rivetScale = new THREE.Vector3(1, 1, 1);

    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.24);
    chevShape.lineTo(0.24, -0.14);
    chevShape.lineTo(0.11, -0.14);
    chevShape.lineTo(0, 0.04);
    chevShape.lineTo(-0.11, -0.14);
    chevShape.lineTo(-0.24, -0.14);
    chevShape.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevShape);
    chevronGeo.rotateX(-Math.PI / 2);

    const balusterGeo = new THREE.CylinderGeometry(0.032, 0.04, 0.27, 8);
    const finialSphereGeo = new THREE.SphereGeometry(0.062, 8, 6);
    const seenUndirected = new Set<string>();
    const lookHelper = new THREE.Object3D();

    for (const fromTile of tiles) {
      const fromPos = this.tilePositions.get(fromTile.id)!;
      for (const nextId of fromTile.next) {
        const toTile = tileMap.get(nextId);
        if (!toTile) continue;
        const toPos = this.tilePositions.get(toTile.id)!;

        const delta = new THREE.Vector3().subVectors(toPos, fromPos);
        const len3D = delta.length();
        if (len3D < 0.05) continue;

        const mid = new THREE.Vector3()
          .addVectors(fromPos, toPos)
          .multiplyScalar(0.5);
        const heightDiff = Math.abs(toPos.y - fromPos.y);
        const isRampBridge = heightDiff > 0.08;
        const isElevatedEdge = (fromTile.elevation ?? 0) >= 0.7 || (toTile.elevation ?? 0) >= 0.7;

        const edgeKey =
          fromTile.id < toTile.id
            ? `${fromTile.id}-${toTile.id}`
            : `${toTile.id}-${fromTile.id}`;

        if (!seenUndirected.has(edgeKey)) {
          seenUndirected.add(edgeKey);

          const slabGroup = new THREE.Group();
          slabGroup.position.copy(mid);
          slabGroup.lookAt(toPos);

          // RoundedBoxGeometry walkway slabs (merged into staticTrackRoot!)
          const topSlab = new THREE.Mesh(
            new RoundedBoxGeometry(slabWidth, deckTopHeight, len3D, 1, 0.065),
            isElevatedEdge ? highDeckTopMat : deckTopMat
          );
          topSlab.position.y = -deckTopHeight * 0.5 - 0.005;
          topSlab.castShadow = true;
          topSlab.receiveShadow = true;
          slabGroup.add(topSlab);

          const skirtSlab = new THREE.Mesh(
            new RoundedBoxGeometry(slabWidth + 0.18, deckSkirtHeight, len3D, 1, 0.08),
            deckSideMat
          );
          skirtSlab.position.y = -deckTopHeight - deckSkirtHeight * 0.5 + 0.015;
          skirtSlab.castShadow = true;
          skirtSlab.receiveShadow = true;
          slabGroup.add(skirtSlab);

          if (isRampBridge || isElevatedEdge) {
            const railOffsetX = slabWidth * 0.5 + 0.04;
            const railSpan = Math.max(0.36, len3D - hubRadius * 1.85);
            const railCylGeo = new THREE.CylinderGeometry(0.036, 0.036, railSpan, 8);
            railCylGeo.rotateX(Math.PI / 2);

            for (const sign of [-1, 1]) {
              const rail = new THREE.Mesh(railCylGeo, brassTrimMat);
              rail.position.set(sign * railOffsetX, 0.25, 0);
              rail.castShadow = false;
              rail.receiveShadow = true;
              slabGroup.add(rail);

              const posts = 2;
              for (let p = 0; p < posts; p++) {
                const pz = (p / (posts - 1) - 0.5) * railSpan * 0.86;
                const post = new THREE.Mesh(balusterGeo, brassTrimMat);
                post.position.set(sign * railOffsetX, 0.11, pz);
                post.castShadow = false;
                post.receiveShadow = true;
                slabGroup.add(post);

                const finial = new THREE.Mesh(finialSphereGeo, brassTrimMat);
                finial.position.set(sign * railOffsetX, 0.29, pz);
                finial.castShadow = false;
                finial.receiveShadow = true;
                slabGroup.add(finial);
              }
            }

            if (isRampBridge) {
              const stepCount = 4;
              const stepGeo = new RoundedBoxGeometry(
                slabWidth * 0.72,
                0.032,
                0.085,
                1,
                0.014
              );
              for (let st = 0; st < stepCount; st++) {
                const sz = ((st + 0.5) / stepCount - 0.5) * len3D * 0.74;
                const strip = new THREE.Mesh(stepGeo, brassTrimMat);
                strip.position.set(0, 0.014, sz);
                strip.castShadow = false;
                strip.receiveShadow = true;
                slabGroup.add(strip);
              }
            }
          }

          staticTrackRoot.add(slabGroup);
          slabGroup.updateMatrixWorld(true);

          const studCount = Math.max(2, Math.floor(len3D / 0.95));
          const sideX = slabWidth * 0.5 + 0.095;
          for (let s = 1; s < studCount; s++) {
            const frac = s / studCount - 0.5;
            const localZ = frac * (len3D * 0.78);
            for (const sign of [-1, 1]) {
              rivetPos.set(sign * sideX, -deckTopHeight - 0.11, localZ);
              rivetPos.applyMatrix4(slabGroup.matrixWorld);
              const m = new THREE.Matrix4().compose(rivetPos, rivetQuat, rivetScale);
              rivetMatrices.push(m);
            }
          }
        }

        // Record chevron for 1 batched InstancedMesh!
        const dir = delta.clone().normalize();
        lookHelper.position.set(mid.x, mid.y + 0.09, mid.z);
        lookHelper.lookAt(toPos.x, toPos.y + 0.09, toPos.z);
        this.edgeVisuals.push({
          fromId: fromTile.id,
          toId: toTile.id,
          instIndex: this.edgeVisuals.length,
          midPos: mid.clone(),
          dir,
          quat: lookHelper.quaternion.clone(),
          baseY: mid.y + 0.09,
          scale: 1.0,
          isRamp: isRampBridge,
        });
      }
    }

    // Add all ~680 static track/pillar meshes to unified staticWorldRoot for PBR-bucket merging!
    this.staticWorldRoot.add(staticTrackRoot);

    // Batched InstancedMesh for ALL 62 directional chevrons (1 draw call!)
    if (this.edgeVisuals.length > 0) {
      const chevMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const chevInst = new THREE.InstancedMesh(
        chevronGeo,
        chevMat,
        this.edgeVisuals.length
      );
      chevInst.frustumCulled = false;
      for (const ev of this.edgeVisuals) {
        const chevColor = isQuantum
          ? ev.isRamp
            ? 0xc084fc
            : 0x22d3ee
          : ev.isRamp
            ? 0x67e8f9
            : 0xfde047;
        this.instColor.setHex(chevColor);
        chevInst.setColorAt(ev.instIndex, this.instColor);
        this.instDummyObj.position.set(ev.midPos.x, ev.baseY, ev.midPos.z);
        this.instDummyObj.quaternion.copy(ev.quat);
        this.instDummyObj.scale.setScalar(1);
        this.instDummyObj.updateMatrix();
        chevInst.setMatrixAt(ev.instIndex, this.instDummyObj.matrix);
      }
      if (chevInst.instanceColor) chevInst.instanceColor.needsUpdate = true;
      chevInst.instanceMatrix.needsUpdate = true;
      this.scene.add(chevInst);
      this.chevronInstMesh = chevInst;
    }

    // Batched InstancedMesh for ALL floating pillar energy rings (1 draw call!)
    if (this.pillarRingData.length > 0) {
      const unitRingGeo = new THREE.TorusGeometry(1.0, 0.055, 8, 24);
      const ringInst = new THREE.InstancedMesh(
        unitRingGeo,
        energyRingMat,
        this.pillarRingData.length
      );
      ringInst.frustumCulled = false;
      this.scene.add(ringInst);
      this.pillarRingInstMesh = ringInst;
    }

    // Instanced antique-brass rivets (castShadow = false for speed!)
    if (rivetMatrices.length > 0) {
      const rivetGeo = new THREE.SphereGeometry(0.082, 8, 6);
      const instancedRivets = new THREE.InstancedMesh(
        rivetGeo,
        brassTrimMat,
        rivetMatrices.length
      );
      for (let i = 0; i < rivetMatrices.length; i++) {
        instancedRivets.setMatrixAt(i, rivetMatrices[i]);
      }
      instancedRivets.instanceMatrix.needsUpdate = true;
      instancedRivets.castShadow = false;
      instancedRivets.receiveShadow = true;
      this.scene.add(instancedRivets);
    }
  }

  private buildSpringTilePads(): void {
    // InstancedMesh 56 spring-damper tile pads: 224 draw calls -> 17 draw calls!
    const outerRimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.21,
      metalness: 0.82,
    });
    const innerPearlBezelMat = new THREE.MeshStandardMaterial({
      color: 0xf6f7fc,
      roughness: 0.16,
      metalness: 0.18,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const padHeight = 0.22;
    const r = this.tileRadius;

    const outerCollarPts: THREE.Vector2[] = [
      new THREE.Vector2(r * 1.12, 0.0),
      new THREE.Vector2(r * 1.11, padHeight * 0.56),
      new THREE.Vector2(r * 1.07, padHeight * 0.86),
      new THREE.Vector2(r * 1.02, padHeight),
      new THREE.Vector2(r * 0.96, padHeight),
      new THREE.Vector2(r * 0.96, padHeight * 0.85),
    ];
    const outerCollarGeo = new THREE.LatheGeometry(outerCollarPts, 22);

    const innerBezelPts: THREE.Vector2[] = [
      new THREE.Vector2(r * 0.99, padHeight * 0.88),
      new THREE.Vector2(r * 0.99, padHeight + 0.022),
      new THREE.Vector2(r * 0.955, padHeight + 0.032),
      new THREE.Vector2(r * 0.925, padHeight + 0.016),
      new THREE.Vector2(r * 0.915, padHeight * 0.9),
    ];
    const innerBezelGeo = new THREE.LatheGeometry(innerBezelPts, 22);

    const topDiskGeo = new THREE.CircleGeometry(r * 0.935, 22);
    topDiskGeo.rotateX(-Math.PI / 2);
    topDiskGeo.translate(0, padHeight + 0.012, 0);

    const pressHaloGeo = new THREE.RingGeometry(r * 1.05, r * 1.25, 22);
    pressHaloGeo.rotateX(-Math.PI / 2);
    pressHaloGeo.translate(0, 0.06, 0);

    const hitGeo = new THREE.CylinderGeometry(r * 1.2, r * 1.2, 0.6, 12);

    // Count instances per tile type
    const tiles = this.boardDef.tiles;
    const typeCounts = new Map<string, number>();
    for (const tile of tiles) {
      typeCounts.set(tile.type, (typeCounts.get(tile.type) ?? 0) + 1);
    }

    const outerRimInst = new THREE.InstancedMesh(
      outerCollarGeo,
      outerRimMat,
      tiles.length
    );
    outerRimInst.castShadow = false;
    outerRimInst.receiveShadow = true;
    outerRimInst.frustumCulled = false;

    const innerBezelInst = new THREE.InstancedMesh(
      innerBezelGeo,
      innerPearlBezelMat,
      tiles.length
    );
    innerBezelInst.castShadow = false;
    innerBezelInst.receiveShadow = true;
    innerBezelInst.frustumCulled = false;

    const pressHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pressHaloInst = new THREE.InstancedMesh(
      pressHaloGeo,
      pressHaloMat,
      tiles.length
    );
    pressHaloInst.frustumCulled = false;
    this.pressHaloInstMesh = pressHaloInst;

    const topInstByType = new Map<string, THREE.InstancedMesh>();
    const topCursorByType = new Map<string, number>();
    for (const [type, count] of typeCounts.entries()) {
      const topMat = new THREE.MeshStandardMaterial({
        map: this.textures.getTileTexture(type as TileNode['type']),
        roughness: 0.34,
        metalness: 0.08,
        emissive: 0x000000,
      });
      const inst = new THREE.InstancedMesh(topDiskGeo, topMat, count);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.scene.add(inst);
      topInstByType.set(type, inst);
      topCursorByType.set(type, 0);
    }

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const pos = this.tilePositions.get(tile.id)!;
      const isHome = tile.type === 'home';
      const isSpecialGold = isHome || tile.type === 'roulette';
      const scale = isHome ? 1.16 : 1.0;
      const style = TILE_STYLE_MAP[tile.type] ?? TILE_STYLE_MAP.event;

      const topMesh = topInstByType.get(tile.type)!;
      const topIdx = topCursorByType.get(tile.type)!;
      topCursorByType.set(tile.type, topIdx + 1);

      this.scratchScale.set(scale, 1, scale);
      this.scratchMat4.compose(pos, this.identityQuat, this.scratchScale);
      outerRimInst.setMatrixAt(i, this.scratchMat4);
      this.instColor.setHex(isSpecialGold ? 0xeac058 : 0xd9e1ee);
      outerRimInst.setColorAt(i, this.instColor);

      innerBezelInst.setMatrixAt(i, this.scratchMat4);
      topMesh.setMatrixAt(topIdx, this.scratchMat4);

      const initHaloScale = isSpecialGold ? scale : 0.0001;
      this.scratchScale.set(initHaloScale, 1, initHaloScale);
      this.scratchMat4.compose(pos, this.identityQuat, this.scratchScale);
      pressHaloInst.setMatrixAt(i, this.scratchMat4);
      this.instColor.setHex(style.emissiveHex);
      pressHaloInst.setColorAt(i, this.instColor);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(pos.x, pos.y + 0.28, pos.z);
      hitMesh.scale.set(scale, 1, scale);
      hitMesh.userData = { tileId: tile.id };
      this.scene.add(hitMesh);
      this.tileHitMeshes.push(hitMesh);

      this.tileControllers.set(tile.id, {
        tile,
        basePos: pos.clone(),
        scale,
        rimMesh: outerRimInst,
        rimIdx: i,
        bezelMesh: innerBezelInst,
        bezelIdx: i,
        topMesh,
        topIdx,
        haloIdx: i,
        yOffset: 0,
        lastAppliedY: 0,
        yVel: 0,
        occupied: false,
        flashStrength: 0,
        lastAppliedHaloScale: initHaloScale,
      });
    }

    outerRimInst.instanceMatrix.needsUpdate = true;
    if (outerRimInst.instanceColor) outerRimInst.instanceColor.needsUpdate = true;
    innerBezelInst.instanceMatrix.needsUpdate = true;
    pressHaloInst.instanceMatrix.needsUpdate = true;
    if (pressHaloInst.instanceColor) pressHaloInst.instanceColor.needsUpdate = true;
    for (const inst of topInstByType.values()) {
      inst.instanceMatrix.needsUpdate = true;
    }

    this.scene.add(outerRimInst);
    this.scene.add(innerBezelInst);
    this.scene.add(pressHaloInst);
  }

  private buildPlazaMedallion(): void {
    // Check central Tier-2 tiles around (0, 0) so Starlight Sky-Plaza medallion sits dramatically in center!
    let minCenterDist = Number.POSITIVE_INFINITY;
    let centerElevSum = 0;
    let centerElevCount = 0;

    for (const tile of this.boardDef.tiles) {
      const pos = this.tilePositions.get(tile.id)!;
      const d = Math.hypot(pos.x, pos.z);
      if (d < minCenterDist) minCenterDist = d;
      if (d < 3.5) {
        centerElevSum += pos.y;
        centerElevCount++;
      }
    }

    const avgCenterElev =
      centerElevCount > 0
        ? centerElevSum / centerElevCount
        : this.mapId === 'quantum-lab'
          ? 2.6
          : 0;
    const clearRadius = Math.min(2.1, Math.max(1.3, minCenterDist - this.tileRadius * 0.45));
    const medallionY = avgCenterElev - 0.1;

    // Beveled Lathe antique-brass medallion collar (pure Lit PBR!)
    const rimPts: THREE.Vector2[] = [
      new THREE.Vector2(clearRadius * 1.15, -0.1),
      new THREE.Vector2(clearRadius * 1.12, 0.04),
      new THREE.Vector2(clearRadius * 1.05, 0.11),
      new THREE.Vector2(clearRadius * 0.99, 0.11),
    ];
    const rim = new THREE.Mesh(
      new THREE.LatheGeometry(rimPts, 44),
      new THREE.MeshStandardMaterial({
        color: 0xe9be58,
        roughness: 0.21,
        metalness: 0.85,
      })
    );
    rim.position.set(0, medallionY, 0);
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.staticWorldRoot.add(rim);

    // Lit PBR medallion marble disc (zero emissive — catches the rotating Armillary shadows!)
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(clearRadius * 1.01, 44),
      new THREE.MeshStandardMaterial({
        map: this.textures.plazaMedallionTexture,
        roughness: 0.3,
        metalness: 0.12,
        emissive: 0x000000,
      })
    );
    face.rotation.x = -Math.PI / 2;
    face.position.set(0, medallionY + 0.108, 0);
    face.receiveShadow = true;
    this.scene.add(face);

    // Grand Rotating Celestial Armillary Sphere floating elegantly above the Sky-Plaza!
    if (this.mapId === 'quantum-lab') {
      const qCore = createQuantumCoreMonument();
      qCore.group.position.set(0, medallionY + 2.35, 0);
      this.scene.add(qCore.group);
      this.quantumCore = qCore;
    } else {
      const armillary = createArmillaryMonument({ scale: 0.96 });
      armillary.group.position.set(0, medallionY + 3.05, 0);
      this.scene.add(armillary.group);
      this.armillaryMonument = armillary;
    }

    // Grand Central Crystal-Shrine Sanctum Core supporting the Tier-2 Starlight Sky-Plaza!
    if (avgCenterElev > 0.6) {
      const floorY = -0.82;
      const coreH = medallionY - 0.1 - floorY;
      if (coreH > 0.3) {
        const shrineStoneMat = new THREE.MeshStandardMaterial({
          color: 0x261b52,
          roughness: 0.28,
          metalness: 0.2,
        });
        const shrineBrassMat = new THREE.MeshStandardMaterial({
          color: 0xe6ba55,
          roughness: 0.22,
          metalness: 0.84,
        });

        const sanctumRaw = new THREE.Group();
        const sanctumBase = new THREE.Mesh(
          new THREE.CylinderGeometry(1.18, 1.48, 0.34, 20),
          shrineStoneMat
        );
        sanctumBase.position.set(0, floorY + 0.17, 0);
        sanctumBase.castShadow = true;
        sanctumBase.receiveShadow = true;
        sanctumRaw.add(sanctumBase);

        const strutGeo = new THREE.CylinderGeometry(0.08, 0.1, coreH * 0.92, 8);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const strut = new THREE.Mesh(strutGeo, shrineStoneMat);
          strut.position.set(
            Math.cos(a) * 0.88,
            floorY + coreH * 0.5,
            Math.sin(a) * 0.88
          );
          strut.castShadow = true;
          strut.receiveShadow = true;
          sanctumRaw.add(strut);
        }

        const brassCollar = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.065, 10, 28),
          shrineBrassMat
        );
        brassCollar.rotation.x = Math.PI / 2;
        brassCollar.position.set(0, floorY + coreH * 0.88, 0);
        brassCollar.castShadow = false;
        sanctumRaw.add(brassCollar);

        const coreGem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.62, coreH * 0.86, 8),
          new THREE.MeshStandardMaterial({
            color: 0xf0abfc,
            emissive: 0xc026d3,
            emissiveIntensity: 1.25,
            roughness: 0.15,
            metalness: 0.2,
          })
        );
        coreGem.position.set(0, floorY + coreH * 0.5, 0);
        coreGem.castShadow = false;
        sanctumRaw.add(coreGem);

        this.staticWorldRoot.add(sanctumRaw);

        const grandRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.55, 0.052, 10, 32),
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        grandRing.rotation.x = Math.PI / 2;
        grandRing.position.set(0, floorY + coreH * 0.55, 0);
        this.scene.add(grandRing);
        this.animatedProps.push({
          mesh: grandRing,
          baseY: floorY + coreH * 0.55,
          phase: 0,
          spin: 0.85,
        });
      }
    }
  }

  private isSpotClear(
    wx: number,
    wz: number,
    minTileDist: number,
    placed: Array<{ x: number; z: number; r: number }>
  ): boolean {
    if (Math.hypot(wx, wz) < 2.8) return false;
    const minTileSq = minTileDist * minTileDist;
    const minEdgeSq = (minTileDist * 0.78) * (minTileDist * 0.78);

    for (const tile of this.boardDef.tiles) {
      const p = this.tilePositions.get(tile.id)!;
      const dx = wx - p.x;
      const dz = wz - p.z;
      if (dx * dx + dz * dz < minTileSq) return false;

      for (const nextId of tile.next) {
        const np = this.tilePositions.get(nextId);
        if (!np) continue;
        if (pointToSegmentDistSq2D(wx, wz, p.x, p.z, np.x, np.z) < minEdgeSq) {
          return false;
        }
      }
    }
    for (const other of placed) {
      if (Math.hypot(wx - other.x, wz - other.z) < other.r + 1.45) return false;
    }
    return true;
  }

  private findNearestClearSpot(
    targetX: number,
    targetZ: number,
    minTileDist: number,
    placed: Array<{ x: number; z: number; r: number }>
  ): { x: number; z: number } | null {
    if (this.isSpotClear(targetX, targetZ, minTileDist, placed)) {
      return { x: targetX, z: targetZ };
    }
    for (let ring = 1; ring <= 6; ring++) {
      const dist = ring * 0.65;
      const steps = 8 + ring * 2;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const cx = targetX + Math.cos(a) * dist;
        const cz = targetZ + Math.sin(a) * dist;
        if (this.isSpotClear(cx, cz, minTileDist, placed)) {
          return { x: cx, z: cz };
        }
      }
    }
    return null;
  }

  private buildDecorativeProps(): void {
    if (this.mapId === 'quantum-lab') {
      buildQuantumLabArchitecture(this.staticWorldRoot);
      return;
    }
    const placed: Array<{ x: number; z: number; r: number }> = [];
    const floorY = -0.82;
    const staticPropsRoot = this.staticWorldRoot;

    // 1. Beveled Marble-and-Brass Warp Portal Chalices beside every warp tile!
    //    Static basins/rings/pools merge into staticWorldRoot; swirl rings & cones use 2 InstancedMeshes!
    for (const tile of this.boardDef.tiles) {
      if (tile.type !== 'warp') continue;
      const pos = this.tilePositions.get(tile.id)!;
      const outDir = new THREE.Vector2(pos.x, pos.z);
      if (outDir.lengthSq() < 0.01) outDir.set(1, 0);
      outDir.normalize();
      const hx = pos.x + outDir.x * (this.tileRadius * 2.2);
      const hz = pos.z + outDir.y * (this.tileRadius * 2.2);

      const chalice = createWarpChalice({
        lightBeamTexture: this.textures.lightBeamTexture,
        scale: 1.0,
      });
      chalice.staticGroup.position.set(hx, floorY, hz);
      staticPropsRoot.add(chalice.staticGroup);
      if (!this.chalicePoolMat) this.chalicePoolMat = chalice.energyPoolMat;
      // Dispose per-chalice dynamic meshes since we batch all swirls & cones into 2 InstancedMeshes below
      chalice.swirlRing.geometry.dispose();
      (chalice.swirlRing.material as THREE.Material).dispose();
      chalice.lightCone.geometry.dispose();
      (chalice.lightCone.material as THREE.Material).dispose();
      this.chaliceSpots.push({ x: hx, y: floorY, z: hz, swirlRotZ: 0, coneRotY: 0 });
      placed.push({ x: hx, z: hz, r: 1.25 });
    }

    if (this.chaliceSpots.length > 0) {
      const swirlGeo = new THREE.RingGeometry(0.32, 0.48, 20);
      const swirlMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const swirlInst = new THREE.InstancedMesh(swirlGeo, swirlMat, this.chaliceSpots.length);
      swirlInst.frustumCulled = false;
      this.scene.add(swirlInst);
      this.chaliceSwirlInst = swirlInst;

      const coneGeo = new THREE.CylinderGeometry(1.06, 0.56, 3.6, 20, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
        map: this.textures.lightBeamTexture,
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, this.chaliceSpots.length);
      coneInst.frustumCulled = false;
      this.scene.add(coneInst);
      this.chaliceConeInst = coneInst;
      this.chaliceConeMat = coneMat;
    }

    // 2. 6 Grand Turned Fluted Temple Columns (batched into staticPropsRoot -> merged by material!)
    const columnAnchors: Array<{
      x: number;
      z: number;
      height: number;
      radius: number;
      palette: 'ivory' | 'midnight';
    }> = [
      { x: -11.6, z: -7.2, height: 5.0, radius: 0.48, palette: 'ivory' },
      { x: 12.2, z: -7.0, height: 5.0, radius: 0.48, palette: 'ivory' },
      { x: -12.0, z: 7.1, height: 4.8, radius: 0.46, palette: 'ivory' },
      { x: 11.8, z: 7.0, height: 4.8, radius: 0.46, palette: 'ivory' },
      { x: -6.8, z: -14.6, height: 5.4, radius: 0.52, palette: 'midnight' },
      { x: 6.8, z: -14.6, height: 5.4, radius: 0.52, palette: 'midnight' },
    ];
    for (const col of columnAnchors) {
      const spot = this.findNearestClearSpot(
        col.x,
        col.z,
        this.tileRadius * 2.05,
        placed
      );
      if (!spot) continue;
      const colMesh = createTempleColumn({
        height: col.height,
        radius: col.radius,
        palette: col.palette,
      });
      colMesh.position.set(spot.x, floorY, spot.z);
      staticPropsRoot.add(colMesh);
      placed.push({ x: spot.x, z: spot.z, r: 1.15 });
    }

    // 3. 4 Warm Amber-Gold Astral Stone Lanterns (with real PointLights!) around the central sanctum
    //    plus 2 decorative sanctuary entrance lanterns!
    const lanternAnchors: Array<{
      x: number;
      z: number;
      scale: number;
      withPointLight: boolean;
    }> = [
      { x: -7.8, z: -6.8, scale: 1.05, withPointLight: true },
      { x: 12.6, z: -3.2, scale: 1.05, withPointLight: true },
      { x: -12.8, z: 3.2, scale: 1.05, withPointLight: true },
      { x: 7.4, z: 7.4, scale: 1.05, withPointLight: true },
      { x: 0.4, z: -6.8, scale: 0.96, withPointLight: false },
      { x: -0.4, z: 6.8, scale: 0.96, withPointLight: false },
    ];
    const lanternGlowPositions: number[] = [];
    for (const lan of lanternAnchors) {
      const spot = this.findNearestClearSpot(
        lan.x,
        lan.z,
        this.tileRadius * 1.9,
        placed
      );
      if (!spot) continue;
      const lantern = createTempleLantern({
        scale: lan.scale,
        withPointLight: lan.withPointLight,
        lightIntensity: 4.8,
        lightDistance: 17.5,
      });
      lantern.staticGroup.position.set(spot.x, floorY, spot.z);
      staticPropsRoot.add(lantern.staticGroup);
      // Batch all 6 lantern warm glow halos into ONE THREE.Points draw call!
      lanternGlowPositions.push(spot.x, floorY + 1.82 * lan.scale, spot.z);
      this.templeLanterns.push(lantern);
      placed.push({ x: spot.x, z: spot.z, r: 0.95 });
    }
    if (lanternGlowPositions.length > 0) {
      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(lanternGlowPositions, 3)
      );
      const glowMat = new THREE.PointsMaterial({
        map: getWarmLanternGlowTex(),
        color: 0xffc875,
        size: 3.1,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowPoints = new THREE.Points(glowGeo, glowMat);
      glowPoints.frustumCulled = false;
      this.scene.add(glowPoints);
    }

    // 4. 3 Cute Rounded Cyber-Temple Neon Billboards framing the North/West/East overlooks
    const billboardConfigs: Array<{
      x: number;
      z: number;
      rotY: number;
      title: string;
      subtitle: string;
      accentHex: string;
      secondaryHex: string;
      scale: number;
    }> = [
      {
        x: 0.0,
        z: -15.4,
        rotY: 0.0,
        title: 'CYBER PANTHEON',
        subtitle: 'STARLIGHT SANCTUARY',
        accentHex: '#c084fc',
        secondaryHex: '#fde047',
        scale: 1.18,
      },
      {
        x: -20.8,
        z: -5.4,
        rotY: 0.52,
        title: 'LUCKY ROLL ★',
        subtitle: 'ASTRAL PARTY 3D',
        accentHex: '#f472b6',
        secondaryHex: '#fef08a',
        scale: 1.04,
      },
      {
        x: 20.8,
        z: -5.4,
        rotY: -0.52,
        title: 'SKY PLAZA II',
        subtitle: 'FORTUNE & DUEL',
        accentHex: '#38bdf8',
        secondaryHex: '#fde047',
        scale: 1.04,
      },
    ];
    let animIdx = 0;
    for (const bb of billboardConfigs) {
      const spot = this.findNearestClearSpot(
        bb.x,
        bb.z,
        this.tileRadius * 2.1,
        placed
      );
      if (!spot) continue;
      const handle = createTempleBillboard({
        title: bb.title,
        subtitle: bb.subtitle,
        accentHex: bb.accentHex,
        secondaryHex: bb.secondaryHex,
        scale: bb.scale,
      });
      handle.staticGroup.position.set(spot.x, floorY, spot.z);
      handle.staticGroup.rotation.y = bb.rotY;
      staticPropsRoot.add(handle.staticGroup);
      handle.dynamicGroup.position.set(spot.x, floorY, spot.z);
      handle.dynamicGroup.rotation.y = bb.rotY;
      this.scene.add(handle.dynamicGroup);
      this.billboardTextures.push(handle.texture);
      this.animatedProps.push({
        mesh: handle.starFinial,
        baseY: handle.starFinial.position.y,
        phase: animIdx * 1.4,
        spin: 1.35,
      });
      placed.push({ x: spot.x, z: spot.z, r: 1.85 });
      animIdx++;
    }

    // 5. Cute Rounded Party Gift Boxes & Glossy Polka-Star Temple Dice around pockets & perimeter!
    const miniPropSpots: Array<
      | { x: number; z: number; kind: 'gift'; palette: GiftBoxPalette; scale: number; rot: number }
      | { x: number; z: number; kind: 'die'; variant: 'lavender' | 'obsidian'; scale: number; rot: number }
    > = [
      // Inner sanctuary courtyard pockets
      { x: -13.1, z: -3.2, kind: 'gift', palette: 'rose', scale: 0.92, rot: 0.42 },
      { x: 13.0, z: 3.4, kind: 'gift', palette: 'cyan', scale: 0.94, rot: -0.35 },
      { x: -6.8, z: 7.4, kind: 'die', variant: 'lavender', scale: 0.88, rot: 0.45 },
      { x: 7.6, z: -7.2, kind: 'die', variant: 'obsidian', scale: 0.88, rot: -0.52 },
      // Outer Cyber Pantheon sanctuary frame
      { x: -20.6, z: -10.4, kind: 'gift', palette: 'violet', scale: 1.18, rot: 0.35 },
      { x: 20.6, z: -10.4, kind: 'gift', palette: 'rose', scale: 1.16, rot: -0.4 },
      { x: -20.8, z: 10.2, kind: 'gift', palette: 'cyan', scale: 1.18, rot: 0.5 },
      { x: 20.8, z: 10.2, kind: 'gift', palette: 'violet', scale: 1.2, rot: -0.55 },
      { x: -21.2, z: 2.2, kind: 'die', variant: 'lavender', scale: 1.16, rot: 0.65 },
      { x: 21.2, z: 2.2, kind: 'die', variant: 'obsidian', scale: 1.14, rot: -0.45 },
      { x: -12.6, z: -15.2, kind: 'die', variant: 'obsidian', scale: 1.06, rot: 0.5 },
      { x: 12.6, z: -15.2, kind: 'die', variant: 'lavender', scale: 1.1, rot: -0.4 },
      { x: -10.2, z: 15.2, kind: 'gift', palette: 'rose', scale: 1.12, rot: 0.25 },
      { x: 10.2, z: 15.2, kind: 'die', variant: 'obsidian', scale: 1.08, rot: -0.7 },
      { x: 0.0, z: 15.4, kind: 'die', variant: 'lavender', scale: 1.12, rot: 0.32 },
    ];

    for (const spot of miniPropSpots) {
      if (!this.isSpotClear(spot.x, spot.z, this.tileRadius * 2.0, placed)) {
        continue;
      }

      if (spot.kind === 'gift') {
        const gift = createRoundedGiftBox({
          palette: spot.palette,
          size: spot.scale,
        });
        gift.position.set(spot.x, floorY, spot.z);
        gift.rotation.y = spot.rot;
        staticPropsRoot.add(gift);
        placed.push({ x: spot.x, z: spot.z, r: 0.95 * spot.scale });
      } else {
        const dieSize = 1.14 * spot.scale;
        const die = createRoundedStarDie({
          variant: spot.variant,
          size: dieSize,
        });
        die.position.set(spot.x, floorY + dieSize * 0.52, spot.z);
        die.rotation.set(
          spot.variant === 'obsidian' ? 0.1 : -0.08,
          spot.rot,
          spot.variant === 'obsidian' ? -0.07 : 0.09
        );
        staticPropsRoot.add(die);
        placed.push({ x: spot.x, z: spot.z, r: 0.95 * spot.scale });
      }
    }

    // (All staticPropsRoot meshes live inside this.staticWorldRoot and merge once in constructor!)
  }

  private buildActiveSpotlightRig(): {
    ringInner: THREE.Mesh;
    ringOuter: THREE.Mesh;
    beam: THREE.Mesh;
    marker: THREE.Mesh;
  } {
    const ringInner = new THREE.Mesh(
      new THREE.RingGeometry(this.tileRadius * 0.96, this.tileRadius * 1.18, 40),
      new THREE.MeshBasicMaterial({
        color: 0xff2ec7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.y = 0.24;
    this.spotlightGroup.add(ringInner);

    const ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(this.tileRadius * 1.22, this.tileRadius * 1.44, 40),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ringOuter.rotation.x = -Math.PI / 2;
    ringOuter.position.y = 0.23;
    this.spotlightGroup.add(ringOuter);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(
        this.tileRadius * 0.94,
        this.tileRadius * 1.04,
        4.4,
        28,
        1,
        true
      ),
      new THREE.MeshBasicMaterial({
        map: this.textures.lightBeamTexture,
        color: 0xff47d1,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beam.position.y = 2.4;
    this.spotlightGroup.add(beam);

    // Bouncing red inverted-triangle overhead marker!
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 0.52, 3),
      new THREE.MeshStandardMaterial({
        color: 0xff2442,
        emissive: 0xff1a3c,
        emissiveIntensity: 0.78,
        roughness: 0.2,
      })
    );
    marker.rotation.x = Math.PI;
    marker.position.y = 3.25;
    this.spotlightGroup.add(marker);

    return { ringInner, ringOuter, beam, marker };
  }

  private getOrCreateChibiActor(
    id: string,
    rigKind: StandeeKind,
    tileId: number,
    isBoss: boolean,
    isMob: boolean
  ): ChibiActor {
    const existing = this.actors.get(id);
    if (existing && existing.rigKind === rigKind) {
      return existing;
    }
    if (existing) {
      this.destroyActor(id);
    }

    const group = new THREE.Group();
    const startPos =
      this.tilePositions.get(tileId)?.clone() ?? new THREE.Vector3();
    group.position.copy(startPos);

    // Soft dark ground contact shadow
    const shadow = new THREE.Mesh(
      this.sharedShadowGeo,
      new THREE.MeshBasicMaterial({
        map: this.textures.softShadowTexture,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.235;
    const shadowScale = isBoss ? 1.32 : isMob ? 0.92 : 1.05;
    shadow.scale.setScalar(shadowScale);
    group.add(shadow);

    // 2.5D Multi-Expression White-Bordered Paper Standee!
    const rig = new StandeeCharacter3D(rigKind);
    rig.root.position.y = 0.24;
    group.add(rig.root);

    let bossAura: THREE.Mesh | undefined;
    if (isBoss) {
      bossAura = new THREE.Mesh(
        new THREE.RingGeometry(this.tileRadius * 0.94, this.tileRadius * 1.36, 36),
        new THREE.MeshBasicMaterial({
          color: 0xff1e42,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bossAura.rotation.x = -Math.PI / 2;
      bossAura.position.y = 0.26;
      group.add(bossAura);
    }

    const actor: ChibiActor = {
      id,
      rigKind,
      isBoss,
      isMob,
      group,
      rig,
      shadow,
      bossAura,
      tileId,
      currentPos: startPos.clone(),
      targetPos: startPos.clone(),
      hopState: {
        x: startPos.x,
        y: startPos.y,
        z: startPos.z,
        hopY: 0,
        scaleX: 1,
        scaleY: 1,
        active: false,
      },
      hopTimeline: null,
      facingYaw: 0,
      targetYaw: 0,
      isKo: false,
      skillAnimTimer: 0,
      lastSkillUsed: false,
      lastLevel: 0,
      lastCoins: 0,
      lastHp: 10,
      lastHandCount: 0,
      initializedStats: false,
    };

    this.actorsGroup.add(group);
    this.actors.set(id, actor);
    return actor;
  }

  private destroyActor(id: string): void {
    const actor = this.actors.get(id);
    if (!actor) return;
    if (actor.hopTimeline) {
      actor.hopTimeline.kill();
      actor.hopTimeline = null;
    }
    this.actorsGroup.remove(actor.group);
    actor.rig.dispose();
    (actor.shadow.material as THREE.Material).dispose();
    if (actor.bossAura) {
      actor.bossAura.geometry.dispose();
      (actor.bossAura.material as THREE.Material).dispose();
    }
    this.actors.delete(id);
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        if (
          obj.geometry &&
          obj.geometry !== this.sharedShadowGeo &&
          obj.geometry !== this.sharedDiceGeo
        ) {
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m) m.dispose();
        }
      }
    });
  }

  private triggerTileImpact(tileId: number, levelUpBurst = false): void {
    const ctrl = this.tileControllers.get(tileId);
    if (!ctrl) return;
    // Inject downward spring-damper impact impulse for tactile physical weight!
    ctrl.yVel -= 3.4;
    ctrl.flashStrength = 1.0;

    const style = TILE_STYLE_MAP[ctrl.tile.type] ?? TILE_STYLE_MAP.event;
    if (levelUpBurst) {
      this.particles.emitLevelUpPillar(ctrl.basePos);
      return;
    }
    switch (ctrl.tile.type) {
      case 'coins_plus':
        this.particles.emitCoinBurst(ctrl.basePos);
        break;
      case 'duel':
        this.particles.emitDuelSparks(ctrl.basePos);
        break;
      case 'roulette':
      case 'gift':
      case 'fortune':
        this.particles.emitPartyConfetti(ctrl.basePos);
        break;
      default:
        this.particles.emitLandingRipple(ctrl.basePos, style.emissiveHex);
        break;
    }
  }

  private startChibiHop(actor: ChibiActor, target: THREE.Vector3, destTileId: number): void {
    if (actor.hopTimeline) {
      actor.hopTimeline.kill();
      actor.hopTimeline = null;
    }

    const dx = target.x - actor.currentPos.x;
    const dz = target.z - actor.currentPos.z;
    if (dx * dx + dz * dz > 0.01) {
      actor.targetYaw = Math.atan2(dx, dz);
      // Paper standee 180° Y-flip when reversing horizontal board direction!
      actor.rig.setMoveDirection(dx);
    }

    const dist = actor.currentPos.distanceTo(target);
    const baseDur = this.speed === 2 ? 0.13 : 0.25;
    const hopDur = dist > 7 ? baseDur * 1.45 : baseDur;
    const hopHeight = Math.min(2.8, 0.95 + dist * 0.11 + Math.abs(target.y - actor.currentPos.y) * 0.35);

    const hs = actor.hopState;
    hs.x = actor.currentPos.x;
    hs.y = actor.currentPos.y;
    hs.z = actor.currentPos.z;
    hs.hopY = 0;
    hs.scaleX = 1;
    hs.scaleY = 1;
    hs.active = true;
    actor.rig.setAnimState('hop');

    const tl = gsap.timeline({
      onComplete: () => {
        hs.active = false;
        hs.scaleX = 1;
        hs.scaleY = 1;
        actor.hopTimeline = null;
        actor.currentPos.copy(target);
        if (!actor.isKo) {
          actor.rig.setAnimState('idle');
        }
      },
    });

    // Horizontal & elevation glide
    tl.to(
      hs,
      {
        x: target.x,
        y: target.y,
        z: target.z,
        duration: hopDur,
        ease: 'power2.out',
      },
      0
    );

    // Parabolic jump arc + launch stretch
    tl.to(
      hs,
      {
        hopY: hopHeight,
        scaleX: 0.88,
        scaleY: 1.16,
        duration: hopDur * 0.48,
        ease: 'power2.out',
      },
      0
    );

    tl.to(
      hs,
      {
        hopY: 0,
        scaleX: 1.0,
        scaleY: 1.0,
        duration: hopDur * 0.52,
        ease: 'power2.in',
        onComplete: () => {
          this.triggerTileImpact(destTileId);
        },
      },
      hopDur * 0.48
    );

    // Juicy GSAP elastic.out(1, 0.45) landing squash-and-stretch bounce!
    tl.to(
      hs,
      {
        scaleX: 1.2,
        scaleY: 0.82,
        duration: 0.06,
        ease: 'power2.out',
      },
      hopDur
    );
    tl.to(
      hs,
      {
        scaleX: 1,
        scaleY: 1,
        duration: 0.32,
        ease: 'elastic.out(1, 0.45)',
      },
      hopDur + 0.06
    );

    actor.hopTimeline = tl;
  }

  private tweenCameraTo(
    targetPos: THREE.Vector3,
    camPos: THREE.Vector3,
    duration = 0.65
  ): void {
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    const tl = gsap.timeline({
      onComplete: () => {
        this.cameraTween = null;
      },
    });
    tl.to(
      this.controls.target,
      {
        x: targetPos.x,
        y: targetPos.y,
        z: targetPos.z,
        duration,
        ease: 'power2.out',
      },
      0
    );
    tl.to(
      this.camera.position,
      {
        x: camPos.x,
        y: camPos.y,
        z: camPos.z,
        duration,
        ease: 'power2.out',
      },
      0
    );
    this.cameraTween = tl;
  }

  private getDefaultCameraDist(): number {
    return this.width < this.height ? PORTRAIT_DEFAULT_CAMERA_DIST : DEFAULT_CAMERA_DIST;
  }

  private getMaxCameraDist(): number {
    return this.width < this.height ? PORTRAIT_MAX_USER_DIST : MAX_USER_DIST;
  }

  private focusOnWorldPoint(
    wx: number,
    wy: number,
    wz: number,
    distance = this.getDefaultCameraDist(),
    duration = 0.62
  ): void {
    const tx = THREE.MathUtils.clamp(wx * 0.86, -PAN_CLAMP_X, PAN_CLAMP_X);
    const ty = wy * 0.72 + 0.3;
    const tz = THREE.MathUtils.clamp(wz * 0.86, -PAN_CLAMP_Z, PAN_CLAMP_Z);
    const target = new THREE.Vector3(tx, ty, tz);
    const camPos = target
      .clone()
      .addScaledVector(
        CAMERA_DIR_UNIT,
        THREE.MathUtils.clamp(distance, MIN_USER_DIST, this.getMaxCameraDist())
      );
    this.tweenCameraTo(target, camPos, duration);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const dpr = this.resolvePixelRatio();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    if (this.composer) {
      this.composer.setSize(this.width, this.height, false);
    }
    this.renderer.toneMapping =
      quality === 'fast' || !this.composer
        ? THREE.ACESFilmicToneMapping
        : THREE.NoToneMapping;
    const wantShadows = quality !== 'fast';
    this.renderer.shadowMap.enabled = wantShadows;
    if (this.keyDirLight) {
      this.keyDirLight.castShadow = wantShadows;
    }
    if (wantShadows) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.vignetteEffect) {
      this.vignetteEffect.darkness = quality === 'ultra' ? 0.34 : 0.16;
    }
  }

  public setSpeed(speed: 1 | 2): void {
    this.speed = speed;
  }

  public recenter(): void {
    this.userPanPausedFollow = false;
    this.closeUpActive = false;
    const active = this.currentState?.players[this.currentState.activePlayerIndex];
    const pos = active ? this.tilePositions.get(active.tileId) : undefined;
    const dist = this.currentState?.phase === 'combat' ? 15.5 : this.getDefaultCameraDist();
    if (pos) {
      this.focusOnWorldPoint(pos.x, pos.y, pos.z, dist, 0.55);
    } else {
      this.focusOnWorldPoint(0, 0.6, 0, dist, 0.55);
    }
  }

  public pan(dx: number, dz: number): void {
    this.userPanPausedFollow = true;
    this.closeUpActive = false;
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    const nextX = THREE.MathUtils.clamp(
      this.controls.target.x + dx,
      -PAN_CLAMP_X,
      PAN_CLAMP_X
    );
    const nextZ = THREE.MathUtils.clamp(
      this.controls.target.z + dz,
      -PAN_CLAMP_Z,
      PAN_CLAMP_Z
    );
    const actualDx = nextX - this.controls.target.x;
    const actualDz = nextZ - this.controls.target.z;
    this.controls.target.x = nextX;
    this.controls.target.z = nextZ;
    this.camera.position.x += actualDx;
    this.camera.position.z += actualDz;
  }

  public zoom(delta: number): void {
    this.closeUpActive = false;
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextLen = THREE.MathUtils.clamp(
      offset.length() + delta,
      MIN_USER_DIST,
      this.getMaxCameraDist()
    );
    offset.setLength(nextLen);
    this.camera.position.copy(this.controls.target).add(offset);
  }

  /**
   * Hero Close-Up QA Camera: smoothly zooms to showcase an articulated 3D Q-Chibi model,
   * pressed-down tile pad, elevated multi-tier stage, and sparkling particles!
   */
  public focusCloseUp(seatIndex?: number): void {
    if (!this.currentState) return;
    const targetPlayer =
      typeof seatIndex === 'number'
        ? this.currentState.players[seatIndex] ?? this.currentState.players[0]
        : this.currentState.players[this.currentState.activePlayerIndex] ??
          this.currentState.players[0];
    if (!targetPlayer) return;

    const actor = this.actors.get(`player:${targetPlayer.id}`);
    const basePos = actor
      ? actor.currentPos
      : this.tilePositions.get(targetPlayer.tileId) ?? new THREE.Vector3();

    this.userPanPausedFollow = true;
    this.closeUpActive = true;

    // Intimate 3/4 heroic showcase framing
    const target = new THREE.Vector3(basePos.x, basePos.y + 1.08, basePos.z);
    const camPos = new THREE.Vector3(
      basePos.x + 1.85,
      basePos.y + 2.65,
      basePos.z + 4.35
    );

    if (actor) {
      // Turn chibi warmly toward the close-up camera!
      actor.targetYaw = Math.atan2(camPos.x - basePos.x, camPos.z - basePos.z);
    }

    this.tweenCameraTo(target, camPos, 0.65);
    this.triggerTileImpact(targetPlayer.tileId);
  }

  public getCameraApi(): CameraControlApi {
    return {
      recenter: () => this.recenter(),
      pan: (dx: number, dz: number) => this.pan(dx, dz),
      zoom: (delta: number) => this.zoom(delta),
      focusCloseUp: (seatIndex?: number) => this.focusCloseUp(seatIndex),
      previewExpression: (seatIndex: number, expr: StandeeExpression) => {
        if (!this.currentState) return;
        const p = this.currentState.players[seatIndex] ?? this.currentState.players[0];
        if (!p) return;
        const actor = this.actors.get(`player:${p.id}`);
        if (actor) {
          actor.rig.setExpression(expr, 6);
          actor.rig.triggerTalkWobble(1.25);
        }
      },
      getPerfMetrics: () => this.getPerfMetrics(),
    };
  }

  public getPerfMetrics(): ScenePerfMetrics {
    let sum = 0;
    const n = this.frameTimeCount;
    for (let i = 0; i < n; i++) sum += this.frameTimesMs[i];
    const avgFrameMs = n > 0 ? sum / n : 16.67;
    return {
      drawCalls: this.lastRenderCalls,
      triangles: this.lastRenderTriangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      quality: this.quality,
      pixelRatio: this.renderer.getPixelRatio(),
      fps: avgFrameMs > 0 ? Number((1000 / avgFrameMs).toFixed(1)) : 60,
      avgFrameMs: Number(avgFrameMs.toFixed(2)),
    };
  }

  public syncState(
    state: GameState,
    humanPlayerId: string,
    speed: 1 | 2,
    v2ArtRevision = 0
  ): void {
    this.currentState = state;
    this.humanPlayerId = humanPlayerId;
    this.speed = speed;

    if (v2ArtRevision !== this.lastV2ArtRevision) {
      this.lastV2ArtRevision = v2ArtRevision;
      for (const actor of this.actors.values()) {
        actor.rig.refreshExpressionTextures();
      }
    }

    const activePlayer = state.players[state.activePlayerIndex];
    this.activePlayerId = activePlayer?.id ?? null;

    // 1. Track tile occupancy for both clean circular stacking & spring-damper press-down weight!
    const tileOccupants = new Map<number, string[]>();
    for (const p of state.players) {
      const list = tileOccupants.get(p.tileId) ?? [];
      list.push(`player:${p.id}`);
      tileOccupants.set(p.tileId, list);
    }
    for (const m of state.mobs) {
      const list = tileOccupants.get(m.tileId) ?? [];
      list.push(`mob:${m.id}`);
      tileOccupants.set(m.tileId, list);
    }

    for (const [tid, ctrl] of this.tileControllers.entries()) {
      ctrl.occupied = (tileOccupants.get(tid)?.length ?? 0) > 0;
    }

    const getStackedWorldPos = (tileId: number, occupantKey: string): THREE.Vector3 => {
      const base = this.tilePositions.get(tileId)?.clone() ?? new THREE.Vector3();
      const group = tileOccupants.get(tileId) ?? [occupantKey];
      if (group.length <= 1) return base;
      const idx = Math.max(0, group.indexOf(occupantKey));
      const angle = (idx / group.length) * Math.PI * 2 + Math.PI / 4;
      const radius = this.tileRadius * 0.44;
      base.x += Math.cos(angle) * radius;
      base.z += Math.sin(angle) * radius;
      return base;
    };

    const liveActorIds = new Set<string>();
    const bossEntity = state.mobs.find((m) => m.isBoss);
    const turnChangedNow = state.activePlayerIndex !== this.lastActivePlayerIndex;
    const phaseChangedNow = state.phase !== this.lastGamePhase;
    this.lastGamePhase = state.phase;

    // 2. Sync all 4 2.5D Multi-Expression White-Bordered Standee Players
    for (const p of state.players) {
      const key = `player:${p.id}`;
      liveActorIds.add(key);
      const actor = this.getOrCreateChibiActor(
        key,
        p.characterId,
        p.tileId,
        false,
        false
      );
      actor.isKo = p.isKo;
      actor.rig.setSkin(p.skinId ?? 'default');

      if (!actor.initializedStats) {
        actor.initializedStats = true;
        actor.lastLevel = p.level;
        actor.lastCoins = p.coins;
        actor.lastHp = p.hp;
        actor.lastHandCount = p.hand.length;
        actor.lastSkillUsed = p.hasUsedSkillThisTurn;
      }

      const isActive = activePlayer?.id === p.id;
      const inCombat =
        state.phase === 'combat' &&
        state.activeCombat &&
        (state.activeCombat.attackerId === p.id || state.activeCombat.defenderId === p.id);
      const inDuelPrompt =
        state.phase === 'prompt_duel' &&
        state.pendingDuel &&
        (state.pendingDuel.attackerId === p.id || state.pendingDuel.defenderId === p.id);
      const huntedByBoss = Boolean(bossEntity && bossEntity.targetPlayerId === p.id && !p.isKo);

      // Situational reactions & expression triggers!
      if (p.level > actor.lastLevel && state.turn > 0) {
        this.triggerTileImpact(p.tileId, true);
        actor.rig.setExpression('happy', 3.0);
        actor.rig.triggerTalkWobble(1.32);
      } else if (p.hp < actor.lastHp) {
        actor.rig.setExpression(p.isKo || actor.lastHp - p.hp >= 2 ? 'defeated' : 'angry', 2.4);
      } else if (p.coins > actor.lastCoins + 2) {
        actor.rig.setExpression('happy', 2.2);
      } else if (p.coins < actor.lastCoins - 2) {
        actor.rig.setExpression('angry', 2.2);
      } else if (p.hand.length > actor.lastHandCount && isActive) {
        actor.rig.triggerTalkWobble(0.95);
      }

      // Skill cast edge transition -> angry/battle pose + confetti!
      if (p.hasUsedSkillThisTurn && !actor.lastSkillUsed) {
        actor.skillAnimTimer = 0.9;
        actor.rig.setExpression('angry', 2.2);
        this.particles.emitPartyConfetti(actor.currentPos);
      }

      // Turn start OR interactive event (fortune / roulette / gift / shop) -> lively Rotate-Y talking wobble!
      if (isActive && !p.isKo && (turnChangedNow || (phaseChangedNow && (
        state.phase === 'fortune' ||
        state.phase === 'roulette' ||
        state.phase === 'gift_box' ||
        state.phase === 'choose_shop'
      )))) {
        actor.rig.triggerTalkWobble(1.05);
      }

      actor.lastLevel = p.level;
      actor.lastCoins = p.coins;
      actor.lastHp = p.hp;
      actor.lastHandCount = p.hand.length;
      actor.lastSkillUsed = p.hasUsedSkillThisTurn;

      const target = getStackedWorldPos(p.tileId, key);
      if (actor.tileId !== p.tileId) {
        actor.tileId = p.tileId;
        actor.targetPos.copy(target);
        this.startChibiHop(actor, target, p.tileId);
      } else {
        actor.targetPos.copy(target);
      }

      // Persistent expression state priorities: KO > Victory > Combat/Duel > Boss Hunt
      if (p.isKo) {
        actor.rig.setExpression('defeated');
      } else if (state.winnerId === p.id) {
        actor.rig.setExpression('happy');
      } else if (inCombat && state.activeCombat) {
        if (state.activeCombat.step === 'resolved') {
          if (state.activeCombat.koVictimId === p.id) {
            actor.rig.setExpression('defeated', 3.0);
          } else if (
            state.activeCombat.koVictimId &&
            state.activeCombat.koVictimId !== p.id
          ) {
            actor.rig.setExpression('happy', 2.8);
          }
        } else {
          actor.rig.setExpression('angry', 1.8);
        }
      } else if (inDuelPrompt || huntedByBoss) {
        actor.rig.setExpression('angry', 1.6);
      }

      // Animation state machine priority: hop > ko > victory > combat > skill > idle
      if (!actor.hopState.active) {
        if (p.isKo) {
          actor.rig.setAnimState('ko');
        } else if (state.winnerId === p.id) {
          actor.rig.setAnimState('victory');
        } else if (state.phase === 'combat' && state.activeCombat) {
          if (state.activeCombat.attackerId === p.id) {
            actor.rig.setAnimState('attack');
          } else if (state.activeCombat.defenderId === p.id) {
            actor.rig.setAnimState(
              state.activeCombat.damageToDefender > 0 ? 'hurt' : 'idle'
            );
          } else {
            actor.rig.setAnimState('idle');
          }
        } else if (actor.skillAnimTimer > 0) {
          actor.rig.setAnimState('skill');
        } else {
          actor.rig.setAnimState('idle');
        }
      }
    }

    // 3. Sync Wandering Mobs & Boss Jensen 2.5D Standee
    for (const m of state.mobs) {
      const key = `mob:${m.id}`;
      liveActorIds.add(key);
      const rigKind: StandeeKind = m.isBoss
        ? 'boss_jensen'
        : m.kind === 'rogue_drone'
          ? 'rogue_drone'
          : 'slime_bug';
      const actor = this.getOrCreateChibiActor(key, rigKind, m.tileId, m.isBoss, true);
      const target = getStackedWorldPos(m.tileId, key);

      if (actor.tileId !== m.tileId) {
        actor.tileId = m.tileId;
        actor.targetPos.copy(target);
        this.startChibiHop(actor, target, m.tileId);
      } else {
        actor.targetPos.copy(target);
      }

      if (!actor.hopState.active && state.phase === 'combat' && state.activeCombat) {
        if (state.activeCombat.attackerId === m.id) {
          actor.rig.setAnimState('attack');
        } else if (state.activeCombat.defenderId === m.id) {
          actor.rig.setAnimState('hurt');
        } else {
          actor.rig.setAnimState('idle');
        }
      } else if (!actor.hopState.active) {
        actor.rig.setAnimState('idle');
      }
    }

    for (const key of Array.from(this.actors.keys())) {
      if (!liveActorIds.has(key)) {
        this.destroyActor(key);
      }
    }

    // 4. Sync Traps & Interactive Forks
    this.syncTraps(state);
    this.syncForkSelection(state);

    // 5. Trigger 3D Tumbling Dice on new dice roll seq
    if (state.lastDiceRoll && state.lastDiceRoll.seq !== this.lastDiceSeq) {
      const isInitialMount = this.lastDiceSeq === -1;
      this.lastDiceSeq = state.lastDiceRoll.seq;
      if (!isInitialMount) {
        this.spawnTumblingDice(state.lastDiceRoll.rollerId, state.lastDiceRoll.dice);
      }
    } else if (!state.lastDiceRoll && this.lastDiceSeq === -1) {
      this.lastDiceSeq = 0;
    }

    // 6. Auto-Follow Camera Logic (smooth GSAP follow unless user panned or closeUpActive)
    const turnChanged = state.activePlayerIndex !== this.lastActivePlayerIndex;
    const activeTileChanged =
      activePlayer !== undefined && activePlayer.tileId !== this.lastActivePlayerTileId;
    const exitedBranch =
      this.lastPhase === 'choose_branch' && state.phase !== 'choose_branch';
    const bossJustArrived = state.bossSpawned && !this.lastBossSpawned;

    this.lastPhase = state.phase;

    if (turnChanged || exitedBranch) {
      this.lastActivePlayerIndex = state.activePlayerIndex;
      if (!this.closeUpActive) {
        this.userPanPausedFollow = false;
      }
    }
    if (activePlayer) {
      this.lastActivePlayerTileId = activePlayer.tileId;
    }
    this.lastBossSpawned = state.bossSpawned;

    if (bossJustArrived && !this.closeUpActive) {
      const boss = state.mobs.find((m) => m.isBoss);
      const bPos = boss ? this.tilePositions.get(boss.tileId) : undefined;
      if (bPos) {
        this.userPanPausedFollow = false;
        this.focusOnWorldPoint(bPos.x, bPos.y, bPos.z, 15.2, 0.85);
        this.particles.emitDuelSparks(bPos);
      }
    } else if (
      !this.userPanPausedFollow &&
      !this.closeUpActive &&
      (turnChanged || activeTileChanged || exitedBranch) &&
      activePlayer
    ) {
      const pos = this.tilePositions.get(activePlayer.tileId);
      if (pos) {
        const dist = state.phase === 'combat' ? 15.5 : this.getDefaultCameraDist();
        this.focusOnWorldPoint(pos.x, pos.y, pos.z, dist, this.speed === 2 ? 0.35 : 0.6);
      }
    }
  }

  private syncTraps(state: GameState): void {
    const liveIds = new Set<string>();
    for (const tr of state.traps) {
      liveIds.add(tr.id);
      if (this.trapMarkers.has(tr.id)) continue;

      const tilePos = this.tilePositions.get(tr.tileId);
      if (!tilePos) continue;

      const group = new THREE.Group();
      group.position.set(
        tilePos.x - this.tileRadius * 0.54,
        tilePos.y + 0.48,
        tilePos.z - this.tileRadius * 0.48
      );

      const spinner = new THREE.Group();
      if (tr.kind === 'bomb') {
        const body = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 14, 12),
          new THREE.MeshStandardMaterial({
            color: 0x1e1b4b,
            roughness: 0.25,
            metalness: 0.5,
          })
        );
        spinner.add(body);

        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 0.1, 10),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7 })
        );
        cap.position.y = 0.24;
        spinner.add(cap);

        const spark = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.11, 0),
          new THREE.MeshBasicMaterial({ color: 0xff5722 })
        );
        spark.position.set(0.08, 0.36, 0);
        spinner.add(spark);
      } else if (tr.kind === 'freeze') {
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28, 0),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.9,
            roughness: 0.15,
            metalness: 0.4,
          })
        );
        spinner.add(crystal);
      } else {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16),
          new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xb91c1c,
            emissiveIntensity: 0.45,
            metalness: 0.65,
            roughness: 0.25,
          })
        );
        coin.rotation.x = Math.PI / 2;
        spinner.add(coin);
      }

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.26, 0.34, 20),
        new THREE.MeshBasicMaterial({
          color: tr.kind === 'bomb' ? 0xf97316 : 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -0.22;
      group.add(halo);
      group.add(spinner);

      this.trapsGroup.add(group);
      this.trapMarkers.set(tr.id, {
        id: tr.id,
        tileId: tr.tileId,
        kind: tr.kind,
        group,
        spinner,
      });
    }

    for (const [id, marker] of this.trapMarkers.entries()) {
      if (!liveIds.has(id)) {
        this.trapsGroup.remove(marker.group);
        this.disposeObjectTree(marker.group);
        this.trapMarkers.delete(id);
      }
    }
  }

  private syncForkSelection(state: GameState): void {
    const isHumanBranching =
      state.phase === 'choose_branch' &&
      state.pendingBranch !== null &&
      state.pendingBranch.playerId === this.humanPlayerId;

    const optionIds =
      isHumanBranching && state.pendingBranch
        ? new Set(state.pendingBranch.options)
        : new Set<number>();

    if (this.chevronInstMesh) {
      for (const ev of this.edgeVisuals) {
        const isForkEdge =
          isHumanBranching &&
          state.pendingBranch?.fromTileId === ev.fromId &&
          optionIds.has(ev.toId);
        ev.scale = isForkEdge ? 1.7 : 1.0;
        this.instColor.setHex(
          isForkEdge ? 0x67e8f9 : ev.isRamp ? 0x67e8f9 : 0xfde047
        );
        this.chevronInstMesh.setColorAt(ev.instIndex, this.instColor);
      }
      if (this.chevronInstMesh.instanceColor) {
        this.chevronInstMesh.instanceColor.needsUpdate = true;
      }
    }

    for (const [tid, marker] of this.forkMarkers.entries()) {
      if (!optionIds.has(tid)) {
        this.forksGroup.remove(marker.group);
        this.disposeObjectTree(marker.group);
        this.forkMarkers.delete(tid);
      }
    }

    for (const tid of optionIds) {
      if (this.forkMarkers.has(tid)) continue;
      const pos = this.tilePositions.get(tid);
      if (!pos) continue;

      const group = new THREE.Group();
      group.position.copy(pos);

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(this.tileRadius * 1.12, this.tileRadius * 1.46, 36),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.25;
      group.add(outerRing);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(this.tileRadius * 0.86, this.tileRadius * 1.08, 36),
        new THREE.MeshBasicMaterial({
          color: 0xfde047,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.26;
      group.add(innerRing);

      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.44, 0.8, 4),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      arrow.rotation.x = Math.PI;
      arrow.position.y = 1.68;
      arrow.userData = { forkTileId: tid };
      group.add(arrow);

      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(this.tileRadius * 1.4, this.tileRadius * 1.4, 2.2, 16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 1.0;
      hitMesh.userData = { forkTileId: tid };
      group.add(hitMesh);

      this.forksGroup.add(group);
      this.forkMarkers.set(tid, {
        tileId: tid,
        group,
        outerRing,
        innerRing,
        arrow,
        hitMesh,
        basePos: pos.clone(),
      });
    }

    if (!isHumanBranching && this.callbacks.onForkProjections) {
      this.callbacks.onForkProjections([]);
    }
  }

  private clearAllDice(): void {
    for (const d of this.activeDice) {
      d.timeline.kill();
      this.diceGroup.remove(d.mesh);
      this.diceGroup.remove(d.ring);
      d.ring.geometry.dispose();
      d.ringMat.dispose();
      for (const m of d.materials) m.dispose();
    }
    this.activeDice = [];
  }

  private spawnTumblingDice(rollerId: string, diceValues: number[]): void {
    if (diceValues.length === 0) return;
    this.clearAllDice();

    const rollerActor =
      this.actors.get(`player:${rollerId}`) ?? this.actors.get(`mob:${rollerId}`);
    const anchor = rollerActor
      ? rollerActor.currentPos.clone()
      : this.controls.target.clone();

    // BoxGeometry face order: 0:+X(3), 1:-X(4), 2:+Y(1), 3:-Y(6), 4:+Z(2), 5:-Z(5)
    const faceOrder = [3, 4, 1, 6, 2, 5];
    const count = Math.min(diceValues.length, 3);
    const sf = this.speed === 2 ? 0.56 : 1.0;

    for (let i = 0; i < count; i++) {
      const value = Math.max(1, Math.min(6, Math.round(diceValues[i] || 1)));
      const materials = faceOrder.map(
        (faceNum) =>
          new THREE.MeshStandardMaterial({
            map: this.textures.diceFaceTextures[faceNum - 1],
            roughness: 0.24,
            metalness: 0.08,
            transparent: true,
            opacity: 1,
          })
      );

      const mesh = new THREE.Mesh(this.sharedDiceGeo, materials);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const spreadX = (i - (count - 1) / 2) * 1.45;
      const landingPos = new THREE.Vector3(
        anchor.x + spreadX,
        anchor.y + 1.32,
        anchor.z + 1.0
      );
      mesh.position.set(
        landingPos.x - 0.75 + i * 0.35,
        landingPos.y + 3.9,
        landingPos.z - 0.65
      );
      mesh.scale.setScalar(0.1);
      this.diceGroup.add(mesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: value === 6 ? 0xfde047 : 0x67e8f9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(landingPos.x, anchor.y + 0.28, landingPos.z);
      this.diceGroup.add(ring);

      const yaw = (i % 2 === 0 ? 1 : -1) * 0.24;
      const targetQuat = getDieTopQuaternion(value, yaw);

      const dieAnim: ActiveDieAnim = {
        mesh,
        ring,
        materials,
        ringMat,
        timeline: gsap.timeline(),
        spinAxis: new THREE.Vector3(0.75 + i * 0.2, 0.52, 0.64).normalize(),
        spinSpeed: 16 + i * 2.5,
        spinning: true,
        targetQuat,
        settleFactor: 0,
      };

      const tl = dieAnim.timeline;
      // Scale pop in + horizontal toss
      tl.to(mesh.scale, { x: 1, y: 1, z: 1, duration: 0.16 * sf, ease: 'back.out(2)' }, 0);
      tl.to(
        mesh.position,
        { x: landingPos.x, z: landingPos.z, duration: 0.62 * sf, ease: 'power2.out' },
        0
      );
      // Bounce 1 -> Bounce 2 -> Settle
      tl.to(mesh.position, { y: landingPos.y, duration: 0.38 * sf, ease: 'power2.in' }, 0);
      tl.to(
        mesh.position,
        { y: landingPos.y + 1.15, duration: 0.14 * sf, ease: 'power2.out' },
        0.38 * sf
      );
      tl.to(
        mesh.position,
        {
          y: landingPos.y,
          duration: 0.16 * sf,
          ease: 'bounce.out',
          onStart: () => {
            dieAnim.spinning = false;
            dieAnim.settleFactor = 1;
          },
          onComplete: () => {
            this.particles.emitLandingRipple(
              new THREE.Vector3(landingPos.x, anchor.y, landingPos.z),
              value === 6 ? 0xfde047 : 0x67e8f9
            );
          },
        },
        0.52 * sf
      );
      tl.to(ringMat, { opacity: 0.88, duration: 0.18 * sf }, 0.42 * sf);
      // Celebratory pop on settle
      tl.to(
        mesh.scale,
        { x: 1.16, y: 1.16, z: 1.16, duration: 0.12 * sf, yoyo: true, repeat: 1 },
        0.68 * sf
      );
      // Smooth fade-out right after the ~0.85s number reveal hold finishes
      const fadeStart = 1.56 * sf;
      tl.to(mesh.position, { y: landingPos.y + 0.75, duration: 0.34 * sf }, fadeStart);
      tl.to(mesh.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.34 * sf, ease: 'power2.in' }, fadeStart);
      tl.to(ringMat, { opacity: 0, duration: 0.3 * sf }, fadeStart);
      tl.call(
        () => {
          const idx = this.activeDice.indexOf(dieAnim);
          if (idx !== -1) {
            this.activeDice.splice(idx, 1);
            this.diceGroup.remove(mesh);
            this.diceGroup.remove(ring);
            ring.geometry.dispose();
            ringMat.dispose();
            for (const m of materials) m.dispose();
          }
        },
        undefined,
        fadeStart + 0.36 * sf
      );

      this.activeDice.push(dieAnim);
    }
  }

  private updateBossLaser(): void {
    if (!this.currentState) {
      this.bossLaserLine.visible = false;
      this.bossTargetReticle.visible = false;
      return;
    }
    const boss = this.currentState.mobs.find((m) => m.isBoss);
    const targetPlayer = boss?.targetPlayerId
      ? this.currentState.players.find(
          (p) => p.id === boss.targetPlayerId && !p.isKo
        )
      : undefined;

    if (!boss || !targetPlayer) {
      this.bossLaserLine.visible = false;
      this.bossTargetReticle.visible = false;
      return;
    }

    const bossActor = this.actors.get(`mob:${boss.id}`);
    const targetActor = this.actors.get(`player:${targetPlayer.id}`);
    if (!bossActor || !targetActor) {
      this.bossLaserLine.visible = false;
      this.bossTargetReticle.visible = false;
      return;
    }

    this.scratchVec.copy(bossActor.currentPos);
    this.scratchVec.y += 1.55;
    this.scratchVec2.copy(targetActor.currentPos);
    this.scratchVec2.y += 1.25;
    this.scratchVec3
      .addVectors(this.scratchVec, this.scratchVec2)
      .multiplyScalar(0.5);
    this.scratchVec3.y += Math.min(
      3.8,
      1.6 + this.scratchVec.distanceTo(this.scratchVec2) * 0.14
    );

    // Quadratic bezier evaluation directly into pre-allocated points (zero GC!)
    const n = this.scratchCurvePts.length - 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const p = this.scratchCurvePts[i];
      p.x =
        u * u * this.scratchVec.x +
        2 * u * t * this.scratchVec3.x +
        t * t * this.scratchVec2.x;
      p.y =
        u * u * this.scratchVec.y +
        2 * u * t * this.scratchVec3.y +
        t * t * this.scratchVec2.y;
      p.z =
        u * u * this.scratchVec.z +
        2 * u * t * this.scratchVec3.z +
        t * t * this.scratchVec2.z;
    }
    this.bossLaserGeom.setFromPoints(this.scratchCurvePts);
    this.bossLaserLine.computeLineDistances();
    this.bossLaserLine.visible = true;

    this.bossTargetReticle.position.set(
      targetActor.currentPos.x,
      targetActor.currentPos.y + 0.25,
      targetActor.currentPos.z
    );
    this.bossTargetReticle.visible = true;
    this.bossTargetReticle.scale.setScalar(1 + Math.sin(this.elapsedTime * 6.5) * 0.08);
    this.bossTargetReticle.rotation.z = this.elapsedTime * 1.4;
  }

  private animate = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const rawMs = Math.max(0.1, now - this.lastFrameTs);
    this.frameTimesMs[this.frameTimeIdx] = rawMs;
    this.frameTimeIdx = (this.frameTimeIdx + 1) % this.frameTimesMs.length;
    if (this.frameTimeCount < this.frameTimesMs.length) this.frameTimeCount++;

    const dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));
    this.lastFrameTs = now;
    this.elapsedTime += dt;

    // 1. Update MapControls with gentle pan clamping
    this.controls.update();
    if (!this.closeUpActive) {
      const clampedX = THREE.MathUtils.clamp(
        this.controls.target.x,
        -PAN_CLAMP_X,
        PAN_CLAMP_X
      );
      const clampedZ = THREE.MathUtils.clamp(
        this.controls.target.z,
        -PAN_CLAMP_Z,
        PAN_CLAMP_Z
      );
      if (clampedX !== this.controls.target.x || clampedZ !== this.controls.target.z) {
        const dx = clampedX - this.controls.target.x;
        const dz = clampedZ - this.controls.target.z;
        this.controls.target.x = clampedX;
        this.controls.target.z = clampedZ;
        this.camera.position.x += dx;
        this.camera.position.z += dz;
      }
    }

    // 2. Update 3D Particle System (stardust + crystals + mist + coins + bursts + ripples)
    this.particles.update(dt);

    // 3. Spring-Damper Press-Down Tiles (Zero-GC InstancedMesh — only updates active moving tiles!)
    const stiffness = 190;
    const damping = 13.5;
    let haloDirty = false;
    for (const ctrl of this.tileControllers.values()) {
      const restOffset = ctrl.occupied ? -0.22 : 0;
      const force = (restOffset - ctrl.yOffset) * stiffness - ctrl.yVel * damping;
      ctrl.yVel += force * dt;
      ctrl.yOffset += ctrl.yVel * dt;

      if (Math.abs(ctrl.yOffset - ctrl.lastAppliedY) > 0.0006) {
        ctrl.lastAppliedY = ctrl.yOffset;
        this.scratchVec.set(
          ctrl.basePos.x,
          ctrl.basePos.y + ctrl.yOffset,
          ctrl.basePos.z
        );
        this.scratchScale.set(ctrl.scale, 1, ctrl.scale);
        this.scratchMat4.compose(this.scratchVec, this.identityQuat, this.scratchScale);
        ctrl.rimMesh.setMatrixAt(ctrl.rimIdx, this.scratchMat4);
        ctrl.rimMesh.instanceMatrix.needsUpdate = true;
        ctrl.bezelMesh.setMatrixAt(ctrl.bezelIdx, this.scratchMat4);
        ctrl.bezelMesh.instanceMatrix.needsUpdate = true;
        ctrl.topMesh.setMatrixAt(ctrl.topIdx, this.scratchMat4);
        ctrl.topMesh.instanceMatrix.needsUpdate = true;
      }

      if (ctrl.flashStrength > 0) {
        ctrl.flashStrength = Math.max(0, ctrl.flashStrength - dt * 2.2);
      }
      const isSpecialGold =
        ctrl.tile.type === 'home' || ctrl.tile.type === 'roulette';
      const wantHaloScale =
        ctrl.flashStrength > 0.01
          ? ctrl.scale * (1.02 + ctrl.flashStrength * 0.24)
          : ctrl.occupied || isSpecialGold
            ? ctrl.scale
            : 0.0001;
      if (
        this.pressHaloInstMesh &&
        (Math.abs(wantHaloScale - ctrl.lastAppliedHaloScale) > 0.004 ||
          Math.abs(ctrl.yOffset - ctrl.lastAppliedY) > 0.0006)
      ) {
        ctrl.lastAppliedHaloScale = wantHaloScale;
        this.scratchVec.set(
          ctrl.basePos.x,
          ctrl.basePos.y + ctrl.yOffset,
          ctrl.basePos.z
        );
        this.scratchScale.set(wantHaloScale, 1, wantHaloScale);
        this.scratchMat4.compose(this.scratchVec, this.identityQuat, this.scratchScale);
        this.pressHaloInstMesh.setMatrixAt(ctrl.haloIdx, this.scratchMat4);
        haloDirty = true;
      }
    }
    if (haloDirty && this.pressHaloInstMesh) {
      this.pressHaloInstMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Animate Armillary Monument, Warm Temple Lanterns, Warp Chalices, Batched Pillar Rings & Chevrons
    if (this.armillaryMonument) {
      this.armillaryMonument.update(dt, this.elapsedTime);
    }
    if (this.quantumCore) {
      this.quantumCore.update(dt, this.elapsedTime);
    }
    if (this.templeLanterns.length > 0) {
      const lan = this.templeLanterns[0];
      const pulse =
        Math.sin(this.elapsedTime * 2.6) * 0.08 +
        Math.sin(this.elapsedTime * 5.9) * 0.03;
      lan.glassMat.emissiveIntensity = lan.baseEmissiveIntensity * (1 + pulse);
    }
    if (this.pillarRingInstMesh && this.pillarRingData.length > 0) {
      for (let i = 0; i < this.pillarRingData.length; i++) {
        const pr = this.pillarRingData[i];
        pr.rotZ += pr.speed * dt;
        this.instDummyObj.position.set(
          pr.x,
          pr.baseY + Math.sin(this.elapsedTime * 2.2 + pr.phase) * 0.12,
          pr.z
        );
        this.instDummyObj.rotation.set(Math.PI / 2, 0, pr.rotZ);
        this.instDummyObj.scale.setScalar(pr.radius);
        this.instDummyObj.updateMatrix();
        this.pillarRingInstMesh.setMatrixAt(i, this.instDummyObj.matrix);
      }
      this.pillarRingInstMesh.instanceMatrix.needsUpdate = true;
    }
    for (const p of this.animatedProps) {
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.position.y = p.baseY + Math.sin(this.elapsedTime * 2.4 + p.phase) * 0.08;
    }
    if (this.chaliceSpots.length > 0 && this.chaliceSwirlInst && this.chaliceConeInst) {
      const pulse = Math.sin(this.elapsedTime * 3.1);
      if (this.chaliceConeMat) this.chaliceConeMat.opacity = 0.42 + pulse * 0.12;
      if (this.chalicePoolMat) this.chalicePoolMat.emissiveIntensity = 1.4 + pulse * 0.22;

      for (let i = 0; i < this.chaliceSpots.length; i++) {
        const ch = this.chaliceSpots[i];
        ch.swirlRotZ -= 1.35 * dt;
        ch.coneRotY += 0.65 * dt;

        this.instDummyObj.position.set(ch.x, ch.y + 0.94, ch.z);
        this.instDummyObj.rotation.set(-Math.PI / 2, 0, ch.swirlRotZ);
        this.instDummyObj.scale.setScalar(1);
        this.instDummyObj.updateMatrix();
        this.chaliceSwirlInst.setMatrixAt(i, this.instDummyObj.matrix);

        this.instDummyObj.position.set(ch.x, ch.y + 2.7, ch.z);
        this.instDummyObj.rotation.set(0, ch.coneRotY, 0);
        this.instDummyObj.scale.setScalar(1);
        this.instDummyObj.updateMatrix();
        this.chaliceConeInst.setMatrixAt(i, this.instDummyObj.matrix);
      }
      this.chaliceSwirlInst.instanceMatrix.needsUpdate = true;
      this.chaliceConeInst.instanceMatrix.needsUpdate = true;
    }
    if (this.chevronInstMesh && this.edgeVisuals.length > 0) {
      for (let i = 0; i < this.edgeVisuals.length; i++) {
        const ev = this.edgeVisuals[i];
        const slide = ((this.elapsedTime * 0.9 + i * 0.17) % 1) - 0.5;
        this.instDummyObj.position.set(
          ev.midPos.x + ev.dir.x * slide * 0.32,
          ev.baseY + ev.dir.y * slide * 0.32,
          ev.midPos.z + ev.dir.z * slide * 0.32
        );
        this.instDummyObj.quaternion.copy(ev.quat);
        this.instDummyObj.scale.setScalar(ev.scale);
        this.instDummyObj.updateMatrix();
        this.chevronInstMesh.setMatrixAt(ev.instIndex, this.instDummyObj.matrix);
      }
      this.chevronInstMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Update Articulated 3D Q-Chibi Rigs & Positions
    for (const actor of this.actors.values()) {
      if (actor.skillAnimTimer > 0) {
        actor.skillAnimTimer = Math.max(0, actor.skillAnimTimer - dt);
        if (actor.skillAnimTimer === 0 && !actor.hopState.active && !actor.isKo) {
          actor.rig.setAnimState('idle');
        }
      }

      const tileCtrl = this.tileControllers.get(actor.tileId);
      const tilePressY = tileCtrl ? tileCtrl.yOffset : 0;

      if (actor.hopState.active) {
        actor.currentPos.set(actor.hopState.x, actor.hopState.y, actor.hopState.z);
        actor.group.position.set(
          actor.hopState.x,
          actor.hopState.y + tilePressY * (1 - Math.min(1, actor.hopState.hopY)),
          actor.hopState.z
        );
        actor.rig.root.position.y = 0.23 + actor.hopState.hopY;
        const baseScale =
          actor.rigKind === 'gemini' ? 0.95 : actor.isBoss ? 1.24 : 1.02;
        actor.rig.root.scale.set(
          baseScale * actor.hopState.scaleX,
          baseScale * actor.hopState.scaleY,
          baseScale * actor.hopState.scaleX
        );
        const shadowShrink = Math.max(0.42, 1 - actor.hopState.hopY * 0.22);
        const baseShadow = actor.isBoss ? 1.25 : actor.isMob ? 0.85 : 1.0;
        actor.shadow.scale.setScalar(baseShadow * shadowShrink);
      } else {
        actor.currentPos.lerp(actor.targetPos, 1 - Math.exp(-10 * dt));
        actor.group.position.set(
          actor.currentPos.x,
          actor.currentPos.y + tilePressY,
          actor.currentPos.z
        );
        actor.rig.root.position.y = 0.23;
        const baseScale =
          actor.rigKind === 'gemini' ? 0.95 : actor.isBoss ? 1.24 : 1.02;
        actor.rig.root.scale.setScalar(baseScale);
      }

      // Update 2.5D standee expression timer, soft camera-facing yaw, Rotate-Y wobble & paper flip!
      actor.rig.update(dt, this.elapsedTime, this.camera.position, actor.group.position);

      if (actor.bossAura) {
        actor.bossAura.scale.setScalar(1 + Math.sin(this.elapsedTime * 5.2) * 0.12);
        actor.bossAura.rotation.z = -this.elapsedTime * 1.2;
      }
    }

    // 6. Active Player Spotlight Rig (tracks active chibi + tile press offset!)
    const activeActor = this.activePlayerId
      ? this.actors.get(`player:${this.activePlayerId}`)
      : undefined;
    if (activeActor) {
      this.spotlightGroup.visible = true;
      this.spotlightGroup.position.copy(activeActor.group.position);
      this.spotlightRingInner.scale.setScalar(1 + Math.sin(this.elapsedTime * 5.0) * 0.09);
      this.spotlightRingOuter.scale.setScalar(
        1.04 + Math.cos(this.elapsedTime * 4.0) * 0.1
      );
      this.spotlightBeam.rotation.y += 0.9 * dt;
      this.spotlightMarker.position.y =
        3.15 + Math.abs(Math.sin(this.elapsedTime * 5.4)) * 0.38;
      this.spotlightMarker.rotation.y += 2.2 * dt;
    } else {
      this.spotlightGroup.visible = false;
    }

    // 7. Boss Jensen Red Laser & Reticle
    this.updateBossLaser();

    // 8. Spin Trap Markers
    for (const tr of this.trapMarkers.values()) {
      tr.spinner.rotation.y += 2.8 * dt;
      tr.spinner.position.y = Math.sin(this.elapsedTime * 4.2 + tr.tileId) * 0.08;
    }

    // 9. Animate 3D Tumbling Dice spin/slerp
    for (const d of this.activeDice) {
      if (d.spinning) {
        d.mesh.rotateOnAxis(d.spinAxis, d.spinSpeed * dt);
      } else {
        d.mesh.quaternion.slerp(d.targetQuat, 1 - Math.exp(-18 * dt));
      }
    }

    // 10. Animate Fork Markers & Project HTML Clickable Badges
    if (this.forkMarkers.size > 0) {
      const projected: ForkScreenPosition[] = [];
      for (const fm of this.forkMarkers.values()) {
        fm.outerRing.scale.setScalar(1 + Math.sin(this.elapsedTime * 6.0) * 0.12);
        fm.innerRing.scale.setScalar(1 + Math.cos(this.elapsedTime * 6.0) * 0.08);
        fm.arrow.position.y = 1.68 + Math.sin(this.elapsedTime * 6.4) * 0.28;
        fm.arrow.rotation.y += 2.6 * dt;

        this.scratchVec.set(fm.basePos.x, fm.basePos.y + 1.55, fm.basePos.z);
        this.scratchVec.project(this.camera);
        const visible =
          this.scratchVec.z >= -1 &&
          this.scratchVec.z <= 1 &&
          Math.abs(this.scratchVec.x) <= 1.15 &&
          Math.abs(this.scratchVec.y) <= 1.15;
        projected.push({
          tileId: fm.tileId,
          x: (this.scratchVec.x * 0.5 + 0.5) * this.width,
          y: (-this.scratchVec.y * 0.5 + 0.5) * this.height,
          visible,
        });
      }
      if (this.callbacks.onForkProjections) {
        this.callbacks.onForkProjections(projected);
      }
    }

    // 11. Render Frame (Half-res mipmapBlur Bloom in 'balanced'/'ultra', direct fast render in 'fast')
    this.renderer.info.reset();
    if (this.quality !== 'fast' && this.composer) {
      try {
        this.composer.render(dt);
      } catch {
        this.composer.dispose();
        this.composer = null;
        this.vignetteEffect = null;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.lastRenderCalls = this.renderer.info.render.calls;
    this.lastRenderTriangles = this.renderer.info.render.triangles;
  };

  // === Pointer Click-vs-Drag Raycasting (Works cleanly alongside MapControls!) ===

  private handleControlsStart = (): void => {
    this.userPanPausedFollow = true;
    this.closeUpActive = false;
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.pointerTouchActive = true;
    }
    this.activePointerIds.add(e.pointerId);
    if (this.activePointerIds.size === 1) {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.pointerMovedSq = 0;
      this.gestureHadMultiTouch = false;
    } else {
      this.gestureHadMultiTouch = true;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerIds.size > 1) {
      this.gestureHadMultiTouch = true;
    } else if (this.activePointerIds.size === 1) {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      this.pointerMovedSq = Math.max(this.pointerMovedSq, dx * dx + dy * dy);
    }

    if (e.pointerType !== 'touch') {
      if (this.forkMarkers.size > 0) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const hit = this.raycastForkTile(e.clientX, e.clientY, rect);
        this.renderer.domElement.style.cursor = hit !== null ? 'pointer' : 'grab';
      } else {
        this.renderer.domElement.style.cursor = 'grab';
      }
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const tapThresholdSq = e.pointerType === 'touch' ? 144 : 36;
    const isSingleTap =
      !this.gestureHadMultiTouch &&
      this.activePointerIds.size <= 1 &&
      this.pointerMovedSq < tapThresholdSq;

    this.activePointerIds.delete(e.pointerId);
    if (this.activePointerIds.size === 0) {
      this.pointerTouchActive = false;
    }

    if (isSingleTap && this.forkMarkers.size > 0) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const hitTile = this.raycastForkTile(e.clientX, e.clientY, rect);
      if (hitTile !== null) {
        // Re-engage smooth auto-follow immediately after clicking a 3D fork arrow!
        this.userPanPausedFollow = false;
        this.closeUpActive = false;
        this.callbacks.onChooseBranch(hitTile);
      }
    }
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    this.activePointerIds.delete(e.pointerId);
    if (this.activePointerIds.size === 0) {
      this.pointerTouchActive = false;
      this.gestureHadMultiTouch = false;
    }
  };

  // Fallback raw TouchEvent handler for environments dispatching synthetic TouchEvents without PointerEvents.
  // When PointerEvents are active (standard mobile Chrome/Safari), MapControls handles 1-finger Pan & 2-finger Pinch natively with zero double-handling.
  private handleTouchStart = (e: TouchEvent): void => {
    if (this.pointerTouchActive) return;
    if (e.touches.length === 1) {
      this.touchFallbackMode = 'pan';
      this.touchFallbackLastPos = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    } else if (e.touches.length >= 2) {
      this.touchFallbackMode = 'pinch';
      this.gestureHadMultiTouch = true;
      this.touchFallbackLastPinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    // Prevent browser page scroll / viewport pinch-zoom while interacting with 3D canvas
    if (e.cancelable) {
      e.preventDefault();
    }
    if (this.pointerTouchActive) return;

    if (e.touches.length === 1 && this.touchFallbackMode === 'pan') {
      const x = e.touches[0].clientX;
      const y = e.touches[0].clientY;
      const dxPx = x - this.touchFallbackLastPos.x;
      const dyPx = y - this.touchFallbackLastPos.y;
      this.touchFallbackLastPos = { x, y };

      const dist = this.camera.position.distanceTo(this.controls.target);
      const scale = (dist * 1.15) / Math.max(320, this.height);
      this.pan(-dxPx * scale, -dyPx * scale);
    } else if (e.touches.length >= 2) {
      const pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (this.touchFallbackMode === 'pinch' && this.touchFallbackLastPinchDist > 0) {
        const deltaPx = pinchDist - this.touchFallbackLastPinchDist;
        this.zoom(-deltaPx * 0.06);
      }
      this.touchFallbackMode = 'pinch';
      this.touchFallbackLastPinchDist = pinchDist;
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (e.touches.length === 0) {
      this.touchFallbackMode = 'none';
      this.touchFallbackLastPinchDist = 0;
      if (this.activePointerIds.size === 0) {
        this.pointerTouchActive = false;
      }
    } else if (!this.pointerTouchActive && e.touches.length === 1) {
      this.touchFallbackMode = 'pan';
      this.touchFallbackLastPos = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
  };

  private raycastForkTile(
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): number | null {
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const targets: THREE.Object3D[] = [];
    for (const fm of this.forkMarkers.values()) {
      targets.push(fm.hitMesh, fm.arrow);
    }
    const forkHits = this.raycaster.intersectObjects(targets, false);
    if (forkHits.length > 0) {
      const tid = forkHits[0].object.userData?.forkTileId;
      if (typeof tid === 'number') return tid;
    }

    const padHits = this.raycaster.intersectObjects(this.tileHitMeshes, false);
    if (padHits.length > 0) {
      const tid = padHits[0].object.userData?.tileId;
      if (typeof tid === 'number' && this.forkMarkers.has(tid)) {
        return tid;
      }
    }
    return null;
  }

  private bindInputListeners(): void {
    const dom = this.renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    dom.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    dom.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', this.handleTouchEnd, { passive: true });
  }

  private setupResizeObserver(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver((entries) => {
      if (this.disposed) return;
      for (const entry of entries) {
        const w = Math.max(2, Math.floor(entry.contentRect.width));
        const h = Math.max(2, Math.floor(entry.contentRect.height));
        if (w !== this.width || h !== this.height) {
          this.resize(w, h);
        }
      }
    });
    this.resizeObserver.observe(this.container);
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(2, width);
    this.height = Math.max(2, height);
    const dpr = this.resolvePixelRatio();
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.controls.maxDistance = this.getMaxCameraDist();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    if (this.composer) {
      this.composer.setSize(this.width, this.height, false);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    this.clearAllDice();

    for (const id of Array.from(this.actors.keys())) {
      this.destroyActor(id);
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerCancel);
    dom.removeEventListener('touchstart', this.handleTouchStart);
    dom.removeEventListener('touchmove', this.handleTouchMove);
    dom.removeEventListener('touchend', this.handleTouchEnd);
    dom.removeEventListener('touchcancel', this.handleTouchEnd);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();

    this.particles.dispose();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Line ||
        obj instanceof THREE.Points
      ) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });

    for (const tex of this.billboardTextures) {
      tex.dispose();
    }
    this.billboardTextures = [];

    this.scene.environment = null;
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.envMap) {
      this.envMap.dispose();
      this.envMap = null;
    }

    this.sharedShadowGeo.dispose();
    this.sharedDiceGeo.dispose();
    this.textures.dispose();

    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
