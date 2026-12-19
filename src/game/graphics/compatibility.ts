/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  ConcreteGraphicsQuality,
  GraphicsCapabilities,
  GraphicsQuality,
  RenderMode,
  ResolvedRenderMode,
} from '../../types/graphics';

export class WebGLInitError extends Error {
  constructor(message: string, public readonly causeError?: unknown) {
    super(message);
    this.name = 'WebGLInitError';
  }
}

let cachedCapabilities: GraphicsCapabilities | null = null;

export function clearCachedCapabilities() {
  cachedCapabilities = null;
}

/**
 * Sondagem segura de compatibilidade WebGL sem deixar contextos órfãos.
 * Funciona em desktop, Android, iOS, headless e navegadores restritos.
 */
export function detectGraphicsCapabilities(forceRefresh = false): GraphicsCapabilities {
  if (cachedCapabilities && !forceRefresh) {
    return cachedCapabilities;
  }

  const devicePixelRatio =
    typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
      ? Math.max(1, window.devicePixelRatio)
      : 1;

  const touchCapable =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));

  if (typeof document === 'undefined') {
    const fallback: GraphicsCapabilities = {
      webgl2: false,
      webgl1: false,
      hasWebGL: false,
      isSoftwareGl: true,
      rendererInfo: 'Ambiente sem DOM',
      maxTextureSize: 0,
      maxAnisotropy: 1,
      devicePixelRatio,
      touchCapable,
      recommendedQuality: 'low',
      recommendedMode: '2d',
    };
    cachedCapabilities = fallback;
    return fallback;
  }

  let webgl2 = false;
  let webgl1 = false;
  let rendererInfo = 'Indisponível';
  let maxTextureSize = 0;
  let maxAnisotropy = 1;
  let isSoftwareGl = false;

  try {
    const probeCanvas = document.createElement('canvas');
    let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;

    try {
      gl = probeCanvas.getContext('webgl2', {
        failIfMajorPerformanceCaveat: false,
      }) as WebGL2RenderingContext | null;
      if (gl) webgl2 = true;
    } catch {
      gl = null;
    }

    if (!gl) {
      try {
        gl = (probeCanvas.getContext('webgl', {
          failIfMajorPerformanceCaveat: false,
        }) ||
          probeCanvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
        if (gl) webgl1 = true;
      } catch {
        gl = null;
      }
    }

    if (gl) {
      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      const param = debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      rendererInfo = String(gl.getParameter(param) || 'WebGL Padrão');
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);

      const anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (anisoExt) {
        maxAnisotropy = Number(
          gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1
        );
      }

      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic/i.test(
        rendererInfo
      );

      // Liberar imediatamente o contexto de sondagem
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    webgl2 = false;
    webgl1 = false;
    isSoftwareGl = true;
  }

  const hasWebGL = webgl2 || webgl1;

  let recommendedQuality: ConcreteGraphicsQuality = 'medium';
  if (!hasWebGL || isSoftwareGl || maxTextureSize < 2048) {
    recommendedQuality = 'low';
  } else if (touchCapable && devicePixelRatio > 2) {
    recommendedQuality = 'medium';
  } else if (webgl2 && maxTextureSize >= 4096) {
    recommendedQuality = 'high';
  }

  const recommendedMode: ResolvedRenderMode = hasWebGL ? '3d' : '2d';

  cachedCapabilities = {
    webgl2,
    webgl1,
    hasWebGL,
    isSoftwareGl,
    rendererInfo,
    maxTextureSize,
    maxAnisotropy,
    devicePixelRatio,
    touchCapable,
    recommendedQuality,
    recommendedMode,
  };

  return cachedCapabilities;
}

export function resolveRenderMode(
  requested: RenderMode,
  caps: GraphicsCapabilities
): ResolvedRenderMode {
  if (requested === '2d') return '2d';
  if (requested === '3d') {
    return caps.hasWebGL ? '3d' : '2d';
  }
  return caps.recommendedMode;
}

export function resolveEffectiveQuality(
  requested: GraphicsQuality,
  caps: GraphicsCapabilities
): ConcreteGraphicsQuality {
  if (requested === 'auto') {
    return caps.recommendedQuality;
  }
  return requested;
}

export interface QualityProfile {
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  antialias: boolean;
  enableTransmission: boolean;
  maxAnisotropy: number;
  dampingEnabled: boolean;
}

export function getQualityProfile(
  quality: ConcreteGraphicsQuality,
  caps: GraphicsCapabilities
): QualityProfile {
  if (caps.isSoftwareGl) {
    return {
      maxPixelRatio: 1,
      shadowsEnabled: false,
      shadowMapSize: 512,
      antialias: false,
      enableTransmission: false,
      maxAnisotropy: 1,
      dampingEnabled: false,
    };
  }

  if (quality === 'low') {
    return {
      maxPixelRatio: 0.9,
      shadowsEnabled: false,
      shadowMapSize: 512,
      antialias: false,
      enableTransmission: false,
      maxAnisotropy: 1,
      dampingEnabled: true,
    };
  }

  if (quality === 'medium') {
    return {
      maxPixelRatio: Math.min(caps.devicePixelRatio, 1.35),
      shadowsEnabled: true,
      shadowMapSize: 1024,
      antialias: true,
      enableTransmission: false,
      maxAnisotropy: Math.min(caps.maxAnisotropy, 4),
      dampingEnabled: true,
    };
  }

  return {
    maxPixelRatio: Math.min(caps.devicePixelRatio, 2),
    shadowsEnabled: true,
    shadowMapSize: 2048,
    antialias: true,
    enableTransmission: true,
    maxAnisotropy: Math.min(caps.maxAnisotropy, 8),
    dampingEnabled: true,
  };
}

export function computeScaledPixelRatio(
  quality: ConcreteGraphicsQuality,
  caps: GraphicsCapabilities,
  dynamicScale: number
): number {
  const profile = getQualityProfile(quality, caps);
  const clampedScale = Math.max(0.55, Math.min(1.0, dynamicScale));
  return Math.max(0.5, Number((profile.maxPixelRatio * clampedScale).toFixed(2)));
}

/**
 * Descarta recursivamente geometrias, materiais e texturas que NÃO pertencem a um pool compartilhado.
 */
export function disposeObject3D(
  root: THREE.Object3D,
  sharedGeometries?: Set<THREE.BufferGeometry>,
  sharedMaterials?: Set<THREE.Material>
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && (!sharedGeometries || !sharedGeometries.has(mesh.geometry))) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (sharedMaterials && sharedMaterials.has(mat)) continue;
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.normalMap) std.normalMap.dispose();
        if (std.roughnessMap) std.roughnessMap.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
        mat.dispose();
      }
    }
  });
}
