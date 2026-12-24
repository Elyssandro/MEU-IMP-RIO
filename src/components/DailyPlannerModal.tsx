/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ActiveLoan,
  DailyEvent,
  GameSaveData,
  RestorationAction,
  TemporaryJob,
  EnterpriseDefinition,
  LoanPlan,
  GameObjective,
  CustomerOrder,
  StaffCandidate,
} from '../types/game';
import {
  RESTORATION_ACTIONS,
  TEMPORARY_JOBS,
  ENTERPRISES,
  LOAN_PLANS,
  GAME_OBJECTIVES,
  BUSINESS_LEVELS,
  STAFF_ROSTER,
  generateDailyOrders,
} from '../game/constants';
import {
  BusinessBonuses,
  calculateEarlyLoanPayoff,
  computeStaffBonuses,
  getClaimableObjectives,
  getEffectiveJobPay,
  getEffectiveRenovationCost,
  isObjectiveAchieved,
} from '../game/economy';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';
import {
  getNextDayWeather,
  getWeatherForDay,
  getWeatherLabel,
} from '../game/graphics/environmentCycle';
import {
  Wrench,
  Briefcase,
  Store,
  DollarSign,
  Target,
  CheckCircle2,
  Lock,
  AlertCircle,
  X,
  Coins,
  Sparkles,
  Award,
  Layers,
  Gamepad2,
  Users,
  UserPlus,
  UserMinus,
  Package,
  Play,
  Pause,
  AlertTriangle,
  Moon,
} from 'lucide-react';

interface DailyPlannerModalProps {
  gameData: GameSaveData;
  activeEvent: DailyEvent | null;
  bonuses: BusinessBonuses;
  onClose: () => void;
  onExecuteRestoration: (action: RestorationAction) => void;
  onExecuteSpecializedRenovation: (renovation: EnterpriseDefinition['specializedRenovation']) => void;
  onExecuteJob: (job: TemporaryJob) => void;
  onExecuteBusinessCycle: () => void;
  onTakeLoan: (loan: LoanPlan) => void;
  onPayoffLoan: (loan: ActiveLoan) => void;
  onClaimObjective: (objective: GameObjective) => void;
  onAcceptOrder?: (order: CustomerOrder) => void;
  onEndDayNow?: () => void;
  onOpenUpgrades?: () => void;
  onOpenStaff?: () => void;
  onHireStaff?: (candidate: StaffCandidate) => void;
  onDismissStaff?: (candidate: StaffCandidate) => void;
  autoServeByStaff?: boolean;
  onToggleAutoServe?: () => void;
}

