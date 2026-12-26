import * as THREE from 'three';

export interface AnimatedQuantumCoreHandle {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  midRing: THREE.Mesh;
  coreOrb: THREE.Mesh;
  qubitGroup: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Generates a high-contrast procedural cryo-circuit floor texture for Map 2: Quantum Computer Lab.
 */
export function createQuantumFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep obsidian-cryo base
    ctx.fillStyle = '#071122';
    ctx.fillRect(0, 0, size, size);

    // Subtle hex/grid tiles
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 1.5;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // Crisp glowing circuit traces
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 3;
    const traces: Array<Array<[number, number]>> = [
      [[0, 96], [128, 96], [160, 128], [320, 128], [352, 96], [512, 96]],
      [[0, 384], [96, 384], [144, 336], [368, 336], [416, 384], [512, 384]],
      [[192, 0], [192, 160], [224, 192], [224, 320], [192, 352], [192, 512]],
      [[384, 0], [384, 128], [416, 160], [416, 512]],
    ];
    for (const path of traces) {
      ctx.beginPath();
      path.forEach(([x, y], idx) => {
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Circuit junction nodes
    ctx.fillStyle = '#22d3ee';
    const nodes: Array<[number, number]> = [
      [128, 96], [320, 128], [144, 336], [368, 336], [192, 160], [224, 320], [384, 128],
    ];
    for (const [x, y] of nodes) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds static Quantum Computer Lab server racks and curved glowing power cables
 * into `targetRoot` so `mergeStaticWorldByPBR` collapses them into minimal draw calls (60 FPS).
 */
export function buildQuantumLabArchitecture(targetRoot: THREE.Group): void {
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.38,
    metalness: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.3,
    metalness: 0.85,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.2,
  });
  const emeraldGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.2,
  });
  const goldCryoMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.88,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.45,
  });

  // Perimeter Server Rack positions (outside board bounds so zero tile overlap)
  const rackConfigs: Array<{ x: number; z: number; rotY: number; height: number }> = [
    // North wall racks
    { x: -15.5, z: -16.8, rotY: 0, height: 6.2 },
    { x: -9.5, z: -17.4, rotY: 0, height: 6.8 },
    { x: -3.2, z: -17.6, rotY: 0, height: 5.8 },
    { x: 3.2, z: -17.6, rotY: 0, height: 5.8 },
    { x: 9.5, z: -17.4, rotY: 0, height: 6.8 },
    { x: 15.5, z: -16.8, rotY: 0, height: 6.2 },
    // West wall racks
    { x: -23.0, z: -9.5, rotY: Math.PI / 2, height: 6.4 },
    { x: -23.4, z: -2.0, rotY: Math.PI / 2, height: 7.0 },
    { x: -23.4, z: 5.5, rotY: Math.PI / 2, height: 6.4 },
    // East wall racks
    { x: 23.0, z: -9.5, rotY: -Math.PI / 2, height: 6.4 },
    { x: 23.4, z: -2.0, rotY: -Math.PI / 2, height: 7.0 },
    { x: 23.4, z: 5.5, rotY: -Math.PI / 2, height: 6.4 },
  ];

  for (let i = 0; i < rackConfigs.length; i++) {
    const cfg = rackConfigs[i];
    const rack = new THREE.Group();
    rack.position.set(cfg.x, -0.5, cfg.z);
    rack.rotation.y = cfg.rotY;

    // Main server tower cabinet
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, cfg.height, 1.8), chassisMat);
    body.position.y = cfg.height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    rack.add(body);

    // Top cryo-vent crown
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 2.0), trimMat);
    cap.position.y = cfg.height + 0.14;
    rack.add(cap);

    // Horizontal blade LED bars on front face
    const ledCount = 5;
    for (let l = 0; l < ledCount; l++) {
      const y = 1.0 + l * ((cfg.height - 1.8) / Math.max(1, ledCount - 1));
      const ledMat = (i + l) % 3 === 0 ? emeraldGlowMat : cyanGlowMat;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.12), ledMat);
      bar.position.set(0, y, 0.92);
      rack.add(bar);
    }

    // Side vertical cryo-cooling pipes
    for (const sx of [-1.48, 1.48]) {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, cfg.height * 0.9, 8),
        goldCryoMat
      );
      pipe.position.set(sx, cfg.height * 0.48, 0.4);
      rack.add(pipe);
    }

    targetRoot.add(rack);
  }

  // Sweeping Floor/Under-Deck Quantum Power Cables converging cleanly into the Central Quantum Core base (never blocking camera view!)
  const cableRoutes: Array<Array<[number, number, number]>> = [
    [[-15.5, 0.2, -16.2], [-10.0, -0.35, -10.5], [-4.8, 0.15, -4.8], [-1.4, 2.2, -1.2]],
    [[15.5, 0.2, -16.2], [10.0, -0.35, -10.5], [4.8, 0.15, -4.8], [1.4, 2.2, -1.2]],
    [[-22.4, 0.3, -2.0], [-14.0, -0.35, -1.8], [-6.2, 0.15, -0.8], [-1.6, 2.2, 0.0]],
    [[22.4, 0.3, -2.0], [14.0, -0.35, -1.8], [6.2, 0.15, -0.8], [1.6, 2.2, 0.0]],
    [[-9.5, 0.6, -16.8], [-5.5, -0.25, -10.2], [-2.4, 0.45, -4.2], [-0.9, 2.4, -0.9]],
    [[9.5, 0.6, -16.8], [5.5, -0.25, -10.2], [2.4, 0.45, -4.2], [0.9, 2.4, -0.9]],
  ];

  for (let c = 0; c < cableRoutes.length; c++) {
    const pts = cableRoutes[c].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.14, 7, false);
    const tube = new THREE.Mesh(tubeGeo, c >= 4 ? goldCryoMat : cableMat);
    targetRoot.add(tube);

    // Glowing data-pulse rings along each cable
    for (const frac of [0.28, 0.56, 0.82]) {
      const p = curve.getPoint(frac);
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.055, 6, 12),
        cyanGlowMat
      );
      collar.position.copy(p);
      collar.lookAt(curve.getPoint(Math.min(1, frac + 0.05)));
      targetRoot.add(collar);
    }
  }
}

