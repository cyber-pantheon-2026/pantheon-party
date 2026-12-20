import * as THREE from 'three';
import type { CharacterId } from '../../shared/types';

export type RigKind = CharacterId | 'boss_jensen' | 'slime_bug' | 'rogue_drone';

export type RigAnimState =
  | 'idle'
  | 'hop'
  | 'attack'
  | 'skill'
  | 'hurt'
  | 'ko'
  | 'victory';

export interface ChibiRigAssets {
  gradientMap: THREE.DataTexture;
  dispose: () => void;
}

export function createChibiToonGradientMap(): ChibiRigAssets {
  // Crisp 3-band anime cel-shading ramp: shadow -> midtone -> bright highlight
  const data = new Uint8Array([
    108, 108, 118, 255,
    198, 198, 206, 255,
    255, 255, 255, 255,
  ]);
  const gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return {
    gradientMap,
    dispose: () => gradientMap.dispose(),
  };
}

interface FaceSpec {
  skinColor: string;
  rightEyeColor: string; // Character's own RIGHT eye (viewer's left)
  leftEyeColor: string;  // Character's own LEFT eye (viewer's right)
  browColor: string;
  blushColor: string;
  mouthStyle: 'smile' | 'confident' | 'smirk' | 'serene';
  sunglasses?: boolean;
  starEye?: boolean;
}

const FACE_SPECS: Record<CharacterId | 'boss_jensen', FaceSpec> = {
  gemini: {
    skinColor: '#fff0e6',
    rightEyeColor: '#FB7299', // Rose-pink right eye
    leftEyeColor: '#FBBF24',  // Amber-gold left eye
    browColor: '#7c62b8',
    blushColor: 'rgba(251, 114, 153, 0.34)',
    mouthStyle: 'smile',      // Natural anime smile — STRICTLY NO ':3' cat mouth!
    starEye: true,
  },
  chatgpt: {
    skinColor: '#fff2ec',
    rightEyeColor: '#a78bfa',
    leftEyeColor: '#a78bfa',
    browColor: '#94a3b8',
    blushColor: 'rgba(244, 114, 182, 0.28)',
    mouthStyle: 'confident',
    starEye: true,
  },
  claude: {
    skinColor: '#fff1e6',
    rightEyeColor: '#f59e0b',
    leftEyeColor: '#f59e0b',
    browColor: '#b45309',
    blushColor: 'rgba(251, 146, 60, 0.28)',
    mouthStyle: 'serene',
  },
  grok: {
    skinColor: '#fff1eb',
    rightEyeColor: '#2563eb',
    leftEyeColor: '#2563eb',
    browColor: '#ca8a04',
    blushColor: 'rgba(244, 63, 94, 0.25)',
    mouthStyle: 'smirk',
  },
  deepseek: {
    skinColor: '#fff2ed',
    rightEyeColor: '#06b6d4',
    leftEyeColor: '#06b6d4',
    browColor: '#0284c7',
    blushColor: 'rgba(56, 189, 248, 0.25)',
    mouthStyle: 'serene',
  },
  boss_jensen: {
    skinColor: '#f6d5be',
    rightEyeColor: '#111827',
    leftEyeColor: '#111827',
    browColor: '#cbd5e1',
    blushColor: 'rgba(0, 0, 0, 0)',
    mouthStyle: 'confident',
    sunglasses: true,
  },
};

