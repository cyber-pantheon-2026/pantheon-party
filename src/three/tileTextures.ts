import * as THREE from 'three';
import type { TileType } from '../../shared/types';

export interface TileVisualStyle {
  topColor: string;
  innerColor: string;
  rimColor: string;
  emissiveHex: number;
}

export const TILE_STYLE_MAP: Record<TileType, TileVisualStyle> = {
  home: {
    topColor: '#f5b726',
    innerColor: '#c97a10',
    rimColor: '#fde047',
    emissiveHex: 0xfbbf24,
  },
  coins_plus: {
    topColor: '#fbbf24',
    innerColor: '#d97706',
    rimColor: '#fef08a',
    emissiveHex: 0xf59e0b,
  },
  coins_minus: {
    topColor: '#e11d48',
    innerColor: '#9f1239',
    rimColor: '#fda4af',
    emissiveHex: 0xf43f5e,
  },
  draw: {
    topColor: '#ec1c8c',
    innerColor: '#b01266',
    rimColor: '#f9a8d4',
    emissiveHex: 0xec4899,
  },
  event: {
    topColor: '#8b5cf6',
    innerColor: '#5b21b6',
    rimColor: '#ddd6fe',
    emissiveHex: 0xa855f7,
  },
  warp: {
    topColor: '#22a7f0',
    innerColor: '#0369a1',
    rimColor: '#bae6fd',
    emissiveHex: 0x38bdf8,
  },
  trap: {
    topColor: '#f97316',
    innerColor: '#b45309',
    rimColor: '#fed7aa',
    emissiveHex: 0xfb923c,
  },
  mob: {
    topColor: '#c026d3',
    innerColor: '#701a75',
    rimColor: '#f5d0fe',
    emissiveHex: 0xd946ef,
  },
  duel: {
    topColor: '#dc2626',
    innerColor: '#991b1b',
    rimColor: '#fecaca',
    emissiveHex: 0xef4444,
  },
  heal: {
    topColor: '#10b981',
    innerColor: '#047857',
    rimColor: '#a7f3d0',
    emissiveHex: 0x34d399,
  },
  shop: {
    topColor: '#14b8a6',
    innerColor: '#0f766e',
    rimColor: '#99f6e4',
    emissiveHex: 0x2dd4bf,
  },
  roulette: {
    topColor: '#f43f5e',
    innerColor: '#6d28d9',
    rimColor: '#fde68a',
    emissiveHex: 0xf472b6,
  },
  fortune: {
    topColor: '#7c3aed',
    innerColor: '#4c1d95',
    rimColor: '#e9d5ff',
    emissiveHex: 0x8b5cf6,
  },
  gift: {
    topColor: '#10b981',
    innerColor: '#0f766e',
    rimColor: '#fef08a',
    emissiveHex: 0x2dd4bf,
  },
};

export interface BoardTexturePack {
  getTileTexture: (type: TileType) => THREE.CanvasTexture;
  sunburstFloorTexture: THREE.CanvasTexture;
  plazaMedallionTexture: THREE.CanvasTexture;
  diceFaceTextures: THREE.CanvasTexture[];
  circusStripeTexture: THREE.CanvasTexture;
  polkaBlackDieTexture: THREE.CanvasTexture;
  lavenderStarDieTexture: THREE.CanvasTexture;
  softShadowTexture: THREE.CanvasTexture;
  lightBeamTexture: THREE.CanvasTexture;
  starParticleTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to obtain 2D canvas context for procedural texture.');
  }
  return { canvas, ctx };
}

