/**
 * Pantheon Party 3D — Cyber Pantheon Astral Sanctuary 3D Props Factory
 *
 * Smooth, rounded, tactile PBR architectural landmarks & tabletop miniatures:
 *  - ZERO raw sharp BoxGeometry for visible props (uses RoundedBoxGeometry, LatheGeometry,
 *    ExtrudeGeometry with smooth bevels, TubeGeometry, TorusGeometry).
 *  - STRICT Lit PBR Material Hygiene: marble, antique brass, pearl enamel, plush wrapping,
 *    and dice bodies have emissive: 0x000000 and catch real RoomEnvironment IBL specular
 *    highlights + PCFSoftShadowMap shadows.
 *  - Localized emissive is reserved strictly for genuine light sources (lantern amber glass,
 *    armillary star core, warp chalice energy pool, subtle billboard neon screen, star pips).
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeStaticWorldByPBR } from './mergeStatic';

const sharedStdMatCache = new Map<string, THREE.MeshStandardMaterial>();
let cachedWarmGlowTex: THREE.CanvasTexture | null = null;

function getSharedStandardMat(params: {
  color: number;
  roughness: number;
  metalness: number;
  emissive?: number;
  emissiveIntensity?: number;
}): THREE.MeshStandardMaterial {
  const key = `${params.color}:${params.roughness}:${params.metalness}:${params.emissive ?? 0}:${params.emissiveIntensity ?? 0}`;
  let mat = sharedStdMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: params.color,
      roughness: params.roughness,
      metalness: params.metalness,
      emissive: params.emissive ?? 0x000000,
      emissiveIntensity: params.emissiveIntensity ?? 0,
    });
    sharedStdMatCache.set(key, mat);
  }
  return mat;
}

export function getWarmLanternGlowTex(): THREE.CanvasTexture {
  if (cachedWarmGlowTex) return cachedWarmGlowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 184, 77, 0.45)');
  grad.addColorStop(0.75, 'rgba(255, 140, 40, 0.12)');
  grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  cachedWarmGlowTex = new THREE.CanvasTexture(c);
  cachedWarmGlowTex.colorSpace = THREE.SRGBColorSpace;
  return cachedWarmGlowTex;
}

export interface AnimatedArmillaryHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

export interface TempleLanternHandle {
  group: THREE.Group;
  staticGroup: THREE.Group;
  dynamicGroup: THREE.Group;
  glassMat: THREE.MeshStandardMaterial;
  pointLight?: THREE.PointLight;
  baseEmissiveIntensity: number;
  baseLightIntensity: number;
}

export interface TempleBillboardHandle {
  group: THREE.Group;
  staticGroup: THREE.Group;
  dynamicGroup: THREE.Group;
  texture: THREE.CanvasTexture;
  starFinial: THREE.Mesh;
}

export interface WarpChaliceHandle {
  group: THREE.Group;
  staticGroup: THREE.Group;
  dynamicGroup: THREE.Group;
  lightCone: THREE.Mesh;
  energyPoolMat: THREE.MeshStandardMaterial;
  swirlRing: THREE.Mesh;
}

// ---------------------------------------------------------------------------
// Shared Smooth Geometry Helpers
// ---------------------------------------------------------------------------

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function createBeveledStarGeometry(
  outerR: number,
  innerR: number,
  depth: number,
  points = 5,
  bevel = 0.03
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

function makeAntiqueBrassMaterial(roughness = 0.21): THREE.MeshStandardMaterial {
  return getSharedStandardMat({
    color: 0xe9be59,
    roughness,
    metalness: 0.85,
  });
}

function makeTempleMarbleMaterial(
  palette: 'ivory' | 'midnight' = 'ivory'
): THREE.MeshStandardMaterial {
  if (palette === 'midnight') {
    return getSharedStandardMat({
      color: 0x322663,
      roughness: 0.24,
      metalness: 0.14,
    });
  }
  return getSharedStandardMat({
    color: 0xeae5f7,
    roughness: 0.22,
    metalness: 0.08,
  });
}

// ---------------------------------------------------------------------------
// 1. Turned Fluted Temple Columns (LatheGeometry + Flutes + Ionic Capital)
// ---------------------------------------------------------------------------

export interface TempleColumnOptions {
  height?: number;
  radius?: number;
  palette?: 'ivory' | 'midnight';
}

export function createTempleColumn(
  options: TempleColumnOptions = {}
): THREE.Group {
  const height = options.height ?? 4.6;
  const radius = options.radius ?? 0.46;
  const palette = options.palette ?? 'ivory';

  const group = new THREE.Group();
  const marbleMat = makeTempleMarbleMaterial(palette);
  const plinthMat = makeTempleMarbleMaterial('midnight');
  const brassMat = makeAntiqueBrassMaterial(0.2);

  // Stepped rounded plinth at base (RoundedBoxGeometry, NO raw BoxGeometry)
  const plinthLowerH = height * 0.085;
  const plinthLower = new THREE.Mesh(
    new RoundedBoxGeometry(radius * 3.1, plinthLowerH, radius * 3.1, 2, radius * 0.14),
    plinthMat
  );
  plinthLower.position.y = plinthLowerH * 0.5;
  group.add(plinthLower);

  const plinthUpperH = height * 0.06;
  const plinthUpper = new THREE.Mesh(
    new RoundedBoxGeometry(radius * 2.55, plinthUpperH, radius * 2.55, 2, radius * 0.12),
    marbleMat
  );
  plinthUpper.position.y = plinthLowerH + plinthUpperH * 0.5 - 0.01;
  group.add(plinthUpper);

  // Turned LatheGeometry classical shaft with torus moldings, gentle entasis & flared capital
  const shaftStartY = plinthLowerH + plinthUpperH - 0.02;
  const shaftH = height - shaftStartY - height * 0.08;
  const lathePts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 1.24, 0),
    new THREE.Vector2(radius * 1.26, shaftH * 0.03),
    new THREE.Vector2(radius * 1.12, shaftH * 0.065),
    new THREE.Vector2(radius * 1.18, shaftH * 0.095),
    new THREE.Vector2(radius * 1.0, shaftH * 0.13),
    // Subtle classical entasis curve along the column body
    new THREE.Vector2(radius * 0.99, shaftH * 0.32),
    new THREE.Vector2(radius * 0.94, shaftH * 0.58),
    new THREE.Vector2(radius * 0.87, shaftH * 0.82),
    new THREE.Vector2(radius * 0.84, shaftH * 0.89),
    // Capital echinus flare
    new THREE.Vector2(radius * 0.96, shaftH * 0.925),
    new THREE.Vector2(radius * 1.18, shaftH * 0.97),
    new THREE.Vector2(radius * 1.22, shaftH),
  ];

  const shaftMesh = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 20), marbleMat);
  shaftMesh.position.y = shaftStartY;
  group.add(shaftMesh);

  // Subtle vertical fluted reeds around shaft for tactile light-catching ridges
  const fluteCount = 10;
  const fluteLen = shaftH * 0.72;
  const fluteGeo = new THREE.CapsuleGeometry(radius * 0.095, fluteLen, 3, 6);
  const fluteCenterY = shaftStartY + shaftH * 0.5;
  for (let i = 0; i < fluteCount; i++) {
    const a = (i / fluteCount) * Math.PI * 2;
    const flute = new THREE.Mesh(fluteGeo, marbleMat);
    flute.position.set(
      Math.cos(a) * radius * 0.9,
      fluteCenterY,
      Math.sin(a) * radius * 0.9
    );
    group.add(flute);
  }

  // Gilded antique-brass collar rings (base + neck + capital trim)
  const collarSpecs: Array<{ yFrac: number; rMul: number; tube: number }> = [
    { yFrac: 0.115, rMul: 1.04, tube: radius * 0.11 },
    { yFrac: 0.885, rMul: 0.91, tube: radius * 0.1 },
    { yFrac: 0.955, rMul: 1.12, tube: radius * 0.09 },
  ];
  for (const c of collarSpecs) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius * c.rMul, c.tube, 7, 18),
      brassMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = shaftStartY + shaftH * c.yFrac;
    group.add(collar);
  }

  // Ionic-style rounded abacus slab + twin coiled gilded volute scrolls
  const abacusH = height * 0.075;
  const abacusY = shaftStartY + shaftH + abacusH * 0.45;
  const abacus = new THREE.Mesh(
    new RoundedBoxGeometry(radius * 2.7, abacusH, radius * 2.7, 2, radius * 0.13),
    marbleMat
  );
  abacus.position.y = abacusY;
  group.add(abacus);

  const voluteGeo = new THREE.TorusGeometry(radius * 0.32, radius * 0.11, 6, 12);
  const voluteY = abacusY - abacusH * 0.48;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const volute = new THREE.Mesh(voluteGeo, brassMat);
      volute.position.set(sx * radius * 1.18, voluteY, sz * radius * 0.85);
      volute.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(volute);
    }
  }

  // Brass crown trim ring resting on abacus
  const crownCap = new THREE.Mesh(
    new RoundedBoxGeometry(
      radius * 2.1,
      abacusH * 0.45,
      radius * 2.1,
      2,
      radius * 0.08
    ),
    brassMat
  );
  crownCap.position.y = abacusY + abacusH * 0.62;
  group.add(crownCap);

  enableShadows(group, true, true);
  return group;
}

// ---------------------------------------------------------------------------
// 2. Grand Rotating Celestial Armillary Sphere (Central Sky-Plaza Monument)
// ---------------------------------------------------------------------------

export interface ArmillaryOptions {
  scale?: number;
}

export function createArmillaryMonument(
  options: ArmillaryOptions = {}
): AnimatedArmillaryHandle {
  const scale = options.scale ?? 1.0;
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const brassMat = makeAntiqueBrassMaterial(0.17);
  const roseGoldMat = getSharedStandardMat({
    color: 0xf4b678,
    roughness: 0.2,
    metalness: 0.86,
  });
  const pearlStudMat = getSharedStandardMat({
    color: 0xf8f5ff,
    roughness: 0.16,
    metalness: 0.18,
  });

  // 3 Nested beveled antique-brass TorusGeometry rings (merged per rotating ring -> 6 draw calls total!)
  const outerRaw = new THREE.Group();
  const outerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(1.24, 0.058, 12, 40),
    brassMat
  );
  outerRaw.add(outerTorus);

  const outerLip = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.022, 8, 36),
    roseGoldMat
  );
  outerRaw.add(outerLip);

  const studGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const outerStudCount = 16;
  for (let i = 0; i < outerStudCount; i++) {
    const a = (i / outerStudCount) * Math.PI * 2;
    const stud = new THREE.Mesh(studGeo, i % 4 === 0 ? pearlStudMat : brassMat);
    stud.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0);
    outerRaw.add(stud);
  }
  const miniStarGeo = createBeveledStarGeometry(0.14, 0.06, 0.04, 4, 0.015);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const finial = new THREE.Mesh(miniStarGeo, brassMat);
    finial.position.set(Math.cos(a) * 1.38, Math.sin(a) * 1.38, 0);
    finial.rotation.z = a;
    outerRaw.add(finial);
  }
  const outerRingGroup = mergeStaticWorldByPBR(outerRaw);
  group.add(outerRingGroup);

  // Middle ecliptic ring
  const midRaw = new THREE.Group();
  const midTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.96, 0.046, 10, 36),
    roseGoldMat
  );
  midRaw.add(midTorus);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const stud = new THREE.Mesh(studGeo, pearlStudMat);
    stud.scale.setScalar(0.8);
    stud.position.set(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0);
    midRaw.add(stud);
  }
  const midRingGroup = mergeStaticWorldByPBR(midRaw);
  midRingGroup.rotation.set(Math.PI / 3, 0.4, 0);
  group.add(midRingGroup);

  // Inner celestial ring
  const innerRaw = new THREE.Group();
  const innerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.036, 10, 32),
    brassMat
  );
  innerRaw.add(innerTorus);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stud = new THREE.Mesh(studGeo, brassMat);
    stud.scale.setScalar(0.72);
    stud.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0);
    innerRaw.add(stud);
  }
  const innerRingGroup = mergeStaticWorldByPBR(innerRaw);
  innerRingGroup.rotation.set(-Math.PI / 4, Math.PI / 5, 0.3);
  group.add(innerRingGroup);

  // Glowing golden-sapphire star core (genuine light source — localized emissive!)
  const coreGroup = new THREE.Group();
  const starCoreMat = getSharedStandardMat({
    color: 0xfff3b0,
    emissive: 0xffc857,
    emissiveIntensity: 1.55,
    roughness: 0.15,
    metalness: 0.25,
  });
  const starCore = new THREE.Mesh(
    createBeveledStarGeometry(0.32, 0.14, 0.16, 4, 0.04),
    starCoreMat
  );
  coreGroup.add(starCore);

  const starCoreCross = new THREE.Mesh(
    createBeveledStarGeometry(0.32, 0.14, 0.16, 4, 0.04),
    starCoreMat
  );
  starCoreCross.rotation.y = Math.PI / 2;
  coreGroup.add(starCoreCross);

  // Translucent sapphire halo shell encapsulating the star core
  const sapphireShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.38, 1),
    new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.42,
    })
  );
  sapphireShell.castShadow = false;
  coreGroup.add(sapphireShell);
  group.add(coreGroup);

  enableShadows(outerRingGroup, false, false);
  enableShadows(midRingGroup, false, false);
  enableShadows(innerRingGroup, false, false);
  starCore.castShadow = false;
  starCoreCross.castShadow = false;

  const baseY = 0;

  return {
    group,
    update: (dt: number, elapsed: number) => {
      outerRingGroup.rotation.y += 0.34 * dt;
      outerRingGroup.rotation.x = Math.sin(elapsed * 0.45) * 0.18;

      midRingGroup.rotation.x += 0.52 * dt;
      midRingGroup.rotation.z -= 0.28 * dt;

      innerRingGroup.rotation.y -= 0.78 * dt;
      innerRingGroup.rotation.x += 0.44 * dt;

      coreGroup.rotation.y += 1.15 * dt;
      coreGroup.position.y = baseY + Math.sin(elapsed * 2.1) * 0.08;
      starCoreMat.emissiveIntensity = 1.42 + Math.sin(elapsed * 3.0) * 0.22;
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Warm Glowing Astral Stone Lanterns (LatheGeometry + Warm Amber PointLight)
// ---------------------------------------------------------------------------

export interface TempleLanternOptions {
  scale?: number;
  withPointLight?: boolean;
  lightIntensity?: number;
  lightDistance?: number;
}

export function createTempleLantern(
  options: TempleLanternOptions = {}
): TempleLanternHandle {
  const scale = options.scale ?? 1.0;
  const withPointLight = options.withPointLight ?? false;
  const lightIntensity = options.lightIntensity ?? 4.6;

  const group = new THREE.Group();
  const staticGroup = new THREE.Group();
  staticGroup.scale.setScalar(scale);
  const dynamicGroup = new THREE.Group();
  dynamicGroup.scale.setScalar(scale);

  const stoneMat = makeTempleMarbleMaterial('midnight');
  const capMat = getSharedStandardMat({
    color: 0x2a1f58,
    roughness: 0.24,
    metalness: 0.18,
  });
  const brassMat = makeAntiqueBrassMaterial(0.2);

  // Sculpted LatheGeometry midnight-marble pedestal & stem
  const pedestalPts: THREE.Vector2[] = [
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.46, 0.24),
    new THREE.Vector2(0.48, 0.32),
    new THREE.Vector2(0.24, 0.46),
    new THREE.Vector2(0.2, 0.92),
    new THREE.Vector2(0.26, 1.18),
    new THREE.Vector2(0.44, 1.32),
    new THREE.Vector2(0.46, 1.42),
    new THREE.Vector2(0.34, 1.46),
  ];
  const pedestal = new THREE.Mesh(
    new THREE.LatheGeometry(pedestalPts, 18),
    stoneMat
  );
  staticGroup.add(pedestal);

  // Brass collar accent rings on pedestal
  const lowerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.04, 6, 18),
    brassMat
  );
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = 0.28;
  staticGroup.add(lowerRing);

  const trayRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.042, 6, 18),
    brassMat
  );
  trayRing.rotation.x = Math.PI / 2;
  trayRing.position.y = 1.38;
  staticGroup.add(trayRing);

  // Shared warm glowing frosted-amber glass chamber (merges across all 6 lanterns into 1 draw call!)
  const baseEmissiveIntensity = 1.42;
  const glassMat = getSharedStandardMat({
    color: 0xffe6a7,
    emissive: 0xffb84d,
    emissiveIntensity: baseEmissiveIntensity,
    roughness: 0.24,
    metalness: 0.04,
  });
  const glassPts: THREE.Vector2[] = [
    new THREE.Vector2(0.28, 1.44),
    new THREE.Vector2(0.36, 1.62),
    new THREE.Vector2(0.37, 1.92),
    new THREE.Vector2(0.32, 2.12),
    new THREE.Vector2(0.26, 2.18),
  ];
  const glassChamber = new THREE.Mesh(
    new THREE.LatheGeometry(glassPts, 16),
    glassMat
  );
  staticGroup.add(glassChamber);

  // 4 delicate curved brass mullions framing the lantern chamber (TubeGeometry)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(c * 0.34, 1.42, s * 0.34),
      new THREE.Vector3(c * 0.41, 1.78, s * 0.41),
      new THREE.Vector3(c * 0.35, 2.16, s * 0.35),
    ]);
    const mullion = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 6, 0.028, 5, false),
      brassMat
    );
    staticGroup.add(mullion);
  }

  // Curved pagoda/temple dome cap (LatheGeometry flared eaves)
  const capPts: THREE.Vector2[] = [
    new THREE.Vector2(0.28, 2.14),
    new THREE.Vector2(0.66, 2.16),
    new THREE.Vector2(0.7, 2.22),
    new THREE.Vector2(0.56, 2.34),
    new THREE.Vector2(0.38, 2.52),
    new THREE.Vector2(0.22, 2.66),
    new THREE.Vector2(0.11, 2.74),
    new THREE.Vector2(0.0, 2.76),
  ];
  const domeCap = new THREE.Mesh(new THREE.LatheGeometry(capPts, 18), capMat);
  staticGroup.add(domeCap);

  // Gilded brass eave rim + lotus finial spire
  const eaveRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.036, 6, 18),
    brassMat
  );
  eaveRim.rotation.x = Math.PI / 2;
  eaveRim.position.y = 2.19;
  staticGroup.add(eaveRim);

  const finialPts: THREE.Vector2[] = [
    new THREE.Vector2(0.12, 2.72),
    new THREE.Vector2(0.06, 2.82),
    new THREE.Vector2(0.11, 2.94),
    new THREE.Vector2(0.04, 3.08),
    new THREE.Vector2(0.0, 3.18),
  ];
  const finial = new THREE.Mesh(new THREE.LatheGeometry(finialPts, 12), brassMat);
  staticGroup.add(finial);

  enableShadows(staticGroup, true, true);
  glassChamber.castShadow = false;

  // Warm additive glow halo sprite (zero fragment-shader PointLight cost!)
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getWarmLanternGlowTex(),
      color: 0xffc875,
      transparent: true,
      opacity: withPointLight ? 0.72 : 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glowSprite.position.set(0, 1.82, 0);
  glowSprite.scale.setScalar(withPointLight ? 2.4 : 1.75);
  dynamicGroup.add(glowSprite);

  group.add(staticGroup, dynamicGroup);

  return {
    group,
    staticGroup,
    dynamicGroup,
    glassMat,
    pointLight: undefined,
    baseEmissiveIntensity,
    baseLightIntensity: lightIntensity,
  };
}

// ---------------------------------------------------------------------------
// 4. Cute Rounded Party Gift Boxes (RoundedBoxGeometry + Sculpted 3D Bow)
// ---------------------------------------------------------------------------

export type GiftBoxPalette = 'violet' | 'rose' | 'cyan';

export interface RoundedGiftBoxOptions {
  palette?: GiftBoxPalette;
  size?: number;
}

const GIFT_PALETTES: Record<
  GiftBoxPalette,
  { box: number; lid: number; ribbon: number; ribbonMetalness: number }
> = {
  violet: {
    box: 0x5d3fd3,
    lid: 0x7352ee,
    ribbon: 0xf4c553,
    ribbonMetalness: 0.72,
  },
  rose: {
    box: 0xf05d9b,
    lid: 0xff84b7,
    ribbon: 0xfff3e0,
    ribbonMetalness: 0.14,
  },
  cyan: {
    box: 0x22b5ce,
    lid: 0x45d1e8,
    ribbon: 0xf2bc48,
    ribbonMetalness: 0.75,
  },
};

export function createRoundedGiftBox(
  options: RoundedGiftBoxOptions = {}
): THREE.Group {
  const palette = options.palette ?? 'violet';
  const s = options.size ?? 1.0;
  const colors = GIFT_PALETTES[palette];

  const group = new THREE.Group();

  const boxMat = getSharedStandardMat({
    color: colors.box,
    roughness: 0.26,
    metalness: 0.08,
  });
  const lidMat = getSharedStandardMat({
    color: colors.lid,
    roughness: 0.24,
    metalness: 0.1,
  });
  const ribbonMat = getSharedStandardMat({
    color: colors.ribbon,
    roughness: 0.2,
    metalness: colors.ribbonMetalness,
  });

  // Plush rounded base box
  const boxW = 1.12 * s;
  const boxH = 0.94 * s;
  const box = new THREE.Mesh(
    new RoundedBoxGeometry(boxW, boxH, boxW, 2, 0.16 * s),
    boxMat
  );
  box.position.y = boxH * 0.5;
  group.add(box);

  // Slightly oversized plush rounded lid
  const lidW = 1.24 * s;
  const lidH = 0.28 * s;
  const lidY = boxH + lidH * 0.32;
  const lid = new THREE.Mesh(
    new RoundedBoxGeometry(lidW, lidH, lidW, 2, 0.11 * s),
    lidMat
  );
  lid.position.y = lidY;
  group.add(lid);

  // Sculpted rounded cross-ribbon bands hugging box & lid
  const bandW = 0.24 * s;
  const bandLowerH = boxH + 0.02 * s;
  const bandLowerA = new THREE.Mesh(
    new RoundedBoxGeometry(bandW, bandLowerH, boxW + 0.05 * s, 1, 0.04 * s),
    ribbonMat
  );
  bandLowerA.position.y = boxH * 0.5;
  group.add(bandLowerA);

  const bandLowerB = new THREE.Mesh(
    new RoundedBoxGeometry(boxW + 0.05 * s, bandLowerH, bandW, 1, 0.04 * s),
    ribbonMat
  );
  bandLowerB.position.y = boxH * 0.5;
  group.add(bandLowerB);

  const bandLidA = new THREE.Mesh(
    new RoundedBoxGeometry(bandW * 1.04, lidH + 0.04 * s, lidW + 0.05 * s, 1, 0.045 * s),
    ribbonMat
  );
  bandLidA.position.y = lidY;
  group.add(bandLidA);

  const bandLidB = new THREE.Mesh(
    new RoundedBoxGeometry(lidW + 0.05 * s, lidH + 0.04 * s, bandW * 1.04, 1, 0.045 * s),
    ribbonMat
  );
  bandLidB.position.y = lidY;
  group.add(bandLidB);

  // Lush multi-loop 3D bow + central knot sphere + draped curved ribbon tails
  const bowTopY = lidY + lidH * 0.5 + 0.14 * s;
  const loopGeo = new THREE.TorusGeometry(0.22 * s, 0.078 * s, 7, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.position.set(Math.cos(a) * 0.2 * s, bowTopY + 0.05 * s, Math.sin(a) * 0.2 * s);
    loop.rotation.set(Math.sin(a) * 0.45, -a + Math.PI / 2, Math.cos(a) * 0.45);
    loop.scale.set(1.12, 0.86, 1.0);
    group.add(loop);
  }

  const knot = new THREE.Mesh(
    new THREE.SphereGeometry(0.13 * s, 10, 8),
    ribbonMat
  );
  knot.position.y = bowTopY;
  knot.scale.set(1.05, 0.85, 1.05);
  group.add(knot);

  // 2 gently curled ribbon tails via TubeGeometry
  for (const sign of [-1, 1]) {
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, bowTopY - 0.02 * s, 0),
      new THREE.Vector3(sign * 0.24 * s, bowTopY - 0.04 * s, 0.18 * s),
      new THREE.Vector3(sign * 0.44 * s, bowTopY - 0.13 * s, 0.28 * s),
    ]);
    const tail = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 6, 0.042 * s, 5, false),
      ribbonMat
    );
    group.add(tail);
  }

  enableShadows(group, true, true);
  return group;
}

// ---------------------------------------------------------------------------
// 5. Cute Rounded Cyber-Temple Neon Billboards (Lathe Posts + Rounded Sign)
// ---------------------------------------------------------------------------

export interface TempleBillboardOptions {
  title: string;
  subtitle: string;
  accentHex?: string;
  secondaryHex?: string;
  scale?: number;
}

function createBillboardCanvasTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  secondaryHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for billboard texture.');
  }

  // Deep starry indigo sign backing
  const bg = ctx.createLinearGradient(0, 0, 512, 256);
  bg.addColorStop(0, '#160d36');
  bg.addColorStop(0.5, '#241454');
  bg.addColorStop(1, '#120a2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle radial astral glow behind text
  const glow = ctx.createRadialGradient(256, 122, 20, 256, 122, 230);
  glow.addColorStop(0, `${accentHex}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp glowing double rounded inner border
  const rr = 26;
  const drawBorder = (pad: number, color: string, lw: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(pad, pad, 512 - pad * 2, 256 - pad * 2, rr);
    ctx.stroke();
  };
  drawBorder(16, accentHex, 6);
  drawBorder(28, `${secondaryHex}aa`, 2.5);

  // Cute 4-point corner sparkles
  const drawMiniSpark = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.34;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawMiniSpark(52, 52, 13, secondaryHex);
  drawMiniSpark(460, 52, 13, secondaryHex);
  drawMiniSpark(52, 204, 11, accentHex);
  drawMiniSpark(460, 204, 11, accentHex);

  // Main neon headline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 256, 108);

  // Subtitle pill
  ctx.shadowBlur = 8;
  ctx.shadowColor = secondaryHex;
  ctx.font = '800 24px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = secondaryHex;
  ctx.fillText(subtitle, 256, 174);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createTempleBillboard(
  options: TempleBillboardOptions
): TempleBillboardHandle {
  const accentHex = options.accentHex ?? '#f472b6';
  const secondaryHex = options.secondaryHex ?? '#fde047';
  const scale = options.scale ?? 1.0;

  const group = new THREE.Group();
  const staticGroup = new THREE.Group();
  staticGroup.scale.setScalar(scale);
  const dynamicGroup = new THREE.Group();
  dynamicGroup.scale.setScalar(scale);

  const brassMat = makeAntiqueBrassMaterial(0.2);
  const frameMat = getSharedStandardMat({
    color: 0x261a52,
    roughness: 0.26,
    metalness: 0.18,
  });

  // Twin LatheGeometry antique-brass stanchion posts
  const postPts: THREE.Vector2[] = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.16, 0.18),
    new THREE.Vector2(0.09, 0.24),
    new THREE.Vector2(0.08, 1.38),
    new THREE.Vector2(0.12, 1.46),
    new THREE.Vector2(0.08, 1.54),
  ];
  const postGeo = new THREE.LatheGeometry(postPts, 14);
  const finialGeo = new THREE.SphereGeometry(0.11, 10, 8);

  for (const sx of [-1.15, 1.15]) {
    const post = new THREE.Mesh(postGeo, brassMat);
    post.position.set(sx, 0, 0);
    staticGroup.add(post);

    const topBall = new THREE.Mesh(finialGeo, brassMat);
    topBall.position.set(sx, 2.74, 0);
    staticGroup.add(topBall);
  }

  // Tilted rounded sign board static bezel + body
  const staticPivot = new THREE.Group();
  staticPivot.position.set(0, 1.96, 0);
  staticPivot.rotation.x = -0.14;
  staticGroup.add(staticPivot);

  const outerBezel = new THREE.Mesh(
    new RoundedBoxGeometry(3.24, 1.66, 0.26, 2, 0.12),
    brassMat
  );
  staticPivot.add(outerBezel);

  const innerBody = new THREE.Mesh(
    new RoundedBoxGeometry(3.04, 1.48, 0.3, 2, 0.1),
    frameMat
  );
  staticPivot.add(innerBody);

  // Tilted dynamic screen + spinning star emblem
  const dynPivot = new THREE.Group();
  dynPivot.position.set(0, 1.96, 0);
  dynPivot.rotation.x = -0.14;
  dynamicGroup.add(dynPivot);

  const texture = createBillboardCanvasTexture(
    options.title,
    options.subtitle,
    accentHex,
    secondaryHex
  );
  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.56,
    roughness: 0.16,
    metalness: 0.08,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 1.32), screenMat);
  screenMesh.position.z = 0.156;
  dynPivot.add(screenMesh);

  const starFinialMat = getSharedStandardMat({
    color: 0xffe066,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.65,
  });
  const starFinial = new THREE.Mesh(
    createBeveledStarGeometry(0.32, 0.15, 0.09, 5, 0.03),
    starFinialMat
  );
  starFinial.position.set(1.48, 0.78, 0.12);
  starFinial.rotation.z = -0.22;
  dynPivot.add(starFinial);

  enableShadows(staticGroup, true, true);
  screenMesh.castShadow = false;
  starFinial.castShadow = false;
  group.add(staticGroup, dynamicGroup);

  return { group, staticGroup, dynamicGroup, texture, starFinial };
}

// ---------------------------------------------------------------------------
// 6. Rounded Polka-Star Temple Dice (RoundedBoxGeometry + Inlaid 3D Star Pips)
// ---------------------------------------------------------------------------

export interface RoundedStarDieOptions {
  variant?: 'lavender' | 'obsidian';
  size?: number;
}

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-0.25, 0.25],
    [0.25, -0.25],
  ],
  3: [
    [-0.26, 0.26],
    [0, 0],
    [0.26, -0.26],
  ],
  4: [
    [-0.25, 0.25],
    [0.25, 0.25],
    [-0.25, -0.25],
    [0.25, -0.25],
  ],
  5: [
    [-0.26, 0.26],
    [0.26, 0.26],
    [0, 0],
    [-0.26, -0.26],
    [0.26, -0.26],
  ],
  6: [
    [-0.25, 0.27],
    [0.25, 0.27],
    [-0.25, 0],
    [0.25, 0],
    [-0.25, -0.27],
    [0.25, -0.27],
  ],
};

export function createRoundedStarDie(
  options: RoundedStarDieOptions = {}
): THREE.Group {
  const variant = options.variant ?? 'lavender';
  const size = options.size ?? 1.15;
  const group = new THREE.Group();

  // Pure lit glossy marble body (emissive: 0x000000!)
  const bodyMat =
    variant === 'obsidian'
      ? getSharedStandardMat({
          color: 0x201742,
          roughness: 0.16,
          metalness: 0.2,
        })
      : getSharedStandardMat({
          color: 0xa485f6,
          roughness: 0.18,
          metalness: 0.12,
        });

  const socketMat = makeAntiqueBrassMaterial(0.24);
  const starPipMat = getSharedStandardMat({
    color: 0xffe484,
    emissive: 0xffb703,
    emissiveIntensity: 0.88,
    roughness: 0.18,
    metalness: 0.55,
  });

  const dieBody = new THREE.Mesh(
    new RoundedBoxGeometry(size, size, size, 2, 0.18 * size),
    bodyMat
  );
  group.add(dieBody);

  // Shared recessed brass socket + glowing gold 5-point star pip geometry
  const pipOuterR = size * 0.105;
  const starPipGeo = createBeveledStarGeometry(
    pipOuterR,
    pipOuterR * 0.46,
    size * 0.025,
    5,
    size * 0.012
  );
  const socketGeo = new THREE.TorusGeometry(pipOuterR * 1.05, size * 0.018, 5, 12);

  const half = size * 0.502;
  const faces: Array<{
    pips: number;
    pos: [number, number, number];
    rot: [number, number, number];
  }> = [
    { pips: 1, pos: [0, half, 0], rot: [-Math.PI / 2, 0, 0] },
    { pips: 6, pos: [0, -half, 0], rot: [Math.PI / 2, 0, 0] },
    { pips: 2, pos: [0, 0, half], rot: [0, 0, 0] },
    { pips: 5, pos: [0, 0, -half], rot: [0, Math.PI, 0] },
    { pips: 3, pos: [half, 0, 0], rot: [0, Math.PI / 2, 0] },
    { pips: 4, pos: [-half, 0, 0], rot: [0, -Math.PI / 2, 0] },
  ];

  for (const f of faces) {
    const faceGroup = new THREE.Group();
    faceGroup.position.set(f.pos[0], f.pos[1], f.pos[2]);
    faceGroup.rotation.set(f.rot[0], f.rot[1], f.rot[2]);

    const coords = PIP_LAYOUTS[f.pips];
    const scalePip = f.pips === 1 ? 1.55 : f.pips <= 3 ? 1.08 : 0.92;
    for (const [u, v] of coords) {
      const socket = new THREE.Mesh(socketGeo, socketMat);
      socket.position.set(u * size, v * size, 0.002);
      socket.scale.setScalar(scalePip);
      faceGroup.add(socket);

      const star = new THREE.Mesh(starPipGeo, starPipMat);
      star.position.set(u * size, v * size, 0.014 * size);
      star.scale.setScalar(scalePip);
      faceGroup.add(star);
    }
    group.add(faceGroup);
  }

  enableShadows(group, true, true);
  return group;
}

// ---------------------------------------------------------------------------
// 7. Beveled Warp Portal Chalices (LatheGeometry Basin + Cyan Energy Pool)
// ---------------------------------------------------------------------------

export interface WarpChaliceOptions {
  lightBeamTexture: THREE.Texture;
  scale?: number;
}

export function createWarpChalice(
  options: WarpChaliceOptions
): WarpChaliceHandle {
  const scale = options.scale ?? 1.0;
  const group = new THREE.Group();
  const staticGroup = new THREE.Group();
  staticGroup.scale.setScalar(scale);
  const dynamicGroup = new THREE.Group();
  dynamicGroup.scale.setScalar(scale);

  const basinMarbleMat = getSharedStandardMat({
    color: 0x3b2d73,
    roughness: 0.22,
    metalness: 0.16,
  });
  const brassMat = makeAntiqueBrassMaterial(0.19);

  // Smooth LatheGeometry sculpted marble chalice basin
  const chalicePts: THREE.Vector2[] = [
    new THREE.Vector2(0.76, 0.0),
    new THREE.Vector2(0.78, 0.12),
    new THREE.Vector2(0.64, 0.22),
    new THREE.Vector2(0.42, 0.38),
    new THREE.Vector2(0.38, 0.52),
    new THREE.Vector2(0.56, 0.72),
    new THREE.Vector2(0.86, 0.88),
    new THREE.Vector2(0.92, 0.96),
    new THREE.Vector2(0.84, 1.04),
    new THREE.Vector2(0.68, 0.98),
    new THREE.Vector2(0.58, 0.84),
  ];
  const chaliceMesh = new THREE.Mesh(
    new THREE.LatheGeometry(chalicePts, 20),
    basinMarbleMat
  );
  staticGroup.add(chaliceMesh);

  // Chamfered antique-brass upper lip & waist collar rings
  const lipRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.055, 7, 20),
    brassMat
  );
  lipRing.rotation.x = Math.PI / 2;
  lipRing.position.y = 0.98;
  staticGroup.add(lipRing);

  const waistRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.042, 6, 18),
    brassMat
  );
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.y = 0.45;
  staticGroup.add(waistRing);

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.045, 6, 20),
    brassMat
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.09;
  staticGroup.add(baseRing);

  // Shared glowing cyan energy pool (merges all 4 chalices' pools into 1 draw call!)
  const energyPoolMat = getSharedStandardMat({
    color: 0xbae6fd,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.48,
    roughness: 0.12,
    metalness: 0.05,
  });
  const energyPool = new THREE.Mesh(
    new THREE.CircleGeometry(0.66, 20),
    energyPoolMat
  );
  energyPool.rotation.x = -Math.PI / 2;
  energyPool.position.y = 0.91;
  staticGroup.add(energyPool);

  // Softly spinning glowing inner swirl ring
  const swirlRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.48, 20),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  swirlRing.rotation.x = -Math.PI / 2;
  swirlRing.position.y = 0.94;
  dynamicGroup.add(swirlRing);

  // Soft volumetric upward cyan light cone
  const lightCone = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 0.56, 3.6, 20, 1, true),
    new THREE.MeshBasicMaterial({
      map: options.lightBeamTexture,
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  lightCone.position.y = 2.7;
  dynamicGroup.add(lightCone);

  enableShadows(staticGroup, true, true);
  energyPool.castShadow = false;
  swirlRing.castShadow = false;
  lightCone.castShadow = false;
  lightCone.receiveShadow = false;

  group.add(staticGroup, dynamicGroup);

  return { group, staticGroup, dynamicGroup, lightCone, energyPoolMat, swirlRing };
}
