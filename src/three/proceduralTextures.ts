import * as THREE from 'three';
import { MaterialOption, PatternOption } from '../types/woodcraft';

interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, TexturePair>();

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '8');
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 166, g: 124, b: 82 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function shiftColor(hex: string, delta: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r + delta)}, ${clamp(g + delta)}, ${clamp(b + delta)})`;
}

export function getProceduralSurfaceTextures(
  baseColor: string,
  grainType: MaterialOption['grainType'],
  pattern: PatternOption | undefined,
  maxAnisotropy: number
): TexturePair {
  const patId = pattern?.proceduralType ?? 'none';
  const accent = pattern?.accentColor ?? '#A67C52';
  const key = `${baseColor}|${grainType}|${patId}|${accent}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base fill
  cctx.fillStyle = baseColor;
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Grain pass
  if (grainType === 'wood' || patId === 'walnut_grain') {
    for (let i = 0; i < 160; i++) {
      const x = (i / 160) * size;
      const wave = Math.sin(i * 0.25) * 8;
      cctx.strokeStyle = i % 3 === 0 ? shiftColor(baseColor, -18) : shiftColor(baseColor, 10);
      cctx.globalAlpha = 0.22;
      cctx.lineWidth = 1.5 + (i % 3);
      cctx.beginPath();
      cctx.moveTo(x, 0);
      cctx.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x + wave * 0.5, size);
      cctx.stroke();

      bctx.strokeStyle = i % 2 === 0 ? '#747474' : '#8c8c8c';
      bctx.globalAlpha = 0.35;
      bctx.lineWidth = 1.5;
      bctx.beginPath();
      bctx.moveTo(x, 0);
      bctx.lineTo(x + wave * 0.4, size);
      bctx.stroke();
    }
    cctx.globalAlpha = 1;
    bctx.globalAlpha = 1;
  } else if (grainType === 'ply') {
    for (let y = 0; y < size; y += 14) {
      cctx.fillStyle = y % 28 === 0 ? shiftColor(baseColor, -10) : shiftColor(baseColor, 6);
      cctx.globalAlpha = 0.16;
      cctx.fillRect(0, y, size, 7);
    }
    cctx.globalAlpha = 1;
  } else {
    // Subtle micro-satin matte noise
    cctx.fillStyle = shiftColor(baseColor, -6);
    for (let i = 0; i < 600; i++) {
      const rx = ((i * 73) % size);
      const ry = ((i * 137) % size);
      cctx.globalAlpha = 0.08;
      cctx.fillRect(rx, ry, 2, 2);
    }
    cctx.globalAlpha = 1;
  }

  // Decorative Pattern Relief & Inlay Pass
  if (patId === 'fluted') {
    const slats = 18;
    const w = size / slats;
    for (let i = 0; i < slats; i++) {
      const grad = cctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      grad.addColorStop(0, shiftColor(baseColor, -24));
      grad.addColorStop(0.45, shiftColor(baseColor, 14));
      grad.addColorStop(1, shiftColor(baseColor, -20));
      cctx.fillStyle = grad;
      cctx.globalAlpha = 0.7;
      cctx.fillRect(i * w, 0, w, size);

      const bgrad = bctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      bgrad.addColorStop(0, '#3a3a3a');
      bgrad.addColorStop(0.5, '#e8e8e8');
      bgrad.addColorStop(1, '#3a3a3a');
      bctx.fillStyle = bgrad;
      bctx.fillRect(i * w, 0, w, size);
    }
    cctx.globalAlpha = 1;
  } else if (patId === 'uzbek_star') {
    // Traditional 8-pointed Samarkand Girih geometric star motif
    const step = 128;
    cctx.strokeStyle = shiftColor(baseColor, -34);
    cctx.lineWidth = 3;
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 4;
    for (let gx = step / 2; gx < size; gx += step) {
      for (let gy = step / 2; gy < size; gy += step) {
        drawGirihStar(cctx, gx, gy, 44, shiftColor(accent, 10), shiftColor(baseColor, -35));
        drawGirihStar(bctx, gx, gy, 44, '#d8d8d8', '#303030');
      }
    }
  } else if (patId === 'uzbek_arch') {
    // Bukhara Mehrab Arch Carving
    cctx.strokeStyle = shiftColor(baseColor, -34);
    cctx.lineWidth = 4;
    bctx.strokeStyle = '#2d2d2d';
    bctx.lineWidth = 6;
    const cols = 2;
    const cw = size / cols;
    for (let i = 0; i < cols; i++) {
      const cx = i * cw + cw / 2;
      cctx.beginPath();
      cctx.moveTo(cx - cw * 0.34, size * 0.9);
      cctx.lineTo(cx - cw * 0.34, size * 0.38);
      cctx.quadraticCurveTo(cx - cw * 0.34, size * 0.14, cx, size * 0.08);
      cctx.quadraticCurveTo(cx + cw * 0.34, size * 0.14, cx + cw * 0.34, size * 0.38);
      cctx.lineTo(cx + cw * 0.34, size * 0.9);
      cctx.stroke();

      bctx.beginPath();
      bctx.moveTo(cx - cw * 0.34, size * 0.9);
      bctx.lineTo(cx - cw * 0.34, size * 0.38);
      bctx.quadraticCurveTo(cx - cw * 0.34, size * 0.14, cx, size * 0.08);
      bctx.quadraticCurveTo(cx + cw * 0.34, size * 0.14, cx + cw * 0.34, size * 0.38);
      bctx.lineTo(cx + cw * 0.34, size * 0.9);
      bctx.stroke();
    }
  } else if (patId === 'geometric_grid') {
    const step = 128;
    for (let x = 0; x < size; x += step) {
      for (let y = 0; y < size; y += step) {
        cctx.strokeStyle = shiftColor(baseColor, -30);
        cctx.lineWidth = 3;
        cctx.strokeRect(x + 12, y + 12, step - 24, step - 24);
        cctx.beginPath();
        cctx.moveTo(x + 12, y + 12);
        cctx.lineTo(x + step - 12, y + step - 12);
        cctx.moveTo(x + step - 12, y + 12);
        cctx.lineTo(x + 12, y + step - 12);
        cctx.stroke();

        bctx.strokeStyle = '#303030';
        bctx.lineWidth = 4;
        bctx.strokeRect(x + 12, y + 12, step - 24, step - 24);
        bctx.beginPath();
        bctx.moveTo(x + 12, y + 12);
        bctx.lineTo(x + step - 12, y + step - 12);
        bctx.moveTo(x + step - 12, y + 12);
        bctx.lineTo(x + 12, y + step - 12);
        bctx.stroke();
      }
    }
  } else if (patId === 'chevron_luxury') {
    const step = 64;
    cctx.strokeStyle = accent;
    cctx.lineWidth = 3;
    bctx.strokeStyle = '#cfcfcf';
    bctx.lineWidth = 4;
    for (let y = -size; y < size * 2; y += step) {
      for (let x = 0; x < size; x += 128) {
        cctx.beginPath();
        cctx.moveTo(x, y + 32);
        cctx.lineTo(x + 64, y);
        cctx.lineTo(x + 128, y + 32);
        cctx.stroke();

        bctx.beginPath();
        bctx.moveTo(x, y + 32);
        bctx.lineTo(x + 64, y);
        bctx.lineTo(x + 128, y + 32);
        bctx.stroke();
      }
    }
  } else if (patId === 'botanical_relief') {
    cctx.strokeStyle = shiftColor(baseColor, -26);
    cctx.lineWidth = 2.5;
    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 3;
    for (let col = 0; col < 3; col++) {
      const cx = (col + 0.5) * (size / 3);
      for (let row = 0; row < 4; row++) {
        const cy = (row + 0.5) * (size / 4);
        cctx.beginPath();
        cctx.ellipse(cx - 18, cy, 18, 9, -0.5, 0, Math.PI * 2);
        cctx.ellipse(cx + 18, cy, 18, 9, 0.5, 0, Math.PI * 2);
        cctx.stroke();

        bctx.beginPath();
        bctx.ellipse(cx - 18, cy, 18, 9, -0.5, 0, Math.PI * 2);
        bctx.ellipse(cx + 18, cy, 18, 9, 0.5, 0, Math.PI * 2);
        bctx.stroke();
      }
    }
  } else if (patId === 'marble_vein') {
    cctx.strokeStyle = shiftColor(baseColor, -28);
    cctx.globalAlpha = 0.45;
    for (let v = 0; v < 9; v++) {
      cctx.lineWidth = v % 3 === 0 ? 3.5 : 1.2;
      cctx.beginPath();
      let py = (v * 67) % size;
      cctx.moveTo(0, py);
      for (let x = 0; x <= size; x += 32) {
        py += Math.sin(x * 0.02 + v) * 14;
        cctx.lineTo(x, py);
      }
      cctx.stroke();
    }
    cctx.globalAlpha = 1;
  } else if (patId === 'abstract_wave') {
    cctx.strokeStyle = shiftColor(baseColor, -22);
    cctx.lineWidth = 3;
    bctx.strokeStyle = '#d4d4d4';
    bctx.lineWidth = 4;
    for (let y = 24; y < size; y += 34) {
      cctx.beginPath();
      bctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = y + Math.sin((x / size) * Math.PI * 4 + y * 0.03) * 12;
        if (x === 0) {
          cctx.moveTo(x, wy);
          bctx.moveTo(x, wy);
        } else {
          cctx.lineTo(x, wy);
          bctx.lineTo(x, wy);
        }
      }
      cctx.stroke();
      bctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = Math.min(8, maxAnisotropy || 4);
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = Math.min(8, maxAnisotropy || 4);
  bumpMap.needsUpdate = true;

  const pair = { map, bumpMap };
  textureCache.set(key, pair);
  return pair;
}

function drawGirihStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fillStroke: string,
  outlineStroke: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let rot = 0; rot < 2; rot++) {
    ctx.save();
    ctx.rotate((rot * Math.PI) / 4);
    ctx.strokeStyle = rot === 0 ? outlineStroke : fillStroke;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.strokeStyle = outlineStroke;
  ctx.stroke();
  ctx.restore();
}