function toSrgbTexture(
  canvas: HTMLCanvasElement,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function paintTileBase(
  ctx: CanvasRenderingContext2D,
  size: number,
  style: TileVisualStyle
): void {
  const half = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Outer recessed dark bevel ring
  ctx.fillStyle = '#1b1338';
  ctx.beginPath();
  ctx.arc(half, half, half - 2, 0, Math.PI * 2);
  ctx.fill();

  // Vibrant radial disc
  const grad = ctx.createRadialGradient(
    half - size * 0.14,
    half - size * 0.16,
    size * 0.06,
    half,
    half,
    half - 10
  );
  grad.addColorStop(0, style.topColor);
  grad.addColorStop(0.76, style.topColor);
  grad.addColorStop(1, style.innerColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half - 10, 0, Math.PI * 2);
  ctx.fill();

  // Crisp inner highlight ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(half, half, half - 17, 0, Math.PI * 2);
  ctx.stroke();

  // Glossy top-left sheen
  const sheen = ctx.createLinearGradient(0, 0, size * 0.7, size * 0.7);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(half, half, half - 12, 0, Math.PI * 2);
  ctx.fill();
}

function paintTileIcon(
  ctx: CanvasRenderingContext2D,
  size: number,
  type: TileType
): void {
  const cx = size / 2;
  const cy = size / 2;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (type) {
    case 'home': {
      // Astral golden crescent + bright 4-point star emblem (matches Screenshot 1 gold pads!)
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 10;
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(cx, cy, 78, 0, Math.PI * 2);
      ctx.fill();

      // Inner warm gold ring
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, Math.PI * 2);
      ctx.stroke();

      // Bright crescent curve on right
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx + 8, cy, 46, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();

      // Bold 4-point star center
      drawFourPointStar(ctx, cx - 10, cy, 48, 17);
      ctx.fillStyle = '#fffbeb';
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 6;
      ctx.stroke();
      break;
    }

    case 'coins_plus': {
      // Shiny golden star coin + emerald '+' badge
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(cx - 8, cy + 8, 62, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 4, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 4, 42, 0, Math.PI * 2);
      ctx.fill();

      drawFivePointStar(ctx, cx - 10, cy + 4, 28, 13);
      ctx.fillStyle = '#fffbeb';
      ctx.fill();

      // Crisp '+' badge top-right
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx + 46, cy - 42, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx + 46, cy - 56);
      ctx.lineTo(cx + 46, cy - 28);
      ctx.moveTo(cx + 32, cy - 42);
      ctx.lineTo(cx + 60, cy - 42);
      ctx.stroke();
      break;
    }

    case 'coins_minus': {
      // Cracked tax coin + crimson '-' badge
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 6, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crack zig-zag across coin
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 38);
      ctx.lineTo(cx - 6, cy - 6);
      ctx.lineTo(cx - 20, cy + 16);
      ctx.lineTo(cx + 4, cy + 52);
      ctx.stroke();

      // Bold '-' pill badge
      ctx.fillStyle = '#4c0519';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx + 46, cy - 40, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx + 31, cy - 40);
      ctx.lineTo(cx + 61, cy - 40);
      ctx.stroke();
      break;
    }

    case 'draw': {
      // Twin overlapping bright playing cards (matching Screenshot 1's hot-pink card tiles!)
      ctx.save();
      ctx.translate(cx - 18, cy + 6);
      ctx.rotate(-0.24);
      drawRoundedRect(ctx, -38, -56, 76, 108, 12);
      ctx.fillStyle = '#fbcfe8';
      ctx.fill();
      ctx.strokeStyle = '#500724';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx + 18, cy - 4);
      ctx.rotate(0.18);
      drawRoundedRect(ctx, -38, -56, 76, 108, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#500724';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Inner card star diamond
      drawFourPointStar(ctx, 0, -2, 24, 9);
      ctx.fillStyle = '#ec1c8c';
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'event': {
      // Bold comic question mark with star bursts
      ctx.strokeStyle = '#2e1065';
      ctx.lineWidth = 18;
      ctx.font = '900 132px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('?', cx, cy + 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('?', cx, cy + 6);

      drawFourPointStar(ctx, cx - 58, cy - 46, 18, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      drawFourPointStar(ctx, cx + 60, cy + 36, 15, 5);
      ctx.fillStyle = '#67e8f9';
      ctx.fill();
      break;
    }

    case 'warp': {
      // Sky-blue portal vortex + vivid magenta lightning arrow (matches Screenshot 1!)
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 10;
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 34, 62, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 34, 44, 18, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 34, 24, 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Bold neon-pink lightning bolt plunging into vortex
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 68);
      ctx.lineTo(cx + 28, cy - 68);
      ctx.lineTo(cx + 4, cy - 18);
      ctx.lineTo(cx + 28, cy - 18);
      ctx.lineTo(cx - 16, cy + 34);
      ctx.lineTo(cx - 4, cy - 8);
      ctx.lineTo(cx - 28, cy - 8);
      ctx.closePath();
      ctx.fillStyle = '#f43f8e';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.stroke();
      break;
    }

    case 'trap': {
      // Round comic bomb + sparking fuse
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx - 6, cy + 16, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy highlight on bomb
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 24, cy + 2, 12, 7, -0.6, 0, Math.PI * 2);
      ctx.fill();

      // Fuse stem
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx + 18, cy - 26);
      ctx.quadraticCurveTo(cx + 38, cy - 58, cx + 56, cy - 48);
      ctx.stroke();

      // Spark burst
      drawFourPointStar(ctx, cx + 58, cy - 48, 24, 9);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      drawFourPointStar(ctx, cx + 58, cy - 48, 12, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      break;
    }

    case 'mob': {
      // Fierce cyber-monster claw / horned silhouette
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy + 10, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horns
      ctx.beginPath();
      ctx.moveTo(cx - 42, cy - 20);
      ctx.lineTo(cx - 62, cy - 64);
      ctx.lineTo(cx - 16, cy - 38);
      ctx.closePath();
      ctx.fillStyle = '#f472b6';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 42, cy - 20);
      ctx.lineTo(cx + 62, cy - 64);
      ctx.lineTo(cx + 16, cy - 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing yellow angry eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(cx - 30, cy - 4);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.lineTo(cx - 28, cy + 18);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx + 30, cy - 4);
      ctx.lineTo(cx + 8, cy + 8);
      ctx.lineTo(cx + 28, cy + 18);
      ctx.closePath();
      ctx.fill();

      // Jagged grin
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy + 34);
      ctx.lineTo(cx - 12, cy + 26);
      ctx.lineTo(cx, cy + 36);
      ctx.lineTo(cx + 12, cy + 26);
      ctx.lineTo(cx + 28, cy + 34);
      ctx.stroke();
      break;
    }

    case 'duel': {
      // Iconic Astral Party crimson double-lightning bolts (matches Screenshot 1!)
      // Dark bolt (right-rear)
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy - 64);
      ctx.lineTo(cx + 50, cy - 64);
      ctx.lineTo(cx + 26, cy - 10);
      ctx.lineTo(cx + 54, cy - 10);
      ctx.lineTo(cx + 4, cy + 66);
      ctx.lineTo(cx + 16, cy + 6);
      ctx.lineTo(cx - 8, cy + 6);
      ctx.closePath();
      ctx.fillStyle = '#450a0a';
      ctx.fill();
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Bright gold bolt (left-front)
      ctx.beginPath();
      ctx.moveTo(cx - 44, cy - 58);
      ctx.lineTo(cx + 2, cy - 58);
      ctx.lineTo(cx - 20, cy - 6);
      ctx.lineTo(cx + 10, cy - 6);
      ctx.lineTo(cx - 42, cy + 64);
      ctx.lineTo(cx - 28, cy + 8);
      ctx.lineTo(cx - 54, cy + 8);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 7;
      ctx.stroke();
      break;
    }

    case 'heal': {
      // Glossy emerald-white healing cross with pink heart core
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = 8;
      drawRoundedRect(ctx, cx - 22, cy - 62, 44, 124, 12);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, cx - 62, cy - 22, 124, 44, 12);
      ctx.fill();
      ctx.stroke();
      // Fill center cleanly over seam
      ctx.fillRect(cx - 20, cy - 20, 40, 40);

      // Cute sparkle heart in center
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(cx - 9, cy - 4, 10, 0, Math.PI * 2);
      ctx.arc(cx + 9, cy - 4, 10, 0, Math.PI * 2);
      ctx.moveTo(cx - 18, cy);
      ctx.lineTo(cx, cy + 20);
      ctx.lineTo(cx + 18, cy);
      ctx.fill();
      break;
    }

    case 'shop': {
      // Crisp white comic shopping cart (matches Screenshot 1's green-teal cart tile!)
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 14;
      const drawCart = () => {
        ctx.beginPath();
        ctx.moveTo(cx - 64, cy - 44);
        ctx.lineTo(cx - 42, cy - 44);
        ctx.lineTo(cx - 24, cy + 24);
        ctx.lineTo(cx + 48, cy + 24);
        ctx.lineTo(cx + 62, cy - 26);
        ctx.lineTo(cx - 36, cy - 26);
        ctx.stroke();

        // Inner grid lines
        ctx.beginPath();
        ctx.moveTo(cx - 28, cy - 2);
        ctx.lineTo(cx + 54, cy - 2);
        ctx.moveTo(cx + 2, cy - 24);
        ctx.lineTo(cx + 2, cy + 22);
        ctx.moveTo(cx + 28, cy - 24);
        ctx.lineTo(cx + 24, cy + 22);
        ctx.stroke();
      };
      drawCart();

      ctx.strokeStyle = '#e6fffa';
      ctx.lineWidth = 7;
      drawCart();

      // Wheels
      for (const wx of [cx - 16, cx + 38]) {
        ctx.fillStyle = '#e6fffa';
        ctx.strokeStyle = '#042f2e';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(wx, cy + 44, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'roulette': {
      // 8-segment vibrant rainbow wheel (matches Screenshot 1's pie wheel tile!)
      const colors = [
        '#ef4444',
        '#f97316',
        '#facc15',
        '#4ade80',
        '#22d3ee',
        '#3b82f6',
        '#a855f7',
        '#ec4899',
      ];
      const r = 74;
      const step = (Math.PI * 2) / colors.length;
      for (let i = 0; i < colors.length; i++) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, i * step - Math.PI / 2, (i + 1) * step - Math.PI / 2);
        ctx.closePath();
        ctx.fillStyle = colors[i];
        ctx.fill();
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Outer golden rim
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Center cap
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top pointer arrow
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - r - 12);
      ctx.lineTo(cx + 18, cy - r - 12);
      ctx.lineTo(cx, cy - r + 18);
      ctx.closePath();
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 5;
      ctx.stroke();
      break;
    }

    case 'fortune': {
      // Mystic Eye + 3 golden stars above (EXACT match to Screenshot 1's purple fortune tile!)
      // 3 stars arched above
      const starPts: Array<[number, number, number]> = [
        [cx - 46, cy - 42, 17],
        [cx, cy - 58, 22],
        [cx + 46, cy - 42, 17],
      ];
      for (const [sx, sy, sr] of starPts) {
        drawFourPointStar(ctx, sx, sy, sr, sr * 0.4);
        ctx.fillStyle = '#fde047';
        ctx.fill();
        ctx.strokeStyle = '#3b0764';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Almond mystic eye
      ctx.beginPath();
      ctx.moveTo(cx - 70, cy + 16);
      ctx.quadraticCurveTo(cx, cy - 38, cx + 70, cy + 16);
      ctx.quadraticCurveTo(cx, cy + 70, cx - 70, cy + 16);
      ctx.closePath();
      ctx.fillStyle = '#f5f3ff';
      ctx.fill();
      ctx.strokeStyle = '#2e1065';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Violet iris
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e1065';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Glowing star pupil
      drawFourPointStar(ctx, cx, cy + 16, 15, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      break;
    }

    case 'gift': {
      // Wrapped ribbon gift box with bow (matches Screenshot 1!)
      // Box body
      drawRoundedRect(ctx, cx - 48, cy - 16, 96, 72, 10);
      ctx.fillStyle = '#fffbeb';
      ctx.fill();
      ctx.strokeStyle = '#134e4a';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Lid
      drawRoundedRect(ctx, cx - 56, cy - 38, 112, 26, 8);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.stroke();

      // Bright red cross ribbon
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(cx - 11, cy - 36, 22, 90);
      ctx.fillRect(cx - 46, cy + 10, 92, 18);

      // Ribbon border accents
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 11, cy - 36, 22, 90);

      // Puffy bow loops on top
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy - 52, 22, 14, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx + 22, cy - 52, 22, 14, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy - 46, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function createSingleTileTexture(type: TileType): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const style = TILE_STYLE_MAP[type] ?? TILE_STYLE_MAP.event;
  paintTileBase(ctx, size, style);
  paintTileIcon(ctx, size, type);
  return toSrgbTexture(canvas, 4);
}

function createSunburstFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.52;

  ctx.fillStyle = '#24164a';
  ctx.fillRect(0, 0, size, size);

  // Crisp alternating radial sunburst stripes (#24164a / #2f1d5e)
  const stripes = 28;
  const step = (Math.PI * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, maxR, i * step, (i + 1) * step);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#24164a' : '#2f1d5e';
    ctx.fill();
  }

  // Subtle concentric cosmic rings
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.08)';
  ctx.lineWidth = 3;
  for (const r of [140, 255, 370, 465]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Soft center ambient purple-magenta glow
  const centerGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.42);
  centerGlow.addColorStop(0, 'rgba(139, 92, 246, 0.25)');
  centerGlow.addColorStop(0.55, 'rgba(76, 29, 149, 0.08)');
  centerGlow.addColorStop(1, 'rgba(15, 8, 36, 0.55)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, size, size);

  // Deterministic scattered cosmic sparkles on the floor
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 85; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 70 + rand() * 410;
    const sx = cx + Math.cos(angle) * dist;
    const sy = cy + Math.sin(angle) * dist;
    const sr = 2.5 + rand() * 5;
    drawFourPointStar(ctx, sx, sy, sr, sr * 0.32);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(254, 240, 138, 0.52)'
        : i % 3 === 1
          ? 'rgba(103, 232, 249, 0.48)'
          : 'rgba(249, 168, 212, 0.42)';
    ctx.fill();
  }

  return toSrgbTexture(canvas, 4);
}

