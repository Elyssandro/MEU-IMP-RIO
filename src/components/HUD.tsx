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
  User,
  ScanEye,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CornerRightUp,
  Sun,
  CloudRain,
  Wind,
  Users,
  UserPlus,
  Pause,
  Play,
  GraduationCap,
  LayoutGrid,
  Sparkle,
  Building2,
} from 'lucide-react';
import { sound } from '../services/audio';
import {
  CameraPreset,
  EnvironmentSnapshot,
  MinimapEntityData,
  NearbyInteraction,
  ResolvedRenderMode,
  TimeCycleSpeed,
  WorldInteractionAction,
} from '../types/graphics';
import { CityMinimap } from './CityMinimap';
import appEmblemArt from '../assets/images/empire_app_icon_1798154271361.jpg';

interface HUDProps {
  gameData: GameSaveData;
  activeEvent: DailyEvent | null;
  claimableObjectivesCount: number;
  claimableCampaignCount?: number;
  marketSharePercent?: number;
  canLevelUp: boolean;
  dailyOrderLimit: number;
  onOpenDailyPlanner: () => void;
  onOpenEnterprises: () => void;
  onOpenUpgrades?: () => void;
  onOpenSkills?: () => void;
  onOpenStaff?: () => void;
  onOpenShopOrganizer?: () => void;
  onOpenExpansion?: () => void;
  onStartTutorial?: () => void;
  onOpenAnalytics: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onEndDayNow?: () => void;
  onReturnToMenu: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCenterCamera: () => void;
  onSetCameraPreset?: (preset: CameraPreset) => void;
  getMinimapData?: () => MinimapEntityData | null;
  onPanToWorld?: (x: number, z: number) => void;
  activeCameraPreset: CameraPreset;
  nearbyInteraction: NearbyInteraction | null;
  environmentSnapshot?: EnvironmentSnapshot | null;
  onWorldInteract?: (action: WorldInteractionAction, orderId?: string) => void;
  onVirtualMove?: (forward: number, right: number, sprint?: boolean) => void;
  onTriggerJump?: () => void;
  activeRenderMode: ResolvedRenderMode;
  soundEnabled: boolean;
  onToggleSound: () => void;
  timeCyclePaused?: boolean;
  timeCycleSpeed?: TimeCycleSpeed;
  onToggleTimeCyclePaused?: () => void;
  onToggleTimeCycleSpeed?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  gameData,
  activeEvent,
  claimableObjectivesCount,
  claimableCampaignCount = 0,
  marketSharePercent,
  canLevelUp,
  dailyOrderLimit,
  onOpenDailyPlanner,
  onOpenUpgrades,
  onOpenSkills,
  onOpenStaff,
  onOpenShopOrganizer,
  onOpenExpansion,
  onStartTutorial,
  onOpenAnalytics,
  onOpenSettings,
  onOpenHelp,
  onEndDayNow,
  onReturnToMenu,
  onZoomIn,
  onZoomOut,
  onCenterCamera,
  onSetCameraPreset,
  getMinimapData,
  onPanToWorld,
  activeCameraPreset,
  nearbyInteraction,
  environmentSnapshot,
  onWorldInteract,
  onVirtualMove,
  onTriggerJump,
  activeRenderMode,
  soundEnabled,
  onToggleSound,
  timeCyclePaused = false,
  timeCycleSpeed = 1,
  onToggleTimeCyclePaused,
  onToggleTimeCycleSpeed,
}) => {
  const currentStage = PROPERTY_STAGES[gameData.currentStageId];
  const progressPercent = Math.round((gameData.completedActions.length / 8) * 100);
  const ordersDoneToday = gameData.ordersCompletedToday || 0;
  const isCharacterMode =
    activeRenderMode === '3d' &&
    (activeCameraPreset === 'third_person' || activeCameraPreset === 'first_person');

  const stopVirtualMove = () => onVirtualMove?.(0, 0, false);

  const cameraButtonClass = (preset: CameraPreset) =>
    `px-2.5 py-1.5 transition-colors text-left flex items-center gap-1.5 cursor-pointer ${
      activeCameraPreset === preset
        ? 'bg-emerald-600/25 text-white'
        : 'text-slate-300 hover:text-white hover:bg-slate-800'
    }`;

  return (
    <>
      {/* Top Bar de 3 Zonas */}
      <header className="absolute top-0 left-0 right-0 z-30 bg-slate-950/95 border-b border-slate-800">
        <div className="flex items-center justify-between gap-3 md:gap-6 px-3 md:px-6 py-2.5">
          {/* Zona 1: Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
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
            <img
              src={appEmblemArt}
              alt=""
              aria-hidden="true"
              className="w-7 h-7 rounded-md border border-amber-400/35 object-cover shrink-0 hidden sm:block"
            />
            <div className="leading-none">
              <span className="block text-sm font-black tracking-tight text-white whitespace-nowrap shrink-0">
                IMPÉRIO COMERCIAL
              </span>
              <span className="hidden sm:block text-[9px] font-bold tracking-[0.18em] text-emerald-400 uppercase mt-0.5">
                Meu Império 3D
              </span>
            </div>
          </div>

          {/* Zona 2: Métricas em linha única (desktop) */}
          <nav
            data-tour="brand-metrics"
            className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-xs font-medium text-slate-300 min-w-0"
          >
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
              <span
                className="font-bold text-emerald-300 truncate max-w-[130px] xl:max-w-[200px]"
                title={ENTERPRISES[gameData.chosenEnterpriseId]?.name}
              >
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
              <span
                className="shrink-0 whitespace-nowrap rounded-full bg-amber-400 px-2 font-bold text-slate-950"
                title="Entregas excelentes seguidas. Cada uma soma 5% na próxima excelente, até 25%."
              >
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

            {marketSharePercent !== undefined && (
              <>
                <span className="text-slate-700 hidden xl:inline" aria-hidden="true">·</span>
                <div
                  className="hidden xl:flex items-center gap-1 whitespace-nowrap shrink-0"
                  title="Sua fatia de mercado no bairro frente aos concorrentes"
                >
                  <span className="text-slate-400">Share:</span>
                  <span className="font-semibold text-amber-300 font-mono-numbers">
                    {marketSharePercent}%
                  </span>
                </div>
              </>
            )}

            {(gameData.suppliesStock ?? 0) > 0 && (
              <>
                <span className="text-slate-700 hidden 2xl:inline" aria-hidden="true">·</span>
                <div
                  className="hidden 2xl:flex items-center gap-1 whitespace-nowrap shrink-0"
                  title="Insumos em estoque (-65% de custo por pedido)"
                >
                  <span className="text-slate-400">Est:</span>
                  <span className="font-semibold text-teal-300 font-mono-numbers">
                    {gameData.suppliesStock}
                  </span>
                </div>
              </>
            )}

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
              <span className="hidden 2xl:inline">Relatório</span>
            </button>

            {onOpenSkills && (
              <button
                data-tour="skills-btn"
                onClick={() => {
                  sound.playClick();
                  onOpenSkills();
                }}
                title="Árvore de Habilidades do Empreendedor (K)"
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold text-amber-200 bg-slate-900 hover:bg-slate-800 border border-amber-700/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-amber-400" />
                <span className="hidden md:inline">Habilidades</span>
              </button>
            )}

            {onOpenStaff && (
              <button
                data-tour="staff-btn"
                onClick={() => {
                  sound.playClick();
                  onOpenStaff();
                }}
                title="Contratar Funcionários: Balconistas e Auxiliares 3D (U)"
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold text-emerald-200 bg-slate-900 hover:bg-slate-800 border border-emerald-700/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">
                  Funcionários{(gameData.hiredStaff?.length || 0) > 0 ? ` (${gameData.hiredStaff!.length})` : ''}
                </span>
              </button>
            )}

            {onOpenShopOrganizer && (
              <button
                data-tour="organizer-btn"
                onClick={() => {
                  sound.playClick();
                  onOpenShopOrganizer();
                }}
                title="Customizar Fachada, Letreiros, Vitrines, Cores e Layout 3D (O)"
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold text-teal-200 bg-slate-900 hover:bg-slate-800 border border-teal-700/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4 text-teal-400" />
                <span className="hidden xl:inline">Fachada 3D</span>
              </button>
            )}

            {onOpenExpansion && (
              <button
                data-tour="expansion-btn"
                onClick={() => {
                  sound.playClick();
                  onOpenExpansion();
                }}
                title="Rede de Filiais & Franquias na Cidade, Concorrência, Estoque & Campanha (X)"
                className="relative hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold text-amber-200 bg-amber-950/50 hover:bg-amber-900/60 border border-amber-600/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-amber-400" />
                <span className="hidden lg:inline">
                  Expansão
                  {(gameData.ownedBranches?.length || 0) + (gameData.ownedFranchises?.length || 0) > 0
                    ? ` (${(gameData.ownedBranches?.length || 0) + (gameData.ownedFranchises?.length || 0)})`
                    : ''}
                </span>
                {claimableCampaignCount > 0 && (
                  <span
                    title={`${claimableCampaignCount} capítulo(s) da campanha prontos para resgate`}
                    className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center ring-2 ring-slate-950"
                  >
                    {claimableCampaignCount}
                  </span>
                )}
              </button>
            )}

            {onOpenUpgrades && (
              <button
                onClick={() => {
                  sound.playClick();
                  onOpenUpgrades();
                }}
                title="Melhorias e Evolução da Empresa"
                className="relative hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold text-sky-300 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-700/60 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-sky-400" />
                <span className="hidden xl:inline">Melhorias</span>
                {canLevelUp && (
                  <span
                    title="Evolução de nível disponível!"
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950"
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
              data-tour="planner-btn"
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
                  className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center ring-2 ring-slate-950"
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
          {onOpenSkills && (
            <button
              onClick={() => {
                sound.playClick();
                onOpenSkills();
              }}
              className="sm:hidden text-amber-300 font-bold underline cursor-pointer shrink-0"
            >
              Habilidades
            </button>
          )}
          {onOpenStaff && (
            <button
              onClick={() => {
                sound.playClick();
                onOpenStaff();
              }}
              className="sm:hidden text-emerald-300 font-bold underline cursor-pointer shrink-0"
            >
              Funcionários
            </button>
          )}
          {onOpenShopOrganizer && (
            <button
              onClick={() => {
                sound.playClick();
                onOpenShopOrganizer();
              }}
              className="sm:hidden text-teal-300 font-bold underline cursor-pointer shrink-0"
            >
              Organizar
            </button>
          )}
          {onOpenExpansion && (
            <button
              onClick={() => {
                sound.playClick();
                onOpenExpansion();
              }}
              className="sm:hidden text-amber-300 font-bold underline cursor-pointer shrink-0"
            >
              Expansão{claimableCampaignCount > 0 ? ` (${claimableCampaignCount})` : ''}
            </button>
          )}
          <button
            onClick={() => {
              sound.playClick();
              onOpenAnalytics();
            }}
            className="sm:hidden text-sky-300 font-bold underline cursor-pointer shrink-0"
          >
            Relatório
          </button>
        </div>
      </header>

      {/* Retícula estática limpa em 1ª Pessoa */}
      {activeRenderMode === '3d' && activeCameraPreset === 'first_person' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center"
        >
          <div className="w-2 h-2 rounded-full border border-white/90 bg-emerald-400/80 shadow-sm" />
        </div>
      )}

      {/* Painel Compacto de Clima, Horário Real (07h-21h), Fila de Clientes & Eventos */}
      <div className="absolute left-3 sm:left-6 top-24 lg:top-16 z-20 flex flex-col gap-2 max-w-[94vw] sm:max-w-lg pointer-events-none">
        {environmentSnapshot && (
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 self-start px-3 py-1.5 rounded-lg bg-slate-950/92 border border-slate-800 text-[11px] text-slate-200 shadow-lg">
            <span
              className="inline-flex items-center gap-1.5 font-mono-numbers font-semibold text-slate-100 whitespace-nowrap"
              title={`${environmentSnapshot.phaseLabel} · Previsão amanhã: ${environmentSnapshot.nextDayWeatherLabel}`}
            >
              {environmentSnapshot.weather === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
              ) : environmentSnapshot.isNight ? (
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
              ) : environmentSnapshot.weather === 'breeze' ? (
                <Wind className="w-3.5 h-3.5 text-teal-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>{environmentSnapshot.formattedTime}</span>
            </span>

            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-300 whitespace-nowrap">
              {environmentSnapshot.weatherLabel}
            </span>

            {onToggleTimeCyclePaused && onToggleTimeCycleSpeed && (
              <div className="inline-flex items-center gap-1 pl-1 ml-0.5 border-l border-slate-800">
                <button
                  onClick={() => {
                    sound.playClick();
                    onToggleTimeCyclePaused();
                  }}
                  title={timeCyclePaused ? 'Retomar relógio do expediente' : 'Pausar relógio do expediente'}
                  aria-label={timeCyclePaused ? 'Retomar relógio do expediente' : 'Pausar relógio do expediente'}
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    timeCyclePaused
                      ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {timeCyclePaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                </button>
                <button
                  onClick={() => {
                    sound.playClick();
                    onToggleTimeCycleSpeed();
                  }}
                  title="Alternar velocidade do ciclo dia e noite (1x / 2x)"
                  aria-label={`Velocidade do relógio ${timeCycleSpeed}x`}
                  className={`px-1.5 py-0.5 rounded font-mono-numbers text-[10px] font-bold transition-colors cursor-pointer ${
                    timeCycleSpeed === 2
                      ? 'bg-emerald-600/30 text-emerald-300 hover:bg-emerald-600/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {timeCycleSpeed}x
                </button>
              </div>
            )}

            {environmentSnapshot.waitingCustomersCount > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-400 whitespace-nowrap">
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {environmentSnapshot.waitingCustomersCount}{' '}
                    {environmentSnapshot.waitingCustomersCount === 1 ? 'cliente na fila' : 'clientes na fila'}
                  </span>
                </span>
              </>
            )}
            {environmentSnapshot.hiredEmployeesCount > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-sky-300 font-semibold whitespace-nowrap">
                  {environmentSnapshot.hiredEmployeesCount}{' '}
                  {environmentSnapshot.hiredEmployeesCount === 1 ? 'funcionário' : 'funcionários'}
                </span>
              </>
            )}
          </div>
        )}

        {activeEvent && (
          <div
            className={`pointer-events-auto px-3.5 py-2 rounded-xl border shadow-xl text-xs flex items-start gap-2.5 ${
              activeEvent.tone === 'warning'
                ? 'bg-amber-950/95 border-amber-500/50 text-amber-100'
                : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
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
          <div className="pointer-events-auto px-3 py-1.5 rounded-lg bg-sky-950/95 border border-sky-500/50 text-sky-100 text-[11px] font-semibold shadow-lg">
            Expediente ativo: {ordersDoneToday}/{dailyOrderLimit} pedidos atendidos hoje (atenda o próximo cliente no balcão ou encerre o dia).
          </div>
        )}
      </div>

      {/* Prompt Contextual de Interação Direta no Mundo 3D (1ª e 3ª Pessoa) */}
      {isCharacterMode && nearbyInteraction && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-20 sm:bottom-16 z-20 flex items-center gap-2 max-w-[92vw]">
          <button
            onClick={() => {
              sound.playClick();
              onWorldInteract?.(nearbyInteraction.action, nearbyInteraction.orderId);
            }}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-950/95 hover:bg-slate-900 border border-emerald-500/70 shadow-2xl text-left transition-colors cursor-pointer"
          >
            <span className="px-2 py-1 rounded-md bg-emerald-500 text-slate-950 font-extrabold text-xs shrink-0">
              E
            </span>
            <div className="min-w-0">
              <span className="block text-xs font-bold text-white leading-tight truncate">
                {nearbyInteraction.label}
              </span>
              <span className="block text-[11px] text-emerald-300 leading-tight mt-0.5 truncate max-w-[260px] sm:max-w-[340px]">
                {nearbyInteraction.subtitle}
              </span>
            </div>
          </button>

          {nearbyInteraction.secondaryAction && (
            <button
              onClick={() => {
                sound.playClick();
                onWorldInteract?.(nearbyInteraction.secondaryAction!.action);
              }}
              className="hidden sm:flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 shadow-xl text-xs font-bold text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-100 text-[10px]">Q</span>
              <span>{nearbyInteraction.secondaryAction.label}</span>
            </button>
          )}
        </div>
      )}

      {/* Controles Direcionais Touch / Em Tela no Modo Personagem */}
      {isCharacterMode && onVirtualMove && (
        <div
          aria-label="Controles de movimento do personagem"
          className="absolute left-4 bottom-16 sm:bottom-14 z-20 flex items-end gap-2 select-none touch-none"
        >
          <div className="grid grid-cols-3 gap-1 bg-slate-950/90 border border-slate-800 p-1.5 rounded-xl shadow-lg">
            <div />
            <button
              type="button"
              aria-label="Andar para frente"
              onPointerDown={() => onVirtualMove(1, 0, false)}
              onPointerUp={stopVirtualMove}
              onPointerLeave={stopVirtualMove}
              onPointerCancel={stopVirtualMove}
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-emerald-600 text-white cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Andar para esquerda"
              onPointerDown={() => onVirtualMove(0, -1, false)}
              onPointerUp={stopVirtualMove}
              onPointerLeave={stopVirtualMove}
              onPointerCancel={stopVirtualMove}
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-emerald-600 text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Andar para trás"
              onPointerDown={() => onVirtualMove(-1, 0, false)}
              onPointerUp={stopVirtualMove}
              onPointerLeave={stopVirtualMove}
              onPointerCancel={stopVirtualMove}
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-emerald-600 text-white cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Andar para direita"
              onPointerDown={() => onVirtualMove(0, 1, false)}
              onPointerUp={stopVirtualMove}
              onPointerLeave={stopVirtualMove}
              onPointerCancel={stopVirtualMove}
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-emerald-600 text-white cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {onTriggerJump && (
            <button
              type="button"
              aria-label="Pular"
              onClick={() => onTriggerJump()}
              className="h-10 px-3 flex items-center gap-1 rounded-xl bg-slate-950/90 hover:bg-slate-800 active:bg-emerald-600 border border-slate-800 text-[11px] font-bold text-slate-200 shadow-lg cursor-pointer"
            >
              <CornerRightUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>Pular</span>
            </button>
          )}
        </div>
      )}

      {/* Minimapa Urbano Interativo no canto superior direito */}
      {getMinimapData && onPanToWorld && (
        <div className="absolute right-3 sm:right-6 top-24 lg:top-16 z-20 pointer-events-none">
          <CityMinimap
            getMinimapData={getMinimapData}
            onPanToWorld={onPanToWorld}
            onCenterProperty={onCenterCamera}
            businessName={gameData.businessName}
            ownedBranchIds={(gameData.ownedBranches ?? []).map((b) => b.id)}
          />
        </div>
      )}

      {/* Controles Flutuantes da Câmera & Perspectivas 1ª/3ª Pessoa */}
      <aside data-tour="camera-controls" className="absolute right-4 bottom-6 z-20 flex flex-col gap-2">
        {onSetCameraPreset && (
          <div className="flex flex-col bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden text-[10px] font-bold">
            {activeRenderMode === '3d' && (
              <>
                <button
                  onClick={() => {
                    sound.playClick();
                    onSetCameraPreset('third_person');
                  }}
                  title="Personagem em 3ª Pessoa (4 ou V)"
                  className={cameraButtonClass('third_person')}
                >
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  <span>3ª Pessoa</span>
                </button>
                <button
                  onClick={() => {
                    sound.playClick();
                    onSetCameraPreset('first_person');
                  }}
                  title="Personagem em 1ª Pessoa (5 ou V)"
                  className={`${cameraButtonClass('first_person')} border-t border-slate-800`}
                >
                  <ScanEye className="w-3.5 h-3.5 text-cyan-400" />
                  <span>1ª Pessoa</span>
                </button>
              </>
            )}
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('isometric');
              }}
              title="Câmera 3D Isométrica (1)"
              className={`${cameraButtonClass('isometric')} ${activeRenderMode === '3d' ? 'border-t border-slate-800' : ''}`}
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
              className={`${cameraButtonClass('front')} border-t border-slate-800`}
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
              className={`${cameraButtonClass('top')} border-t border-slate-800`}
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
            title={isCharacterMode ? 'Reposicionar Personagem na Entrada (C)' : 'Centralizar no Meu Imóvel (C)'}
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

          {onStartTutorial && (
            <button
              onClick={() => {
                sound.playClick();
                onStartTutorial();
              }}
              title="Iniciar Tutorial Interativo Guiado"
              aria-label="Iniciar tutorial interativo guiado"
              className="p-2.5 text-emerald-400 hover:text-emerald-300 hover:bg-slate-800 transition-colors border-l border-slate-800 flex-1 flex items-center justify-center cursor-pointer"
            >
              <Sparkle className="w-4 h-4" />
            </button>
          )}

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
          isCharacterMode ? (
            <>
              <span className="text-emerald-400 font-semibold">
                {activeCameraPreset === 'first_person' ? '1ª Pessoa' : '3ª Pessoa'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Andar: WASD</span>
              <span aria-hidden="true">·</span>
              <span>Correr: Shift</span>
              <span aria-hidden="true">·</span>
              <span>Pular: Espaço</span>
              <span aria-hidden="true">·</span>
              <span>Olhar: Arraste</span>
              <span aria-hidden="true">·</span>
              <span>Alternar Câmera: V</span>
              <span aria-hidden="true">·</span>
              <span>Interagir: E</span>
            </>
          ) : (
            <>
              <span>Modo 3D</span>
              <span aria-hidden="true">·</span>
              <span>Girar: Botão esquerdo</span>
              <span aria-hidden="true">·</span>
              <span>Mover: Botão direito ou WASD</span>
              <span aria-hidden="true">·</span>
              <span>Personagem (3ª/1ª): V</span>
              <span aria-hidden="true">·</span>
              <span>Clique no imóvel para planejar</span>
            </>
          )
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