function createAnimeFaceTexture(spec: FaceSpec): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.skinColor;
  ctx.fillRect(0, 0, w, h);

  // Center of +Z face on SphereGeometry rotated by -Math.PI/2 is (u=0.5, v=0.5)
  const cx = w * 0.5;
  const eyeY = h * 0.54;
  const eyeSep = 40;

  if (spec.sunglasses) {
    // Sleek reflective dark sunglasses for Boss Jensen
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;

    const drawLens = (lx: number) => {
      ctx.beginPath();
      ctx.roundRect(lx - 30, eyeY - 18, 60, 34, 8);
      ctx.fill();
      ctx.stroke();

      // Cool diagonal specular glint
      ctx.fillStyle = 'rgba(74, 222, 128, 0.36)';
      ctx.beginPath();
      ctx.moveTo(lx - 20, eyeY - 14);
      ctx.lineTo(lx - 4, eyeY - 14);
      ctx.lineTo(lx - 18, eyeY + 12);
      ctx.lineTo(lx - 26, eyeY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#09090b';
    };
    drawLens(cx - 34);
    drawLens(cx + 34);

    // Bridge
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 4, eyeY - 4);
    ctx.lineTo(cx + 4, eyeY - 4);
    ctx.stroke();

    // Silver brows
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 56, eyeY - 26);
    ctx.lineTo(cx - 12, eyeY - 24);
    ctx.moveTo(cx + 12, eyeY - 24);
    ctx.lineTo(cx + 56, eyeY - 26);
    ctx.stroke();

    // Confident executive grin
    ctx.strokeStyle = '#7c2d12';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 22, h * 0.7);
    ctx.quadraticCurveTo(cx, h * 0.81, cx + 22, h * 0.69);
    ctx.quadraticCurveTo(cx, h * 0.72, cx - 22, h * 0.7);
    ctx.fill();
    ctx.stroke();
  } else {
    const drawAnimeEye = (ex: number, color: string, isViewerLeft: boolean) => {
      // Soft sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 22, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rich anime iris gradient
      const grad = ctx.createLinearGradient(ex, eyeY - 20, ex, eyeY + 22);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.35, color);
      grad.addColorStop(1, '#ffffff');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 2, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep pupil
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 2, 7.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big glossy highlight dot + secondary sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 6, eyeY - 7, 5.5, 0, Math.PI * 2);
      ctx.arc(ex + 6, eyeY + 9, 2.8, 0, Math.PI * 2);
      ctx.fill();

      if (spec.starEye) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(ex + 5, eyeY - 4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bold upper anime eyelash arc
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 4, 23, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      // Subtle brow
      ctx.strokeStyle = spec.browColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      const tilt = isViewerLeft ? -2 : 2;
      ctx.moveTo(ex - 16, eyeY - 30 + tilt);
      ctx.quadraticCurveTo(ex, eyeY - 35, ex + 16, eyeY - 30 - tilt);
      ctx.stroke();
    };

    // Viewer's LEFT (u < 0.5, -X) = Character's RIGHT eye
    drawAnimeEye(cx - eyeSep, spec.rightEyeColor, true);
    // Viewer's RIGHT (u > 0.5, +X) = Character's LEFT eye
    drawAnimeEye(cx + eyeSep, spec.leftEyeColor, false);

    // Rosy anime blush ovals
    ctx.fillStyle = spec.blushColor;
    ctx.beginPath();
    ctx.ellipse(cx - eyeSep - 10, eyeY + 24, 15, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + eyeSep + 10, eyeY + 24, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute natural anime mouth (NEVER ':3'!)
    ctx.strokeStyle = '#9f4f4b';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    if (spec.mouthStyle === 'smile') {
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(cx - 12, h * 0.71);
      ctx.quadraticCurveTo(cx, h * 0.79, cx + 12, h * 0.71);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (spec.mouthStyle === 'smirk') {
      ctx.beginPath();
      ctx.moveTo(cx - 10, h * 0.72);
      ctx.quadraticCurveTo(cx + 3, h * 0.76, cx + 14, h * 0.69);
      ctx.stroke();
    } else if (spec.mouthStyle === 'confident') {
      ctx.beginPath();
      ctx.moveTo(cx - 12, h * 0.71);
      ctx.quadraticCurveTo(cx, h * 0.77, cx + 13, h * 0.7);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 9, h * 0.72);
      ctx.quadraticCurveTo(cx, h * 0.76, cx + 9, h * 0.72);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createGradientHairTexture(
  topHex: string,
  midHex: string,
  tipHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, midHex);
  grad.addColorStop(1, tipHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  // Subtle glossy anime hair highlight band
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 26, 64, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarryDressTexture(
  baseHex: string,
  trimHex: string,
  starHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  // Bottom ruffled white/gold hem trim
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 104, 128, 24);
  ctx.fillStyle = starHex;
  ctx.fillRect(0, 100, 128, 5);

  // Subtle twinkling stars scattered across dress skirt
  ctx.fillStyle = starHex;
  for (let i = 0; i < 10; i++) {
    const sx = ((i * 29) % 116) + 6;
    const sy = ((i * 37) % 82) + 10;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export class ChibiCharacterRig3D {
  public readonly kind: RigKind;
  public readonly root = new THREE.Group();
  public readonly pelvis = new THREE.Group();
  public readonly torso = new THREE.Group();
  public readonly head = new THREE.Group();
  public readonly leftArm = new THREE.Group();
  public readonly rightArm = new THREE.Group();
  public readonly leftLeg = new THREE.Group();
  public readonly rightLeg = new THREE.Group();

  private animatedEars: THREE.Object3D[] = [];
  private animatedWings: Array<{ mesh: THREE.Object3D; side: -1 | 1 }> = [];
  private animatedTail: THREE.Object3D | null = null;
  private animatedTwinTails: Array<{ mesh: THREE.Object3D; side: -1 | 1 }> = [];
  private floatingCrown: THREE.Object3D | null = null;
  private spinningProp: THREE.Object3D | null = null;
  private ahoge: THREE.Object3D | null = null;
  private koStarsGroup = new THREE.Group();

  private ownedTextures: THREE.Texture[] = [];
  private animState: RigAnimState = 'idle';
  private animTime = 0;
  private phaseOffset = Math.random() * Math.PI * 2;
  private basePelvisY = 0.42;

  constructor(kind: RigKind, gradientMap: THREE.DataTexture) {
    this.kind = kind;

    if (kind === 'slime_bug' || kind === 'rogue_drone') {
      this.buildMobRig(kind, gradientMap);
    } else {
      this.buildHumanoidChibiRig(kind, gradientMap);
    }

    this.buildKoStars(gradientMap);
  }

  private toonMat(
    color: number | string,
    gradientMap: THREE.DataTexture,
    opts?: {
      map?: THREE.Texture;
      emissive?: number | string;
      emissiveIntensity?: number;
      transparent?: boolean;
      opacity?: number;
      side?: THREE.Side;
    }
  ): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap,
      map: opts?.map ?? null,
      emissive: opts?.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      side: opts?.side ?? THREE.FrontSide,
    });
  }

  private buildKoStars(gradientMap: THREE.DataTexture): void {
    const starMat = this.toonMat(0xfde047, gradientMap, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
    });
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48);
      this.koStarsGroup.add(star);
    }
    this.koStarsGroup.position.y = 1.65;
    this.koStarsGroup.visible = false;
    this.root.add(this.koStarsGroup);
  }

  private buildMobRig(
    kind: 'slime_bug' | 'rogue_drone',
    gradientMap: THREE.DataTexture
  ): void {
    this.basePelvisY = kind === 'rogue_drone' ? 0.92 : 0.44;
    this.pelvis.position.y = this.basePelvisY;
    this.root.add(this.pelvis);

    if (kind === 'slime_bug') {
      // Cute bouncy cyber-slime Nendoroid mob
      const bodyMat = this.toonMat(0xd946ef, gradientMap, {
        emissive: 0x701a75,
        emissiveIntensity: 0.35,
      });
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 20, 16),
        bodyMat
      );
      body.scale.set(1.08, 0.86, 1.02);
      this.pelvis.add(body);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), eyeMat);
        eye.position.set(s * 0.2, 0.08, 0.44);
        this.pelvis.add(eye);

        // Bouncy antennae
        const ant = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.04, 0.38, 8),
          bodyMat
        );
        ant.position.set(s * 0.22, 0.54, 0.05);
        ant.rotation.z = -s * 0.32;
        this.pelvis.add(ant);
        this.animatedEars.push(ant);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), eyeMat);
        tip.position.y = 0.2;
        ant.add(tip);
      }
    } else {
      // Hovering Rogue Drone mob
      const shellMat = this.toonMat(0x312e81, gradientMap, {
        emissive: 0x1e1b4b,
        emissiveIntensity: 0.3,
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), shellMat);
      this.pelvis.add(orb);

      const lens = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 14, 14),
        new THREE.MeshBasicMaterial({ color: 0xff2a55 })
      );
      lens.position.set(0, 0.02, 0.38);
      this.pelvis.add(lens);

      const rotorRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.05, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      rotorRing.rotation.x = Math.PI / 2;
      this.pelvis.add(rotorRing);
      this.spinningProp = rotorRing;
    }
  }

  private buildHumanoidChibiRig(
    kind: CharacterId | 'boss_jensen',
    gradientMap: THREE.DataTexture
  ): void {
    const isBoss = kind === 'boss_jensen';
    const scale = kind === 'gemini' ? 0.95 : isBoss ? 1.24 : 1.02;
    this.root.scale.setScalar(scale);

    // Hierarchy setup: root -> pelvis -> torso -> head + arms + legs
    this.basePelvisY = 0.44;
    this.pelvis.position.y = this.basePelvisY;
    this.root.add(this.pelvis);

    this.torso.position.y = 0.14;
    this.pelvis.add(this.torso);

    this.head.position.y = 0.72;
    this.torso.add(this.head);

    this.leftArm.position.set(0.32, 0.4, 0);
    this.rightArm.position.set(-0.32, 0.4, 0);
    this.torso.add(this.leftArm, this.rightArm);

    this.leftLeg.position.set(0.14, 0.02, 0);
    this.rightLeg.position.set(-0.14, 0.02, 0);
    this.pelvis.add(this.leftLeg, this.rightLeg);

    // Palette per character
    const skinHex = FACE_SPECS[kind].skinColor;
    const skinMat = this.toonMat(skinHex, gradientMap);

    let hairMat: THREE.MeshToonMaterial;
    let bodiceMat: THREE.MeshToonMaterial;
    let skirtMat: THREE.MeshToonMaterial;
    let sleeveMat: THREE.MeshToonMaterial;
    let sockMat: THREE.MeshToonMaterial;
    let shoeMat: THREE.MeshToonMaterial;
    let accentMat: THREE.MeshToonMaterial;

    if (kind === 'gemini') {
      const hairTex = createGradientHairTexture('#7c83fd', '#c084fc', '#f472b6');
      const dressTex = createStarryDressTexture('#25225c', '#f8fafc', '#fde047');
      this.ownedTextures.push(hairTex, dressTex);
      hairMat = this.toonMat(0xffffff, gradientMap, {
        map: hairTex,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.12,
      });
      bodiceMat = this.toonMat(0x282464, gradientMap);
      skirtMat = this.toonMat(0xffffff, gradientMap, { map: dressTex });
      sleeveMat = this.toonMat(0xf8fafc, gradientMap);
      sockMat = this.toonMat(0xf8fafc, gradientMap);
      shoeMat = this.toonMat(0xa78bfa, gradientMap);
      accentMat = this.toonMat(0xfde047, gradientMap, {
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
      });
    } else if (kind === 'chatgpt') {
      hairMat = this.toonMat(0xf8fafc, gradientMap, {
        emissive: 0xbae6fd,
        emissiveIntensity: 0.1,
      });
      bodiceMat = this.toonMat(0xfffbeb, gradientMap);
      skirtMat = this.toonMat(0xfef9ec, gradientMap);
      sleeveMat = this.toonMat(0xe0f2fe, gradientMap);
      sockMat = this.toonMat(0xfff2ec, gradientMap);
      // Pure white strappy shoes — NO bare dragon claws!
      shoeMat = this.toonMat(0xffffff, gradientMap);
      accentMat = this.toonMat(0x38bdf8, gradientMap, {
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
      });
    } else if (kind === 'claude') {
      const hairTex = createGradientHairTexture('#ea580c', '#e07a3d', '#fb923c');
      this.ownedTextures.push(hairTex);
      hairMat = this.toonMat(0xffffff, gradientMap, { map: hairTex });
      bodiceMat = this.toonMat(0x1f1d2b, gradientMap); // Black corset
      skirtMat = this.toonMat(0xfffbeb, gradientMap);  // Ivory Victorian skirt
      sleeveMat = this.toonMat(0xfffbeb, gradientMap);
      sockMat = this.toonMat(0xfef3c7, gradientMap);
      shoeMat = this.toonMat(0xfef3c7, gradientMap);   // Ivory lace-up boots
      accentMat = this.toonMat(0xfbbf24, gradientMap, {
        emissive: 0xb45309,
        emissiveIntensity: 0.28,
      });
    } else if (kind === 'grok') {
      const hairTex = createGradientHairTexture('#eab308', '#facc15', '#fef08a');
      this.ownedTextures.push(hairTex);
      hairMat = this.toonMat(0xffffff, gradientMap, { map: hairTex });
      bodiceMat = this.toonMat(0x18181b, gradientMap); // Black gothic dress
      skirtMat = this.toonMat(0x1e1b2e, gradientMap);
      sleeveMat = this.toonMat(0x27272a, gradientMap);
      sockMat = this.toonMat(0x27272a, gradientMap);
      shoeMat = this.toonMat(0x09090b, gradientMap);
      accentMat = this.toonMat(0xf43f5e, gradientMap, {
        emissive: 0x9f1239,
        emissiveIntensity: 0.3,
      });
    } else if (kind === 'deepseek') {
      const hairTex = createGradientHairTexture('#e0f2fe', '#7dd3fc', '#38bdf8');
      this.ownedTextures.push(hairTex);
      hairMat = this.toonMat(0xffffff, gradientMap, { map: hairTex });
      bodiceMat = this.toonMat(0x1d4ed8, gradientMap);
      skirtMat = this.toonMat(0x2563eb, gradientMap);
      sleeveMat = this.toonMat(0xffffff, gradientMap);
      sockMat = this.toonMat(0xffffff, gradientMap);
      shoeMat = this.toonMat(0x1e3a8a, gradientMap);
      accentMat = this.toonMat(0x22d3ee, gradientMap, {
        emissive: 0x0891b2,
        emissiveIntensity: 0.3,
      });
    } else {
      // Boss Jensen: Iconic black leather jacket + glowing NVIDIA green trim!
      hairMat = this.toonMat(0xe2e8f0, gradientMap);
      bodiceMat = this.toonMat(0x141418, gradientMap);
      skirtMat = this.toonMat(0x18181b, gradientMap);
      sleeveMat = this.toonMat(0x141418, gradientMap);
      sockMat = this.toonMat(0x1f2937, gradientMap);
      shoeMat = this.toonMat(0x09090b, gradientMap);
      accentMat = this.toonMat(0x4ade80, gradientMap, {
        emissive: 0x22c55e,
        emissiveIntensity: 0.75,
      });
    }

    // --- 1. Legs & Shoes ---
    const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.28, 12);
    const shoeGeo = new THREE.CapsuleGeometry(0.085, 0.1, 6, 10);
    for (const legGroup of [this.leftLeg, this.rightLeg]) {
      const leg = new THREE.Mesh(legGeo, sockMat);
      leg.position.y = -0.14;
      legGroup.add(leg);

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -0.32, 0.04);
      legGroup.add(shoe);
    }

    // --- 2. Torso & Outfit ---
    const bodice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.26, 0.44, 16),
      bodiceMat
    );
    bodice.position.y = 0.26;
    this.torso.add(bodice);

    if (isBoss) {
      // Leather jacket lapels & glowing green circuit V-trim
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.045, 8, 18),
        bodiceMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.47;
      this.torso.add(collar);

      const zipStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.42, 0.06),
        accentMat
      );
      zipStripe.position.set(0, 0.25, 0.23);
      this.torso.add(zipStripe);

      const coatTail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.32, 0.24, 16),
        skirtMat
      );
      coatTail.position.y = 0.02;
      this.torso.add(coatTail);
    } else {
      // Cute flared Nendoroid anime dress skirt
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.44, 0.34, 20),
        skirtMat
      );
      skirt.position.y = 0.02;
      this.torso.add(skirt);

      // Waist ribbon / accent belt
      const belt = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.042, 8, 22),
        accentMat
      );
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.16;
      this.torso.add(belt);

      // Front bow knot
      const bow = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        accentMat
      );
      bow.position.set(0, 0.17, 0.27);
      this.torso.add(bow);

      // DeepSeek white maid apron front panel
      if (kind === 'deepseek') {
        const apron = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.3, 0.08),
          sleeveMat
        );
        apron.position.set(0, 0.03, 0.32);
        apron.rotation.x = -0.35;
        this.torso.add(apron);
      }

      // Grok gothic layered skirt ruffle
      if (kind === 'grok') {
        const tier2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.48, 0.16, 20),
          this.toonMat(0x2e1065, gradientMap)
        );
        tier2.position.y = -0.09;
        this.torso.add(tier2);
      }
    }

    // --- 3. Arms & Hands ---
    const armGeo = new THREE.CapsuleGeometry(0.075, 0.22, 6, 10);
    const handGeo = new THREE.SphereGeometry(0.085, 10, 10);
    for (const [armGroup, side] of [
      [this.leftArm, 1],
      [this.rightArm, -1],
    ] as const) {
      const arm = new THREE.Mesh(armGeo, sleeveMat);
      arm.position.set(side * 0.05, -0.15, 0);
      arm.rotation.z = side * 0.26;
      armGroup.add(arm);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(side * 0.1, -0.3, 0.02);
      armGroup.add(hand);
    }

    // --- 4. Big Adorable Nendoroid Head + Procedural Anime Face ---
    const faceTex = createAnimeFaceTexture(FACE_SPECS[kind]);
    this.ownedTextures.push(faceTex);
    const faceMat = this.toonMat(0xffffff, gradientMap, { map: faceTex });

    const headRadius = 0.52;
    const faceSphere = new THREE.Mesh(
      new THREE.SphereGeometry(headRadius, 28, 22),
      faceMat
    );
    // Rotate -PI/2 so equirectangular u=0.5 faces directly toward +Z
    faceSphere.rotation.y = -Math.PI / 2;
    faceSphere.position.y = 0.36;
    this.head.add(faceSphere);

    // Hair Dome Cap (covers back & top of head cleanly without occluding face)
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(
        headRadius * 1.06,
        24,
        18,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.62
      ),
      hairMat
    );
    hairCap.position.set(0, 0.39, -0.04);
    hairCap.rotation.x = -0.32;
    this.head.add(hairCap);

    // Front Sculpted Bangs (5 curved anime hair locks)
    const bangPositions: Array<[number, number, number, number]> = [
      [-0.28, 0.56, 0.44, 0.28],
      [-0.14, 0.58, 0.5, 0.1],
      [0, 0.58, 0.52, 0],
      [0.14, 0.58, 0.5, -0.1],
      [0.28, 0.56, 0.44, -0.28],
    ];
    const bangGeo = new THREE.ConeGeometry(0.11, 0.34, 8);
    for (const [bx, by, bz, rz] of bangPositions) {
      const bang = new THREE.Mesh(bangGeo, hairMat);
      bang.position.set(bx, by, bz);
      bang.rotation.set(0.28, 0, Math.PI + rz);
      this.head.add(bang);
    }

    if (!isBoss) {
      // Side framing hair locks + long flowing back hair
      const sideLockGeo = new THREE.ConeGeometry(0.12, 0.62, 10);
      for (const s of [-1, 1]) {
        const lock = new THREE.Mesh(sideLockGeo, hairMat);
        lock.position.set(s * 0.48, 0.22, 0.16);
        lock.rotation.set(0.08, 0, Math.PI - s * 0.12);
        this.head.add(lock);
      }

      // Long wavy back hair cape (all 5 AI girls have long flowing hair!)
      const backHair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.62, 0.96, 16, 1, false, Math.PI * 0.6, Math.PI * 0.8),
        hairMat
      );
      backHair.position.set(0, 0.02, -0.14);
      this.head.add(backHair);
    }

    // --- 5. Character-Specific Signature 3D Features (STRICT On-Model Guardrails!) ---
    if (kind === 'gemini') {
      // Cat ears (lavender-blue outer + soft pink inner)
      const earInnerMat = this.toonMat(0xf9a8d4, gradientMap);
      for (const s of [-1, 1]) {
        const earGroup = new THREE.Group();
        earGroup.position.set(s * 0.34, 0.78, 0.04);
        earGroup.rotation.z = -s * 0.32;

        const outerEar = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.32, 4),
          hairMat
        );
        outerEar.position.y = 0.14;
        earGroup.add(outerEar);

        const innerEar = new THREE.Mesh(
          new THREE.ConeGeometry(0.09, 0.22, 4),
          earInnerMat
        );
        innerEar.position.set(0, 0.13, 0.055);
        earGroup.add(innerEar);

        this.head.add(earGroup);
        this.animatedEars.push(earGroup);
      }

      // FLOATING Champagne-Gold Starry Tiara Crown (NOT an angel halo ring!)
      const tiaraGroup = new THREE.Group();
      tiaraGroup.position.set(0, 1.12, 0.04);
      const tiaraGoldMat = this.toonMat(0xfde68a, gradientMap, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
      });
      const gemMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });

      // Ornate curved tiara arc (open crown band, NOT closed halo!)
      const tiaraArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.032, 8, 20, Math.PI * 1.25),
        tiaraGoldMat
      );
      tiaraArc.rotation.x = Math.PI / 2;
      tiaraArc.rotation.z = -Math.PI * 0.125;
      tiaraGroup.add(tiaraArc);

      // 5 Starry Tiara Spires
      const spireSpecs: Array<[number, number]> = [
        [0, 0.24],
        [-0.45, 0.17],
        [0.45, 0.17],
        [-0.9, 0.12],
        [0.9, 0.12],
      ];
      for (const [ang, hgt] of spireSpecs) {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.042, hgt, 4),
          tiaraGoldMat
        );
        spire.position.set(
          Math.sin(ang) * 0.27,
          hgt * 0.5,
          Math.cos(ang) * 0.27
        );
        tiaraGroup.add(spire);
      }

      // Central Star Gem perched on crown peak
      const starGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        gemMat
      );
      starGem.position.set(0, 0.27, 0.27);
      tiaraGroup.add(starGem);

      this.head.add(tiaraGroup);
      this.floatingCrown = tiaraGroup;

      // Animated lavender-pink curved cat tail
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.05, -0.32);
      const tailSeg1 = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055, 0.34, 6, 8),
        hairMat
      );
      tailSeg1.rotation.x = -1.05;
      tailSeg1.position.set(0, 0.08, -0.18);
      tailGroup.add(tailSeg1);
      const tailTip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.05, 0.24, 6, 8),
        this.toonMat(0xf472b6, gradientMap)
      );
      tailTip.rotation.x = -0.3;
      tailTip.position.set(0, 0.28, -0.36);
      tailGroup.add(tailTip);
      this.torso.add(tailGroup);
      this.animatedTail = tailGroup;
    } else if (kind === 'chatgpt') {
      // Silver ringed dragon horns
      const silverMat = this.toonMat(0xe2e8f0, gradientMap, {
        emissive: 0x38bdf8,
        emissiveIntensity: 0.25,
      });
      for (const s of [-1, 1]) {
        const hornGroup = new THREE.Group();
        hornGroup.position.set(s * 0.3, 0.78, 0.08);
        hornGroup.rotation.set(-0.28, 0, -s * 0.42);
        const horn = new THREE.Mesh(
          new THREE.ConeGeometry(0.08, 0.42, 10),
          silverMat
        );
        horn.position.y = 0.2;
        hornGroup.add(horn);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.068, 0.016, 6, 14),
          accentMat
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.14;
        hornGroup.add(ring);
        this.head.add(hornGroup);
      }

      // Articulated PURE-WHITE Dragon Wings (clearly visible!)
      const wingMat = this.toonMat(0xffffff, gradientMap, {
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.22,
        side: THREE.DoubleSide,
      });
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(0.68, 0.44);
      wingShape.lineTo(0.84, 0.08);
      wingShape.lineTo(0.54, -0.14);
      wingShape.lineTo(0.62, -0.36);
      wingShape.lineTo(0.24, -0.22);
      wingShape.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelSize: 0.015,
        bevelThickness: 0.015,
        bevelSegments: 1,
      });

      for (const s of [-1, 1] as const) {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(s * 0.18, 0.34, -0.26);
        const wingMesh = new THREE.Mesh(wingGeo, wingMat);
        wingMesh.scale.x = s;
        wingPivot.add(wingMesh);
        this.torso.add(wingPivot);
        this.animatedWings.push({ mesh: wingPivot, side: s });
      }

      // Scaled pure-white dragon tail
      const tail = new THREE.Group();
      tail.position.set(0, 0.04, -0.32);
      const tMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.68, 10),
        wingMat
      );
      tMesh.rotation.x = -Math.PI * 0.62;
      tMesh.position.set(0, 0.04, -0.3);
      tail.add(tMesh);
      this.torso.add(tail);
      this.animatedTail = tail;
    } else if (kind === 'claude') {
      // Sunflower starburst hairpiece
      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(-0.46, 0.64, 0.22);
      flowerGroup.rotation.set(0.1, -0.5, 0.2);
      const petalMat = this.toonMat(0xfacc15, gradientMap, {
        emissive: 0xd97706,
        emissiveIntensity: 0.28,
      });
      const centerMat = this.toonMat(0x78350f, gradientMap);
      const center = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12),
        centerMat
      );
      center.rotation.x = Math.PI / 2;
      flowerGroup.add(center);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 6), petalMat);
        p.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0);
        p.rotation.z = a - Math.PI / 2;
        flowerGroup.add(p);
      }
      this.head.add(flowerGroup);

      // Gold-laced ivory saintess veil
      const veilMat = this.toonMat(0xfffbeb, gradientMap, {
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      });
      const veil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.72, 1.05, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9),
        veilMat
      );
      veil.position.set(0, 0.34, -0.14);
      this.head.add(veil);

      const veilBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.032, 8, 22, Math.PI),
        accentMat
      );
      veilBand.position.set(0, 0.72, 0.02);
      veilBand.rotation.x = -0.35;
      this.head.add(veilBand);
    } else if (kind === 'grok') {
      // Golden-blonde bouncy twin-tails + crisp black ribbons (HUMAN ears ONLY — NO animal ears!)
      const ribbonMat = this.toonMat(0x09090b, gradientMap);
      for (const s of [-1, 1] as const) {
        const ttPivot = new THREE.Group();
        ttPivot.position.set(s * 0.5, 0.56, -0.06);

        const ribbon = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.1, 0.14),
          ribbonMat
        );
        ttPivot.add(ribbon);

        const tail = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.88, 10),
          hairMat
        );
        tail.position.set(s * 0.14, -0.44, -0.05);
        tail.rotation.z = Math.PI - s * 0.24;
        ttPivot.add(tail);

        this.head.add(ttPivot);
        this.animatedTwinTails.push({ mesh: ttPivot, side: s });
      }
    } else if (kind === 'deepseek') {
      // Curved ahoge on crown
      const ahogePivot = new THREE.Group();
      ahogePivot.position.set(0, 0.9, 0.04);
      const ahogeMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.032, 6, 14, Math.PI * 1.15),
        hairMat
      );
      ahogeMesh.position.set(0.08, 0.1, 0);
      ahogePivot.add(ahogeMesh);
      this.head.add(ahogePivot);
      this.ahoge = ahogePivot;

      // Whale-fin hair ornaments
      const finMat = this.toonMat(0x0284c7, gradientMap, {
        emissive: 0x06b6d4,
        emissiveIntensity: 0.3,
      });
      for (const s of [-1, 1]) {
        const fin = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.28, 4),
          finMat
        );
        fin.position.set(s * 0.42, 0.72, 0.06);
        fin.rotation.z = -s * 0.7;
        this.head.add(fin);
        this.animatedEars.push(fin);
      }

      // Articulated whale tail with flukes!
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.04, -0.34);
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 0.44, 10),
        finMat
      );
      stalk.rotation.x = -Math.PI * 0.45;
      stalk.position.set(0, 0.02, -0.2);
      tailGroup.add(stalk);

      for (const s of [-1, 1]) {
        const fluke = new THREE.Mesh(
          new THREE.ConeGeometry(0.12, 0.28, 6),
          accentMat
        );
        fluke.position.set(s * 0.12, 0.05, -0.44);
        fluke.rotation.set(-0.3, 0, -s * 0.95);
        tailGroup.add(fluke);
      }
      this.torso.add(tailGroup);
      this.animatedTail = tailGroup;
    } else if (kind === 'boss_jensen') {
      // Glowing green-gold GPU Fan Scepter held in rightArm!
      const scepterGroup = new THREE.Group();
      scepterGroup.position.set(-0.14, -0.26, 0.16);
      scepterGroup.rotation.x = 0.4;

      const staffMat = this.toonMat(0xfbbf24, gradientMap, {
        emissive: 0x92400e,
        emissiveIntensity: 0.3,
      });
      const staff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.042, 1.05, 10),
        staffMat
      );
      staff.position.y = 0.22;
      scepterGroup.add(staff);

      // Gold GPU heatsink housing
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.46, 0.14),
        staffMat
      );
      housing.position.y = 0.82;
      scepterGroup.add(housing);

      // Spinning glowing green GPU fan inside shroud
      const fanPivot = new THREE.Group();
      fanPivot.position.set(0, 0.82, 0.09);
      const bladeMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), bladeMat);
      hub.rotation.x = Math.PI / 2;
      fanPivot.add(hub);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.03), bladeMat);
        blade.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
        blade.rotation.z = a + 0.35;
        fanPivot.add(blade);
      }
      scepterGroup.add(fanPivot);
      this.spinningProp = fanPivot;

      this.rightArm.add(scepterGroup);
    }
  }

  public setAnimState(state: RigAnimState): void {
    if (this.animState === state) return;
    this.animState = state;
    this.animTime = 0;
    this.koStarsGroup.visible = state === 'ko';
  }

  public getAnimState(): RigAnimState {
    return this.animState;
  }

  public update(dt: number, elapsed: number): void {
    this.animTime += dt;
    const t = elapsed + this.phaseOffset;

    // Spin GPU fan or drone rotor continuously
    if (this.spinningProp) {
      if (this.kind === 'boss_jensen') {
        this.spinningProp.rotation.z -= dt * 8.5;
      } else {
        this.spinningProp.rotation.z += dt * 4.5;
      }
    }

    // Rotate & bob Gemini's floating starry tiara crown
    if (this.floatingCrown) {
      this.floatingCrown.rotation.y = t * 1.15;
      this.floatingCrown.position.y = 1.12 + Math.sin(t * 3.4) * 0.045;
    }

    // Gentle wag on ears, wings, twin-tails, ahoge, and tail
    for (let i = 0; i < this.animatedEars.length; i++) {
      this.animatedEars[i].rotation.x = Math.sin(t * 3.6 + i) * 0.09;
    }
    for (const w of this.animatedWings) {
      const flapAmp = this.animState === 'hop' || this.animState === 'victory' ? 0.55 : 0.2;
      const flapFreq = this.animState === 'hop' || this.animState === 'victory' ? 12.0 : 3.2;
      w.mesh.rotation.y = w.side * (0.28 + Math.sin(t * flapFreq) * flapAmp);
    }
    for (const tt of this.animatedTwinTails) {
      const bounce = this.animState === 'hop' ? 0.38 : 0.12;
      tt.mesh.rotation.z = tt.side * Math.sin(t * 4.2) * bounce;
      tt.mesh.rotation.x = Math.cos(t * 3.1) * bounce * 0.6;
    }
    if (this.animatedTail) {
      this.animatedTail.rotation.y = Math.sin(t * 4.4) * 0.32;
    }
    if (this.ahoge) {
      this.ahoge.rotation.z = Math.sin(t * 5.0) * 0.16;
    }

    // Mob-only simplified bounce
    if (this.kind === 'slime_bug' || this.kind === 'rogue_drone') {
      if (this.kind === 'slime_bug') {
        const squish = Math.sin(t * 4.6) * 0.1;
        this.pelvis.scale.set(1 + squish, 1 - squish, 1 + squish);
        this.pelvis.position.y = this.basePelvisY + Math.max(0, -squish * 1.1);
      } else {
        this.pelvis.position.y = this.basePelvisY + Math.sin(t * 3.8) * 0.12;
        this.pelvis.rotation.y = Math.sin(t * 1.4) * 0.4;
      }
      return;
    }

    // Full Humanoid Chibi State Machine
    this.pelvis.rotation.set(0, 0, 0);
    this.torso.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);

    switch (this.animState) {
      case 'idle': {
        const breath = Math.sin(t * 2.8);
        this.pelvis.position.y = this.basePelvisY + breath * 0.032;
        this.head.rotation.z = Math.sin(t * 1.7) * 0.065;
        this.head.rotation.x = Math.sin(t * 2.8) * 0.03;
        this.leftArm.rotation.z = 0.08 + breath * 0.06;
        this.rightArm.rotation.z = -0.08 - breath * 0.06;
        break;
      }

      case 'hop': {
        const swing = Math.sin(this.animTime * 18);
        this.pelvis.position.y = this.basePelvisY;
        this.torso.rotation.x = 0.14;
        this.leftArm.rotation.x = swing * 0.85;
        this.rightArm.rotation.x = -swing * 0.85;
        this.leftArm.rotation.z = 0.32;
        this.rightArm.rotation.z = -0.32;
        this.leftLeg.rotation.x = -swing * 0.72;
        this.rightLeg.rotation.x = swing * 0.72;
        break;
      }

      case 'attack': {
        const p = Math.sin(Math.min(1, this.animTime * 2.8) * Math.PI);
        this.pelvis.position.y = this.basePelvisY + p * 0.16;
        this.torso.rotation.x = 0.25 * p;
        this.rightArm.rotation.x = -1.6 * p;
        this.leftArm.rotation.x = 0.6 * p;
        break;
      }

      case 'skill': {
        const cast = Math.sin(this.animTime * 6.5);
        this.pelvis.position.y = this.basePelvisY + 0.12 + cast * 0.05;
        this.leftArm.rotation.z = 2.45;
        this.rightArm.rotation.z = -2.45;
        this.head.rotation.x = -0.14;
        break;
      }

      case 'hurt': {
        const shake = Math.sin(this.animTime * 32) * 0.16;
        this.pelvis.position.y = this.basePelvisY;
        this.torso.rotation.x = -0.35;
        this.torso.rotation.z = shake;
        this.leftArm.rotation.z = 0.9;
        this.rightArm.rotation.z = -0.9;
        break;
      }

      case 'ko': {
        this.pelvis.position.y = 0.24;
        this.pelvis.rotation.x = -Math.PI * 0.42;
        this.pelvis.rotation.z = 0.22;
        this.leftArm.rotation.z = 0.75;
        this.rightArm.rotation.z = -0.75;
        this.koStarsGroup.visible = true;
        this.koStarsGroup.rotation.y += dt * 3.8;
        this.koStarsGroup.position.y = 1.15 + Math.sin(t * 4) * 0.08;
        break;
      }

      case 'victory': {
        const jump = Math.abs(Math.sin(t * 5.2));
        this.pelvis.position.y = this.basePelvisY + jump * 0.36;
        this.pelvis.rotation.y = Math.sin(t * 2.6) * 0.55;
        this.leftArm.rotation.z = 2.55;
        this.rightArm.rotation.z = -2.55;
        this.leftLeg.rotation.x = jump * 0.35;
        this.rightLeg.rotation.x = -jump * 0.35;
        break;
      }
    }
  }

  public dispose(): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of ms) {
          if (m) mats.add(m);
        }
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const tex of this.ownedTextures) tex.dispose();
    this.ownedTextures = [];
  }
}