function createPlazaMedallionTexture(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Metallic silver outer ring
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Deep royal-indigo interior
  const bg = ctx.createRadialGradient(cx, cy - 30, 20, cx, cy, 224);
  bg.addColorStop(0, '#4c3a8c');
  bg.addColorStop(0.7, '#2d225a');
  bg.addColorStop(1, '#1c143d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.fill();

  // Inner bright cream/sky medallion
  ctx.fillStyle = '#e0e7ff';
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 186, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Playful comic arrow sweep (homage to Screenshot 1's center hub emblem!)
  ctx.save();
  ctx.strokeStyle = '#1e1b4b';
  ctx.fillStyle = '#312e81';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, 126, -Math.PI * 0.72, Math.PI * 0.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 126, cy + 56);
  ctx.lineTo(cx + 158, cy + 16);
  ctx.lineTo(cx + 96, cy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Big radiant golden 4-point Pantheon star
  drawFourPointStar(ctx, cx - 42, cy - 42, 74, 24);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Cute stylized neon-pink/lavender Cyber Pantheon star-mascot emblem
  ctx.fillStyle = '#f472b6';
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx + 14, cy + 42, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute ears
  ctx.beginPath();
  ctx.arc(cx - 52, cy - 2, 30, 0, Math.PI * 2);
  ctx.arc(cx + 80, cy - 2, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#f472b6';
  ctx.fill();
  ctx.stroke();

  // Inner lavender face
  ctx.fillStyle = '#fce7f3';
  ctx.beginPath();
  ctx.ellipse(cx + 14, cy + 48, 62, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes + cheerful smile
  ctx.fillStyle = '#312e81';
  ctx.beginPath();
  ctx.arc(cx - 12, cy + 36, 9, 0, Math.PI * 2);
  ctx.arc(cx + 40, cy + 36, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx + 14, cy + 48, 16, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // Sparkle accent
  drawFourPointStar(ctx, cx + 104, cy - 72, 28, 9);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  return toSrgbTexture(canvas, 4);
}

function createDiceFaceTexture(value: number): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  // Outer slightly shaded ivory frame for rounded beveled illusion
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#f8fafc');
  grad.addColorStop(1, '#dbeafe');

  drawRoundedRect(ctx, 6, 6, size - 12, size - 12, 22);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.stroke();

  const p1 = 34;
  const p2 = 64;
  const p3 = 94;
  const layouts: Record<number, Array<[number, number]>> = {
    1: [[p2, p2]],
    2: [
      [p1, p1],
      [p3, p3],
    ],
    3: [
      [p1, p1],
      [p2, p2],
      [p3, p3],
    ],
    4: [
      [p1, p1],
      [p3, p1],
      [p1, p3],
      [p3, p3],
    ],
    5: [
      [p1, p1],
      [p3, p1],
      [p2, p2],
      [p1, p3],
      [p3, p3],
    ],
    6: [
      [p1, p1],
      [p3, p1],
      [p1, p2],
      [p3, p2],
      [p1, p3],
      [p3, p3],
    ],
  };

  const pips = layouts[value] ?? layouts[1];
  for (const [px, py] of pips) {
    if (value === 1) {
      // Classic anime-party crimson star-pip for 1!
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(px, py, 20, 0, Math.PI * 2);
      ctx.fill();
      drawFourPointStar(ctx, px, py, 13, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
    } else {
      ctx.fillStyle = value === 6 ? '#7c3aed' : '#1e1b4b';
      ctx.beginPath();
      ctx.arc(px, py, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(px - 3, py - 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return toSrgbTexture(canvas, 4);
}

function createCircusStripeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const stripes = 16;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e11d48' : '#fff7ed';
    ctx.fillRect(i * sw, 0, sw + 0.5, h);
  }
  // Golden top & bottom trim bands
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  const tex = toSrgbTexture(canvas, 4);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createPolkaBlackDieTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#141026';
  ctx.fillRect(0, 0, size, size);
  drawRoundedRect(ctx, 6, 6, size - 12, size - 12, 20);
  ctx.fillStyle = '#1f183a';
  ctx.fill();
  ctx.strokeStyle = '#3b2d6b';
  ctx.lineWidth = 4;
  ctx.stroke();

  const pts: Array<[number, number]> = [
    [36, 36],
    [92, 36],
    [64, 64],
    [36, 92],
    [92, 92],
  ];
  for (const [x, y] of pts) {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  return toSrgbTexture(canvas, 4);
}

function createLavenderStarDieTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#6d57bd';
  ctx.fillRect(0, 0, size, size);
  drawRoundedRect(ctx, 8, 8, size - 16, size - 16, 20);
  ctx.fillStyle = '#8b74d8';
  ctx.fill();
  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = 5;
  ctx.stroke();

  drawFivePointStar(ctx, 64, 64, 34, 15);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.strokeStyle = '#5b21b6';
  ctx.lineWidth = 5;
  ctx.stroke();
  return toSrgbTexture(canvas, 4);
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(9, 4, 24, 0.72)');
  grad.addColorStop(0.58, 'rgba(14, 7, 36, 0.36)');
  grad.addColorStop(1, 'rgba(14, 7, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createLightBeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle holographic vertical energy ribs
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let x = 10; x < w; x += 22) {
    ctx.fillRect(x, 40, 4, h - 40);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createStarParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size, size);
  const glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.35, 'rgba(255, 255, 255, 0.65)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  drawFourPointStar(ctx, 32, 32, 26, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createBoardTexturePack(): BoardTexturePack {
  const tileTextures = new Map<TileType, THREE.CanvasTexture>();
  const sunburstFloorTexture = createSunburstFloorTexture();
  const plazaMedallionTexture = createPlazaMedallionTexture();
  const diceFaceTextures = [1, 2, 3, 4, 5, 6].map((v) =>
    createDiceFaceTexture(v)
  );
  const circusStripeTexture = createCircusStripeTexture();
  const polkaBlackDieTexture = createPolkaBlackDieTexture();
  const lavenderStarDieTexture = createLavenderStarDieTexture();
  const softShadowTexture = createSoftShadowTexture();
  const lightBeamTexture = createLightBeamTexture();
  const starParticleTexture = createStarParticleTexture();

  const getTileTexture = (type: TileType): THREE.CanvasTexture => {
    let tex = tileTextures.get(type);
    if (!tex) {
      tex = createSingleTileTexture(type);
      tileTextures.set(type, tex);
    }
    return tex;
  };

  const dispose = () => {
    for (const tex of tileTextures.values()) {
      tex.dispose();
    }
    tileTextures.clear();
    sunburstFloorTexture.dispose();
    plazaMedallionTexture.dispose();
    for (const dt of diceFaceTextures) {
      dt.dispose();
    }
    circusStripeTexture.dispose();
    polkaBlackDieTexture.dispose();
    lavenderStarDieTexture.dispose();
    softShadowTexture.dispose();
    lightBeamTexture.dispose();
    starParticleTexture.dispose();
  };

  return {
    getTileTexture,
    sunburstFloorTexture,
    plazaMedallionTexture,
    diceFaceTextures,
    circusStripeTexture,
    polkaBlackDieTexture,
    lavenderStarDieTexture,
    softShadowTexture,
    lightBeamTexture,
    starParticleTexture,
    dispose,
  };
}
