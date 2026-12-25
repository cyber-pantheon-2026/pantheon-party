/**
 * Pantheon Party 3D — 2.5D Multi-Expression White-Bordered Paper Standee Rig
 * Authentic Astral Party Route-B character presentation on the 3D neon board:
 *  - Crisp double-sided upright 2.5D sticker standee (toneMapped: false for vivid pure-white outline!)
 *  - Dynamic 4-expression swapping: normal | angry | defeated | happy (auto-fallback to normal)
 *  - GSAP Rotate-Y interactive talking/reacting wobble (±18°–26°) + Z-tilt pop bounce
 *  - GSAP 180° paper flip when reversing horizontal board movement direction
 *  - Orbiting golden KO stars + subtle accent pedestal ring
 */

import * as THREE from 'three';
import gsap from 'gsap';
import type { CharacterId, SkinId } from '../../shared/types';
import { getSkinDef } from '../../shared/data/skins';
import {
  getBossStandeeUrl,
  getMobStandeeUrl,
  getStandeeExpressionUrl,
  type StandeeExpression,
} from '../systems/artAssets';

export type StandeeKind = CharacterId | 'boss_jensen' | 'slime_bug' | 'rogue_drone';

export type StandeeAnimState =
  | 'idle'
  | 'hop'
  | 'attack'
  | 'skill'
  | 'hurt'
  | 'ko'
  | 'victory';

const ACCENT_HEX: Record<StandeeKind, number> = {
  gemini: 0xc084fc,
  chatgpt: 0x38bdf8,
  claude: 0xfb923c,
  grok: 0xf43f5e,
  deepseek: 0x60a5fa,
  boss_jensen: 0x22c55e,
  slime_bug: 0xa855f7,
  rogue_drone: 0xf59e0b,
};

const STANDEE_SIZE: Record<StandeeKind, { w: number; h: number }> = {
  gemini: { w: 2.32, h: 2.32 },
  chatgpt: { w: 2.48, h: 2.48 },
  claude: { w: 2.42, h: 2.42 },
  grok: { w: 2.38, h: 2.38 },
  deepseek: { w: 2.38, h: 2.38 },
  boss_jensen: { w: 3.15, h: 3.15 },
  slime_bug: { w: 2.05, h: 2.05 },
  rogue_drone: { w: 2.05, h: 2.05 },
};

const sharedLoader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture>();
const skinnedTextureCache = new Map<string, THREE.Texture>();

