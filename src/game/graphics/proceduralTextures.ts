/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

function createDeterministicRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTexture(anisotropy: number, repeatX = 16, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e2736';
    ctx.fillRect(0, 0, 256, 256);

    // Faixas sutis de desgaste de pneus
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(0, 44, 256, 36);
    ctx.fillRect(0, 176, 256, 36);

    // Granulação mineral determinística
    const rng = createDeterministicRng(104729);
    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(rng() * 256);
      const y = Math.floor(rng() * 256);
      const v = rng() > 0.5 ? 58 + Math.floor(rng() * 24) : 18 + Math.floor(rng() * 14);
      ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 12})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeTexture(canvas, repeatX, repeatY, anisotropy);
}

export function createSidewalkTexture(anisotropy: number, repeatX = 10, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 256, 256);

    const tile = 64;
    const rng = createDeterministicRng(55123);
    for (let y = 0; y < 256; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const shade = 96 + Math.floor(rng() * 16);
        ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

        // Chanfro sutil superior
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x + 2, y + 2, tile - 4, 3);
      }
    }

    // Textura fina de concreto
    for (let i = 0; i < 900; i++) {
      const x = Math.floor(rng() * 256);
      const y = Math.floor(rng() * 256);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeTexture(canvas, repeatX, repeatY, anisotropy);
}

export function createWallTexture(
  style: 'raw' | 'repaired' | 'paint',
  anisotropy: number,
  repeatX = 4,
  repeatY = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = createDeterministicRng(style === 'raw' ? 9182 : style === 'repaired' ? 4412 : 7731);

  if (ctx) {
    if (style === 'raw') {
      // Tijolo aparente envelhecido com argamassa e manchas de abandono
      ctx.fillStyle = '#5c4b43';
      ctx.fillRect(0, 0, 256, 256);
      const brickH = 24;
      const brickW = 58;
      for (let row = 0; row < 12; row++) {
        const y = row * (brickH + 4);
        const offset = row % 2 === 0 ? 0 : 28;
        for (let col = -1; col < 6; col++) {
          const x = col * (brickW + 4) + offset;
          const r = 118 + Math.floor(rng() * 34);
          const g = 54 + Math.floor(rng() * 20);
          const b = 36 + Math.floor(rng() * 14);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(x, y, brickW, brickH);
        }
      }
      // Manchas de umidade e rachaduras
      ctx.fillStyle = 'rgba(20, 15, 12, 0.25)';
      ctx.beginPath();
      ctx.arc(82, 160, 48, 0, Math.PI * 2);
      ctx.arc(195, 70, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(15, 10, 8, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(45, 20);
      ctx.lineTo(58, 70);
      ctx.lineTo(49, 124);
      ctx.lineTo(66, 178);
      ctx.stroke();
    } else if (style === 'repaired') {
      // Reboco cimentício liso
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1600; i++) {
        const x = Math.floor(rng() * 256);
        const y = Math.floor(rng() * 256);
        ctx.fillStyle = rng() > 0.5 ? 'rgba(241, 245, 249, 0.08)' : 'rgba(51, 65, 85, 0.1)';
        ctx.fillRect(x, y, 3, 2);
      }
      ctx.fillStyle = 'rgba(71, 85, 105, 0.14)';
      ctx.fillRect(0, 232, 256, 24);
    } else {
      // Pintura comercial clara com rodapé sutil e acabamento estuque
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1200; i++) {
        const x = Math.floor(rng() * 256);
        const y = Math.floor(rng() * 256);
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(148, 163, 184, 0.09)';
        ctx.fillRect(x, y, 2, 2);
      }
      // Friso arquitetônico sutil
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillRect(0, 238, 256, 18);
    }
  }

  return finalizeTexture(canvas, repeatX, repeatY, anisotropy);
}

export function createFloorTexture(
  style: 'dirty' | 'clean' | 'new',
  anisotropy: number,
  repeatX = 5,
  repeatY = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = createDeterministicRng(style === 'dirty' ? 1234 : style === 'clean' ? 5678 : 9012);

  if (ctx) {
    if (style === 'dirty') {
      ctx.fillStyle = '#364152';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(15, 23, 42, 0.25)' : 'rgba(120, 80, 48, 0.16)';
        ctx.fillRect(Math.floor(rng() * 256), Math.floor(rng() * 256), 4, 4);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 30);
      ctx.lineTo(110, 95);
      ctx.lineTo(185, 210);
      ctx.stroke();
    } else if (style === 'clean') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 126, 126);
      ctx.strokeRect(129, 1, 126, 126);
      ctx.strokeRect(1, 129, 126, 126);
      ctx.strokeRect(129, 129, 126, 126);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.06)';
        ctx.fillRect(Math.floor(rng() * 256), Math.floor(rng() * 256), 2, 2);
      }
    } else {
      // Porcelanato comercial brilhante com rejunte limpo
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 256, 256);
      const tile = 64;
      for (let y = 0; y < 256; y += tile) {
        for (let x = 0; x < 256; x += tile) {
          const base = 226 + Math.floor(rng() * 12);
          ctx.fillStyle = `rgb(${base}, ${base + 3}, ${base + 7})`;
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          // Veio marmorizado sutil
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 14 + rng() * 20);
          ctx.lineTo(x + tile - 8, y + 26 + rng() * 20);
          ctx.stroke();
        }
      }
    }
  }

  return finalizeTexture(canvas, repeatX, repeatY, anisotropy);
}

export function createWoodTexture(anisotropy: number, repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = createDeterministicRng(33119);
  if (ctx) {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      const tone = 128 + Math.floor(rng() * 32);
      ctx.fillStyle = `rgba(${tone}, ${Math.floor(tone * 0.5)}, 18, 0.45)`;
      ctx.fillRect(0, y, 256, 3);
    }
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
    ctx.lineWidth = 2;
    for (let p = 64; p < 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, repeatX, repeatY, anisotropy);
}
