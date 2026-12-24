/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Layers, Loader2, RefreshCw } from 'lucide-react';
import {
  CameraPreset,
  EnvironmentSnapshot,
  ISceneRenderer,
  MinimapEntityData,
  NearbyInteraction,
  RendererSyncState,
  ResolvedRenderMode,
  WorldInteractionAction,
} from '../types/graphics';
import {
  resolveEffectiveQuality,
  resolveRenderMode,
} from '../game/graphics/compatibility';
import { CityRenderer } from '../game/renderer';
import { CityRenderer3D } from '../game/renderer3d';
import { useSettingsStore } from '../store/settingsStore';

export interface SceneViewportHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  centerOnProperty: () => void;
  pan: (dx: number, dy: number) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  getCameraPreset: () => CameraPreset;
  getMinimapData: () => MinimapEntityData | null;
  panToWorld: (x: number, z: number) => void;
  setVirtualMoveInput: (forward: number, right: number, sprint?: boolean) => void;
  triggerJump: () => void;
  triggerInteract: () => void;
}

interface SceneViewportProps {
  syncState: RendererSyncState;
  initialCameraPreset?: CameraPreset;
  inputBlocked?: boolean;
  onPropertyClick: () => void;
  onCameraPresetChange?: (preset: CameraPreset) => void;
  onNearbyInteractionChange?: (interaction: NearbyInteraction | null) => void;
  onWorldInteract?: (action: WorldInteractionAction, orderId?: string) => void;
  onEnvironmentChange?: (snapshot: EnvironmentSnapshot) => void;
  onStaffCompleteOrder?: (orderId: string, staffName: string, staffScore: number) => void;
  viewportRef: React.MutableRefObject<SceneViewportHandle | null>;
}

