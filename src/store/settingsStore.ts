/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { z } from 'zod';
import {
  GraphicsCapabilities,
  GraphicsQuality,
  GraphicsRuntimeStatus,
  GraphicsSettings,
  RenderMode,
  ResolvedRenderMode,
  TimeCycleSpeed,
} from '../types/graphics';
import { SaveSlotId } from '../services/db';
import { detectGraphicsCapabilities } from '../game/graphics/compatibility';

const SETTINGS_STORAGE_KEY = 'meu_imperio_settings_v1';

const PersistedSettingsSchema = z.object({
  renderMode: z.enum(['auto', '3d', '2d']).default('auto'),
  quality: z.enum(['auto', 'low', 'medium', 'high']).default('auto'),
  dynamicResolution: z.boolean().default(true),
  reducedMotion: z.boolean().default(false),
  highContrast: z.boolean().default(false),
  textScale: z.enum(['normal', 'large']).default('normal'),
  weatherEffectsEnabled: z.boolean().default(true),
  timeCyclePaused: z.boolean().default(false),
  timeCycleSpeed: z.union([z.literal(1), z.literal(2)]).default(1),
  soundEnabled: z.boolean().default(true),
  activeSlotId: z.enum(['slot_1', 'slot_2', 'slot_3']).default('slot_1'),
});

type PersistedSettings = z.infer<typeof PersistedSettingsSchema>;

function loadPersistedSettings(): PersistedSettings {
  const defaultReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fallback: PersistedSettings = {
    renderMode: 'auto',
    quality: 'auto',
    dynamicResolution: true,
    reducedMotion: defaultReduced,
    highContrast: false,
    textScale: 'normal',
    weatherEffectsEnabled: !defaultReduced,
    timeCyclePaused: false,
    timeCycleSpeed: 1,
    soundEnabled: true,
    activeSlotId: 'slot_1',
  };

  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = PersistedSettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

function persistSettings(next: PersistedSettings) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignorar indisponibilidade de storage
  }
}

function applyAccessibilityClasses(settings: Pick<GraphicsSettings, 'highContrast' | 'textScale' | 'reducedMotion'>) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('high-contrast', settings.highContrast);
  root.classList.toggle('text-scale-large', settings.textScale === 'large');
  root.classList.toggle('reduce-motion', settings.reducedMotion);
}

interface SettingsState extends GraphicsSettings {
  soundEnabled: boolean;
  activeSlotId: SaveSlotId;
  capabilities: GraphicsCapabilities;
  runtimeStatus: GraphicsRuntimeStatus;
  activeRenderMode: ResolvedRenderMode;
  runtimeMessage: string | null;
  currentFps: number | null;
  resolutionScale: number;

  setRenderMode: (mode: RenderMode) => void;
  setQuality: (quality: GraphicsQuality) => void;
  setDynamicResolution: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setHighContrast: (enabled: boolean) => void;
  setTextScale: (scale: 'normal' | 'large') => void;
  setWeatherEffectsEnabled: (enabled: boolean) => void;
  setTimeCyclePaused: (paused: boolean) => void;
  setTimeCycleSpeed: (speed: TimeCycleSpeed) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setActiveSlotId: (slotId: SaveSlotId) => void;
  setRuntimeState: (
    status: GraphicsRuntimeStatus,
    activeRenderMode: ResolvedRenderMode,
    message?: string | null
  ) => void;
  setPerformanceSample: (fps: number, resolutionScale: number) => void;
  refreshCapabilities: () => void;
}

const initial = loadPersistedSettings();
const initialCaps = detectGraphicsCapabilities();
applyAccessibilityClasses(initial);

function extractPersisted(state: SettingsState): PersistedSettings {
  return {
    renderMode: state.renderMode,
    quality: state.quality,
    dynamicResolution: state.dynamicResolution,
    reducedMotion: state.reducedMotion,
    highContrast: state.highContrast,
    textScale: state.textScale,
    weatherEffectsEnabled: state.weatherEffectsEnabled,
    timeCyclePaused: state.timeCyclePaused,
    timeCycleSpeed: state.timeCycleSpeed,
    soundEnabled: state.soundEnabled,
    activeSlotId: state.activeSlotId,
  };
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...initial,
  capabilities: initialCaps,
  runtimeStatus: 'loading',
  activeRenderMode: initial.renderMode === '2d' ? '2d' : initialCaps.recommendedMode,
  runtimeMessage: null,
  currentFps: null,
  resolutionScale: 1.0,

  setRenderMode: (renderMode) => {
    set({ renderMode });
    persistSettings(extractPersisted(get()));
  },
  setQuality: (quality) => {
    set({ quality });
    persistSettings(extractPersisted(get()));
  },
  setDynamicResolution: (dynamicResolution) => {
    set({ dynamicResolution });
    persistSettings(extractPersisted(get()));
  },
  setReducedMotion: (reducedMotion) => {
    set({ reducedMotion });
    applyAccessibilityClasses(get());
    persistSettings(extractPersisted(get()));
  },
  setHighContrast: (highContrast) => {
    set({ highContrast });
    applyAccessibilityClasses(get());
    persistSettings(extractPersisted(get()));
  },
  setTextScale: (textScale) => {
    set({ textScale });
    applyAccessibilityClasses(get());
    persistSettings(extractPersisted(get()));
  },
  setWeatherEffectsEnabled: (weatherEffectsEnabled) => {
    set({ weatherEffectsEnabled });
    persistSettings(extractPersisted(get()));
  },
  setTimeCyclePaused: (timeCyclePaused) => {
    set({ timeCyclePaused });
    persistSettings(extractPersisted(get()));
  },
  setTimeCycleSpeed: (timeCycleSpeed) => {
    set({ timeCycleSpeed });
    persistSettings(extractPersisted(get()));
  },
  setSoundEnabled: (soundEnabled) => {
    set({ soundEnabled });
    persistSettings(extractPersisted(get()));
  },
  setActiveSlotId: (activeSlotId) => {
    set({ activeSlotId });
    persistSettings(extractPersisted(get()));
  },
  setRuntimeState: (runtimeStatus, activeRenderMode, runtimeMessage = null) => {
    set({ runtimeStatus, activeRenderMode, runtimeMessage });
  },
  setPerformanceSample: (currentFps, resolutionScale) => {
    set({ currentFps, resolutionScale });
  },
  refreshCapabilities: () => {
    const capabilities = detectGraphicsCapabilities(true);
    set({ capabilities });
  },
}));
