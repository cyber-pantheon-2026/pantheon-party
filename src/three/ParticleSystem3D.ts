import * as THREE from 'three';

const AMBIENT_STAR_COUNT = 220;
const AMBIENT_CRYSTAL_COUNT = 36;
const BURST_POOL_SIZE = 320;
const COIN_POOL_SIZE = 48;
const RIPPLE_POOL_SIZE = 16;

interface RippleRingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

export class ParticleSystem3D {
  public readonly group = new THREE.Group();

  // 1. Ambient rising stardust motes (pre-allocated BufferAttributes)
  private starPoints: THREE.Points;
  private starPositions: Float32Array;
  private starSpeeds: Float32Array;

  // 2. Ambient floating crystal diamonds under elevated decks (InstancedMesh)
  private crystalMesh: THREE.InstancedMesh;
  private crystalBaseX: Float32Array;
  private crystalBaseY: Float32Array;
  private crystalBaseZ: Float32Array;
  private crystalPhase: Float32Array;
  private crystalScale: Float32Array;

  // 3. Soft glowing energy mist sprites under elevated decks
  private mistPoints: THREE.Points;
  private mistPositions: Float32Array;
  private mistPhases: Float32Array;

  // 4. Interactive Burst Sparks / Confetti / Sky-Pillar Points Pool (zero GC!)
  private burstPoints: THREE.Points;
  private burstPos: Float32Array;
  private burstVel: Float32Array;
  private burstCol: Float32Array;
  private burstAge: Float32Array;
  private burstLife: Float32Array;
  private burstGravity: Float32Array;
  private burstCursor = 0;

  // 5. Spinning 3D Golden Coins Burst Pool (InstancedMesh)
  private coinMesh: THREE.InstancedMesh;
  private coinPos: Float32Array;
  private coinVel: Float32Array;
  private coinAge: Float32Array;
  private coinLife: Float32Array;
  private coinSpin: Float32Array;
  private coinCursor = 0;

  // 6. Expanding Starlight Landing Ripple Rings Pool
  private ripples: RippleRingSlot[] = [];
  private rippleCursor = 0;

  // Pre-allocated scratch matrix/euler/vectors (ZERO per-frame allocations!)
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpColor = new THREE.Color();

  private elapsed = 0;