/**
 * Creates the animated central Glowing Quantum Core (cryogenic gold dilution chandelier + pulsing cyan plasma core).
 */
export function createQuantumCoreMonument(): AnimatedQuantumCoreHandle {
  const group = new THREE.Group();
  // Compact scale seated cleanly inside the central Cryo-Core Ring so it never occludes camera views
  group.position.set(0, 3.25, 0);
  group.scale.setScalar(0.76);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    metalness: 0.9,
    roughness: 0.2,
  });

  // 3 stacked cryogenic gold dilution plates suspended above the core
  const plateRadii = [1.45, 1.1, 0.78];
  plateRadii.forEach((r, idx) => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 24), goldMat);
    plate.position.y = 2.15 - idx * 0.45;
    group.add(plate);
  });

  // 3 vertical golden support rods connecting the plates
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), goldMat);
    rod.position.set(Math.cos(a) * 0.72, 1.7, Math.sin(a) * 0.72);
    group.add(rod);
  }

  // Pulsing Cyan Quantum Plasma Core Orb
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.8,
    roughness: 0.12,
    metalness: 0.3,
  });
  const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), coreMat);
  group.add(coreOrb);

  // Rotating Outer & Middle Cryo-Containment Rings
  const ringMatOuter = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.1,
    metalness: 0.7,
    roughness: 0.25,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.065, 10, 36), ringMatOuter);
  outerRing.rotation.x = Math.PI / 3;
  group.add(outerRing);

  const midRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.055, 10, 32), goldMat);
  midRing.rotation.y = Math.PI / 4;
  group.add(midRing);

  // Orbiting Qubit Nodes
  const qubitGroup = new THREE.Group();
  const qubitGeo = new THREE.OctahedronGeometry(0.16, 0);
  const qubitMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const q = new THREE.Mesh(qubitGeo, qubitMat);
    q.position.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9);
    qubitGroup.add(q);
  }
  group.add(qubitGroup);

  return {
    group,
    outerRing,
    midRing,
    coreOrb,
    qubitGroup,
    update: (dt: number, elapsed: number) => {
      outerRing.rotation.z += dt * 0.85;
      outerRing.rotation.y += dt * 0.45;
      midRing.rotation.x -= dt * 1.1;
      midRing.rotation.z += dt * 0.55;
      coreOrb.rotation.y += dt * 0.9;
      const pulse = 1 + Math.sin(elapsed * 3.4) * 0.08;
      coreOrb.scale.setScalar(pulse);
      qubitGroup.rotation.y -= dt * 1.25;
      qubitGroup.position.y = Math.sin(elapsed * 2.1) * 0.18;
    },
  };
}
