/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { DayPhase, TimeCycleSpeed, WeatherType } from '../../types/graphics';

export const WORKDAY_START_HOUR = 7.0;
export const WORKDAY_END_HOUR = 21.0;
// 14 horas de expediente (07h -> 21h) percorridas em ~105 segundos na velocidade 1x
export const BASE_WORKDAY_HOURS_PER_SECOND = (WORKDAY_END_HOUR - WORKDAY_START_HOUR) / 105;

export interface LightingSample {
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: THREE.Vector3;
  moonPosition: THREE.Vector3;
  sunVisibility: number; // 0..1
  moonVisibility: number; // 0..1
  starOpacity: number; // 0..1
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  nightFactor: number; // 0 = full day, 1 = full night
  cloudTint: THREE.Color;
  phase: DayPhase;
  phaseLabel: string;
  ambientOverlayCss: string;
}

interface PhaseKeyframe {
  hour: number;
  sky: number;
  fog: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  nightFactor: number;
  cloudTint: number;
}

const KEYFRAMES: PhaseKeyframe[] = [
  {
    hour: 0,
    sky: 0x0b1325,
    fog: 0x0b1325,
    sunColor: 0x93c5fd,
    sunIntensity: 0.42,
    hemiSky: 0x3b82f6,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.48,
    nightFactor: 1.0,
    cloudTint: 0x334155,
  },
  {
    hour: 5.5,
    sky: 0x1e2544,
    fog: 0x222848,
    sunColor: 0xfdba74,
    sunIntensity: 0.92,
    hemiSky: 0xfecdd3,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.7,
    nightFactor: 0.55,
    cloudTint: 0xfde68a,
  },
  {
    hour: 7.0,
    sky: 0x38577f,
    fog: 0x3c587c,
    sunColor: 0xfed7aa,
    sunIntensity: 1.28,
    hemiSky: 0xfde68a,
    hemiGround: 0x2a364a,
    hemiIntensity: 0.9,
    nightFactor: 0.14,
    cloudTint: 0xfff1d6,
  },
  {
    hour: 9.5,
    sky: 0x275382,
    fog: 0x254b75,
    sunColor: 0xfff5dc,
    sunIntensity: 1.58,
    hemiSky: 0xbae6fd,
    hemiGround: 0x334155,
    hemiIntensity: 1.04,
    nightFactor: 0.0,
    cloudTint: 0xf8fafc,
  },
  {
    hour: 13.0,
    sky: 0x2b5e96,
    fog: 0x28568a,
    sunColor: 0xffffff,
    sunIntensity: 1.72,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x334155,
    hemiIntensity: 1.12,
    nightFactor: 0.0,
    cloudTint: 0xffffff,
  },
  {
    hour: 16.5,
    sky: 0x32527d,
    fog: 0x364f75,
    sunColor: 0xfde68a,
    sunIntensity: 1.52,
    hemiSky: 0xfef3c7,
    hemiGround: 0x2b364a,
    hemiIntensity: 0.96,
    nightFactor: 0.08,
    cloudTint: 0xfef3c7,
  },
  {
    hour: 18.0,
    sky: 0x452c4a,
    fog: 0x442d4c,
    sunColor: 0xfb923c,
    sunIntensity: 1.24,
    hemiSky: 0xfdba74,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.8,
    nightFactor: 0.42,
    cloudTint: 0xfdba74,
  },
  {
    hour: 19.6,
    sky: 0x15203b,
    fog: 0x15203b,
    sunColor: 0xa5b4fc,
    sunIntensity: 0.62,
    hemiSky: 0x4f6d9a,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.56,
    nightFactor: 0.84,
    cloudTint: 0x475569,
  },
  {
    hour: 21.0,
    sky: 0x0d172e,
    fog: 0x0d172e,
    sunColor: 0x93c5fd,
    sunIntensity: 0.46,
    hemiSky: 0x3b6cb5,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.5,
    nightFactor: 0.96,
    cloudTint: 0x334155,
  },
  {
    hour: 24.0,
    sky: 0x0b1325,
    fog: 0x0b1325,
    sunColor: 0x93c5fd,
    sunIntensity: 0.42,
    hemiSky: 0x3b82f6,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.48,
    nightFactor: 1.0,
    cloudTint: 0x334155,
  },
];

const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _rainTint = new THREE.Color(0x1f2d3d);

