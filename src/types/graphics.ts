/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EnterpriseId, PropertyStageId, RestorationActionId } from './game';

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type ConcreteGraphicsQuality = 'low' | 'medium' | 'high';
export type RenderMode = 'auto' | '3d' | '2d';
export type ResolvedRenderMode = '3d' | '2d';
export type CameraPreset = 'isometric' | 'front' | 'top';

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
  reputation?: number;
}

export interface SceneRendererCallbacks {
  onPropertyClick?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onPerformanceSample?: (fps: number, resolutionScale: number) => void;
  onFatalError?: (error: Error) => void;
}

export interface MinimapEntityData {
  cameraPos: { x: number; z: number };
  cameraAngle: number;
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
  setQuality(quality: ConcreteGraphicsQuality, dynamicResolution: boolean): void;
  getMinimapData(): MinimapEntityData;
  panToWorld?(x: number, z: number): void;
}