export const SceneViewport: React.FC<SceneViewportProps> = ({
  syncState,
  initialCameraPreset = 'third_person',
  inputBlocked = false,
  onPropertyClick,
  onCameraPresetChange,
  onNearbyInteractionChange,
  onWorldInteract,
  onEnvironmentChange,
  onStaffCompleteOrder,
  viewportRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<ISceneRenderer | null>(null);
  const syncStateRef = useRef<RendererSyncState>(syncState);
  const onPropertyClickRef = useRef(onPropertyClick);
  const onCameraPresetChangeRef = useRef(onCameraPresetChange);
  const onNearbyInteractionChangeRef = useRef(onNearbyInteractionChange);
  const onWorldInteractRef = useRef(onWorldInteract);
  const onEnvironmentChangeRef = useRef(onEnvironmentChange);
  const onStaffCompleteOrderRef = useRef(onStaffCompleteOrder);
  const initialPresetRef = useRef(initialCameraPreset);

  syncStateRef.current = syncState;
  onPropertyClickRef.current = onPropertyClick;
  onCameraPresetChangeRef.current = onCameraPresetChange;
  onNearbyInteractionChangeRef.current = onNearbyInteractionChange;
  onWorldInteractRef.current = onWorldInteract;
  onEnvironmentChangeRef.current = onEnvironmentChange;
  onStaffCompleteOrderRef.current = onStaffCompleteOrder;

  const renderMode = useSettingsStore((s) => s.renderMode);
  const quality = useSettingsStore((s) => s.quality);
  const dynamicResolution = useSettingsStore((s) => s.dynamicResolution);
  const capabilities = useSettingsStore((s) => s.capabilities);
  const runtimeStatus = useSettingsStore((s) => s.runtimeStatus);
  const runtimeMessage = useSettingsStore((s) => s.runtimeMessage);
  const setRenderMode = useSettingsStore((s) => s.setRenderMode);
  const setRuntimeState = useSettingsStore((s) => s.setRuntimeState);
  const setPerformanceSample = useSettingsStore((s) => s.setPerformanceSample);

  const [forcedFallback2D, setForcedFallback2D] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const targetMode: ResolvedRenderMode = forcedFallback2D
    ? '2d'
    : resolveRenderMode(renderMode, capabilities);

  useEffect(() => {
    if (renderMode !== 'auto') {
      setForcedFallback2D(false);
    }
  }, [renderMode]);

  // Expor controles imperativos estáveis para HUD e atalhos de teclado
  useEffect(() => {
    viewportRef.current = {
      zoomIn: () => rendererRef.current?.setZoom(0.2),
      zoomOut: () => rendererRef.current?.setZoom(-0.2),
      centerOnProperty: () => rendererRef.current?.centerOnProperty(),
      pan: (dx, dy) => rendererRef.current?.pan(dx, dy),
      setCameraPreset: (preset) => rendererRef.current?.setCameraPreset(preset),
      getCameraPreset: () => rendererRef.current?.getCameraPreset?.() ?? 'isometric',
      getMinimapData: () => rendererRef.current?.getMinimapData() || null,
      panToWorld: (x, z) => rendererRef.current?.panToWorld?.(x, z),
      setVirtualMoveInput: (forward, right, sprint) =>
        rendererRef.current?.setVirtualMoveInput?.(forward, right, sprint),
      triggerJump: () => rendererRef.current?.triggerJump?.(),
      triggerInteract: () => rendererRef.current?.triggerInteract?.(),
    };
    return () => {
      viewportRef.current = null;
    };
  }, [viewportRef]);

  // Bloquear entrada de personagem quando um modal estiver aberto
  useEffect(() => {
    rendererRef.current?.setInputBlocked?.(inputBlocked);
  }, [inputBlocked]);

  // Inicializar e gerenciar ciclo de vida do motor 3D ou 2D fallback em canvas dedicado
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let activeRenderer: ISceneRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let cleanupPointers: (() => void) | null = null;

    const mountFreshCanvas = (): HTMLCanvasElement => {
      container.innerHTML = '';
      const canvas = document.createElement('canvas');
      canvas.className = 'w-full h-full block cursor-grab active:cursor-grabbing outline-none touch-none';
      canvas.style.touchAction = 'none';
      canvas.setAttribute('aria-label', 'Cenário urbano da empresa');
      container.appendChild(canvas);
      return canvas;
    };

    const attachPointerInteractions = (canvas: HTMLCanvasElement, renderer: ISceneRenderer) => {
      const activePointers = new Map<number, { x: number; y: number }>();
      let primaryPointerId: number | null = null;
      let startPos = { x: 0, y: 0 };
      let lastPos = { x: 0, y: 0 };
      let totalDrag = 0;
      let lastPinchDist = 0;

      const onPointerDown = (e: PointerEvent) => {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 1) {
          primaryPointerId = e.pointerId;
          startPos = { x: e.clientX, y: e.clientY };
          lastPos = { x: e.clientX, y: e.clientY };
          totalDrag = 0;
        } else if (activePointers.size === 2) {
          const pts = Array.from(activePointers.values());
          lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          totalDrag = 999;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 2 && renderer.mode === '2d') {
          const pts = Array.from(activePointers.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (lastPinchDist > 0) {
            const delta = (dist - lastPinchDist) * 0.004;
            renderer.setZoom(delta);
          }
          lastPinchDist = dist;
          return;
        }

        if (e.pointerId === primaryPointerId) {
          const dx = e.clientX - lastPos.x;
          const dy = e.clientY - lastPos.y;
          totalDrag += Math.hypot(dx, dy);
          if (renderer.mode === '2d') {
            renderer.pan(dx, dy);
          }
          lastPos = { x: e.clientX, y: e.clientY };
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const wasPrimary = e.pointerId === primaryPointerId;
        const distFromStart = Math.hypot(e.clientX - startPos.x, e.clientY - startPos.y);
        activePointers.delete(e.pointerId);

        if (activePointers.size < 2) {
          lastPinchDist = 0;
        }
        if (wasPrimary) {
          if (totalDrag < 10 && distFromStart < 10) {
            renderer.handleClick(e.clientX, e.clientY);
          }
          primaryPointerId = null;
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (renderer.mode !== '2d') return;
        e.preventDefault();
        renderer.setZoom(e.deltaY > 0 ? -0.14 : 0.14);
      };

      canvas.addEventListener('pointerdown', onPointerDown, { passive: true });
      canvas.addEventListener('pointermove', onPointerMove, { passive: true });
      canvas.addEventListener('pointerup', onPointerUp, { passive: true });
      canvas.addEventListener('pointercancel', onPointerUp, { passive: true });
      canvas.addEventListener('wheel', onWheel, { passive: false });

      return () => {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
      };
    };

    const start2DFallback = (reason?: string) => {
      if (cancelled) return;
      try {
        const canvas2d = mountFreshCanvas();
        const renderer2d = new CityRenderer(canvas2d);
        const effectiveQuality = resolveEffectiveQuality(quality, capabilities);
        renderer2d.onPropertyClick = () => onPropertyClickRef.current();
        renderer2d.onEnvironmentChange = (snapshot) => {
          if (!cancelled) onEnvironmentChangeRef.current?.(snapshot);
        };
        renderer2d.setQuality(effectiveQuality, false);
        renderer2d.syncGameState(syncStateRef.current);
        renderer2d.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
        renderer2d.start();

        activeRenderer = renderer2d;
        rendererRef.current = renderer2d;
        cleanupPointers = attachPointerInteractions(canvas2d, renderer2d);

        onCameraPresetChangeRef.current?.('isometric');
        onNearbyInteractionChangeRef.current?.(null);
        setRuntimeState(reason ? 'fallback_2d' : 'ready', '2d', reason ?? null);
      } catch (err) {
        console.warn('Falha ao inicializar fallback 2D:', err);
        setRuntimeState('error', '2d', 'Não foi possível iniciar o renderizador gráfico.');
      }
    };

    const boot = () => {
      setRuntimeState('loading', targetMode, null);
      const effectiveQuality = resolveEffectiveQuality(quality, capabilities);

      try {
        if (targetMode === '3d') {
          const canvas3d = mountFreshCanvas();
          const renderer3d = new CityRenderer3D(canvas3d, {
            quality: effectiveQuality,
            dynamicResolution,
            capabilities,
            callbacks: {
              onPropertyClick: () => onPropertyClickRef.current(),
              onCameraPresetChange: (preset) => {
                if (!cancelled) onCameraPresetChangeRef.current?.(preset);
              },
              onNearbyInteractionChange: (interaction) => {
                if (!cancelled) onNearbyInteractionChangeRef.current?.(interaction);
              },
              onWorldInteract: (action, orderId) => {
                if (!cancelled) onWorldInteractRef.current?.(action, orderId);
              },
              onEnvironmentChange: (snapshot) => {
                if (!cancelled) onEnvironmentChangeRef.current?.(snapshot);
              },
              onStaffCompleteOrder: (orderId, staffName, staffScore) => {
                if (!cancelled) onStaffCompleteOrderRef.current?.(orderId, staffName, staffScore);
              },
              onContextLost: () => {
                if (!cancelled) {
                  setRuntimeState(
                    'context_lost',
                    '3d',
                    'Contexto gráfico WebGL pausado pelo navegador. Tentando recuperar...'
                  );
                }
              },
              onContextRestored: () => {
                if (!cancelled) {
                  setRuntimeState('ready', '3d', null);
                }
              },
              onPerformanceSample: (fps, scale) => {
                if (!cancelled) {
                  setPerformanceSample(fps, scale);
                }
              },
              onFatalError: () => {
                if (!cancelled) {
                  setForcedFallback2D(true);
                }
              },
            },
          });

          renderer3d.syncGameState(syncStateRef.current);
          renderer3d.setCameraPreset(initialPresetRef.current);
          renderer3d.setInputBlocked(inputBlocked);
          renderer3d.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
          renderer3d.start();

          activeRenderer = renderer3d;
          rendererRef.current = renderer3d;
          cleanupPointers = attachPointerInteractions(canvas3d, renderer3d);

          setRuntimeState('ready', '3d', null);
        } else {
          start2DFallback(
            forcedFallback2D
              ? 'Modo 2D de compatibilidade ativado automaticamente após indisponibilidade do WebGL.'
              : undefined
          );
        }
      } catch (err) {
        console.warn('Falha ao iniciar motor 3D, ativando fallback 2D seguro:', err);
        if (!cancelled) {
          start2DFallback(
            'WebGL indisponível neste dispositivo. Modo 2D ativado automaticamente.'
          );
        }
      }

      if (!cancelled && activeRenderer && typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (entry && activeRenderer) {
            activeRenderer.resize(entry.contentRect.width, entry.contentRect.height);
          }
        });
        resizeObserver.observe(container);
      }
    };

    boot();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      cleanupPointers?.();
      activeRenderer?.dispose();
      rendererRef.current = null;
      container.innerHTML = '';
    };
  }, [targetMode, capabilities, forcedFallback2D, reloadNonce]);

  // Sincronizar alterações de qualidade e resolução dinâmica sem recriar o contexto WebGL
  useEffect(() => {
    if (!rendererRef.current) return;
    const effectiveQuality = resolveEffectiveQuality(quality, capabilities);
    rendererRef.current.setQuality(effectiveQuality, dynamicResolution);
  }, [quality, dynamicResolution, capabilities]);

  // Sincronizar estado do jogo com o renderer ativo
  useEffect(() => {
    rendererRef.current?.syncGameState(syncState);
  }, [syncState]);

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />

      {runtimeStatus === 'loading' && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/90 pointer-events-none"
        >
          <div className="flex flex-col items-center gap-3 px-6 py-5 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl">
            <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
            <div className="text-center">
              <p className="text-sm font-bold text-white">
                Carregando cenário {targetMode === '3d' ? '3D' : '2D'}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Preparando iluminação, personagem e a cidade...
              </p>
            </div>
          </div>
        </div>
      )}

      {runtimeStatus === 'context_lost' && (
        <div
          role="alert"
          className="absolute inset-x-4 bottom-20 sm:bottom-16 z-20 mx-auto max-w-md rounded-xl bg-slate-900 border border-amber-500/40 p-4 shadow-2xl"
        >
          <p className="text-xs font-bold text-amber-300 mb-1">
            Contexto gráfico WebGL interrompido
          </p>
          <p className="text-xs text-slate-300 mb-3">
            {runtimeMessage || 'Aguardando restauração da GPU. Seu progresso continua intacto.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setRenderMode('2d');
                setForcedFallback2D(true);
              }}
              className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Alternar para Modo 2D</span>
            </button>
            <button
              onClick={() => setReloadNonce((n) => n + 1)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reiniciar 3D</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
