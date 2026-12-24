/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { excellentStreak } from '../game/streak';
import { DailyEvent, GameSaveData } from '../types/game';
import { PROPERTY_STAGES, ENTERPRISES, BUSINESS_LEVELS } from '../game/constants';
import {
  ZoomIn,
  ZoomOut,
  Crosshair,
  Volume2,
  VolumeX,
  ClipboardList,
  HelpCircle,
  Home,
  Layers,
  Compass,
  Eye,
  Sliders,
  BarChart3,
  Sparkles,
  AlertTriangle,
  Moon,
} from 'lucide-react';
import { sound } from '../services/audio';
import { CameraPreset, ResolvedRenderMode } from '../types/graphics';

interface HUDProps {
  gameData: GameSaveData;
  activeEvent: DailyEvent | null;
  claimableObjectivesCount: number;
  canLevelUp: boolean;
  dailyOrderLimit: number;
  onOpenDailyPlanner: () => void;
  onOpenEnterprises: () => void;
  onOpenUpgrades?: () => void;
  onOpenAnalytics: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onEndDayNow?: () => void;
  onReturnToMenu: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCenterCamera: () => void;
  onSetCameraPreset?: (preset: CameraPreset) => void;
  activeRenderMode: ResolvedRenderMode;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  gameData,
  activeEvent,
  claimableObjectivesCount,
  canLevelUp,
  dailyOrderLimit,
  onOpenDailyPlanner,
  onOpenUpgrades,
  onOpenAnalytics,
  onOpenSettings,
  onOpenHelp,
  onEndDayNow,
  onReturnToMenu,
  onZoomIn,
  onZoomOut,
  onCenterCamera,
  onSetCameraPreset,
  activeRenderMode,
  soundEnabled,
  onToggleSound,
}) => {
  const currentStage = PROPERTY_STAGES[gameData.currentStageId];
  const progressPercent = Math.round((gameData.completedActions.length / 8) * 100);
  const ordersDoneToday = gameData.ordersCompletedToday || 0;

  return (
    <>
      {/* Top Bar de 3 Zonas */}
      <header className="absolute top-0 left-0 right-0 z-30 bg-slate-950/95 border-b border-slate-800">
        <div className="flex items-center justify-between gap-3 md:gap-6 px-3 md:px-6 py-2.5">
          {/* Zona 1: Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => {
                sound.playClick();
                onReturnToMenu();
              }}
              title="Menu Principal"
              aria-label="Voltar ao menu principal"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
            <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              MEU IMPÉRIO
            </span>
          </div>

          {/* Zona 2: Métricas em linha única (desktop) */}
          <nav className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-xs font-medium text-slate-300 min-w-0">
            <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
              <span className="text-slate-400">Saldo:</span>
              <span className="font-bold text-emerald-400 font-mono-numbers text-sm">
                R$ {gameData.money.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <span className="text-slate-700" aria-hidden="true">·</span>

            <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
              <span className="text-slate-400">Dia</span>
              <span className="font-semibold text-slate-200 font-mono-numbers">
                {gameData.day}
              </span>
              <span className="hidden xl:inline text-slate-400 font-mono-numbers">
                (Mês {gameData.month})
              </span>
            </div>

            <span className="text-slate-700" aria-hidden="true">·</span>

            <div className="flex items-center gap-1 min-w-0">
              <span className="font-bold text-emerald-300 truncate max-w-[130px] xl:max-w-[200px]" title={ENTERPRISES[gameData.chosenEnterpriseId]?.name}>
                {ENTERPRISES[gameData.chosenEnterpriseId]?.name || 'Empresa'}
              </span>
            </div>

            <span className="text-slate-700" aria-hidden="true">·</span>

            <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
              <span className="text-slate-400">Rep:</span>
              <span className="font-semibold text-amber-300 font-mono-numbers">
                {gameData.reputation ?? 50}
              </span>
            </div>

            {excellentStreak(gameData.history) > 0 && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-400 px-2 font-bold text-slate-950" title="Entregas excelentes seguidas. Cada uma soma 5% na próxima excelente, até 25%.">
                🔥 {excellentStreak(gameData.history)} em sequência
              </span>
            )}

            <span className="text-slate-700" aria-hidden="true">·</span>

            <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
              <span className="text-slate-400 hidden xl:inline">Imóvel:</span>
              <span className="font-semibold text-sky-300">
                {currentStage.id}. {currentStage.name}
              </span>
              <span className="text-[11px] text-slate-400 font-mono-numbers">({progressPercent}%)</span>
            </div>

            <span className="text-slate-700" aria-hidden="true">·</span>

            <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
              <span className="font-semibold text-emerald-300">
                Nv. {gameData.businessLevel || 1}
              </span>
              <span className="hidden 2xl:inline text-slate-400 font-normal">
                ({BUSINESS_LEVELS[gameData.businessLevel || 1]?.title || 'Iniciante'})
              </span>
            </div>

            {gameData.loans && gameData.loans.length > 0 && (
              <>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <div className="flex items-center gap-1 text-red-400 font-mono-numbers whitespace-nowrap shrink-0">
                  <span>-R$ {gameData.loans.reduce((acc, l) => acc + l.dailyInstallment, 0).toFixed(0)}/d</span>
                </div>
              </>
            )}
          </nav>

          {/* Zona 3: Ações Primárias */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden text-right pr-1">
              <span className="block text-[10px] text-slate-400 leading-none">Saldo</span>
              <span className="font-bold text-emerald-400 font-mono-numbers text-xs">
                R$ {gameData.money.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                onOpenAnalytics();
              }}
              title="Relatório Financeiro & Histórico"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span className="hidden xl:inline">Relatório</span>
            </button>

            {onOpenUpgrades && (
              <button
                onClick={() => {
                  sound.playClick();
                  onOpenUpgrades();
                }}
                className="relative hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-sky-300 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-700/60 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-sky-400" />
                <span>Melhorias</span>
                {canLevelUp && (
                  <span
                    title="Evolução de nível disponível!"
                    className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-slate-950 animate-pulse"
                  />
                )}
              </button>
            )}

            {ordersDoneToday > 0 && onEndDayNow && (
              <button
                onClick={() => {
                  sound.playClick();
                  onEndDayNow();
                }}
                title="Fechar o expediente e avançar para o próximo dia"
                className="px-3 py-2 text-xs font-bold text-amber-200 bg-amber-950/70 hover:bg-amber-900/80 border border-amber-600/60 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <Moon className="w-3.5 h-3.5 text-amber-400" />
                <span>Encerrar Dia</span>
              </button>
            )}

            <button
              onClick={() => {
                sound.playClick();
                onOpenDailyPlanner();
              }}
              className="relative px-3.5 sm:px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-md shadow-emerald-950/40 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Planejar o Dia</span>
              {claimableObjectivesCount > 0 && (
                <span
                  title={`${claimableObjectivesCount} recompensa(s) de objetivo pronta(s) para resgate`}
                  className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center ring-2 ring-slate-950 animate-bounce"
                >
                  {claimableObjectivesCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Barra Compacta Mobile/Tablet */}
        <div className="lg:hidden flex items-center justify-between gap-3 px-3 py-1.5 bg-slate-900/90 border-t border-slate-800/80 text-[11px] text-slate-300 overflow-x-auto">
          <span className="whitespace-nowrap font-mono-numbers">Dia {gameData.day}</span>
          <span className="text-slate-700">·</span>
          <span className="whitespace-nowrap text-amber-300 font-mono-numbers">Rep {gameData.reputation ?? 50}</span>
          {excellentStreak(gameData.history) > 0 && (
            <span className="whitespace-nowrap font-bold text-amber-300">🔥 {excellentStreak(gameData.history)}</span>
          )}
          <span className="text-slate-700">·</span>
          <span className="whitespace-nowrap text-sky-300">
            Est. {currentStage.id}/5 ({progressPercent}%)
          </span>
          <span className="text-slate-700">·</span>
          <span className="whitespace-nowrap text-emerald-300">Nv. {gameData.businessLevel || 1}</span>
          <button
            onClick={() => {
              sound.playClick();
              onOpenAnalytics();
            }}
            className="sm:hidden text-emerald-400 font-bold underline cursor-pointer shrink-0"
          >
            Relatório
          </button>
        </div>
      </header>

      {/* Pílula de Evento Diário & Pedidos Restantes */}
      {(activeEvent || (ordersDoneToday > 0 && ordersDoneToday < dailyOrderLimit)) && (
        <div className="absolute left-3 sm:left-6 top-24 lg:top-16 z-20 flex flex-col gap-2 max-w-md pointer-events-none">
          {activeEvent && (
            <div
              className={`pointer-events-auto px-3.5 py-2 rounded-xl border shadow-xl backdrop-blur-xs text-xs flex items-start gap-2.5 ${
                activeEvent.tone === 'warning'
                  ? 'bg-amber-950/90 border-amber-500/50 text-amber-100'
                  : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-100'
              }`}
            >
              {activeEvent.tone === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div>
                <span className="font-bold block leading-tight">
                  Evento do Dia: {activeEvent.title}
                </span>
                <span className="text-[11px] opacity-90">{activeEvent.effectSummary}</span>
              </div>
            </div>
          )}

          {ordersDoneToday > 0 && ordersDoneToday < dailyOrderLimit && (
            <div className="pointer-events-auto px-3 py-1.5 rounded-lg bg-sky-950/90 border border-sky-500/50 text-sky-100 text-[11px] font-semibold shadow-lg">
              Expediente ativo: {ordersDoneToday}/{dailyOrderLimit} pedidos atendidos hoje (você pode aceitar mais ou encerrar o dia).
            </div>
          )}
        </div>
      )}

      {/* Controles Flutuantes da Câmera & Sistema 3D */}
      <aside className="absolute right-4 bottom-6 z-20 flex flex-col gap-2">
        {onSetCameraPreset && (
          <div className="flex flex-col bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden text-[10px] font-bold">
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('isometric');
              }}
              title="Câmera 3D Isométrica (1)"
              className="px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-sky-400" />
              <span>3D Isométrica</span>
            </button>
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('front');
              }}
              title="Vista Frontal da Fachada (2)"
              className="px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border-t border-slate-800 text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-400" />
              <span>Vista Fachada</span>
            </button>
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('top');
              }}
              title="Vista Aérea Top-Down (3)"
              className="px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border-t border-slate-800 text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              <span>Vista Aérea</span>
            </button>
          </div>
        )}

        <div className="flex flex-col bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden">
          <button
            onClick={() => {
              sound.playClick();
              onZoomIn();
            }}
            title="Aproximar Câmera (+)"
            className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onZoomOut();
            }}
            title="Afastar Câmera (-)"
            className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border-t border-slate-800 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onCenterCamera();
            }}
            title="Centralizar no Meu Imóvel (C)"
            className="p-2.5 text-sky-400 hover:text-sky-300 hover:bg-slate-800 transition-colors border-t border-slate-800 cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        <div className="flex bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden">
          <button
            onClick={() => {
              sound.playClick();
              onToggleSound();
            }}
            title={soundEnabled ? 'Desativar Som' : 'Ativar Som'}
            aria-label={soundEnabled ? 'Desativar Som' : 'Ativar Som'}
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors flex-1 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onOpenSettings();
            }}
            title="Configurações, Gráficos e Backup"
            aria-label="Abrir configurações gráficas e backup"
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors border-l border-slate-800 flex-1 flex items-center justify-center cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-sky-400" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onOpenHelp();
            }}
            title="Ajuda e Instruções"
            aria-label="Abrir ajuda e instruções"
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors border-l border-slate-800 flex-1 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Dica de Navegação no rodapé */}
      <div className="absolute left-6 bottom-4 z-20 pointer-events-none hidden sm:flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950/90 px-3 py-1.5 rounded-md border border-slate-800">
        {activeRenderMode === '3d' ? (
          <>
            <span>Modo 3D</span>
            <span aria-hidden="true">·</span>
            <span>Girar: Botão esquerdo</span>
            <span aria-hidden="true">·</span>
            <span>Mover: Botão direito ou WASD</span>
            <span aria-hidden="true">·</span>
            <span>Zoom: Scroll</span>
            <span aria-hidden="true">·</span>
            <span>Clique no imóvel para planejar</span>
          </>
        ) : (
          <>
            <span>Modo 2D Compatível</span>
            <span aria-hidden="true">·</span>
            <span>Arraste ou WASD para mover</span>
            <span aria-hidden="true">·</span>
            <span>Scroll ou pinça para zoom</span>
            <span aria-hidden="true">·</span>
            <span>Clique no imóvel para planejar</span>
          </>
        )}
      </div>
    </>
  );
};