function loadCachedTexture(url: string, onReady?: (tex: THREE.Texture) => void): THREE.Texture {
  const existing = textureCache.get(url);
  if (existing) {
    if (onReady) onReady(existing);
    return existing;
  }
  const tex = sharedLoader.load(url, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.minFilter = THREE.LinearMipmapLinearFilter;
    loaded.magFilter = THREE.LinearFilter;
    loaded.anisotropy = 8;
    loaded.needsUpdate = true;
    if (onReady) onReady(loaded);
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  textureCache.set(url, tex);
  return tex;
}

function getOrBuildSkinnedTexture(
  baseTex: THREE.Texture,
  charId: CharacterId,
  expr: StandeeExpression,
  skinId: SkinId,
): THREE.Texture {
  if (skinId === 'default') return baseTex;
  const cacheKey = `${charId}:${expr}:${skinId}`;
  const cached = skinnedTextureCache.get(cacheKey);
  if (cached) return cached;

  const img = baseTex.image as HTMLImageElement | undefined;
  if (!img || !img.complete || img.naturalWidth === 0) {
    return baseTex;
  }

  const skin = getSkinDef(charId, skinId);
  const w = img.naturalWidth || 512;
  const h = img.naturalHeight || 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return baseTex;

  // Pass 1: Luminous skin aura halo behind the standee silhouette
  ctx.save();
  ctx.shadowColor = skin.auraColor;
  ctx.shadowBlur = Math.max(18, Math.round(w * 0.045));
  ctx.filter = skin.canvasFilter !== 'none' ? skin.canvasFilter : 'none';
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();

  // Pass 2: Crisp foreground draw with skin color-grading
  ctx.save();
  ctx.filter = skin.canvasFilter !== 'none' ? skin.canvasFilter : 'none';
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();

  // Pass 3: Subtle celestial crown/star crest accent at top-center for Legendary/Epic skins
  ctx.save();
  ctx.fillStyle = skin.secondaryColor;
  ctx.strokeStyle = skin.auraColor;
  ctx.lineWidth = Math.max(2, Math.round(w * 0.008));
  ctx.font = `900 ${Math.round(w * 0.11)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = skin.auraColor;
  ctx.shadowBlur = 14;
  ctx.fillText(skin.emblem, w * 0.5, h * 0.02);
  ctx.restore();

  const skinnedTex = new THREE.CanvasTexture(canvas);
  skinnedTex.colorSpace = THREE.SRGBColorSpace;
  skinnedTex.minFilter = THREE.LinearMipmapLinearFilter;
  skinnedTex.magFilter = THREE.LinearFilter;
  skinnedTex.anisotropy = 8;
  skinnedTex.needsUpdate = true;
  skinnedTextureCache.set(cacheKey, skinnedTex);
  return skinnedTex;
}

function isPlayableCharacter(kind: StandeeKind): kind is CharacterId {
  return (
    kind === 'gemini' ||
    kind === 'chatgpt' ||
    kind === 'claude' ||
    kind === 'grok' ||
    kind === 'deepseek'
  );
}

export class StandeeCharacter3D {
  public readonly root: THREE.Group;
  public readonly kind: StandeeKind;

  private readonly pivot: THREE.Group;
  private readonly cardMesh: THREE.Mesh;
  private readonly cardMat: THREE.MeshBasicMaterial;
  private readonly baseRing: THREE.Mesh;
  private readonly koStarsGroup: THREE.Group;

  private animState: StandeeAnimState = 'idle';
  private expression: StandeeExpression = 'normal';
  private skinId: SkinId = 'default';
  private expressionTimer = 0;

  // GSAP-driven animated reaction channels (zero per-frame allocations!)
  private readonly motion = {
    wobbleY: 0,
    tiltZ: 0,
    popY: 0,
    popScaleX: 1,
    popScaleY: 1,
    flipY: 0,
  };
  private facingLeft = false;
  private wobbleTl: gsap.core.Timeline | null = null;
  private flipTween: gsap.core.Tween | null = null;
  private phaseOffset: number;
  private cameraYaw = 0;

  constructor(kind: StandeeKind) {
    this.kind = kind;
    this.phaseOffset = (kind.charCodeAt(0) * 1.37 + kind.length * 0.71) % (Math.PI * 2);

    this.root = new THREE.Group();
    this.pivot = new THREE.Group();
    this.root.add(this.pivot);

    const { w, h } = STANDEE_SIZE[kind];
    const geo = new THREE.PlaneGeometry(w, h);
    // Anchor bottom edge cleanly at y = 0 so scaling, wobble, and tilt pivot from the feet!
    geo.translate(0, h * 0.46, 0);

    const initUrl = this.resolveUrl('normal');
    const initTex = loadCachedTexture(initUrl);

    // Unlit toneMapped:false keeps white sticker border crisp #FFFFFF and anime art super vivid!
    this.cardMat = new THREE.MeshBasicMaterial({
      map: initTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthWrite: true,
    });

    this.cardMesh = new THREE.Mesh(geo, this.cardMat);
    this.cardMesh.renderOrder = 2;
    this.pivot.add(this.cardMesh);

    // Subtle acrylic standee pedestal accent ring anchored on the tile surface
    const accentColor = ACCENT_HEX[kind];
    this.baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.62, 28),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: kind === 'boss_jensen' ? 0.82 : 0.56,
        depthWrite: false,
      })
    );
    this.baseRing.rotation.x = -Math.PI / 2;
    this.baseRing.position.y = 0.03;
    this.root.add(this.baseRing);

    // Orbiting golden 3D KO stars overhead
    this.koStarsGroup = new THREE.Group();
    this.koStarsGroup.position.y = h * 0.96;
    this.koStarsGroup.visible = false;
    const starGeo = new THREE.OctahedronGeometry(0.14, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
      this.koStarsGroup.add(star);
    }
    this.root.add(this.koStarsGroup);

    // Warm-preload all 4 expressions so switching is instant
    this.refreshExpressionTextures();
  }

  private resolveUrl(expr: StandeeExpression): string {
    if (isPlayableCharacter(this.kind)) {
      return getStandeeExpressionUrl(this.kind, expr);
    }
    if (this.kind === 'boss_jensen') {
      return getBossStandeeUrl();
    }
    return getMobStandeeUrl(this.kind);
  }

  public refreshExpressionTextures(): void {
    const exprs: StandeeExpression[] = ['normal', 'angry', 'defeated', 'happy'];
    for (const ex of exprs) {
      loadCachedTexture(this.resolveUrl(ex));
    }
    this.applyExpressionTexture(this.expression);
  }

  public setSkin(skinId: SkinId): void {
    if (this.skinId === skinId) return;
    this.skinId = skinId;
    if (isPlayableCharacter(this.kind)) {
      const skin = getSkinDef(this.kind, skinId);
      const ringMat = this.baseRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(skin.ringHex);
      ringMat.opacity = skinId === 'default' ? 0.56 : 0.86;
      ringMat.needsUpdate = true;
    }
    this.applyExpressionTexture(this.expression);
  }

  private applyExpressionTexture(expr: StandeeExpression): void {
    const url = this.resolveUrl(expr);
    const applyTex = (baseTex: THREE.Texture) => {
      if (this.expression !== expr) return;
      const finalTex =
        isPlayableCharacter(this.kind) && this.skinId !== 'default'
          ? getOrBuildSkinnedTexture(baseTex, this.kind, expr, this.skinId)
          : baseTex;
      this.cardMat.map = finalTex;
      this.cardMat.needsUpdate = true;
    };
    const tex = loadCachedTexture(url, applyTex);
    applyTex(tex);
  }

  public getExpression(): StandeeExpression {
    return this.expression;
  }

  public setExpression(expr: StandeeExpression, holdSeconds = 0): void {
    const changed = this.expression !== expr;
    this.expression = expr;
    this.expressionTimer = holdSeconds > 0 ? holdSeconds : 0;
    if (changed) {
      this.applyExpressionTexture(expr);
      if (expr === 'angry') {
        this.triggerTalkWobble(1.22);
      } else if (expr === 'happy') {
        this.triggerTalkWobble(1.1);
      } else if (expr === 'defeated') {
        this.triggerHurtRecoil();
      }
    }
  }

  public setAnimState(next: StandeeAnimState): void {
    if (this.animState === next) return;
    this.animState = next;
    this.koStarsGroup.visible = next === 'ko';
    if (next === 'attack' || next === 'skill') {
      this.triggerTalkWobble(1.28);
    } else if (next === 'hurt') {
      this.triggerHurtRecoil();
    } else if (next === 'victory') {
      this.triggerTalkWobble(1.35);
    }
  }

  /**
   * Playful Astral Party Rotate-Y left-right talking / reacting wobble (±18°–26°)
   * paired with slight Z-axis head tilt & elastic bounce!
   */
  public triggerTalkWobble(intensity = 1.0): void {
    if (this.wobbleTl) {
      this.wobbleTl.kill();
    }
    const ampY = Math.min(0.46, 0.36 * intensity); // ~20.6° – 26.3°
    const ampZ = Math.min(0.14, 0.095 * intensity);
    const tl = gsap.timeline();
    tl.to(
      this.motion,
      {
        wobbleY: ampY,
        tiltZ: -ampZ,
        popY: 0.16 * intensity,
        popScaleX: 0.94,
        popScaleY: 1.09,
        duration: 0.11,
        ease: 'power2.out',
      },
      0
    )
      .to(this.motion, {
        wobbleY: -ampY * 0.92,
        tiltZ: ampZ * 0.9,
        popY: 0.06,
        popScaleX: 1.06,
        popScaleY: 0.95,
        duration: 0.13,
        ease: 'sine.inOut',
      })
      .to(this.motion, {
        wobbleY: ampY * 0.62,
        tiltZ: -ampZ * 0.55,
        popY: 0.12 * intensity,
        popScaleX: 0.97,
        popScaleY: 1.05,
        duration: 0.12,
        ease: 'sine.inOut',
      })
      .to(this.motion, {
        wobbleY: -ampY * 0.32,
        tiltZ: ampZ * 0.3,
        popY: 0.02,
        popScaleX: 1.03,
        popScaleY: 0.98,
        duration: 0.11,
        ease: 'sine.inOut',
      })
      .to(this.motion, {
        wobbleY: 0,
        tiltZ: 0,
        popY: 0,
        popScaleX: 1,
        popScaleY: 1,
        duration: 0.18,
        ease: 'elastic.out(1, 0.5)',
      });
    this.wobbleTl = tl;
  }

  public triggerHurtRecoil(): void {
    if (this.wobbleTl) {
      this.wobbleTl.kill();
    }
    const tl = gsap.timeline();
    tl.to(this.motion, {
      wobbleY: -0.44,
      tiltZ: -0.2,
      popY: 0.14,
      popScaleX: 1.12,
      popScaleY: 0.86,
      duration: 0.1,
      ease: 'power3.out',
    })
      .to(this.motion, {
        wobbleY: 0.32,
        tiltZ: 0.14,
        popY: 0.02,
        popScaleX: 0.95,
        popScaleY: 1.04,
        duration: 0.12,
        ease: 'sine.inOut',
      })
      .to(this.motion, {
        wobbleY: 0,
        tiltZ: 0,
        popY: 0,
        popScaleX: 1,
        popScaleY: 1,
        duration: 0.22,
        ease: 'elastic.out(1, 0.55)',
      });
    this.wobbleTl = tl;
  }

  /** Crisp 180° paper-standee Y-axis flip when changing horizontal board direction! */
  public setMoveDirection(dx: number): void {
    if (Math.abs(dx) < 0.25) return;
    const nextLeft = dx < 0;
    if (nextLeft === this.facingLeft) return;
    this.facingLeft = nextLeft;
    if (this.flipTween) {
      this.flipTween.kill();
    }
    this.flipTween = gsap.to(this.motion, {
      flipY: nextLeft ? Math.PI : 0,
      duration: 0.24,
      ease: 'back.out(1.6)',
    });
  }

  public update(
    dt: number,
    elapsed: number,
    cameraPos: THREE.Vector3,
    worldPos: THREE.Vector3
  ): void {
    // Auto-expire temporary situational expressions (unless KO'd!)
    if (this.expressionTimer > 0 && this.animState !== 'ko') {
      this.expressionTimer = Math.max(0, this.expressionTimer - dt);
      if (this.expressionTimer === 0 && this.expression !== 'normal') {
        this.expression = 'normal';
        this.applyExpressionTexture('normal');
      }
    }

    // Soft camera-facing yaw so standees stay readable from every pan/zoom angle
    const desiredYaw = Math.atan2(
      cameraPos.x - worldPos.x,
      cameraPos.z - worldPos.z
    );
    this.cameraYaw = desiredYaw;

    const t = elapsed + this.phaseOffset;
    let idleBreathY = 1 + Math.sin(t * 2.8) * 0.022;
    let idleBreathX = 1 - Math.sin(t * 2.8) * 0.012;
    let idleSwayY = Math.sin(t * 1.9) * 0.055; // gentle ±3° alive paper sway
    let idleTiltZ = Math.sin(t * 1.6) * 0.02;
    let extraY = 0;

    if (this.animState === 'ko') {
      idleTiltZ = -0.34 + Math.sin(t * 4.2) * 0.06;
      idleSwayY = Math.sin(t * 3.1) * 0.14;
      idleBreathY = 0.94;
      this.koStarsGroup.visible = true;
      this.koStarsGroup.rotation.y = elapsed * 3.2;
    } else if (this.animState === 'victory') {
      extraY = Math.abs(Math.sin(t * 5.6)) * 0.34;
      idleSwayY = Math.sin(t * 5.2) * 0.32;
      idleTiltZ = Math.cos(t * 5.2) * 0.09;
      idleBreathY = 1 + Math.sin(t * 11.2) * 0.05;
    } else if (this.animState === 'attack' || this.animState === 'skill') {
      idleSwayY = Math.sin(t * 8.0) * 0.24;
      idleTiltZ = Math.cos(t * 8.0) * 0.07;
    } else {
      this.koStarsGroup.visible = false;
    }

    this.pivot.position.y = this.motion.popY + extraY;
    this.pivot.rotation.y = this.cameraYaw + this.motion.flipY + this.motion.wobbleY + idleSwayY;
    this.pivot.rotation.z = this.motion.tiltZ + idleTiltZ;
    this.pivot.scale.set(
      this.motion.popScaleX * idleBreathX,
      this.motion.popScaleY * idleBreathY,
      1
    );

    // Subtle breathing glow on the standee pedestal ring
    const ringPulse = 1 + Math.sin(t * 3.0) * 0.04;
    this.baseRing.scale.setScalar(ringPulse);
  }

  public dispose(): void {
    if (this.wobbleTl) {
      this.wobbleTl.kill();
      this.wobbleTl = null;
    }
    if (this.flipTween) {
      this.flipTween.kill();
      this.flipTween = null;
    }
    this.cardMesh.geometry.dispose();
    this.cardMat.dispose();
    this.baseRing.geometry.dispose();
    (this.baseRing.material as THREE.Material).dispose();
    this.koStarsGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
  }
}
