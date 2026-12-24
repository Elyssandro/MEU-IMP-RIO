/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  evaluateEnvironmentLighting,
  formatSimTime,
  getDayPhase,
  getWeatherForDay,
} from '../game/graphics/environmentCycle';

describe('environmentCycle', () => {
  it('inicia o Dia 1 com céu limpo e varia clima deterministicamente nos dias seguintes', () => {
    expect(getWeatherForDay(1)).toBe('clear');
    const seen = new Set<string>();
    for (let d = 1; d <= 30; d++) {
      seen.add(getWeatherForDay(d));
    }
    expect(seen.has('clear')).toBe(true);
    expect(seen.has('breeze')).toBe(true);
    expect(seen.has('rain')).toBe(true);
  });

  it('identifica fases do dia e formata o relógio corretamente', () => {
    expect(formatSimTime(9.5)).toBe('09:30');
    expect(formatSimTime(18.25)).toBe('18:15');
    expect(getDayPhase(9).phase).toBe('morning');
    expect(getDayPhase(18).phase).toBe('sunset');
    expect(getDayPhase(22.5).phase).toBe('night');
  });

  it('reduz intensidade solar à noite e na chuva leve', () => {
    const noonClear = evaluateEnvironmentLighting(13, 'clear');
    const noonRain = evaluateEnvironmentLighting(13, 'rain');
    const midnight = evaluateEnvironmentLighting(0, 'clear');

    expect(noonClear.nightFactor).toBeCloseTo(0, 2);
    expect(midnight.nightFactor).toBeGreaterThan(0.9);
    expect(noonRain.sunIntensity).toBeLessThan(noonClear.sunIntensity);
    expect(noonRain.fogDensity).toBeGreaterThan(noonClear.fogDensity);
  });
});
