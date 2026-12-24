/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  advanceWorkdayTime,
  evaluateEnvironmentLighting,
  formatSimTime,
  getDayPhase,
  getNextDayWeather,
  getWeatherForDay,
  WORKDAY_END_HOUR,
  WORKDAY_START_HOUR,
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

  it('prevê deterministicamente o clima do dia seguinte', () => {
    for (let day = 1; day <= 12; day++) {
      const forecast = getNextDayWeather(day);
      expect(forecast.weather).toBe(getWeatherForDay(day + 1));
      expect(forecast.label.length).toBeGreaterThan(0);
    }
  });

  it('avança o expediente continuamente de 07:00 até 21:00 respeitando pausa e velocidade', () => {
    const paused = advanceWorkdayTime(WORKDAY_START_HOUR, 10, true, 1);
    expect(paused).toBe(WORKDAY_START_HOUR);

    const step1x = advanceWorkdayTime(WORKDAY_START_HOUR, 10, false, 1);
    const step2x = advanceWorkdayTime(WORKDAY_START_HOUR, 10, false, 2);
    expect(step1x).toBeGreaterThan(WORKDAY_START_HOUR);
    expect(step2x - WORKDAY_START_HOUR).toBeCloseTo((step1x - WORKDAY_START_HOUR) * 2, 4);

    const clamped = advanceWorkdayTime(20.5, 120, false, 2);
    expect(clamped).toBe(WORKDAY_END_HOUR);
  });

  it('identifica fases do dia e formata o relógio corretamente', () => {
    expect(formatSimTime(7.0)).toBe('07:00');
    expect(formatSimTime(9.5)).toBe('09:30');
    expect(formatSimTime(18.25)).toBe('18:15');
    expect(formatSimTime(21.0)).toBe('21:00');
    expect(getDayPhase(7.2).phase).toBe('dawn');
    expect(getDayPhase(9).phase).toBe('morning');
    expect(getDayPhase(18).phase).toBe('sunset');
    expect(getDayPhase(21.0).phase).toBe('night');
  });

  it('modula sol, lua, estrelas, neblina e filtro 2D entre dia, chuva e noite', () => {
    const noonClear = evaluateEnvironmentLighting(13, 'clear');
    const noonRain = evaluateEnvironmentLighting(13, 'rain');
    const evening = evaluateEnvironmentLighting(21, 'clear');

    expect(noonClear.nightFactor).toBeCloseTo(0, 2);
    expect(noonClear.sunVisibility).toBeGreaterThan(0.8);
    expect(noonClear.moonVisibility).toBe(0);
    expect(noonClear.starOpacity).toBe(0);

    expect(evening.nightFactor).toBeGreaterThan(0.9);
    expect(evening.sunVisibility).toBe(0);
    expect(evening.moonVisibility).toBeGreaterThan(0.8);
    expect(evening.starOpacity).toBeGreaterThan(0.8);
    expect(evening.ambientOverlayCss).toContain('rgba(');

    expect(noonRain.sunIntensity).toBeLessThan(noonClear.sunIntensity);
    expect(noonRain.fogDensity).toBeGreaterThan(noonClear.fogDensity);
    expect(noonRain.sunVisibility).toBeLessThan(noonClear.sunVisibility);
  });
});