export function getWeatherForDay(day: number): WeatherType {
  if (day <= 1) return 'clear';
  // Ciclo determinístico equilibrado: maioria ensolarado/brisa, chuva leve ocasional
  const hash = ((day * 7919 + 104729) % 100 + 100) % 100;
  if (hash < 24) return 'rain';
  if (hash < 58) return 'breeze';
  return 'clear';
}

export function getWeatherLabel(weather: WeatherType): string {
  if (weather === 'rain') return 'Chuva leve';
  if (weather === 'breeze') return 'Brisa urbana';
  return 'Céu limpo';
}

export function getNextDayWeather(day: number): { weather: WeatherType; label: string } {
  const weather = getWeatherForDay(day + 1);
  return { weather, label: getWeatherLabel(weather) };
}

/**
 * Avança o relógio de expediente continuamente de 07:00 até 21:00 sem reiniciar no mesmo dia.
 */
export function advanceWorkdayTime(
  currentHour: number,
  delta: number,
  paused: boolean,
  speed: TimeCycleSpeed
): number {
  const clampedCurrent = Math.min(WORKDAY_END_HOUR, Math.max(WORKDAY_START_HOUR, currentHour));
  if (paused || delta <= 0 || clampedCurrent >= WORKDAY_END_HOUR) {
    return clampedCurrent;
  }
  return Math.min(
    WORKDAY_END_HOUR,
    clampedCurrent + delta * BASE_WORKDAY_HOURS_PER_SECOND * speed
  );
}

export function formatSimTime(timeOfDay: number): string {
  const normalized = ((timeOfDay % 24) + 24) % 24;
  const hours = Math.floor(normalized);
  const minutes = Math.floor((normalized - hours) * 60);
  const roundedMinutes = Math.floor(minutes / 5) * 5;
  return `${String(hours).padStart(2, '0')}:${String(roundedMinutes).padStart(2, '0')}`;
}

export function getDayPhase(timeOfDay: number): { phase: DayPhase; label: string } {
  const h = ((timeOfDay % 24) + 24) % 24;
  if (h >= 5 && h < 8.0) return { phase: 'dawn', label: 'Amanhecer' };
  if (h >= 8.0 && h < 12) return { phase: 'morning', label: 'Manhã' };
  if (h >= 12 && h < 16.8) return { phase: 'midday', label: 'Tarde' };
  if (h >= 16.8 && h < 19.3) return { phase: 'sunset', label: 'Entardecer' };
  return { phase: 'night', label: 'Noite' };
}

function compute2DOverlayCss(h: number, nightFactor: number, weather: WeatherType): string {
  // Amanhecer dourado suave
  if (h >= 6.5 && h < 8.4) {
    const t = 1 - Math.abs(h - 7.3) / 1.1;
    const alpha = Math.max(0, Math.min(0.16, t * 0.14));
    return `rgba(251, 191, 36, ${alpha.toFixed(3)})`;
  }
  // Pôr do sol quente
  if (h >= 16.8 && h < 19.2) {
    const t = 1 - Math.abs(h - 18.0) / 1.25;
    const alpha = Math.max(0, Math.min(0.24, t * 0.22));
    return `rgba(234, 88, 12, ${alpha.toFixed(3)})`;
  }
  // Noite azul-profunda legível
  if (nightFactor > 0.25) {
    const alpha = Math.min(0.42, (nightFactor - 0.15) * 0.44 + (weather === 'rain' ? 0.06 : 0));
    return `rgba(7, 14, 34, ${alpha.toFixed(3)})`;
  }
  // Dia chuvoso com leve tom frio nublado
  if (weather === 'rain') {
    return 'rgba(30, 58, 95, 0.18)';
  }
  return 'rgba(0, 0, 0, 0)';
}

/**
 * Calcula interpolação suave de cores, posição do sol/lua, estrelas e neblina
 * para o horário atual e clima (zero alocação quando `out` é reutilizado).
 */
