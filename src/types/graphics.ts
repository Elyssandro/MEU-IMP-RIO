/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CustomerOrder,
  EnterpriseId,
  PropertyStageId,
  RestorationActionId,
  ShopCustomization,
} from './game';

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type ConcreteGraphicsQuality = 'low' | 'medium' | 'high';
export type RenderMode = 'auto' | '3d' | '2d';
export type ResolvedRenderMode = '3d' | '2d';
export type CameraPreset = 'isometric' | 'front' | 'top' | 'third_person' | 'first_person';

export type WeatherType = 'clear' | 'breeze' | 'rain';
export type DayPhase = 'dawn' | 'morning' | 'midday' | 'sunset' | 'night';
export type TimeCycleSpeed = 1 | 2;

export interface EnvironmentSnapshot {
  timeOfDay: number; // 0..24
  formattedTime: string; // e.g. "09:45"
  phase: DayPhase;
  phaseLabel: string;
  weather: WeatherType;
  weatherLabel: string;
  nextDayWeather: WeatherType;
  nextDayWeatherLabel: string;
  isNight: boolean;
  isWorkdayEnd: boolean;
  waitingCustomersCount: number;
  hiredEmployeesCount: number;
}

export type WorldInteractionAction =
  | 'planner'
  | 'upgrades'
  | 'analytics'
  | 'skills'
  | 'staff'
  | 'serve_order'
  | 'end_day';

export interface NearbyInteraction {
  id: string;
  action: WorldInteractionAction;
  label: string;
  subtitle: string;
  orderId?: string;
  secondaryAction?: {
    action: WorldInteractionAction;
    label: string;
  };
}

export type GraphicsRuntimeStatus =
  | 'loading'
  | 'ready'
  | 'context_lost'
  | 'fallback_2d'
  | 'error';

export interface GraphicsCapabilities {
  webgl2: boolean;
  webgl1: boolean;
  hasWebGL: boolean;
  isSoftwareGl: boolean;
  rendererInfo: string;
  maxTextureSize: number;
  maxAnisotropy: number;
  devicePixelRatio: number;
  touchCapable: boolean;
  recommendedQuality: ConcreteGraphicsQuality;
  recommendedMode: ResolvedRenderMode;
}

export interface GraphicsSettings {
  renderMode: RenderMode;
  quality: GraphicsQuality;
  dynamicResolution: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  textScale: 'normal' | 'large';
  weatherEffectsEnabled: boolean;
  timeCyclePaused: boolean;
  timeCycleSpeed: TimeCycleSpeed;
}

export interface RendererSyncState {
  completedActions: RestorationActionId[];
  specializedActionsCompleted: string[];
  chosenEnterpriseId: EnterpriseId;
  currentStage: PropertyStageId;
  businessName: string;
  day: number;
  businessLevel?: 1 | 2 | 3 | 4 | 5;
  purchasedUpgrades?: string[];
  hiredStaff?: string[];
  reputation?: number;
  activeOrders?: CustomerOrder[];
  ordersCompletedToday?: number;
  dailyOrderLimit?: number;
  reducedMotion?: boolean;
  weatherEffectsEnabled?: boolean;
  timeCyclePaused?: boolean;
  timeCycleSpeed?: TimeCycleSpeed;
  autoServeByStaff?: boolean;
  staffSpeedMultiplier?: number;
  shopCustomization?: ShopCustomization;
  shopLayoutSlots?: string[];
  ownedBranchesCount?: number;
}

export interface SceneRendererCallbacks {
  onPropertyClick?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onPerformanceSample?: (fps: number, resolutionScale: number) => void;
  onFatalError?: (error: Error) => void;
  onCameraPresetChange?: (preset: CameraPreset) => void;
  onNearbyInteractionChange?: (interaction: NearbyInteraction | null) => void;
  onWorldInteract?: (action: WorldInteractionAction, orderId?: string) => void;
  onStaffCompleteOrder?: (orderId: string, staffName: string, staffScore: number) => void;
  onEnvironmentChange?: (snapshot: EnvironmentSnapshot) => void;
}

export interface MinimapEntityData {
  cameraPos: { x: number; z: number };
  cameraAngle: number;
  playerPos?: { x: number; z: number };
  pedestrians: Array<{ x: number; z: number }>;
  cars: Array<{ x: number; z: number }>;
  propertyPos: { x: number; z: number };
}

export interface ISceneRenderer {
  readonly mode: ResolvedRenderMode;
  onPropertyClick?: () => void;
  syncGameState(state: RendererSyncState): void;
  start(): void;
  stop(): void;
  resize(width: number, height: number): void;
  dispose(): void;
  centerOnProperty(): void;
  setZoom(delta: number): void;
  pan(dx: number, dy: number): void;
  handleClick(screenX: number, screenY: number): void;
  setCameraPreset(preset: CameraPreset): void;
  getCameraPreset?(): CameraPreset;
  setQuality(quality: ConcreteGraphicsQuality, dynamicResolution: boolean): void;
  getMinimapData(): MinimapEntityData;
  panToWorld?(x: number, z: number): void;
  setVirtualMoveInput?(forward: number, right: number, sprint?: boolean): void;
  triggerJump?(): void;
  triggerInteract?(): void;
  setInputBlocked?(blocked: boolean): void;
}
