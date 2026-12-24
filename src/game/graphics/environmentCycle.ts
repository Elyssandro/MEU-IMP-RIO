/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { DayPhase, WeatherType } from '../../types/graphics';

export interface LightingSample {
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: THREE.Vector3;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  nightFactor: number; // 0 = full day, 1 = full night
  cloudTint: THREE.Color;
  phase: DayPhase;
  phaseLabel: string;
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
    sunIntensity: 0.95,
    hemiSky: 0xfecdd3,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.72,
    nightFactor: 0.55,
    cloudTint: 0xfde68a,
  },
  {
    hour: 8.5,
    sky: 0x254d7a,
    fog: 0x234670,
    sunColor: 0xfff5dc,
    sunIntensity: 1.55,
    hemiSky: 0xbae6fd,
    hemiGround: 0x334155,
    hemiIntensity: 1.02,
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
    hour: 17.5,
    sky: 0x3b2a4a,
    fog: 0x3b2a4a,
    sunColor: 0xfb923c,
    sunIntensity: 1.38,
    hemiSky: 0xfdba74,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.84,
    nightFactor: 0.32,
    cloudTint: 0xfdba74,
  },
  {
    hour: 20.0,
    sky: 0x101a32,
    fog: 0x101a32,
    sunColor: 0xa5b4fc,
    sunIntensity: 0.52,
    hemiSky: 0x4f6d9a,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.54,
    nightFactor: 0.92,
    cloudTint: 0x475569,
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

export function formatSimTime(timeOfDay: number): string {
  const normalized = ((timeOfDay % 24) + 24) % 24;
  const hours = Math.floor(normalized);
  const minutes = Math.floor((normalized - hours) * 60);
  const roundedMinutes = Math.floor(minutes / 5) * 5;
  return `${String(hours).padStart(2, '0')}:${String(roundedMinutes).padStart(2, '0')}`;
}

export function getDayPhase(timeOfDay: number): { phase: DayPhase; label: string } {
  const h = ((timeOfDay % 24) + 24) % 24;
  if (h >= 5 && h < 7.5) return { phase: 'dawn', label: 'Amanhecer' };
  if (h >= 7.5 && h < 12) return { phase: 'morning', label: 'Manhã' };
  if (h >= 12 && h < 16.5) return { phase: 'midday', label: 'Tarde' };
  if (h >= 16.5 && h < 19.5) return { phase: 'sunset', label: 'Entardecer' };
  return { phase: 'night', label: 'Noite' };
}

/**
 * Calcula interpolação suave de cores, posição do sol/lua e neblina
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
    hemiSkyColor: new THREE.Color(),
    hemiGroundColor: new THREE.Color(),
    hemiIntensity: 0.9,
    nightFactor: 0,
    cloudTint: new THREE.Color(),
    phase: 'morning',
    phaseLabel: 'Manhã',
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

  // Arco solar suave de leste (+X) para oeste (-X) entre 6h e 18h; lua à noite
  const isDay = h >= 6 && h <= 18;
  const arcProgress = isDay ? (h - 6) / 12 : ((h + 6) % 24) / 12;
  const arcAngle = arcProgress * Math.PI;
  const sunX = Math.cos(arcAngle) * 34;
  const sunY = Math.max(12, Math.sin(arcAngle) * 44);
  const sunZ = 18 + Math.sin(arcAngle) * 6;
  sample.sunPosition.set(sunX, sunY, sunZ);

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

  return sample;
}