export function evaluateEnvironmentLighting(
  timeOfDay: number,
  weather: WeatherType,
  out?: LightingSample
): LightingSample {
  const h = ((timeOfDay % 24) + 24) % 24;

  let prev = KEYFRAMES[0];
  let next = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      prev = KEYFRAMES[i];
      next = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.001, next.hour - prev.hour);
  const t = THREE.MathUtils.clamp((h - prev.hour) / span, 0, 1);

  const sample: LightingSample = out ?? {
    skyColor: new THREE.Color(),
    fogColor: new THREE.Color(),
    fogDensity: 0.0095,
    sunColor: new THREE.Color(),
    sunIntensity: 1.5,
    sunPosition: new THREE.Vector3(),
    moonPosition: new THREE.Vector3(),
    sunVisibility: 1,
    moonVisibility: 0,
    starOpacity: 0,
    hemiSkyColor: new THREE.Color(),
    hemiGroundColor: new THREE.Color(),
    hemiIntensity: 0.9,
    nightFactor: 0,
    cloudTint: new THREE.Color(),
    phase: 'morning',
    phaseLabel: 'Manhã',
    ambientOverlayCss: 'rgba(0, 0, 0, 0)',
  };

  sample.skyColor.copy(_colorA.setHex(prev.sky)).lerp(_colorB.setHex(next.sky), t);
  sample.fogColor.copy(_colorA.setHex(prev.fog)).lerp(_colorB.setHex(next.fog), t);
  sample.sunColor.copy(_colorA.setHex(prev.sunColor)).lerp(_colorB.setHex(next.sunColor), t);
  sample.hemiSkyColor.copy(_colorA.setHex(prev.hemiSky)).lerp(_colorB.setHex(next.hemiSky), t);
  sample.hemiGroundColor.copy(_colorA.setHex(prev.hemiGround)).lerp(_colorB.setHex(next.hemiGround), t);
  sample.cloudTint.copy(_colorA.setHex(prev.cloudTint)).lerp(_colorB.setHex(next.cloudTint), t);

  sample.sunIntensity = THREE.MathUtils.lerp(prev.sunIntensity, next.sunIntensity, t);
  sample.hemiIntensity = THREE.MathUtils.lerp(prev.hemiIntensity, next.hemiIntensity, t);
  sample.nightFactor = THREE.MathUtils.lerp(prev.nightFactor, next.nightFactor, t);

  // Arco solar de leste (+X) para oeste (-X) entre 6h e 18.8h
  const sunArcProgress = THREE.MathUtils.clamp((h - 6.0) / 12.8, 0, 1);
  const sunAngle = sunArcProgress * Math.PI;
  const sunX = Math.cos(sunAngle) * 38;
  const sunY = Math.max(11, Math.sin(sunAngle) * 44);
  const sunZ = 18 + Math.sin(sunAngle) * 6;
  sample.sunPosition.set(sunX, sunY, sunZ);

  // Arco lunar emergindo a leste a partir das 18h até a madrugada
  const moonProgress = h >= 17.5 ? (h - 17.5) / 11.5 : (h + 6.5) / 11.5;
  const moonAngle = THREE.MathUtils.clamp(moonProgress, 0, 1) * Math.PI;
  const moonX = Math.cos(moonAngle) * 42;
  const moonY = Math.max(10, Math.sin(moonAngle) * 36 + 8);
  const moonZ = -34;
  sample.moonPosition.set(moonX, moonY, moonZ);

  // Visibilidade suave de sol, lua e estrelas
  const rawSunVis =
    h >= 6.0 && h <= 18.8
      ? THREE.MathUtils.clamp(Math.sin(sunAngle) * 1.45, 0, 1)
      : 0;
  sample.sunVisibility = weather === 'rain' ? rawSunVis * 0.25 : rawSunVis;
  sample.moonVisibility = THREE.MathUtils.clamp((sample.nightFactor - 0.28) / 0.55, 0, 1);
  const weatherStarMult = weather === 'rain' ? 0.2 : weather === 'breeze' ? 0.85 : 1.0;
  sample.starOpacity =
    THREE.MathUtils.clamp((sample.nightFactor - 0.35) / 0.55, 0, 1) * weatherStarMult;

  // Modulação sutil para clima (chuva leve escurece e aumenta neblina suavemente)
  if (weather === 'rain') {
    sample.skyColor.lerp(_rainTint, 0.45);
    sample.fogColor.lerp(_rainTint, 0.5);
    sample.cloudTint.lerp(_rainTint, 0.45);
    sample.sunIntensity *= 0.65;
    sample.hemiIntensity *= 0.85;
    sample.fogDensity = 0.0135;
  } else if (weather === 'breeze') {
    sample.fogDensity = 0.0102;
  } else {
    sample.fogDensity = 0.0088;
  }

  const phaseInfo = getDayPhase(h);
  sample.phase = phaseInfo.phase;
  sample.phaseLabel = phaseInfo.label;
  sample.ambientOverlayCss = compute2DOverlayCss(h, sample.nightFactor, weather);

  return sample;
}
