/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearCachedCapabilities,
  computeScaledPixelRatio,
  detectGraphicsCapabilities,
  getQualityProfile,
  resolveEffectiveQuality,
  resolveRenderMode,
} from '../game/graphics/compatibility';
import { GraphicsCapabilities } from '../types/graphics';

const mockGpuCaps: GraphicsCapabilities = {
  webgl2: true,
  webgl1: false,
  hasWebGL: true,
  isSoftwareGl: false,
  rendererInfo: 'ANGLE (NVIDIA GeForce RTX)',
  maxTextureSize: 8192,
  maxAnisotropy: 16,
  devicePixelRatio: 2,
  touchCapable: false,
  recommendedQuality: 'high',
  recommendedMode: '3d',
};

const mockNoWebGLCaps: GraphicsCapabilities = {
  webgl2: false,
  webgl1: false,
  hasWebGL: false,
  isSoftwareGl: true,
  rendererInfo: 'Indisponível',
  maxTextureSize: 0,
  maxAnisotropy: 1,
  devicePixelRatio: 1,
  touchCapable: true,
  recommendedQuality: 'low',
  recommendedMode: '2d',
};

const mockSoftwareGlCaps: GraphicsCapabilities = {
  ...mockGpuCaps,
  isSoftwareGl: true,
  rendererInfo: 'Google SwiftShader',
  recommendedQuality: 'low',
  recommendedMode: '3d',
};

describe('Estabilidade gráfica, compatibilidade WebGL e fallback 2D', () => {
  beforeEach(() => {
    clearCachedCapabilities();
  });

  it('detecta ambiente sem DOM/WebGL sem lançar exceção e recomenda modo 2D', () => {
    const caps = detectGraphicsCapabilities(true);
    expect(caps.hasWebGL).toBe(false);
    expect(caps.recommendedMode).toBe('2d');
    expect(caps.recommendedQuality).toBe('low');
  });

  it('seleciona modo 2D automaticamente quando WebGL não existe, mesmo se usuário pedir 3D', () => {
    expect(resolveRenderMode('auto', mockNoWebGLCaps)).toBe('2d');
    expect(resolveRenderMode('3d', mockNoWebGLCaps)).toBe('2d');
    expect(resolveRenderMode('2d', mockGpuCaps)).toBe('2d');
    expect(resolveRenderMode('auto', mockGpuCaps)).toBe('3d');
    expect(resolveRenderMode('3d', mockGpuCaps)).toBe('3d');
  });

  it('aplica perfis de qualidade baixa/média/alta e proteção de Software WebGL', () => {
    expect(resolveEffectiveQuality('auto', mockGpuCaps)).toBe('high');
    expect(resolveEffectiveQuality('low', mockGpuCaps)).toBe('low');

    const highProfile = getQualityProfile('high', mockGpuCaps);
    expect(highProfile.shadowsEnabled).toBe(true);
    expect(highProfile.shadowMapSize).toBe(2048);

    const lowProfile = getQualityProfile('low', mockGpuCaps);
    expect(lowProfile.shadowsEnabled).toBe(false);
    expect(lowProfile.antialias).toBe(false);

    const swProfile = getQualityProfile('high', mockSoftwareGlCaps);
    expect(swProfile.shadowsEnabled).toBe(false);
    expect(swProfile.dampingEnabled).toBe(false);
    expect(swProfile.maxPixelRatio).toBe(1);
  });

  it('calcula redução dinâmica de resolução dentro de limites seguros', () => {
    expect(computeScaledPixelRatio('high', mockGpuCaps, 1.0)).toBe(2);
    expect(computeScaledPixelRatio('high', mockGpuCaps, 0.7)).toBe(1.4);
    expect(computeScaledPixelRatio('low', mockGpuCaps, 0.2)).toBe(0.5);
  });
});