export const DailyPlannerModal: React.FC<DailyPlannerModalProps> = ({
  gameData,
  activeEvent,
  bonuses,
  onClose,
  onExecuteRestoration,
  onExecuteSpecializedRenovation,
  onExecuteJob,
  onExecuteBusinessCycle,
  onTakeLoan,
  onPayoffLoan,
  onClaimObjective,
  onAcceptOrder,
  onEndDayNow,
  onOpenUpgrades,
  onOpenStaff,
  onHireStaff,
  onDismissStaff,
  autoServeByStaff = true,
  onToggleAutoServe,
}) => {
  const enterprise: EnterpriseDefinition = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES['grafica'];
  const spec = enterprise.specializedRenovation;
  const isSpecCompleted = gameData.specializedActionsCompleted?.includes(spec.id);
  const isSpecPrereqMet = gameData.completedActions.includes(spec.prerequisiteActionId);
  const effectiveSpecCost = getEffectiveRenovationCost(spec.cost, activeEvent);
  const canExecuteSpec = !isSpecCompleted && isSpecPrereqMet && gameData.money >= effectiveSpecCost;

  // Prontidão para operação comercial da empresa
  const isBusinessReady = isSpecCompleted && gameData.currentStageId >= 5;
  const ordersDoneToday = gameData.ordersCompletedToday || 0;
  const claimableCount = getClaimableObjectives(gameData).length;
  const todayWeatherLabel = getWeatherLabel(getWeatherForDay(gameData.day));
  const tomorrowForecast = getNextDayWeather(gameData.day);

  const [activeTab, setActiveTab] = useState<'reformas' | 'trabalhos' | 'operacao' | 'funcionarios' | 'financas' | 'objetivos'>(
    () => (isBusinessReady ? 'operacao' : 'reformas')
  );
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);
  const [confirmDismissStaffId, setConfirmDismissStaffId] = useState<string | null>(null);
  const hiredStaffIds = gameData.hiredStaff || [];
  const staffSummary = computeStaffBonuses(hiredStaffIds);

  // Helper para checar pré-requisitos de reformas gerais
  const checkPrerequisitesMet = (action: RestorationAction): { met: boolean; missing: string[] } => {
    const missing: string[] = [];
    for (const prereqId of action.prerequisites) {
      if (!gameData.completedActions.includes(prereqId)) {
        const found = RESTORATION_ACTIONS.find((a) => a.id === prereqId);
        missing.push(found ? found.name : prereqId);
      }
    }
    return { met: missing.length === 0, missing };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-emerald-400">
              <span>DIA {gameData.day}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-bold">{enterprise.name}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400 font-normal">
                {bonuses.dailyOrderLimit > 1 && isBusinessReady
                  ? `Até ${bonuses.dailyOrderLimit} pedidos/dia`
                  : '1 ação principal por dia'}
              </span>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-sky-300/90 font-normal hidden sm:inline">
                Hoje: {todayWeatherLabel} · Amanhã: {tomorrowForecast.label}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Painel de Planejamento Diário
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="block text-[11px] text-slate-400">Saldo Disponível</span>
              <span className="text-base font-bold text-emerald-400 font-mono-numbers">
                R$ {gameData.money.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Banner de Evento Diário (se ativo) */}
        {activeEvent && (
          <div
            className={`px-6 py-2.5 border-b text-xs flex items-center justify-between gap-3 ${
              activeEvent.tone === 'warning'
                ? 'bg-amber-950/50 border-amber-800/60 text-amber-100'
                : 'bg-emerald-950/50 border-emerald-800/60 text-emerald-100'
            }`}
          >
            <div className="flex items-center gap-2">
              {activeEvent.tone === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>
                <strong>{activeEvent.title}:</strong> {activeEvent.description}
              </span>
            </div>
            <span className="font-bold whitespace-nowrap hidden sm:inline">{activeEvent.effectSummary}</span>
          </div>
        )}

        {/* Abas Segmentadas */}
        <div className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 py-2.5 bg-slate-950 border-b border-slate-800 shrink-0">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('reformas');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'reformas'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 text-sky-400" />
            <span>Obras & Reformas</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('trabalhos');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'trabalhos'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
            <span>Trabalhos Temporários</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('operacao');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'operacao'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-amber-400" />
            <span>Operação</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('funcionarios');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'funcionarios'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Funcionários ({hiredStaffIds.length}/{STAFF_ROSTER.length})
            </span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('financas');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'financas'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5 text-green-400" />
            <span>Crédito</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('objetivos');
            }}
            className={`relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'objetivos'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Target className="w-3.5 h-3.5 text-indigo-400" />
            <span>Objetivos ({gameData.claimedObjectiveIds?.length || 0}/8)</span>
            {claimableCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold leading-none">
                +{claimableCount}
              </span>
            )}
          </button>
        </div>

        {/* Conteúdo com Rolagem */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* ABA 1: REFORMAS */}
          {activeTab === 'reformas' && (() => {
            const selectedRestoration = RESTORATION_ACTIONS.find((a) => a.id === selectedActionId);
            const isSelectedSpec = selectedActionId === spec.id;
            const hasSelection = Boolean(selectedRestoration || isSelectedSpec);

            const selectedName = isSelectedSpec ? spec.name : selectedRestoration?.name;
            const selectedBaseCost = isSelectedSpec ? spec.cost : selectedRestoration?.cost || 0;
            const selectedCost = getEffectiveRenovationCost(selectedBaseCost, activeEvent);
            const selectedVisual = isSelectedSpec ? spec.visualEffectDescription : selectedRestoration?.visualEffectDescription;

            const currentCompletedCount = gameData.completedActions.length;
            const currentPct = Math.round((currentCompletedCount / 8) * 100);
            const projectedCompletedCount = isSelectedSpec ? currentCompletedCount : currentCompletedCount + 1;
            const projectedPct = Math.min(100, Math.round((projectedCompletedCount / 8) * 100));
            const projectedBalance = Number((gameData.money - selectedCost).toFixed(2));
            const hasMoneyForSelected = gameData.money >= selectedCost;

            return (
              <div className="space-y-5">
                {/* BARRA DE PRÉ-VISUALIZAÇÃO / SIMULAÇÃO DE IMPACTO (Requisito da tarefa) */}
                {hasSelection && (
                  <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-sky-950/70 via-slate-900 to-emerald-950/40 border-2 border-sky-500 shadow-xl shadow-sky-950/50 animate-in fade-in duration-200">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-800">
                      <div>
                        <span className="text-[10px] font-bold text-sky-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Simulação & Análise de Impacto da Obra</span>
                        </span>
                        <h3 className="text-base font-bold text-white mt-0.5">{selectedName}</h3>
                      </div>

                      <button
                        onClick={() => setSelectedActionId(null)}
                        className="text-xs text-slate-400 hover:text-white px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                      >
                        Desmarcar Seleção
                      </button>
                    </div>

                    {/* Barra de Progresso com Preenchimento Dinâmico e Gradiente Pulsante */}
                    <div className="space-y-1.5 mb-4">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-300">Progresso Físico da Edificação:</span>
                        <span className="font-mono-numbers text-sky-300">
                          {currentPct}% <span className="text-slate-500">→</span>{' '}
                          <strong className="text-emerald-400">{projectedPct}%</strong>{' '}
                          {!isSelectedSpec && (
                            <span className="text-sky-400 text-[11px] font-normal">
                              (+{projectedPct - currentPct}%)
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="relative w-full h-4 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        {/* Camada Atual (Verde) */}
                        <div
                          className="absolute top-0.5 bottom-0.5 left-0.5 bg-emerald-500 rounded-full transition-all duration-500 ease-out"
                          style={{ width: `${currentPct}%` }}
                        />
                        {/* Camada Projetada com Animação de Preenchimento Pulsante */}
                        {!isSelectedSpec && (
                          <div
                            className="absolute top-0.5 bottom-0.5 bg-sky-400/90 rounded-full animate-pulse transition-all duration-500 ease-out"
                            style={{
                              left: `${currentPct}%`,
                              width: `${Math.max(0, projectedPct - currentPct)}%`,
                              backgroundImage:
                                'repeating-linear-gradient(45deg, rgba(255,255,255,0.15), rgba(255,255,255,0.15) 8px, transparent 8px, transparent 16px)',
                            }}
                          />
                        )}
                      </div>
                      <span className="block text-[10px] text-slate-400">
                        {isSelectedSpec
                          ? 'A reforma especializada prepara as instalações vitais para a operação do segmento escolhido.'
                          : `Conclui a ação selecionada (${projectedCompletedCount}/8 ações totais da estrutura).`}
                      </span>
                    </div>

                    {/* Previsão Financeira */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-slate-950/80 rounded-lg border border-slate-800/80 mb-4 text-xs">
                      <div>
                        <span className="text-slate-400 text-[11px] block">Saldo Atual</span>
                        <span className="font-bold text-white font-mono-numbers">
                          R$ {gameData.money.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[11px] block">Custo da Reforma</span>
                        <span className="font-bold text-red-400 font-mono-numbers">
                          -R$ {selectedCost.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[11px] block">Saldo Restante Previsto</span>
                        <span
                          className={`font-bold font-mono-numbers ${
                            projectedBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          R$ {projectedBalance.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Consequência Visual */}
                    <div className="p-2.5 bg-sky-950/40 rounded-lg border border-sky-800/40 text-xs text-sky-200 mb-4 flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-sky-300">Impacto Visual no Imóvel:</strong> {selectedVisual}
                      </div>
                    </div>

                    {/* Botão de Confirmação Definitiva */}
                    <div className="flex items-center justify-end gap-3">
                      <button
                        onClick={() => setSelectedActionId(null)}
                        className="px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>

                      <button
                        disabled={!hasMoneyForSelected}
                        onClick={() => {
                          if (isSelectedSpec) {
                            onExecuteSpecializedRenovation(spec);
                          } else if (selectedRestoration) {
                            onExecuteRestoration(selectedRestoration);
                          }
                          setSelectedActionId(null);
                        }}
                        className={`px-5 py-2.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 shadow-lg ${
                          hasMoneyForSelected
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-emerald-950/50 hover:scale-[1.02]'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Wrench className="w-4 h-4" />
                        <span>Confirmar e Executar Reforma Hoje (Consome 1 Ação)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Card Destaque: Reforma Estrutural Específica do Segmento */}
                <div
                  onClick={() => {
                    if (!isSpecCompleted) {
                      sound.playClick();
                      setSelectedActionId(spec.id);
                    }
                  }}
                  className={`p-4 sm:p-5 rounded-xl transition-all cursor-pointer ${
                    selectedActionId === spec.id
                      ? 'bg-sky-950/60 border-2 border-sky-400 ring-2 ring-sky-500/30'
                      : 'bg-gradient-to-r from-sky-950/40 via-slate-900 to-slate-900 border border-sky-600/50 hover:border-sky-400/80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 bg-sky-500/20 text-sky-400 rounded-md">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div>
                        <span className="text-[10px] font-bold text-sky-400 uppercase tracking-widest block">
                          EXIGÊNCIA ESTRUTURAL ESPECÍFICA ({enterprise.name.toUpperCase()})
                        </span>
                        <h3 className="text-base font-bold text-white">{spec.name}</h3>
                      </div>
                    </div>

                    <div className="text-right">
                      {!isSpecCompleted && effectiveSpecCost < spec.cost && (
                        <span className="text-[11px] text-slate-500 line-through font-mono-numbers mr-1.5">
                          R$ {spec.cost.toFixed(2)}
                        </span>
                      )}
                      <span className="text-sm font-bold font-mono-numbers text-emerald-400">
                        {isSpecCompleted ? 'Concluída' : `R$ ${effectiveSpecCost.toFixed(2)}`}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 mb-3 leading-relaxed">
                    {spec.description}
                  </p>

                  <div className="text-[11px] text-sky-200 bg-sky-950/60 p-2.5 rounded-lg border border-sky-800/40 mb-3">
                    <strong>Impacto no Canvas:</strong> {spec.visualEffectDescription}
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
                    <span className="text-[11px] text-slate-400">
                      {!isSpecPrereqMet
                        ? 'Requer primeiro concluir: Consertar Rede Elétrica ou Pintura.'
                        : isSpecCompleted
                        ? 'Infraestrutura exclusiva instalada com sucesso!'
                        : 'Clique para simular e confirmar esta obra.'}
                    </span>

                    {isSpecCompleted ? (
                      <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 py-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Reforma Especializada Instalada</span>
                      </div>
                    ) : (
                      <button
                        disabled={!canExecuteSpec}
                        onClick={(e) => {
                          e.stopPropagation();
                          sound.playClick();
                          setSelectedActionId(spec.id);
                        }}
                        className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 ${
                          canExecuteSpec
                            ? selectedActionId === spec.id
                              ? 'bg-sky-500 text-white'
                              : 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shadow-md'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Wrench className="w-4 h-4" />
                        <span>
                          {selectedActionId === spec.id
                            ? 'Obra em Simulação'
                            : 'Simular Reforma Especializada'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Reformas Básicas do Imóvel */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                    Reformas Básicas da Edificação ({gameData.completedActions.length}/8)
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {RESTORATION_ACTIONS.map((action) => {
                      const isCompleted = gameData.completedActions.includes(action.id);
                      const { met, missing } = checkPrerequisitesMet(action);
                      const effectiveCost = getEffectiveRenovationCost(action.cost, activeEvent);
                      const hasMoney = gameData.money >= effectiveCost;
                      const canExecute = !isCompleted && met && hasMoney;
                      const isSelected = selectedActionId === action.id;

                      return (
                        <div
                          key={action.id}
                          onClick={() => {
                            if (!isCompleted && met) {
                              sound.playClick();
                              setSelectedActionId(action.id);
                            }
                          }}
                          className={`p-4 rounded-xl border transition-all flex flex-col justify-between cursor-pointer ${
                            isSelected
                              ? 'bg-sky-950/40 border-sky-400 ring-2 ring-sky-500/40 shadow-lg'
                              : isCompleted
                              ? 'bg-emerald-950/20 border-emerald-800/40 text-slate-300'
                              : canExecute
                              ? 'bg-slate-800/70 border-slate-700 hover:border-slate-500'
                              : 'bg-slate-900/50 border-slate-800/60 opacity-75'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-semibold text-slate-400 tracking-wide uppercase">
                                {action.category}
                              </span>
                              <span
                                className={`font-mono-numbers text-xs font-bold ${
                                  isCompleted
                                    ? 'text-emerald-400'
                                    : hasMoney
                                    ? 'text-emerald-400'
                                    : 'text-red-400'
                                }`}
                              >
                                {isCompleted ? (
                                  'Concluído'
                                ) : (
                                  <>
                                    {effectiveCost < action.cost && (
                                      <span className="text-[10px] text-slate-500 line-through mr-1">
                                        R$ {action.cost.toFixed(0)}
                                      </span>
                                    )}
                                    R$ {effectiveCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </>
                                )}
                              </span>
                            </div>

                            <h3 className="text-sm font-bold text-white mb-1 flex items-center gap-1.5">
                              {isCompleted && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                              <span>{action.name}</span>
                            </h3>

                            <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                              {action.description}
                            </p>

                            <div className="mb-2 text-[11px] text-sky-300/90 bg-sky-950/30 p-2 rounded-md border border-sky-900/40">
                              <strong>Visual:</strong> {action.visualEffectDescription}
                            </div>

                            {!met && !isCompleted && (
                              <div className="mb-2 text-[11px] text-amber-400 bg-amber-950/30 p-2 rounded-md border border-amber-900/40 flex items-start gap-1.5">
                                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>Requer primeiro: {missing.join(', ')}</span>
                              </div>
                            )}

                            {met && !hasMoney && !isCompleted && (
                              <div className="mb-2 text-[11px] text-red-400 bg-red-950/30 p-2 rounded-md border border-red-900/40 flex items-center gap-1.5">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Faltam R$ {(effectiveCost - gameData.money).toFixed(2)}. Faça bicos para arrecadar.</span>
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-800">
                            {isCompleted ? (
                              <div className="text-xs font-semibold text-emerald-400 flex items-center justify-center gap-1 py-1">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Reforma Realizada</span>
                              </div>
                            ) : (
                              <button
                                disabled={!canExecute}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  sound.playClick();
                                  setSelectedActionId(action.id);
                                }}
                                className={`w-full py-2 px-3 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                                  canExecute
                                    ? isSelected
                                      ? 'bg-sky-500 text-white'
                                      : 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shadow-sm'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Wrench className="w-3.5 h-3.5" />
                                <span>
                                  {isSelected ? 'Simulando Obra (Ver Acima)' : 'Simular & Executar Reforma'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ABA 2: TRABALHOS TEMPORÁRIOS */}
          {activeTab === 'trabalhos' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-300">
                <span className="font-semibold text-emerald-400">Trabalhos Diários:</span> Realize serviços temporários para levantar recursos e pagar as reformas da sua empresa. Consome a ação do dia.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {TEMPORARY_JOBS.map((job) => {
                  const effectivePay = getEffectiveJobPay(job.basePay, activeEvent);
                  const isBoosted = effectivePay > job.basePay;
                  return (
                  <div
                    key={job.id}
                    className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 hover:border-emerald-500/50 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                          {job.category}
                        </span>
                        <div className="text-right">
                          {isBoosted && (
                            <span className="text-[10px] text-slate-500 line-through font-mono-numbers mr-1">
                              R$ {job.basePay.toFixed(0)}
                            </span>
                          )}
                          <span className="text-xs font-bold text-emerald-400 font-mono-numbers">
                            +R$ {effectivePay.toFixed(2)}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            + até R$ {job.maxTip.toFixed(2)} bônus
                          </span>
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-white mb-1">{job.title}</h3>
                      <span className="block text-[11px] text-slate-400 mb-2 font-medium">
                        Contratante: {job.employer}
                      </span>

                      <p className="text-xs text-slate-300 mb-3 leading-relaxed">
                        {job.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-800">
                      <button
                        onClick={() => onExecuteJob(job)}
                        className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Coins className="w-4 h-4" />
                        <span>Trabalhar Hoje e Receber Diária</span>
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ABA 3: OPERAÇÃO DO NEGÓCIO PRÓPRIO */}
          {activeTab === 'operacao' && (
            <div className="space-y-5">
              {/* Header com Nível Empresarial e Acesso a Melhorias */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider bg-emerald-950/60 px-2 py-0.5 rounded-sm border border-emerald-800/40">
                      NÍVEL {gameData.businessLevel || 1}: {BUSINESS_LEVELS[gameData.businessLevel || 1]?.title.toUpperCase() || 'NEGÓCIO INICIANTE'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-xs text-slate-400">
                      Reputação: <strong className="text-amber-300 font-mono-numbers">{gameData.reputation ?? 50}/100</strong>
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-white">{enterprise.name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5 max-w-lg">
                    {enterprise.operationalMechanic.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onOpenStaff && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        onOpenStaff();
                      }}
                      className="px-3.5 py-2 text-xs font-bold text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-700/60 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Users className="w-4 h-4 text-emerald-400" />
                      <span>
                        Equipe 3D{(gameData.hiredStaff?.length || 0) > 0 ? ` (${gameData.hiredStaff!.length})` : ''}
                      </span>
                    </button>
                  )}

                  {onOpenUpgrades && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        onOpenUpgrades();
                      }}
                      className="px-3.5 py-2 text-xs font-bold text-sky-300 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-700/60 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Layers className="w-4 h-4 text-sky-400" />
                      <span>Melhorias da Empresa</span>
                    </button>
                  )}

                  <div className="text-right pl-2 border-l border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Status</span>
                    <span className={`font-bold text-xs ${isBusinessReady ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {isBusinessReady ? 'Portas Abertas' : 'Em Preparação'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Checklist de Abertura */}
              {!isBusinessReady ? (
                <div className="p-5 bg-slate-900 border border-amber-800/40 rounded-xl space-y-4">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wide">
                    <AlertCircle className="w-4 h-4" />
                    <span>Requisitos Pendentes para Iniciar Vendas e Minigames</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                      <span>1. Concluir Reforma Estrutural Específica ({spec.name})</span>
                      <span className={isSpecCompleted ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                        {isSpecCompleted ? 'Concluída' : 'Pendente'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                      <span>2. Estágio 5: Fachada & Letreiro Comercial</span>
                      <span className={gameData.currentStageId >= 5 ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                        {gameData.currentStageId >= 5 ? 'Concluído' : `Estágio Atual: ${gameData.currentStageId}/5`}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    Assim que concluir estas melhorias, você poderá receber pedidos diários reais de clientes com minigames interativos onde seu capricho manual e precisão definem seus lucros e reputação.
                  </p>
                </div>
              ) : (
                /* Lista de Pedidos Diários dos Clientes (Minigames) */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-emerald-400" />
                        <span>
                          Fila Diária de Clientes ({gameData.activeOrders?.length || 0} pedidos disponíveis ·{' '}
                          {ordersDoneToday}/{bonuses.dailyOrderLimit} atendidos hoje)
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {bonuses.dailyOrderLimit > 1
                          ? `Sua estrutura permite atender até ${bonuses.dailyOrderLimit} clientes no mesmo dia antes de fechar o expediente.`
                          : 'Cada pedido aceito abre o minigame manual do seu ramo de negócio e encerra o expediente do dia.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 px-2.5 py-1 rounded-md border border-emerald-900/40 font-mono-numbers">
                        Qualidade: +{bonuses.qualityBonusPoints} pts
                      </span>
                      {ordersDoneToday > 0 && onEndDayNow && (
                        <button
                          onClick={() => {
                            sound.playClick();
                            onEndDayNow();
                          }}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Moon className="w-3.5 h-3.5" />
                          <span>Encerrar Dia</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Renderização dos Pedidos */}
                  <div className="grid grid-cols-1 gap-3.5">
                    {(() => {
                      const orders =
                        gameData.activeOrders && gameData.activeOrders.length > 0
                          ? gameData.activeOrders
                          : generateDailyOrders(
                              gameData.chosenEnterpriseId,
                              gameData.businessLevel || 1,
                              gameData.reputation ?? 50,
                              gameData.purchasedUpgrades,
                              activeEvent
                            );

                      return orders.map((order) => {
                        const hasFunds = gameData.money >= order.suppliesCost;
                        const netEst = order.budget - order.suppliesCost;

                        return (
                          <div
                            key={order.id}
                            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                          >
                            <div className="space-y-1.5 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-white">{order.customerName}</span>
                                <span className="text-[10px] font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-sm">
                                  {order.customerType}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-sm ${
                                    order.tolerance === 'Exigente'
                                      ? 'text-red-400 bg-red-950/40 border border-red-800/40'
                                      : order.tolerance === 'Padrão'
                                      ? 'text-sky-400 bg-sky-950/40 border border-sky-800/40'
                                      : 'text-emerald-400 bg-emerald-950/40 border border-emerald-800/40'
                                  }`}
                                >
                                  Exigência: {order.tolerance} (≥{order.minScoreForSuccess})
                                </span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-sm text-sky-300 bg-sky-950/60 border border-sky-800/40 flex items-center gap-1">
                                  <Gamepad2 className="w-3 h-3 text-sky-400" />
                                  <span>2 Técnicas</span>
                                </span>
                              </div>

                              <h5 className="text-xs font-semibold text-slate-200">{order.title}</h5>
                              <p className="text-xs text-slate-400 leading-relaxed">{order.description}</p>

                              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono-numbers">
                                <span className="text-slate-400">
                                  Valor Bruto: <strong className="text-emerald-400">R$ {order.budget.toFixed(2)}</strong>
                                </span>
                                <span className="text-slate-600">·</span>
                                <span className="text-slate-400">
                                  Insumos: <strong className="text-red-400">-R$ {order.suppliesCost.toFixed(2)}</strong>
                                </span>
                                <span className="text-slate-600">·</span>
                                <span className="text-slate-400">
                                  Lucro Base: <strong className="text-sky-300">R$ {netEst.toFixed(2)}</strong>
                                </span>
                                <span className="text-slate-600">·</span>
                                <span className="text-slate-400">
                                  Gorjeta Máx: <strong className="text-amber-400">+R$ {order.tipMax.toFixed(2)}</strong>
                                </span>
                              </div>
                            </div>

                            <div className="w-full md:w-auto shrink-0">
                              <button
                                disabled={!hasFunds}
                                onClick={() => {
                                  sound.playClick();
                                  if (onAcceptOrder) {
                                    onAcceptOrder(order);
                                  }
                                }}
                                className={`w-full md:w-auto px-5 py-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg ${
                                  hasFunds
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-emerald-950/50 hover:scale-[1.02]'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Gamepad2 className="w-4 h-4 text-emerald-300" />
                                <span>Aceitar Pedido & Jogar Minigame</span>
                              </button>
                              {!hasFunds && (
                                <span className="text-[10px] text-red-400 block text-center mt-1">
                                  Falta saldo para os insumos
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  {/* Opção Alternativa Secundária: Ciclo Rápido em Lote */}
                  <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <strong className="text-slate-300 block">Opção Rápida: Ciclo Comercial Passivo</strong>
                      <span className="text-slate-400 text-[11px]">
                        Atender clientela em massa sem minigame manual (-R$ {enterprise.operationalMechanic.costPerCycle.toFixed(2)} insumos).
                      </span>
                    </div>

                    <button
                      disabled={gameData.money < enterprise.operationalMechanic.costPerCycle}
                      onClick={onExecuteBusinessCycle}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shrink-0 ${
                        gameData.money >= enterprise.operationalMechanic.costPerCycle
                          ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer'
                          : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5 text-slate-400" />
                      <span>Executar Ciclo Rápido</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 3B: CONTRATAR FUNCIONÁRIOS (BALCONISTAS & AUXILIARES 3D) */}
          {activeTab === 'funcionarios' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>Contratar Funcionários da Loja 3D</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-numbers">
                    <span>
                      Balconistas: <strong className="text-sky-400">{staffSummary.balconistasCount}/2</strong>
                    </span>
                    <span className="text-slate-700" aria-hidden="true">·</span>
                    <span>
                      Auxiliares: <strong className="text-emerald-400">{staffSummary.auxiliaresCount}/2</strong>
                    </span>
                    <span className="text-slate-700" aria-hidden="true">·</span>
                    <span>
                      Folha:{' '}
                      <strong className="text-amber-300">
                        {formatBRL(Math.round(staffSummary.dailyPayroll * (1 - bonuses.fixedCostDiscountRatio)))}/dia
                      </strong>
                    </span>
                  </div>
                </div>

                {onToggleAutoServe && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onToggleAutoServe();
                    }}
                    className={`px-3 py-2 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoServeByStaff
                        ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300 hover:bg-emerald-900/60'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {autoServeByStaff ? (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Atendimento 3D: Ativo</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-amber-400" />
                        <span>Atendimento 3D: Pausado</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {STAFF_ROSTER.map((candidate) => {
                  const isHired = hiredStaffIds.includes(candidate.id);
                  const currentLevel = gameData.businessLevel || 1;
                  const levelMet = currentLevel >= candidate.minBusinessLevel;
                  const hasMoney = gameData.money >= candidate.hiringCost;
                  const canHire = !isHired && levelMet && hasMoney;
                  const isBalconista = candidate.role === 'balconista';
                  const effectiveSalary = Math.round(
                    candidate.dailySalary * (1 - bonuses.fixedCostDiscountRatio)
                  );
                  const badgeHex = `#${candidate.shirtAccentHex.toString(16).padStart(6, '0')}`;

                  return (
                    <div
                      key={candidate.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between transition-colors ${
                        isHired
                          ? 'bg-emerald-950/20 border-emerald-600/50'
                          : canHire
                          ? 'bg-slate-800/60 border-slate-700 hover:border-slate-500'
                          : 'bg-slate-900/60 border-slate-800 opacity-80'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-white shrink-0"
                              style={{ backgroundColor: badgeHex }}
                            >
                              {isBalconista ? (
                                <Briefcase className="w-4 h-4" />
                              ) : (
                                <Package className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span
                                className={`text-[11px] font-semibold block ${
                                  isBalconista ? 'text-sky-400' : 'text-emerald-400'
                                }`}
                              >
                                {candidate.roleTitle} · Nv. {candidate.minBusinessLevel}+
                              </span>
                              <h4 className="text-sm font-bold text-white truncate">{candidate.name}</h4>
                            </div>
                          </div>

                          {isHired ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Contratado</span>
                            </span>
                          ) : !levelMet ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 shrink-0">
                              <Lock className="w-3 h-3" />
                              <span>Nv. {candidate.minBusinessLevel}</span>
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                          {candidate.description}
                        </p>

                        <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400">Salário diário</span>
                            <span className="font-mono-numbers text-amber-300 font-semibold">
                              -{formatBRL(effectiveSalary)}/dia
                            </span>
                          </div>
                          <p className="text-emerald-300 font-semibold">{candidate.benefits}</p>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                        {isHired ? (
                          confirmDismissStaffId === candidate.id ? (
                            <div className="flex items-center justify-between gap-2 w-full">
                              <span className="text-xs text-amber-300">Dispensar?</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    sound.playClick();
                                    setConfirmDismissStaffId(null);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  onClick={() => {
                                    sound.playClick();
                                    setConfirmDismissStaffId(null);
                                    onDismissStaff?.(candidate);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-red-600 hover:bg-red-500 cursor-pointer"
                                >
                                  Confirmar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <span className="text-[11px] text-slate-400">Ativo na loja 3D</span>
                              <button
                                onClick={() => {
                                  sound.playClick();
                                  setConfirmDismissStaffId(candidate.id);
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-red-300 bg-slate-800 hover:bg-red-950/50 border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                <span>Dispensar</span>
                              </button>
                            </>
                          )
                        ) : (
                          <>
                            <span className="text-xs font-mono-numbers text-slate-300">
                              Custo: <strong className="text-emerald-400">{formatBRL(candidate.hiringCost)}</strong>
                            </span>
                            <button
                              disabled={!canHire}
                              onClick={() => {
                                if (!canHire) return;
                                sound.playStageUpgrade();
                                onHireStaff?.(candidate);
                              }}
                              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                canHire
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>
                                {!levelMet
                                  ? `Requer Nv. ${candidate.minBusinessLevel}`
                                  : hasMoney
                                  ? 'Contratar Funcionário'
                                  : 'Saldo insuficiente'}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ABA 4: FINANÇAS & EMPRÉSTIMOS */}
          {activeTab === 'financas' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-300 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-emerald-400">Linhas de Microcrédito:</span> Obtenha capital para acelerar reformas. Quitar antecipadamente garante <strong>10% de desconto</strong> nos juros restantes!
                </div>
                <div className="text-slate-400 font-mono-numbers shrink-0">
                  Reputação: <strong className="text-white">{gameData.reputation ?? 50}/100</strong>
                </div>
              </div>

              {/* Empréstimos Ativos */}
              {gameData.loans && gameData.loans.length > 0 && (
                <div className="p-4 bg-red-950/20 border border-red-800/40 rounded-xl space-y-2.5">
                  <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                    Empréstimos Ativos em Pagamento
                  </span>
                  {gameData.loans.map((loan) => {
                    const payoffAmount = calculateEarlyLoanPayoff(loan);
                    const canPayoff = gameData.money >= payoffAmount;
                    return (
                      <div
                        key={loan.id}
                        className="p-3 bg-slate-900 rounded-lg border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <strong className="text-white block">{loan.title}</strong>
                          <span className="text-slate-400">
                            Parcela diária: <strong className="text-red-400 font-mono-numbers">R$ {loan.dailyInstallment.toFixed(2)}</strong> ({loan.installmentsRemaining} dias restantes)
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="text-slate-500 block text-[10px]">Saldo Devedor</span>
                            <span className="font-bold text-white font-mono-numbers">
                              R$ {loan.remainingAmount.toFixed(2)}
                            </span>
                          </div>
                          <button
                            disabled={!canPayoff}
                            onClick={() => onPayoffLoan(loan)}
                            className={`px-3 py-2 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                              canPayoff
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Quitar ({`R$ ${payoffAmount.toFixed(2)}`})
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Planos de Crédito Disponíveis */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {LOAN_PLANS.map((plan) => {
                  const hasActive = gameData.loans?.some((l) => l.id === plan.id);
                  const meetsReputation = (gameData.reputation ?? 50) >= plan.minReputation;
                  const meetsStructure =
                    plan.id !== 'emprestimo_mei' || gameData.completedActions.includes('reparar_paredes');
                  const canTake = !hasActive && meetsReputation && meetsStructure;

                  return (
                    <div
                      key={plan.id}
                      className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/80 flex flex-col justify-between"
                    >
                      <div>
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                          {plan.lender}
                        </span>
                        <h4 className="text-sm font-bold text-white mb-2">{plan.title}</h4>

                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-900 mb-3 space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Valor Liberado:</span>
                            <span className="font-bold text-emerald-400 font-mono-numbers">
                              R$ {plan.amount.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Parcelas:</span>
                            <span className="text-white font-mono-numbers">
                              {plan.totalInstallments}x de R$ {plan.dailyInstallment.toFixed(2)}/dia
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Total a Pagar:</span>
                            <span className="text-red-400 font-mono-numbers">
                              R$ {plan.totalRepayment.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                          {plan.requirementsText}
                        </p>
                      </div>

                      <div>
                        <button
                          disabled={!canTake}
                          onClick={() => onTakeLoan(plan)}
                          className={`w-full py-2 px-3 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                            canTake
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-sm'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-4 h-4" />
                          <span>
                            {hasActive
                              ? 'Já Contratado'
                              : !meetsStructure
                              ? 'Requer Alvenaria Reparada'
                              : !meetsReputation
                              ? `Requer Rep ${plan.minReputation}`
                              : `Contratar R$ ${plan.amount}`}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ABA 5: OBJETIVOS OPCIONAIS */}
          {activeTab === 'objetivos' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-300">
                <span className="font-semibold text-emerald-400">Marcos Opcionais:</span> Metas de crescimento empresarial para guiar sua jornada. Concedem bônus em dinheiro e reputação imediata!
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {GAME_OBJECTIVES.map((obj) => {
                  const isClaimed = gameData.claimedObjectiveIds?.includes(obj.id);
                  const isAchieved = isObjectiveAchieved(gameData, obj.id);

                  return (
                    <div
                      key={obj.id}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                        isClaimed
                          ? 'bg-slate-950/40 border-slate-900 opacity-60'
                          : isAchieved
                          ? 'bg-emerald-950/30 border-emerald-500/60 ring-1 ring-emerald-500/30'
                          : 'bg-slate-800/40 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            {obj.category}
                          </span>
                          <span className="text-xs font-mono-numbers font-bold text-emerald-400">
                            +R$ {obj.rewardMoney} · +{obj.rewardReputation} Rep
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-white mb-0.5">{obj.title}</h4>
                        <p className="text-xs text-slate-400">{obj.description}</p>
                      </div>

                      <div>
                        {isClaimed ? (
                          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            Recompensa Resgatada
                          </span>
                        ) : isAchieved ? (
                          <button
                            onClick={() => onClaimObjective(obj)}
                            className="w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-sm"
                          >
                            <Award className="w-4 h-4" />
                            <span>Resgatar Recompensa (+R$ {obj.rewardMoney})</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500 italic block">
                            Em andamento...
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
