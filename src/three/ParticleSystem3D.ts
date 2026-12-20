import * as THREE from 'three';

const TEXTURE_SIZE = 128;

// Ambient Sanctuary Particle Counts
const DUST_MOTE_COUNT = 210;
const SPARKLE_COUNT = 96;
const MICRO_CRYSTAL_COUNT = 24;
const MIST_COUNT = 42;

// Interactive Zero-GC Pool Sizes
const SPARKLE_BURST_POOL = 384;
const GLOW_BURST_POOL = 224;
const COIN_POOL_SIZE = 64;
const RIPPLE_POOL_SIZE = 20;
const PILLAR_POOL_SIZE = 4;

interface RippleRingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  peakOpacity: number;
}

interface PillarCurtainSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseY: number;
  spinSpeed: number;
}

interface FinePointsLayer {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 128x128 Soft Bokeh Glow Texture:
 * True analytic Gaussian falloff — pinpoint luminous core fading smoothly
 * through a dreamy silky halo to exact zero before the sprite boundary.
 */
function createBokehTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  const data = img.data;
  const half = TEXTURE_SIZE * 0.5;

  for (let y = 0; y < TEXTURE_SIZE; y++) {
    const v = (y + 0.5 - half) / half;
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const u = (x + 0.5 - half) / half;
      const r2 = u * u + v * v;
      const r = Math.sqrt(r2);

      const core = 0.68 * Math.exp(-r2 / (2 * 0.095 * 0.095));
      const halo = 0.42 * Math.exp(-r2 / (2 * 0.28 * 0.28));
      const outer = 0.14 * Math.exp(-r2 / (2 * 0.48 * 0.48));
      const edge = 1 - smoothstep(0.72, 0.97, r);
      const alpha = Math.min(1, (core + halo + outer) * edge);

      const idx = (y * TEXTURE_SIZE + x) * 4;
      // Whisper-warm ivory center transitioning to pure luminous white
      data[idx] = 255;
      data[idx + 1] = Math.round(252 + 3 * (1 - Math.min(1, r)));
      data[idx + 2] = Math.round(246 + 9 * Math.min(1, r));
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128x128 Delicate 4-Point Astral Sparkle Texture:
 * Razor-thin tapered 4-point anime starlight cross with pinpoint glowing core
 * and subtle 45-degree micro-glint rays.
 */
function createSparkleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  const data = img.data;
  const half = TEXTURE_SIZE * 0.5;
  const invSqrt2 = Math.SQRT1_2;

  for (let y = 0; y < TEXTURE_SIZE; y++) {
    const v = (y + 0.5 - half) / half;
    const av = Math.abs(v);
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const u = (x + 0.5 - half) / half;
      const au = Math.abs(u);
      const r2 = u * u + v * v;
      const r = Math.sqrt(r2);

      // Pinpoint glowing star core + whisper-soft halo
      const core = 1.0 * Math.exp(-r2 / (2 * 0.052 * 0.052));
      const halo = 0.32 * Math.exp(-r2 / (2 * 0.18 * 0.18));

      // Tapered razor-thin horizontal & vertical spikes
      const taperH = Math.max(0, 1 - au * 1.05);
      const wH = 0.008 + 0.025 * taperH * taperH;
      const armH =
        Math.exp(-(v * v) / (2 * wH * wH)) * Math.pow(taperH, 1.35);

      const taperV = Math.max(0, 1 - av * 1.05);
      const wV = 0.008 + 0.025 * taperV * taperV;
      const armV =
        Math.exp(-(u * u) / (2 * wV * wV)) * Math.pow(taperV, 1.35);

      // Subtle 45-degree micro-glint rays for jewel-like finish
      const d1 = Math.abs(u - v) * invSqrt2;
      const d2 = Math.abs(u + v) * invSqrt2;
      const diagTaper = Math.max(0, 1 - r / 0.44);
      const diag =
        0.24 *
        Math.max(
          Math.exp(-(d1 * d1) / (2 * 0.015 * 0.015)),
          Math.exp(-(d2 * d2) / (2 * 0.015 * 0.015))
        ) *
        diagTaper *
        diagTaper;

      const edge = 1 - smoothstep(0.78, 0.97, r);
      const lum = Math.min(1, (core + halo + 0.96 * Math.max(armH, armV) + diag) * edge);

      const idx = (y * TEXTURE_SIZE + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(lum * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128x128 Feathered Ripple Ring Texture:
 * Multi-stop concentric luminous ring with silky soft inner trail and
 * feathered outer falloff (zero harsh geometric ring edges).
 */
function createRippleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  const data = img.data;
  const half = TEXTURE_SIZE * 0.5;

  for (let y = 0; y < TEXTURE_SIZE; y++) {
    const v = (y + 0.5 - half) / half;
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const u = (x + 0.5 - half) / half;
      const r = Math.sqrt(u * u + v * v);

      // Primary luminous ring peaked at r = 0.72 with silky inward feathering
      const drPrimary = r - 0.72;
      const sigmaPrimary = drPrimary < 0 ? 0.135 : 0.068;
      const primaryRing = Math.exp(
        -(drPrimary * drPrimary) / (2 * sigmaPrimary * sigmaPrimary)
      );

      // Delicate inner harmonic resonance filament at r = 0.49
      const drInner = r - 0.49;
      const innerFilament =
        0.34 * Math.exp(-(drInner * drInner) / (2 * 0.036 * 0.036));

      // Ultra-soft luminous core wash
      const centerWash = 0.09 * Math.exp(-(r * r) / (2 * 0.34 * 0.34));

      const outerEdge = 1 - smoothstep(0.84, 0.98, r);
      const alpha = Math.min(
        1,
        (primaryRing * 0.95 + innerFilament + centerWash) * outerEdge
      );

      const idx = (y * TEXTURE_SIZE + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128x128 Ethereal Starlight Curtain Texture (seamless horizontal wrap):
 * Vertical shimmering sanctuary light-veil for level-up ascending pillars.
 */
function createCurtainTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  const data = img.data;
  const twoPi = Math.PI * 2;

  for (let y = 0; y < TEXTURE_SIZE; y++) {
    // v = 0 at top of canvas (cylinder top), 1 at bottom (cylinder base)
    const vFromBase = 1 - (y + 0.5) / TEXTURE_SIZE;
    const baseFade = smoothstep(0.0, 0.14, vFromBase);
    const topFade = Math.pow(Math.max(0, 1 - vFromBase), 1.35);
    const verticalEnv = baseFade * topFade;

    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const u = (x + 0.5) / TEXTURE_SIZE;
      const theta = u * twoPi;

      const waveA = 0.5 + 0.5 * Math.sin(theta * 7);
      const waveB = 0.5 + 0.5 * Math.sin(theta * 15 + 1.1);
      const waveC = 0.5 + 0.5 * Math.sin(theta * 29 - 0.7);
      const streaks =
        0.34 + 0.36 * waveA * waveA + 0.22 * Math.pow(waveB, 3) + 0.18 * Math.pow(waveC, 5);

      // Luminous base glow rim tapering gently into gossamer vertical rays
      const baseBloom = 0.26 * Math.exp(-(vFromBase * vFromBase) / (2 * 0.16 * 0.16));
      const alpha = Math.min(1, (streaks * verticalEnv + baseBloom * baseFade));

      const idx = (y * TEXTURE_SIZE + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 248;
      data[idx + 2] = 220;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const FINE_POINTS_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aRotation;

  uniform float uScale;
  uniform float uMinPointSize;
  uniform float uMaxPointSize;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vRotation;

  void main() {
    vColor = color;
    vAlpha = aAlpha;
    vRotation = aRotation;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(1.0, -mvPosition.z);
    float rawSize = aSize * (uScale / dist);
    gl_PointSize = aAlpha > 0.001 ? clamp(rawSize, uMinPointSize, uMaxPointSize) : 0.0;
  }
`;

const FINE_POINTS_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uCoreBoost;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vRotation;

  void main() {
    if (vAlpha <= 0.001) discard;

    vec2 p = gl_PointCoord - vec2(0.5);
    float c = cos(vRotation);
    float s = sin(vRotation);
    vec2 uv = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + vec2(0.5);

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;

    vec4 tex = texture2D(uMap, uv);
    float alpha = tex.a * vAlpha * uOpacity;
    if (alpha <= 0.002) discard;

    vec3 rgb = vColor * tex.rgb * (1.0 + uCoreBoost * tex.a);
    gl_FragColor = vec4(rgb, alpha);
  }
`;

export class ParticleSystem3D {
  public readonly group = new THREE.Group();

  // Procedurally generated internal textures (disposed cleanly in dispose())
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly bokehTex: THREE.Texture;
  private readonly sparkleTex: THREE.Texture;
  private readonly rippleTex: THREE.Texture;
  private readonly curtainTex: THREE.Texture;

  // 1. Gentle Golden-Lavender Temple Dust Motes (Points)
  private readonly dustLayer: FinePointsLayer;
  private readonly dustPos: Float32Array;
  private readonly dustBaseX: Float32Array;
  private readonly dustBaseZ: Float32Array;
  private readonly dustSpeedY: Float32Array;
  private readonly dustSwayAmp: Float32Array;
  private readonly dustSwayFreq: Float32Array;
  private readonly dustPhase: Float32Array;
  private readonly dustBaseSize: Float32Array;
  private readonly dustSize: Float32Array;
  private readonly dustAlpha: Float32Array;
  private readonly dustRot: Float32Array;

  // 2. Micro Twinkling Starlight Sparkles around Elevated Decks & Columns
  private readonly sparkleLayer: FinePointsLayer;
  private readonly sparklePos: Float32Array;
  private readonly sparkleBaseY: Float32Array;
  private readonly sparklePhase: Float32Array;
  private readonly sparkleFreq: Float32Array;
  private readonly sparkleBaseSize: Float32Array;
  private readonly sparkleSize: Float32Array;
  private readonly sparkleAlpha: Float32Array;
  private readonly sparkleRot: Float32Array;
  private readonly sparkleRotSpeed: Float32Array;

  // 3. Tiny Subtle Faceted Crystal Motes under Elevated Decks (InstancedMesh)
  private readonly crystalMesh: THREE.InstancedMesh;
  private readonly crystalBaseX: Float32Array;
  private readonly crystalBaseY: Float32Array;
  private readonly crystalBaseZ: Float32Array;
  private readonly crystalPhase: Float32Array;
  private readonly crystalScale: Float32Array;

  // 4. Soft Feathered Under-Deck Astral Mist
  private readonly mistLayer: FinePointsLayer;
  private readonly mistPos: Float32Array;
  private readonly mistBaseX: Float32Array;
  private readonly mistBaseY: Float32Array;
  private readonly mistBaseZ: Float32Array;
  private readonly mistPhase: Float32Array;
  private readonly mistAlpha: Float32Array;
  private readonly mistRot: Float32Array;

  // 5. Interactive Fine Sparkle Burst Pool (4-point sparkles: ripples, duel, confetti, level-up)
  private readonly sparkleBurstLayer: FinePointsLayer;
  private readonly sbPos: Float32Array;
  private readonly sbVel: Float32Array;
  private readonly sbCol: Float32Array;
  private readonly sbSize: Float32Array;
  private readonly sbBaseSize: Float32Array;
  private readonly sbAlpha: Float32Array;
  private readonly sbStartAlpha: Float32Array;
  private readonly sbRot: Float32Array;
  private readonly sbRotVel: Float32Array;
  private readonly sbAge: Float32Array;
  private readonly sbLife: Float32Array;
  private readonly sbGravity: Float32Array;
  private readonly sbDrag: Float32Array;
  private readonly sbTwinkle: Float32Array;
  private readonly sbSwirl: Float32Array;
  private readonly sbOriginX: Float32Array;
  private readonly sbOriginZ: Float32Array;
  private readonly sbFlutter: Float32Array;
  private sbCursor = 0;

  // 6. Interactive Soft Bokeh Glow Dust & Ember Burst Pool
  private readonly glowBurstLayer: FinePointsLayer;
  private readonly gbPos: Float32Array;
  private readonly gbVel: Float32Array;
  private readonly gbCol: Float32Array;
  private readonly gbSize: Float32Array;
  private readonly gbBaseSize: Float32Array;
  private readonly gbAlpha: Float32Array;
  private readonly gbStartAlpha: Float32Array;
  private readonly gbRot: Float32Array;
  private readonly gbAge: Float32Array;
  private readonly gbLife: Float32Array;
  private readonly gbGravity: Float32Array;
  private readonly gbDrag: Float32Array;
  private gbCursor = 0;

  // 7. Refined Slim Spinning Golden Star-Coin Glints Pool (InstancedMesh)
  private readonly coinMesh: THREE.InstancedMesh;
  private readonly coinPos: Float32Array;
  private readonly coinVel: Float32Array;
  private readonly coinAge: Float32Array;
  private readonly coinLife: Float32Array;
  private readonly coinSpin: Float32Array;
  private readonly coinTilt: Float32Array;
  private readonly coinTrailAccum: Float32Array;
  private coinCursor = 0;

  // 8. Feathered Luminous Landing Ripple Rings Pool
  private readonly ripples: RippleRingSlot[] = [];
  private rippleCursor = 0;

  // 9. Ethereal Translucent Golden Ascending Starlight Curtain Pool
  private readonly pillars: PillarCurtainSlot[] = [];
  private pillarCursor = 0;

  // Pre-allocated scratch helpers (ZERO per-frame allocations!)
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpViewport = new THREE.Vector2();

  private elapsed = 0;

  constructor(starTexture?: THREE.Texture, glowTexture?: THREE.Texture) {
    // Deterministic pseudo-random generator for stable sanctuary composition
    let seed = 9001;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // Build crisp internal 128x128 procedural CanvasTextures (with fallback if headless)
    let fallbackTex = starTexture ?? glowTexture;
    if (!fallbackTex) {
      fallbackTex = new THREE.Texture();
      this.ownedTextures.push(fallbackTex);
    }
    const procBokeh = createBokehTexture();
    const procSparkle = createSparkleTexture();
    const procRipple = createRippleTexture();
    const procCurtain = createCurtainTexture();

    if (procBokeh) this.ownedTextures.push(procBokeh);
    if (procSparkle) this.ownedTextures.push(procSparkle);
    if (procRipple) this.ownedTextures.push(procRipple);
    if (procCurtain) this.ownedTextures.push(procCurtain);

    this.bokehTex = procBokeh ?? glowTexture ?? fallbackTex;
    this.sparkleTex = procSparkle ?? starTexture ?? fallbackTex;
    this.rippleTex = procRipple ?? glowTexture ?? fallbackTex;
    this.curtainTex = procCurtain ?? glowTexture ?? fallbackTex;

    // --- 1. Gentle Golden-Lavender Temple Dust Motes ---
    this.dustPos = new Float32Array(DUST_MOTE_COUNT * 3);
    const dustCol = new Float32Array(DUST_MOTE_COUNT * 3);
    this.dustBaseX = new Float32Array(DUST_MOTE_COUNT);
    this.dustBaseZ = new Float32Array(DUST_MOTE_COUNT);
    this.dustSpeedY = new Float32Array(DUST_MOTE_COUNT);
    this.dustSwayAmp = new Float32Array(DUST_MOTE_COUNT);
    this.dustSwayFreq = new Float32Array(DUST_MOTE_COUNT);
    this.dustPhase = new Float32Array(DUST_MOTE_COUNT);
    this.dustBaseSize = new Float32Array(DUST_MOTE_COUNT);
    this.dustSize = new Float32Array(DUST_MOTE_COUNT);
    this.dustAlpha = new Float32Array(DUST_MOTE_COUNT);
    this.dustRot = new Float32Array(DUST_MOTE_COUNT);

    const dustPaletteHex = [
      0xfef3c7, // soft champagne gold
      0xfde68a, // warm sunlit gold
      0xddd6fe, // sanctuary lavender
      0xc4b5fd, // twilight violet-lavender
      0xfffbeb, // pearl ivory
      0xfbcfe8, // subtle rose-gold mist
    ];

    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      const bx = (rand() - 0.5) * 42;
      const by = -0.2 + rand() * 8.8;
      const bz = (rand() - 0.5) * 30;
      this.dustBaseX[i] = bx;
      this.dustBaseZ[i] = bz;
      this.dustPos[i * 3] = bx;
      this.dustPos[i * 3 + 1] = by;
      this.dustPos[i * 3 + 2] = bz;

      this.dustSpeedY[i] = 0.1 + rand() * 0.19;
      this.dustSwayAmp[i] = 0.18 + rand() * 0.42;
      this.dustSwayFreq[i] = 0.32 + rand() * 0.48;
      this.dustPhase[i] = rand() * Math.PI * 2;
      // Very fine varied sizes (0.14 - 0.32)
      const sz = 0.14 + rand() * 0.18;
      this.dustBaseSize[i] = sz;
      this.dustSize[i] = sz;
      this.dustAlpha[i] = 0.55;
      this.dustRot[i] = rand() * Math.PI * 2;

      this.tmpColor.setHex(dustPaletteHex[i % dustPaletteHex.length]);
      dustCol[i * 3] = this.tmpColor.r;
      dustCol[i * 3 + 1] = this.tmpColor.g;
      dustCol[i * 3 + 2] = this.tmpColor.b;
    }

    this.dustLayer = this.createFinePointsLayer({
      positions: this.dustPos,
      colors: dustCol,
      sizes: this.dustSize,
      alphas: this.dustAlpha,
      rotations: this.dustRot,
      texture: this.bokehTex,
      opacity: 0.72,
      coreBoost: 0.18,
      minPointSize: 1.5,
      maxPointSize: 22.0,
    });
    this.group.add(this.dustLayer.points);

    // --- 2. Micro Twinkling Starlight Sparkles around Elevated Decks & Columns ---
    this.sparklePos = new Float32Array(SPARKLE_COUNT * 3);
    const sparkleCol = new Float32Array(SPARKLE_COUNT * 3);
    this.sparkleBaseY = new Float32Array(SPARKLE_COUNT);
    this.sparklePhase = new Float32Array(SPARKLE_COUNT);
    this.sparkleFreq = new Float32Array(SPARKLE_COUNT);
    this.sparkleBaseSize = new Float32Array(SPARKLE_COUNT);
    this.sparkleSize = new Float32Array(SPARKLE_COUNT);
    this.sparkleAlpha = new Float32Array(SPARKLE_COUNT);
    this.sparkleRot = new Float32Array(SPARKLE_COUNT);
    this.sparkleRotSpeed = new Float32Array(SPARKLE_COUNT);

    const sparklePaletteHex = [
      0xfef08a, // champagne-gold
      0xffffff, // pearl-white
      0xbae6fd, // soft-sky
      0xe9d5ff, // pale-lavender
      0xfffbeb, // starlight ivory
    ];

    for (let i = 0; i < SPARKLE_COUNT; i++) {
      // Cluster gracefully around elevated sanctuary rings, columns, and plaza
      const ang = (i / SPARKLE_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const band = i % 3;
      const radius =
        band === 0
          ? 1.4 + rand() * 5.0 // inner Tier-2 sky plaza
          : band === 1
            ? 5.5 + rand() * 6.5 // mid Tier-1 decks & columns
            : 11.5 + rand() * 5.8; // outer sanctuary colonnade
      const yBase =
        band === 0
          ? 1.4 + rand() * 3.1
          : band === 1
            ? 0.55 + rand() * 2.6
            : 0.4 + rand() * 2.2;

      this.sparklePos[i * 3] = Math.cos(ang) * radius;
      this.sparklePos[i * 3 + 1] = yBase;
      this.sparklePos[i * 3 + 2] = Math.sin(ang) * radius * 0.72;
      this.sparkleBaseY[i] = yBase;
      this.sparklePhase[i] = rand() * Math.PI * 2;
      this.sparkleFreq[i] = 1.15 + rand() * 1.65;
      const sz = 0.16 + rand() * 0.22;
      this.sparkleBaseSize[i] = sz;
      this.sparkleSize[i] = sz;
      this.sparkleAlpha[i] = 0.4;
      this.sparkleRot[i] = (rand() - 0.5) * 0.5;
      this.sparkleRotSpeed[i] = (rand() - 0.5) * 0.45;

      this.tmpColor.setHex(sparklePaletteHex[i % sparklePaletteHex.length]);
      sparkleCol[i * 3] = this.tmpColor.r;
      sparkleCol[i * 3 + 1] = this.tmpColor.g;
      sparkleCol[i * 3 + 2] = this.tmpColor.b;
    }

    this.sparkleLayer = this.createFinePointsLayer({
      positions: this.sparklePos,
      colors: sparkleCol,
      sizes: this.sparkleSize,
      alphas: this.sparkleAlpha,
      rotations: this.sparkleRot,
      texture: this.sparkleTex,
      opacity: 0.92,
      coreBoost: 0.4,
      minPointSize: 2.0,
      maxPointSize: 26.0,
    });
    this.group.add(this.sparkleLayer.points);

    // --- 3. Tiny Subtle Faceted Crystal Motes under Elevated Decks ---
    const crystalGeo = new THREE.OctahedronGeometry(0.068, 0);
    const crystalMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.crystalMesh = new THREE.InstancedMesh(
      crystalGeo,
      crystalMat,
      MICRO_CRYSTAL_COUNT
    );
    this.crystalBaseX = new Float32Array(MICRO_CRYSTAL_COUNT);
    this.crystalBaseY = new Float32Array(MICRO_CRYSTAL_COUNT);
    this.crystalBaseZ = new Float32Array(MICRO_CRYSTAL_COUNT);
    this.crystalPhase = new Float32Array(MICRO_CRYSTAL_COUNT);
    this.crystalScale = new Float32Array(MICRO_CRYSTAL_COUNT);

    const crystalPaletteHex = [0xbae6fd, 0xfef08a, 0xddd6fe, 0xffffff];
    for (let i = 0; i < MICRO_CRYSTAL_COUNT; i++) {
      const ang = (i / MICRO_CRYSTAL_COUNT) * Math.PI * 2 + rand() * 0.35;
      const radius = 2.4 + rand() * 10.5;
      this.crystalBaseX[i] = Math.cos(ang) * radius;
      this.crystalBaseY[i] = 0.32 + rand() * 1.25;
      this.crystalBaseZ[i] = Math.sin(ang) * radius * 0.7;
      this.crystalPhase[i] = rand() * Math.PI * 2;
      this.crystalScale[i] = 0.65 + rand() * 0.55;
      this.tmpColor.setHex(crystalPaletteHex[i % crystalPaletteHex.length]);
      this.crystalMesh.setColorAt(i, this.tmpColor);
    }
    if (this.crystalMesh.instanceColor) {
      this.crystalMesh.instanceColor.needsUpdate = true;
    }
    this.group.add(this.crystalMesh);

    // --- 4. Soft Feathered Under-Deck Astral Mist ---
    this.mistPos = new Float32Array(MIST_COUNT * 3);
    const mistCol = new Float32Array(MIST_COUNT * 3);
    this.mistBaseX = new Float32Array(MIST_COUNT);
    this.mistBaseY = new Float32Array(MIST_COUNT);
    this.mistBaseZ = new Float32Array(MIST_COUNT);
    this.mistPhase = new Float32Array(MIST_COUNT);
    const mistSizes = new Float32Array(MIST_COUNT);
    this.mistAlpha = new Float32Array(MIST_COUNT);
    this.mistRot = new Float32Array(MIST_COUNT);

    const mistPaletteHex = [0x8b5cf6, 0x67e8f9, 0xa78bfa, 0xfde68a];
    for (let i = 0; i < MIST_COUNT; i++) {
      const ang = (i / MIST_COUNT) * Math.PI * 2 + rand() * 0.5;
      const rad = 1.2 + rand() * 11.2;
      const mx = Math.cos(ang) * rad;
      const my = 0.12 + rand() * 0.92;
      const mz = Math.sin(ang) * rad * 0.7;

      this.mistBaseX[i] = mx;
      this.mistBaseY[i] = my;
      this.mistBaseZ[i] = mz;
      this.mistPos[i * 3] = mx;
      this.mistPos[i * 3 + 1] = my;
      this.mistPos[i * 3 + 2] = mz;
      this.mistPhase[i] = rand() * Math.PI * 2;
      mistSizes[i] = 2.4 + rand() * 1.9;
      this.mistAlpha[i] = 0.85;
      this.mistRot[i] = rand() * Math.PI * 2;

      this.tmpColor.setHex(mistPaletteHex[i % mistPaletteHex.length]);
      mistCol[i * 3] = this.tmpColor.r;
      mistCol[i * 3 + 1] = this.tmpColor.g;
      mistCol[i * 3 + 2] = this.tmpColor.b;
    }

    this.mistLayer = this.createFinePointsLayer({
      positions: this.mistPos,
      colors: mistCol,
      sizes: mistSizes,
      alphas: this.mistAlpha,
      rotations: this.mistRot,
      texture: this.bokehTex,
      opacity: 0.13, // Silky low-opacity astral mist (0.10 - 0.15 effective)
      coreBoost: 0.0,
      minPointSize: 10.0,
      maxPointSize: 168.0,
    });
    this.group.add(this.mistLayer.points);

    // --- 5. Interactive Fine Sparkle Burst Pool ---
    this.sbPos = new Float32Array(SPARKLE_BURST_POOL * 3);
    this.sbVel = new Float32Array(SPARKLE_BURST_POOL * 3);
    this.sbCol = new Float32Array(SPARKLE_BURST_POOL * 3);
    this.sbSize = new Float32Array(SPARKLE_BURST_POOL);
    this.sbBaseSize = new Float32Array(SPARKLE_BURST_POOL);
    this.sbAlpha = new Float32Array(SPARKLE_BURST_POOL);
    this.sbStartAlpha = new Float32Array(SPARKLE_BURST_POOL);
    this.sbRot = new Float32Array(SPARKLE_BURST_POOL);
    this.sbRotVel = new Float32Array(SPARKLE_BURST_POOL);
    this.sbAge = new Float32Array(SPARKLE_BURST_POOL);
    this.sbLife = new Float32Array(SPARKLE_BURST_POOL);
    this.sbGravity = new Float32Array(SPARKLE_BURST_POOL);
    this.sbDrag = new Float32Array(SPARKLE_BURST_POOL);
    this.sbTwinkle = new Float32Array(SPARKLE_BURST_POOL);
    this.sbSwirl = new Float32Array(SPARKLE_BURST_POOL);
    this.sbOriginX = new Float32Array(SPARKLE_BURST_POOL);
    this.sbOriginZ = new Float32Array(SPARKLE_BURST_POOL);
    this.sbFlutter = new Float32Array(SPARKLE_BURST_POOL);

    for (let i = 0; i < SPARKLE_BURST_POOL; i++) {
      this.sbPos[i * 3 + 1] = -999;
      this.sbAlpha[i] = 0;
      this.sbLife[i] = 0;
    }

    this.sparkleBurstLayer = this.createFinePointsLayer({
      positions: this.sbPos,
      colors: this.sbCol,
      sizes: this.sbSize,
      alphas: this.sbAlpha,
      rotations: this.sbRot,
      texture: this.sparkleTex,
      opacity: 0.96,
      coreBoost: 0.45,
      minPointSize: 2.0,
      maxPointSize: 36.0,
      frustumCulled: false,
    });
    this.group.add(this.sparkleBurstLayer.points);

    // --- 6. Interactive Soft Bokeh Glow Dust & Ember Pool ---
    this.gbPos = new Float32Array(GLOW_BURST_POOL * 3);
    this.gbVel = new Float32Array(GLOW_BURST_POOL * 3);
    this.gbCol = new Float32Array(GLOW_BURST_POOL * 3);
    this.gbSize = new Float32Array(GLOW_BURST_POOL);
    this.gbBaseSize = new Float32Array(GLOW_BURST_POOL);
    this.gbAlpha = new Float32Array(GLOW_BURST_POOL);
    this.gbStartAlpha = new Float32Array(GLOW_BURST_POOL);
    this.gbRot = new Float32Array(GLOW_BURST_POOL);
    this.gbAge = new Float32Array(GLOW_BURST_POOL);
    this.gbLife = new Float32Array(GLOW_BURST_POOL);
    this.gbGravity = new Float32Array(GLOW_BURST_POOL);
    this.gbDrag = new Float32Array(GLOW_BURST_POOL);

    for (let i = 0; i < GLOW_BURST_POOL; i++) {
      this.gbPos[i * 3 + 1] = -999;
      this.gbAlpha[i] = 0;
      this.gbLife[i] = 0;
    }

    this.glowBurstLayer = this.createFinePointsLayer({
      positions: this.gbPos,
      colors: this.gbCol,
      sizes: this.gbSize,
      alphas: this.gbAlpha,
      rotations: this.gbRot,
      texture: this.bokehTex,
      opacity: 0.9,
      coreBoost: 0.25,
      minPointSize: 1.6,
      maxPointSize: 30.0,
      frustumCulled: false,
    });
    this.group.add(this.glowBurstLayer.points);

    // --- 7. Refined Slim Spinning Golden Star-Coin Glints Pool ---
    const coinGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.022, 20);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.62,
      metalness: 0.86,
      roughness: 0.16,
    });
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, COIN_POOL_SIZE);
    this.coinMesh.frustumCulled = false;
    this.coinPos = new Float32Array(COIN_POOL_SIZE * 3);
    this.coinVel = new Float32Array(COIN_POOL_SIZE * 3);
    this.coinAge = new Float32Array(COIN_POOL_SIZE);
    this.coinLife = new Float32Array(COIN_POOL_SIZE);
    this.coinSpin = new Float32Array(COIN_POOL_SIZE);
    this.coinTilt = new Float32Array(COIN_POOL_SIZE);
    this.coinTrailAccum = new Float32Array(COIN_POOL_SIZE);

    this.tmpScale.set(0, 0, 0);
    this.tmpMat.compose(this.tmpPos.set(0, -999, 0), this.tmpQuat, this.tmpScale);
    for (let i = 0; i < COIN_POOL_SIZE; i++) {
      this.coinMesh.setMatrixAt(i, this.tmpMat);
    }
    this.coinMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.coinMesh);

    // --- 8. Feathered Luminous Landing Ripple Rings Pool ---
    const rippleGeo = new THREE.PlaneGeometry(2.0, 2.0);
    rippleGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        map: this.rippleTex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ripples.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.62,
        startScale: 0.35,
        endScale: 2.1,
        peakOpacity: 0.88,
      });
    }

    // --- 9. Ethereal Translucent Golden Ascending Starlight Curtain Pool ---
    const pillarGeo = new THREE.CylinderGeometry(0.76, 0.94, 4.6, 32, 1, true);
    // Anchor cylinder base at y = 0 so vertical scaling grows upward smoothly
    pillarGeo.translate(0, 2.3, 0);
    for (let i = 0; i < PILLAR_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        map: this.curtainTex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pillarGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pillars.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 1.55,
        baseY: 0,
        spinSpeed: 0.85,
      });
    }
  }

  private createFinePointsLayer(opts: {
    positions: Float32Array;
    colors: Float32Array;
    sizes: Float32Array;
    alphas: Float32Array;
    rotations: Float32Array;
    texture: THREE.Texture;
    opacity: number;
    coreBoost: number;
    minPointSize: number;
    maxPointSize: number;
    frustumCulled?: boolean;
  }): FinePointsLayer {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(opts.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(opts.colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(opts.sizes, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(opts.alphas, 1));
    geometry.setAttribute('aRotation', new THREE.BufferAttribute(opts.rotations, 1));

    const material = new THREE.ShaderMaterial({
      vertexShader: FINE_POINTS_VERTEX_SHADER,
      fragmentShader: FINE_POINTS_FRAGMENT_SHADER,
      uniforms: {
        uMap: { value: opts.texture },
        uOpacity: { value: opts.opacity },
        uCoreBoost: { value: opts.coreBoost },
        uScale: { value: 450.0 },
        uMinPointSize: { value: opts.minPointSize },
        uMaxPointSize: { value: opts.maxPointSize },
      },
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    if (opts.frustumCulled === false) {
      points.frustumCulled = false;
    }

    // Keep distance attenuation synchronized with active renderer drawing buffer height (zero GC)
    points.onBeforeRender = (renderer) => {
      renderer.getDrawingBufferSize(this.tmpViewport);
      material.uniforms.uScale.value = Math.max(200.0, this.tmpViewport.y * 0.5);
    };

    return { points, material, geometry };
  }

  private spawnSparkleBurst(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    alpha: number,
    life: number,
    gravity: number,
    drag: number,
    rotVel = 0,
    twinkle = 0,
    swirl = 0,
    originX = x,
    originZ = z,
    flutter = 0
  ): void {
    const idx = this.sbCursor;
    this.sbCursor = (this.sbCursor + 1) % SPARKLE_BURST_POOL;

    const i3 = idx * 3;
    this.sbPos[i3] = x;
    this.sbPos[i3 + 1] = y;
    this.sbPos[i3 + 2] = z;

    this.sbVel[i3] = vx;
    this.sbVel[i3 + 1] = vy;
    this.sbVel[i3 + 2] = vz;

    this.tmpColor.setHex(colorHex);
    this.sbCol[i3] = this.tmpColor.r;
    this.sbCol[i3 + 1] = this.tmpColor.g;
    this.sbCol[i3 + 2] = this.tmpColor.b;

    this.sbBaseSize[idx] = size;
    this.sbSize[idx] = size * 0.4;
    this.sbStartAlpha[idx] = alpha;
    this.sbAlpha[idx] = alpha;
    this.sbRot[idx] = (idx * 1.618) % (Math.PI * 2);
    this.sbRotVel[idx] = rotVel;

    this.sbAge[idx] = 0;
    this.sbLife[idx] = life;
    this.sbGravity[idx] = gravity;
    this.sbDrag[idx] = drag;
    this.sbTwinkle[idx] = twinkle;
    this.sbSwirl[idx] = swirl;
    this.sbOriginX[idx] = originX;
    this.sbOriginZ[idx] = originZ;
    this.sbFlutter[idx] = flutter;
  }

  private spawnGlowBurst(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    alpha: number,
    life: number,
    gravity: number,
    drag: number
  ): void {
    const idx = this.gbCursor;
    this.gbCursor = (this.gbCursor + 1) % GLOW_BURST_POOL;

    const i3 = idx * 3;
    this.gbPos[i3] = x;
    this.gbPos[i3 + 1] = y;
    this.gbPos[i3 + 2] = z;

    this.gbVel[i3] = vx;
    this.gbVel[i3 + 1] = vy;
    this.gbVel[i3 + 2] = vz;

    this.tmpColor.setHex(colorHex);
    this.gbCol[i3] = this.tmpColor.r;
    this.gbCol[i3 + 1] = this.tmpColor.g;
    this.gbCol[i3 + 2] = this.tmpColor.b;

    this.gbBaseSize[idx] = size;
    this.gbSize[idx] = size;
    this.gbStartAlpha[idx] = alpha;
    this.gbAlpha[idx] = alpha;
    this.gbRot[idx] = 0;
    this.gbAge[idx] = 0;
    this.gbLife[idx] = life;
    this.gbGravity[idx] = gravity;
    this.gbDrag[idx] = drag;
  }

  private spawnRippleSlot(
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    peakOpacity: number,
    yOffset = 0.22
  ): void {
    const slot = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.peakOpacity = peakOpacity;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0;
    slot.mesh.position.set(pos.x, pos.y + yOffset, pos.z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  public emitLandingRipple(pos: THREE.Vector3, colorHex = 0x67e8f9): void {
    // Silky feathered luminous ring expanding smoothly (scale 0.35 -> 2.1)
    this.spawnRippleSlot(pos, colorHex, 0.35, 2.1, 0.62, 0.88, 0.22);

    // 18 fine micro-sparkle motes fluttering outward & upward
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const spd = 1.05 + Math.random() * 1.45;
      const col = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? colorHex : 0xfef08a;
      this.spawnSparkleBurst(
        pos.x + Math.cos(a) * 0.28,
        pos.y + 0.26,
        pos.z + Math.sin(a) * 0.28,
        Math.cos(a) * spd,
        1.15 + Math.random() * 1.35,
        Math.sin(a) * spd,
        col,
        0.16 + Math.random() * 0.14,
        0.92,
        0.55 + Math.random() * 0.32,
        2.6,
        1.8,
        (Math.random() - 0.5) * 2.8,
        10 + Math.random() * 6,
        0,
        pos.x,
        pos.z,
        0.35
      );
    }

    // 6 whisper-soft bokeh light motes rising gently from impact
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
      this.spawnGlowBurst(
        pos.x + Math.cos(a) * 0.32,
        pos.y + 0.24,
        pos.z + Math.sin(a) * 0.32,
        Math.cos(a) * 0.55,
        0.7 + Math.random() * 0.7,
        Math.sin(a) * 0.55,
        colorHex,
        0.22 + Math.random() * 0.14,
        0.55,
        0.52 + Math.random() * 0.25,
        0.4,
        1.5
      );
    }
  }

  public emitCoinBurst(pos: THREE.Vector3): void {
    this.spawnRippleSlot(pos, 0xfbbf24, 0.35, 1.95, 0.58, 0.84, 0.22);

    // 22 refined spinning slim golden star-coin glints with sparkling dust trails
    for (let i = 0; i < 22; i++) {
      const idx = this.coinCursor;
      this.coinCursor = (this.coinCursor + 1) % COIN_POOL_SIZE;
      const i3 = idx * 3;
      const a = (i / 22) * Math.PI * 2 + (Math.random() - 0.5) * 0.32;
      const rSpd = 0.85 + Math.random() * 1.85;

      this.coinPos[i3] = pos.x + Math.cos(a) * 0.12;
      this.coinPos[i3 + 1] = pos.y + 0.72;
      this.coinPos[i3 + 2] = pos.z + Math.sin(a) * 0.12;

      this.coinVel[i3] = Math.cos(a) * rSpd;
      this.coinVel[i3 + 1] = 3.5 + Math.random() * 2.2;
      this.coinVel[i3 + 2] = Math.sin(a) * rSpd;

      this.coinAge[idx] = 0;
      this.coinLife[idx] = 0.78 + Math.random() * 0.36;
      this.coinSpin[idx] = 9.5 + Math.random() * 7.5;
      this.coinTilt[idx] = (Math.random() - 0.5) * 0.55;
      this.coinTrailAccum[idx] = Math.random() * 0.04;
    }

    // Immediate crisp champagne-gold micro-sparkle burst
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.9 + Math.random() * 1.8;
      this.spawnSparkleBurst(
        pos.x,
        pos.y + 0.78,
        pos.z,
        Math.cos(a) * spd,
        2.1 + Math.random() * 2.0,
        Math.sin(a) * spd,
        i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0xfef08a : 0xfbbf24,
        0.16 + Math.random() * 0.14,
        0.95,
        0.55 + Math.random() * 0.35,
        3.2,
        1.6,
        (Math.random() - 0.5) * 3.5,
        12
      );
    }
  }

  public emitDuelSparks(pos: THREE.Vector3): void {
    this.spawnRippleSlot(pos, 0xff2a55, 0.35, 2.2, 0.54, 0.92, 0.24);

    // 28 razor-fine crimson-gold electric sparkle streaks
    const streakColors = [0xff2a55, 0xfbbf24, 0xf97316, 0xfffbeb, 0xfb7185];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = 2.4 + Math.random() * 3.4;
      this.spawnSparkleBurst(
        pos.x + Math.cos(a) * 0.14,
        pos.y + 0.95,
        pos.z + Math.sin(a) * 0.14,
        Math.cos(a) * spd,
        1.6 + Math.random() * 3.0,
        Math.sin(a) * spd,
        streakColors[i % streakColors.length],
        0.18 + Math.random() * 0.17,
        1.0,
        0.42 + Math.random() * 0.3,
        5.2,
        2.6,
        (Math.random() - 0.5) * 9.0,
        18 + Math.random() * 10
      );
    }

    // 14 pinpoint flash embers radiating energetically
    const emberColors = [0xfffbeb, 0xfef08a, 0xff4d6d, 0xfbbf24];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      this.spawnGlowBurst(
        pos.x,
        pos.y + 0.95,
        pos.z,
        Math.cos(a) * spd,
        1.4 + Math.random() * 2.4,
        Math.sin(a) * spd,
        emberColors[i % emberColors.length],
        0.14 + Math.random() * 0.13,
        0.95,
        0.34 + Math.random() * 0.26,
        4.4,
        2.2
      );
    }
  }

  public emitPartyConfetti(pos: THREE.Vector3): void {
    this.spawnRippleSlot(pos, 0xf472b6, 0.35, 2.05, 0.65, 0.84, 0.22);

    // 32 refined pastel starlight confetti sparkles (rose, cyan, gold, lavender, mint)
    const pastelColors = [
      0xf9a8d4, // pastel rose
      0x67e8f9, // pastel cyan
      0xfef08a, // champagne gold
      0xd8b4fe, // soft lavender
      0x6ee7b7, // airy mint
    ];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 1.1 + Math.random() * 2.3;
      this.spawnSparkleBurst(
        pos.x + Math.cos(a) * 0.15,
        pos.y + 1.05,
        pos.z + Math.sin(a) * 0.15,
        Math.cos(a) * spd,
        2.8 + Math.random() * 2.4,
        Math.sin(a) * spd,
        pastelColors[i % pastelColors.length],
        0.17 + Math.random() * 0.14,
        0.96,
        1.05 + Math.random() * 0.55,
        1.65, // delicate gravity
        2.6,  // gentle air drag
        (Math.random() - 0.5) * 4.5,
        8 + Math.random() * 6,
        0,
        pos.x,
        pos.z,
        0.85  // soft butterfly flutter
      );
    }

    // 10 delicate pastel bokeh sparkles drifting upward
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.2;
      this.spawnGlowBurst(
        pos.x,
        pos.y + 1.0,
        pos.z,
        Math.cos(a) * spd,
        1.8 + Math.random() * 1.4,
        Math.sin(a) * spd,
        pastelColors[i % pastelColors.length],
        0.18 + Math.random() * 0.12,
        0.7,
        0.9 + Math.random() * 0.45,
        1.1,
        2.2
      );
    }
  }

  public emitLevelUpPillar(pos: THREE.Vector3): void {
    // Dual golden sanctuary ripples
    this.spawnRippleSlot(pos, 0xfde047, 0.35, 2.35, 0.82, 0.92, 0.22);
    this.spawnRippleSlot(pos, 0xfffbeb, 0.28, 1.65, 0.62, 0.78, 0.26);

    // Ethereal translucent golden ascending starlight curtain
    const pillar = this.pillars[this.pillarCursor];
    this.pillarCursor = (this.pillarCursor + 1) % PILLAR_POOL_SIZE;
    pillar.active = true;
    pillar.age = 0;
    pillar.maxAge = 1.55;
    pillar.baseY = pos.y + 0.15;
    pillar.spinSpeed = 0.85;
    pillar.mat.color.setHex(0xfef08a);
    pillar.mat.opacity = 0;
    pillar.mesh.position.set(pos.x, pillar.baseY, pos.z);
    pillar.mesh.rotation.y = Math.random() * Math.PI * 2;
    pillar.mesh.scale.set(0.7, 0.18, 0.7);
    pillar.mesh.visible = true;

    // 48 fine spiraling champagne-gold starlight sparks rising smoothly skyward
    const pillarColors = [0xfef08a, 0xffffff, 0xfde68a, 0xfbbf24];
    for (let i = 0; i < 48; i++) {
      const strand = i % 2;
      const t = i / 48;
      const angle = t * Math.PI * 5 + strand * Math.PI;
      const rad = 0.42 + (i % 4) * 0.14;
      const startX = pos.x + Math.cos(angle) * rad;
      const startY = pos.y + 0.22 + t * 0.9;
      const startZ = pos.z + Math.sin(angle) * rad;

      this.spawnSparkleBurst(
        startX,
        startY,
        startZ,
        Math.cos(angle) * 0.14,
        2.4 + Math.random() * 2.2,
        Math.sin(angle) * 0.14,
        pillarColors[i % pillarColors.length],
        0.15 + Math.random() * 0.16,
        0.96,
        1.15 + Math.random() * 0.55,
        -0.35, // gentle upward buoyancy
        0.45,
        (Math.random() - 0.5) * 3.2,
        11 + Math.random() * 7,
        strand === 0 ? 3.2 : -2.6, // double-helix spiral rotation around pillar axis
        pos.x,
        pos.z,
        0
      );
    }

    // 14 soft golden ascending bokeh motes inside the curtain
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rad = 0.2 + Math.random() * 0.55;
      this.spawnGlowBurst(
        pos.x + Math.cos(a) * rad,
        pos.y + 0.3 + Math.random() * 0.8,
        pos.z + Math.sin(a) * rad,
        Math.cos(a) * 0.12,
        1.8 + Math.random() * 1.6,
        Math.sin(a) * 0.12,
        i % 2 === 0 ? 0xfef08a : 0xfffbeb,
        0.22 + Math.random() * 0.16,
        0.62,
        1.05 + Math.random() * 0.45,
        -0.25,
        0.5
      );
    }
  }

  public update(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this.elapsed += safeDt;

    // 1. Update Gentle Golden-Lavender Temple Dust Motes
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      const i3 = i * 3;
      const ph = this.dustPhase[i];
      const freq = this.dustSwayFreq[i];
      const amp = this.dustSwayAmp[i];

      let y = this.dustPos[i3 + 1] + this.dustSpeedY[i] * safeDt;
      if (y > 8.7) y = -0.25;

      this.dustPos[i3] = this.dustBaseX[i] + Math.sin(this.elapsed * freq + ph) * amp;
      this.dustPos[i3 + 1] = y;
      this.dustPos[i3 + 2] =
        this.dustBaseZ[i] + Math.cos(this.elapsed * freq * 0.83 + ph * 1.3) * amp * 0.8;

      // Smooth height fade (no abrupt pop at wrap boundaries) + dreamy breathing twinkle
      const heightFade =
        smoothstep(-0.25, 0.55, y) * (1 - smoothstep(7.4, 8.7, y));
      const breathe = 0.5 + 0.5 * Math.sin(this.elapsed * (1.1 + freq) + ph * 1.7);
      this.dustSize[i] = this.dustBaseSize[i] * (0.8 + 0.34 * breathe);
      this.dustAlpha[i] = heightFade * (0.34 + 0.66 * breathe);
    }
    (this.dustLayer.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
      true;
    (this.dustLayer.geometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate =
      true;
    (this.dustLayer.geometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate =
      true;

    // 2. Update Micro Twinkling Starlight Sparkles
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const ph = this.sparklePhase[i];
      const freq = this.sparkleFreq[i];
      const wave = 0.5 + 0.5 * Math.sin(this.elapsed * freq + ph);
      // Cubic glint curve: delicate shimmer spikes with calm rests
      const glint = wave * wave * wave;

      this.sparklePos[i * 3 + 1] =
        this.sparkleBaseY[i] + Math.sin(this.elapsed * 0.65 + ph) * 0.14;
      this.sparkleSize[i] = this.sparkleBaseSize[i] * (0.55 + 0.7 * glint);
      this.sparkleAlpha[i] = 0.08 + 0.92 * glint;
      this.sparkleRot[i] += this.sparkleRotSpeed[i] * safeDt;
    }
    (
      this.sparkleLayer.geometry.getAttribute('position') as THREE.BufferAttribute
    ).needsUpdate = true;
    (
      this.sparkleLayer.geometry.getAttribute('aSize') as THREE.BufferAttribute
    ).needsUpdate = true;
    (
      this.sparkleLayer.geometry.getAttribute('aAlpha') as THREE.BufferAttribute
    ).needsUpdate = true;
    (
      this.sparkleLayer.geometry.getAttribute('aRotation') as THREE.BufferAttribute
    ).needsUpdate = true;

    // 3. Update Tiny Subtle Faceted Crystal Motes
    for (let i = 0; i < MICRO_CRYSTAL_COUNT; i++) {
      const ph = this.crystalPhase[i];
      const bob = Math.sin(this.elapsed * 1.35 + ph) * 0.15;
      const shimmer = 0.85 + 0.25 * Math.sin(this.elapsed * 2.1 + ph * 1.5);
      this.tmpPos.set(
        this.crystalBaseX[i],
        this.crystalBaseY[i] + bob,
        this.crystalBaseZ[i]
      );
      this.tmpEuler.set(
        this.elapsed * 0.45 + ph,
        this.elapsed * 0.95 + ph,
        0
      );
      this.tmpQuat.setFromEuler(this.tmpEuler);
      const s = this.crystalScale[i] * shimmer;
      this.tmpScale.set(s * 0.72, s * 1.55, s * 0.72);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.crystalMesh.setMatrixAt(i, this.tmpMat);
    }
    this.crystalMesh.instanceMatrix.needsUpdate = true;

    // 4. Update Soft Feathered Under-Deck Astral Mist
    for (let i = 0; i < MIST_COUNT; i++) {
      const ph = this.mistPhase[i];
      const i3 = i * 3;
      this.mistPos[i3] = this.mistBaseX[i] + Math.sin(this.elapsed * 0.24 + ph) * 0.55;
      this.mistPos[i3 + 1] =
        this.mistBaseY[i] + Math.sin(this.elapsed * 0.55 + ph * 1.2) * 0.12;
      this.mistPos[i3 + 2] =
        this.mistBaseZ[i] + Math.cos(this.elapsed * 0.21 + ph * 0.9) * 0.45;
      this.mistAlpha[i] = 0.72 + 0.28 * Math.sin(this.elapsed * 0.48 + ph);
    }
    (this.mistLayer.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
      true;
    (this.mistLayer.geometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate =
      true;

    // 5. Update Interactive Fine Sparkle Burst Pool
    let sbDirty = false;
    for (let i = 0; i < SPARKLE_BURST_POOL; i++) {
      const life = this.sbLife[i];
      if (life <= 0) continue;
      this.sbAge[i] += safeDt;
      const i3 = i * 3;
      if (this.sbAge[i] >= life) {
        this.sbLife[i] = 0;
        this.sbAlpha[i] = 0;
        this.sbPos[i3 + 1] = -999;
        sbDirty = true;
        continue;
      }

      const t = this.sbAge[i] / life;
      const dragFactor = Math.max(0, 1 - this.sbDrag[i] * safeDt);
      this.sbVel[i3] *= dragFactor;
      this.sbVel[i3 + 1] = this.sbVel[i3 + 1] * dragFactor - this.sbGravity[i] * safeDt;
      this.sbVel[i3 + 2] *= dragFactor;

      let nx = this.sbPos[i3] + this.sbVel[i3] * safeDt;
      const ny = this.sbPos[i3 + 1] + this.sbVel[i3 + 1] * safeDt;
      let nz = this.sbPos[i3 + 2] + this.sbVel[i3 + 2] * safeDt;

      // Gentle butterfly flutter for pastel confetti / landing sparks
      const flutter = this.sbFlutter[i];
      if (flutter > 0) {
        const fPhase = this.elapsed * 6.5 + i * 1.9;
        nx += Math.sin(fPhase) * flutter * safeDt;
        nz += Math.cos(fPhase * 0.85) * flutter * safeDt;
      }

      // Helix swirl for ascending level-up sparks
      const swirl = this.sbSwirl[i];
      if (swirl !== 0) {
        const ox = this.sbOriginX[i];
        const oz = this.sbOriginZ[i];
        const dx = nx - ox;
        const dz = nz - oz;
        const ang = swirl * safeDt;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        nx = ox + dx * ca - dz * sa;
        nz = oz + dx * sa + dz * ca;
      }

      this.sbPos[i3] = nx;
      this.sbPos[i3 + 1] = ny;
      this.sbPos[i3 + 2] = nz;
      this.sbRot[i] += this.sbRotVel[i] * safeDt;

      const fadeIn = Math.min(1, t / 0.1);
      const fadeOut = Math.pow(1 - t, 1.55);
      const tw =
        this.sbTwinkle[i] > 0
          ? 0.62 + 0.38 * Math.sin(this.sbAge[i] * this.sbTwinkle[i] + i)
          : 1.0;

      this.sbAlpha[i] = this.sbStartAlpha[i] * fadeIn * fadeOut * tw;
      this.sbSize[i] = this.sbBaseSize[i] * (0.45 + 0.55 * fadeIn) * (1 - 0.65 * t);
      sbDirty = true;
    }
    if (sbDirty) {
      const geo = this.sparkleBurstLayer.geometry;
      (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('aRotation') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 6. Update Refined Slim Spinning Golden Star-Coin Glints + Gold Dust Trail
    let coinsDirty = false;
    for (let i = 0; i < COIN_POOL_SIZE; i++) {
      const life = this.coinLife[i];
      if (life <= 0) continue;
      this.coinAge[i] += safeDt;
      const i3 = i * 3;
      if (this.coinAge[i] >= life) {
        this.coinLife[i] = 0;
        this.tmpScale.set(0, 0, 0);
        this.tmpMat.compose(this.tmpPos.set(0, -999, 0), this.tmpQuat, this.tmpScale);
        this.coinMesh.setMatrixAt(i, this.tmpMat);
        coinsDirty = true;
        continue;
      }

      this.coinVel[i3 + 1] -= 9.2 * safeDt;
      this.coinPos[i3] += this.coinVel[i3] * safeDt;
      this.coinPos[i3 + 1] += this.coinVel[i3 + 1] * safeDt;
      this.coinPos[i3 + 2] += this.coinVel[i3 + 2] * safeDt;

      // Emit delicate sparkling gold dust trail along each coin's arc
      this.coinTrailAccum[i] += safeDt;
      if (this.coinTrailAccum[i] >= 0.065) {
        this.coinTrailAccum[i] = 0;
        this.spawnGlowBurst(
          this.coinPos[i3],
          this.coinPos[i3 + 1],
          this.coinPos[i3 + 2],
          this.coinVel[i3] * 0.12,
          0.25,
          this.coinVel[i3 + 2] * 0.12,
          i % 2 === 0 ? 0xfef08a : 0xfbbf24,
          0.13 + (i % 3) * 0.03,
          0.75,
          0.28,
          0.5,
          2.2
        );
      }

      const remain = 1 - this.coinAge[i] / life;
      const scale = Math.min(1, remain * 2.8);
      this.tmpPos.set(this.coinPos[i3], this.coinPos[i3 + 1], this.coinPos[i3 + 2]);
      this.tmpEuler.set(
        this.coinTilt[i],
        this.coinAge[i] * this.coinSpin[i],
        this.coinTilt[i] * 0.5
      );
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.setScalar(scale);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.coinMesh.setMatrixAt(i, this.tmpMat);
      coinsDirty = true;
    }
    if (coinsDirty) {
      this.coinMesh.instanceMatrix.needsUpdate = true;
    }

    // 7. Update Interactive Soft Bokeh Glow Dust & Ember Pool
    let gbDirty = false;
    for (let i = 0; i < GLOW_BURST_POOL; i++) {
      const life = this.gbLife[i];
      if (life <= 0) continue;
      this.gbAge[i] += safeDt;
      const i3 = i * 3;
      if (this.gbAge[i] >= life) {
        this.gbLife[i] = 0;
        this.gbAlpha[i] = 0;
        this.gbPos[i3 + 1] = -999;
        gbDirty = true;
        continue;
      }

      const t = this.gbAge[i] / life;
      const dragFactor = Math.max(0, 1 - this.gbDrag[i] * safeDt);
      this.gbVel[i3] *= dragFactor;
      this.gbVel[i3 + 1] = this.gbVel[i3 + 1] * dragFactor - this.gbGravity[i] * safeDt;
      this.gbVel[i3 + 2] *= dragFactor;

      this.gbPos[i3] += this.gbVel[i3] * safeDt;
      this.gbPos[i3 + 1] += this.gbVel[i3 + 1] * safeDt;
      this.gbPos[i3 + 2] += this.gbVel[i3 + 2] * safeDt;

      const fadeOut = Math.pow(1 - t, 1.65);
      this.gbAlpha[i] = this.gbStartAlpha[i] * fadeOut;
      this.gbSize[i] = this.gbBaseSize[i] * (1 - 0.55 * t);
      gbDirty = true;
    }
    if (gbDirty) {
      const geo = this.glowBurstLayer.geometry;
      (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 8. Update Feathered Luminous Landing Ripple Rings
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      r.age += safeDt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      const s = THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut);
      r.mesh.scale.setScalar(s);
      const fadeIn = Math.min(1, t / 0.12);
      const fadeOut = Math.pow(1 - t, 1.75);
      r.mat.opacity = r.peakOpacity * fadeIn * fadeOut;
    }

    // 9. Update Ethereal Translucent Golden Ascending Starlight Curtains
    for (let i = 0; i < this.pillars.length; i++) {
      const p = this.pillars[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.3);
      const scaleXZ = THREE.MathUtils.lerp(0.68, 1.24, easeOut);
      const scaleY = THREE.MathUtils.lerp(0.18, 1.18, easeOut);
      p.mesh.scale.set(scaleXZ, scaleY, scaleXZ);
      p.mesh.rotation.y += p.spinSpeed * safeDt;
      p.mesh.position.y = p.baseY + t * 0.45;

      const fadeIn = Math.min(1, t / 0.16);
      const fadeOut = Math.pow(1 - t, 1.65);
      p.mat.opacity = 0.48 * fadeIn * fadeOut;
    }
  }

  public dispose(): void {
    this.dustLayer.geometry.dispose();
    this.dustLayer.material.dispose();

    this.sparkleLayer.geometry.dispose();
    this.sparkleLayer.material.dispose();

    this.crystalMesh.geometry.dispose();
    (this.crystalMesh.material as THREE.Material).dispose();

    this.mistLayer.geometry.dispose();
    this.mistLayer.material.dispose();

    this.sparkleBurstLayer.geometry.dispose();
    this.sparkleBurstLayer.material.dispose();

    this.glowBurstLayer.geometry.dispose();
    this.glowBurstLayer.material.dispose();

    this.coinMesh.geometry.dispose();
    (this.coinMesh.material as THREE.Material).dispose();

    const rippleGeos = new Set<THREE.BufferGeometry>();
    for (const r of this.ripples) {
      rippleGeos.add(r.mesh.geometry);
      r.mat.dispose();
    }
    for (const g of rippleGeos) g.dispose();

    const pillarGeos = new Set<THREE.BufferGeometry>();
    for (const p of this.pillars) {
      pillarGeos.add(p.mesh.geometry);
      p.mat.dispose();
    }
    for (const g of pillarGeos) g.dispose();

    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures.length = 0;
  }
}