  constructor(starTexture: THREE.Texture, glowTexture: THREE.Texture) {
    // Deterministic pseudo-random seed
    let seed = 9001;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // --- 1. Ambient Rising Stardust Motes ---
    this.starPositions = new Float32Array(AMBIENT_STAR_COUNT * 3);
    const starColors = new Float32Array(AMBIENT_STAR_COUNT * 3);
    this.starSpeeds = new Float32Array(AMBIENT_STAR_COUNT);

    const starPalette = [
      new THREE.Color(0xfef08a),
      new THREE.Color(0x67e8f9),
      new THREE.Color(0xf9a8d4),
      new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < AMBIENT_STAR_COUNT; i++) {
      this.starPositions[i * 3] = (rand() - 0.5) * 48;
      this.starPositions[i * 3 + 1] = -0.3 + rand() * 9.5;
      this.starPositions[i * 3 + 2] = (rand() - 0.5) * 34;
      this.starSpeeds[i] = 0.25 + rand() * 0.45;
      const c = starPalette[i % starPalette.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.starPositions, 3)
    );
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.56,
      map: starTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.group.add(this.starPoints);

    // --- 2. Ambient Floating Crystal Diamonds under Elevated Decks ---
    const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    const crystalMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.crystalMesh = new THREE.InstancedMesh(
      crystalGeo,
      crystalMat,
      AMBIENT_CRYSTAL_COUNT
    );
    this.crystalBaseX = new Float32Array(AMBIENT_CRYSTAL_COUNT);
    this.crystalBaseY = new Float32Array(AMBIENT_CRYSTAL_COUNT);
    this.crystalBaseZ = new Float32Array(AMBIENT_CRYSTAL_COUNT);
    this.crystalPhase = new Float32Array(AMBIENT_CRYSTAL_COUNT);
    this.crystalScale = new Float32Array(AMBIENT_CRYSTAL_COUNT);

    for (let i = 0; i < AMBIENT_CRYSTAL_COUNT; i++) {
      const ang = (i / AMBIENT_CRYSTAL_COUNT) * Math.PI * 2 + rand() * 0.4;
      const radius = 2.2 + rand() * 11.5;
      this.crystalBaseX[i] = Math.cos(ang) * radius;
      this.crystalBaseY[i] = 0.25 + rand() * 1.45;
      this.crystalBaseZ[i] = Math.sin(ang) * radius * 0.72;
      this.crystalPhase[i] = rand() * Math.PI * 2;
      this.crystalScale[i] = 0.55 + rand() * 0.65;
    }
    this.group.add(this.crystalMesh);

    // --- 3. Soft Luminous Energy Mist under Elevated Decks ---
    const mistCount = 44;
    this.mistPositions = new Float32Array(mistCount * 3);
    const mistColors = new Float32Array(mistCount * 3);
    this.mistPhases = new Float32Array(mistCount);
    for (let i = 0; i < mistCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = rand() * 11.2;
      this.mistPositions[i * 3] = Math.cos(ang) * rad;
      this.mistPositions[i * 3 + 1] = 0.1 + rand() * 0.9;
      this.mistPositions[i * 3 + 2] = Math.sin(ang) * rad * 0.7;
      this.mistPhases[i] = rand() * Math.PI * 2;
      const c = i % 2 === 0 ? new THREE.Color(0x7c3aed) : new THREE.Color(0x06b6d4);
      mistColors[i * 3] = c.r;
      mistColors[i * 3 + 1] = c.g;
      mistColors[i * 3 + 2] = c.b;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.mistPositions, 3)
    );
    mistGeo.setAttribute('color', new THREE.BufferAttribute(mistColors, 3));
    const mistMat = new THREE.PointsMaterial({
      size: 3.4,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mistPoints = new THREE.Points(mistGeo, mistMat);
    this.group.add(this.mistPoints);

    // --- 4. Interactive Burst Particle Pool ---
    this.burstPos = new Float32Array(BURST_POOL_SIZE * 3);
    this.burstVel = new Float32Array(BURST_POOL_SIZE * 3);
    this.burstCol = new Float32Array(BURST_POOL_SIZE * 3);
    this.burstAge = new Float32Array(BURST_POOL_SIZE);
    this.burstLife = new Float32Array(BURST_POOL_SIZE);
    this.burstGravity = new Float32Array(BURST_POOL_SIZE);

    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      this.burstPos[i * 3 + 1] = -999;
      this.burstAge[i] = 1;
      this.burstLife[i] = 0;
    }

    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.burstPos, 3)
    );
    burstGeo.setAttribute('color', new THREE.BufferAttribute(this.burstCol, 3));
    const burstMat = new THREE.PointsMaterial({
      size: 0.68,
      map: starTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.burstPoints = new THREE.Points(burstGeo, burstMat);
    this.burstPoints.frustumCulled = false;
    this.group.add(this.burstPoints);

    // --- 5. Spinning 3D Golden Coins Pool ---
    const coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.055, 14);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.78,
      roughness: 0.2,
    });
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, COIN_POOL_SIZE);
    this.coinMesh.frustumCulled = false;
    this.coinPos = new Float32Array(COIN_POOL_SIZE * 3);
    this.coinVel = new Float32Array(COIN_POOL_SIZE * 3);
    this.coinAge = new Float32Array(COIN_POOL_SIZE);
    this.coinLife = new Float32Array(COIN_POOL_SIZE);
    this.coinSpin = new Float32Array(COIN_POOL_SIZE);

    this.tmpScale.set(0, 0, 0);
    this.tmpMat.compose(this.tmpPos.set(0, -999, 0), this.tmpQuat, this.tmpScale);
    for (let i = 0; i < COIN_POOL_SIZE; i++) {
      this.coinMesh.setMatrixAt(i, this.tmpMat);
    }
    this.coinMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.coinMesh);

    // --- 6. Expanding Starlight Landing Ripple Rings Pool ---
    const rippleGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    rippleGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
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
        maxAge: 0.55,
        startScale: 0.9,
        endScale: 2.1,
      });
    }
  }

  private spawnBurstParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    life: number,
    gravity: number
  ): void {
    const idx = this.burstCursor;
    this.burstCursor = (this.burstCursor + 1) % BURST_POOL_SIZE;

    const i3 = idx * 3;
    this.burstPos[i3] = x;
    this.burstPos[i3 + 1] = y;
    this.burstPos[i3 + 2] = z;

    this.burstVel[i3] = vx;
    this.burstVel[i3 + 1] = vy;
    this.burstVel[i3 + 2] = vz;

    this.tmpColor.setHex(colorHex);
    this.burstCol[i3] = this.tmpColor.r;
    this.burstCol[i3 + 1] = this.tmpColor.g;
    this.burstCol[i3 + 2] = this.tmpColor.b;

    this.burstAge[idx] = 0;
    this.burstLife[idx] = life;
    this.burstGravity[idx] = gravity;
  }

  public emitLandingRipple(pos: THREE.Vector3, colorHex = 0x67e8f9): void {
    const slot = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.55;
    slot.startScale = 0.85;
    slot.endScale = 2.05;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.mesh.position.set(pos.x, pos.y + 0.24, pos.z);
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mesh.visible = true;

    // 14 starlight sparks radiating outward from landing impact
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 1.6 + Math.random() * 1.9;
      this.spawnBurstParticle(
        pos.x + Math.cos(a) * 0.35,
        pos.y + 0.32,
        pos.z + Math.sin(a) * 0.35,
        Math.cos(a) * spd,
        1.4 + Math.random() * 1.5,
        Math.sin(a) * spd,
        i % 2 === 0 ? colorHex : 0xfef08a,
        0.55 + Math.random() * 0.25,
        4.6
      );
    }
  }

  public emitCoinBurst(pos: THREE.Vector3): void {
    this.emitLandingRipple(pos, 0xfbbf24);
    for (let i = 0; i < 14; i++) {
      const idx = this.coinCursor;
      this.coinCursor = (this.coinCursor + 1) % COIN_POOL_SIZE;
      const i3 = idx * 3;
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const rSpd = 1.2 + Math.random() * 2.1;
      this.coinPos[i3] = pos.x;
      this.coinPos[i3 + 1] = pos.y + 0.8;
      this.coinPos[i3 + 2] = pos.z;
      this.coinVel[i3] = Math.cos(a) * rSpd;
      this.coinVel[i3 + 1] = 3.8 + Math.random() * 2.4;
      this.coinVel[i3 + 2] = Math.sin(a) * rSpd;
      this.coinAge[idx] = 0;
      this.coinLife[idx] = 0.85 + Math.random() * 0.35;
      this.coinSpin[idx] = 7 + Math.random() * 6;
    }
  }

  public emitDuelSparks(pos: THREE.Vector3): void {
    this.emitLandingRipple(pos, 0xff2a55);
    const colors = [0xff2a55, 0xfbbf24, 0xf97316, 0xffffff];
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 3.8;
      this.spawnBurstParticle(
        pos.x,
        pos.y + 1.0,
        pos.z,
        Math.cos(a) * spd,
        2.0 + Math.random() * 3.4,
        Math.sin(a) * spd,
        colors[i % colors.length],
        0.55 + Math.random() * 0.35,
        6.5
      );
    }
  }

  public emitPartyConfetti(pos: THREE.Vector3): void {
    this.emitLandingRipple(pos, 0xf472b6);
    const colors = [0xf43f5e, 0xfacc15, 0x34d399, 0x38bdf8, 0xc084fc, 0xf472b6];
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.spawnBurstParticle(
        pos.x,
        pos.y + 1.1,
        pos.z,
        Math.cos(a) * spd,
        3.2 + Math.random() * 3.0,
        Math.sin(a) * spd,
        colors[i % colors.length],
        0.95 + Math.random() * 0.45,
        3.4
      );
    }
  }

  public emitLevelUpPillar(pos: THREE.Vector3): void {
    this.emitLandingRipple(pos, 0xfde047);
    this.emitCoinBurst(pos);
    // Towering golden sky-pillar of swirling luminous stars!
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 6;
      const rad = 0.55 + (i % 5) * 0.16;
      this.spawnBurstParticle(
        pos.x + Math.cos(a) * rad,
        pos.y + 0.35 + (i / 56) * 1.4,
        pos.z + Math.sin(a) * rad,
        Math.cos(a) * 0.65,
        4.2 + Math.random() * 3.2,
        Math.sin(a) * 0.65,
        i % 3 === 0 ? 0xffffff : 0xfde047,
        1.1 + Math.random() * 0.5,
        -0.4
      );
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;

    // 1. Update ambient rising stardust
    for (let i = 0; i < AMBIENT_STAR_COUNT; i++) {
      const yIdx = i * 3 + 1;
      let y = this.starPositions[yIdx] + this.starSpeeds[i] * dt;
      if (y > 9.4) y = -0.35;
      this.starPositions[yIdx] = y;
    }
    (
      this.starPoints.geometry.getAttribute('position') as THREE.BufferAttribute
    ).needsUpdate = true;

    // 2. Update floating crystalline diamonds
    for (let i = 0; i < AMBIENT_CRYSTAL_COUNT; i++) {
      const ph = this.crystalPhase[i];
      const bob = Math.sin(this.elapsed * 1.7 + ph) * 0.22;
      this.tmpPos.set(
        this.crystalBaseX[i],
        this.crystalBaseY[i] + bob,
        this.crystalBaseZ[i]
      );
      this.tmpEuler.set(
        this.elapsed * 0.7 + ph,
        this.elapsed * 1.3 + ph,
        0
      );
      this.tmpQuat.setFromEuler(this.tmpEuler);
      const s = this.crystalScale[i];
      this.tmpScale.set(s, s * 1.45, s);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.crystalMesh.setMatrixAt(i, this.tmpMat);
    }
    this.crystalMesh.instanceMatrix.needsUpdate = true;

    // 3. Subtle mist undulation
    const mistCount = this.mistPhases.length;
    for (let i = 0; i < mistCount; i++) {
      this.mistPositions[i * 3 + 1] +=
        Math.sin(this.elapsed * 0.9 + this.mistPhases[i]) * dt * 0.08;
    }
    (
      this.mistPoints.geometry.getAttribute('position') as THREE.BufferAttribute
    ).needsUpdate = true;

    // 4. Update interactive burst particle pool
    let burstDirty = false;
    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const life = this.burstLife[i];
      if (life <= 0) continue;
      this.burstAge[i] += dt;
      const i3 = i * 3;
      if (this.burstAge[i] >= life) {
        this.burstLife[i] = 0;
        this.burstPos[i3 + 1] = -999;
        burstDirty = true;
        continue;
      }
      this.burstVel[i3 + 1] -= this.burstGravity[i] * dt;
      this.burstPos[i3] += this.burstVel[i3] * dt;
      this.burstPos[i3 + 1] += this.burstVel[i3 + 1] * dt;
      this.burstPos[i3 + 2] += this.burstVel[i3 + 2] * dt;
      burstDirty = true;
    }
    if (burstDirty) {
      (
        this.burstPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute
      ).needsUpdate = true;
      (
        this.burstPoints.geometry.getAttribute('color') as THREE.BufferAttribute
      ).needsUpdate = true;
    }

    // 5. Update spinning 3D coins pool
    let coinsDirty = false;
    for (let i = 0; i < COIN_POOL_SIZE; i++) {
      const life = this.coinLife[i];
      if (life <= 0) continue;
      this.coinAge[i] += dt;
      const i3 = i * 3;
      if (this.coinAge[i] >= life) {
        this.coinLife[i] = 0;
        this.tmpScale.set(0, 0, 0);
        this.tmpMat.compose(this.tmpPos.set(0, -999, 0), this.tmpQuat, this.tmpScale);
        this.coinMesh.setMatrixAt(i, this.tmpMat);
        coinsDirty = true;
        continue;
      }
      this.coinVel[i3 + 1] -= 9.8 * dt;
      this.coinPos[i3] += this.coinVel[i3] * dt;
      this.coinPos[i3 + 1] += this.coinVel[i3 + 1] * dt;
      this.coinPos[i3 + 2] += this.coinVel[i3 + 2] * dt;

      const remain = 1 - this.coinAge[i] / life;
      const scale = Math.min(1, remain * 2.5);
      this.tmpPos.set(
        this.coinPos[i3],
        this.coinPos[i3 + 1],
        this.coinPos[i3 + 2]
      );
      this.tmpEuler.set(0, this.coinAge[i] * this.coinSpin[i], 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.setScalar(scale);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.coinMesh.setMatrixAt(i, this.tmpMat);
      coinsDirty = true;
    }
    if (coinsDirty) {
      this.coinMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Update expanding landing ripple rings
    for (const r of this.ripples) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const ease = 1 - Math.pow(1 - t, 2.2);
      const s = THREE.MathUtils.lerp(r.startScale, r.endScale, ease);
      r.mesh.scale.setScalar(s);
      r.mat.opacity = (1 - t) * 0.9;
    }
  }

  public dispose(): void {
    this.starPoints.geometry.dispose();
    (this.starPoints.material as THREE.Material).dispose();
    this.crystalMesh.geometry.dispose();
    (this.crystalMesh.material as THREE.Material).dispose();
    this.mistPoints.geometry.dispose();
    (this.mistPoints.material as THREE.Material).dispose();
    this.burstPoints.geometry.dispose();
    (this.burstPoints.material as THREE.Material).dispose();
    this.coinMesh.geometry.dispose();
    (this.coinMesh.material as THREE.Material).dispose();

    const rippleGeos = new Set<THREE.BufferGeometry>();
    for (const r of this.ripples) {
      rippleGeos.add(r.mesh.geometry);
      r.mat.dispose();
    }
    for (const g of rippleGeos) g.dispose();
  }
}
