/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  GameSaveData,
  RestorationAction,
  TemporaryJob,
  EnterpriseDefinition,
  LoanPlan,
  GameObjective,
  CustomerOrder,
} from '../types/game';
import {
  RESTORATION_ACTIONS,
  TEMPORARY_JOBS,
  PROPERTY_STAGES,
  ENTERPRISES,
  LOAN_PLANS,
  GAME_OBJECTIVES,
  BUSINESS_LEVELS,
  generateDailyOrders,
} from '../game/constants';
import { sound } from '../services/audio';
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
  ArrowRight,
  TrendingUp,
  ShieldAlert,
  Award,
  Layers,
  Gamepad2,
  Users,
} from 'lucide-react';

interface DailyPlannerModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onExecuteRestoration: (action: RestorationAction) => void;
  onExecuteSpecializedRenovation: (renovation: EnterpriseDefinition['specializedRenovation']) => void;
  onExecuteJob: (job: TemporaryJob) => void;
  onExecuteBusinessCycle: () => void;
  onTakeLoan: (loan: LoanPlan) => void;
  onClaimObjective: (objective: GameObjective) => void;
  onAcceptOrder?: (order: CustomerOrder) => void;
  onOpenUpgrades?: () => void;
}

export const DailyPlannerModal: React.FC<DailyPlannerModalProps> = ({
  gameData,
  onClose,
  onExecuteRestoration,
  onExecuteSpecializedRenovation,
  onExecuteJob,
  onExecuteBusinessCycle,
  onTakeLoan,
  onClaimObjective,
  onAcceptOrder,
  onOpenUpgrades,
}) => {
  const [activeTab, setActiveTab] = useState<'reformas' | 'trabalhos' | 'operacao' | 'financas' | 'objetivos'>('reformas');
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);

  const enterprise: EnterpriseDefinition = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES['grafica'];
  const currentStage = PROPERTY_STAGES[gameData.currentStageId];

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

  // Helper para checar a reforma especializada do segmento
  const spec = enterprise.specializedRenovation;
  const isSpecCompleted = gameData.specializedActionsCompleted?.includes(spec.id);
  const isSpecPrereqMet = gameData.completedActions.includes(spec.prerequisiteActionId);
  const canExecuteSpec = !isSpecCompleted && isSpecPrereqMet && gameData.money >= spec.cost;

  // Prontidão para operação comercial da empresa
  const isBusinessReady = isSpecCompleted && gameData.currentStageId >= 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <span>DIA {gameData.day}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-bold">{enterprise.name}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400 font-normal">1 ação principal por dia</span>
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

        {/* Abas Segmentadas */}
        <div className="flex items-center gap-1 px-4 sm:px-6 py-2 bg-slate-950 border-b border-slate-800 overflow-x-auto">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('reformas');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'reformas'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wrench className="w-4 h-4 text-sky-400" />
            <span>Obras & Reformas</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('trabalhos');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'trabalhos'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-4 h-4 text-emerald-400" />
            <span>Trabalhos Temporários</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('operacao');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'operacao'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Store className="w-4 h-4 text-amber-400" />
            <span>Operação do Negócio</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('financas');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'financas'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign className="w-4 h-4 text-green-400" />
            <span>Empréstimos & Crédito</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('objetivos');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'objetivos'
                ? 'bg-slate-800 text-white shadow-xs border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Target className="w-4 h-4 text-indigo-400" />
            <span>Objetivos ({gameData.claimedObjectiveIds?.length || 0}/8)</span>
          </button>
        </div>

        {/* Conteúdo com Rolagem */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* ABA 1: REFORMAS */}
          {activeTab === 'reformas' && (() => {
            // Cálculo da simulação da ação selecionada
            const selectedRestoration = RESTORATION_ACTIONS.find((a) => a.id === selectedActionId);
            const isSelectedSpec = selectedActionId === spec.id;
            const hasSelection = Boolean(selectedRestoration || isSelectedSpec);

            const selectedName = isSelectedSpec ? spec.name : selectedRestoration?.name;
            const selectedCost = isSelectedSpec ? spec.cost : (selectedRestoration?.cost || 0);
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

                    <span className="text-sm font-bold font-mono-numbers text-emerald-400">
                      {isSpecCompleted ? 'Concluída' : `R$ ${spec.cost.toFixed(2)}`}
                    </span>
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
                      const hasMoney = gameData.money >= action.cost;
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
                                {isCompleted
                                  ? 'Concluído'
                                  : `R$ ${action.cost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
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
                                <span>Faltam R$ {(action.cost - gameData.money).toFixed(2)}. Faça bicos para arrecadar.</span>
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
                {TEMPORARY_JOBS.map((job) => (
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
                          <span className="text-xs font-bold text-emerald-400 font-mono-numbers">
                            +R$ {job.basePay.toFixed(2)}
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
                ))}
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

                <div className="flex items-center gap-2 shrink-0">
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
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-emerald-400" />
                        <span>Fila Diária de Clientes ({gameData.activeOrders?.length || 0} pedidos disponíveis)</span>
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Cada pedido aceito consome a ação principal do dia e abre o minigame manual do seu ramo de negócio.
                      </p>
                    </div>

                    <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 px-2 py-1 rounded-md border border-emerald-900/40">
                      Bônus de Qualidade: +{Math.round(((gameData.businessLevel || 1) - 1) * 5 + (gameData.purchasedUpgrades?.length || 0) * 3)}%
                    </span>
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
                              gameData.reputation ?? 50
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
                              <div className="flex items-center gap-2">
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
                                  Exigência: {order.tolerance}
                                </span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-sm text-sky-300 bg-sky-950/60 border border-sky-800/40 flex items-center gap-1">
                                  <Gamepad2 className="w-3 h-3 text-sky-400" />
                                  <span>2 Técnicas / Minigames</span>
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

          {/* ABA 4: FINANÇAS & EMPRÉSTIMOS */}
          {activeTab === 'financas' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-emerald-400">Linhas de Microcrédito:</span> Obtenha capital para acelerar suas reformas. As parcelas serão debitadas automaticamente a cada fechamento de dia.
                </div>
                <div className="text-slate-400 font-mono-numbers">
                  Reputação: <strong className="text-white">{gameData.reputation ?? 50}/100</strong>
                </div>
              </div>

              {/* Empréstimos Ativos */}
              {gameData.loans && gameData.loans.length > 0 && (
                <div className="p-4 bg-red-950/20 border border-red-800/40 rounded-xl space-y-2">
                  <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                    Empréstimos Ativos em Pagamento
                  </span>
                  {gameData.loans.map((loan) => (
                    <div key={loan.id} className="p-3 bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <strong className="text-white block">{loan.title}</strong>
                        <span className="text-slate-400">
                          Parcela diária: <strong className="text-red-400 font-mono-numbers">R$ {loan.dailyInstallment.toFixed(2)}</strong> ({loan.installmentsRemaining} dias restantes)
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block text-[10px]">Saldo Devedor</span>
                        <span className="font-bold text-white font-mono-numbers">
                          R$ {loan.remainingAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Planos de Crédito Disponíveis */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {LOAN_PLANS.map((plan) => {
                  const hasActive = gameData.loans?.some((l) => l.id === plan.id);
                  const meetsReputation = (gameData.reputation ?? 50) >= plan.minReputation;
                  const canTake = !hasActive && meetsReputation;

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
                          <span>{hasActive ? 'Já Contratado' : `Contratar R$ ${plan.amount}`}</span>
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
                <span className="font-semibold text-emerald-400">Marcos Opcionais:</span> Metas de crescimento empresarial para guiar sua jornada. Não obrigatórios, mas concedem recompensas financeiras e reputação.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {GAME_OBJECTIVES.map((obj) => {
                  const isClaimed = gameData.claimedObjectiveIds?.includes(obj.id);

                  // Validação dinâmica do objetivo
                  let isAchieved = false;
                  if (obj.id === 'obj_primeiro_passo') isAchieved = gameData.completedActions.length >= 1;
                  if (obj.id === 'obj_trabalho_duro') isAchieved = (gameData.stats.daysWorked || 0) >= 3;
                  if (obj.id === 'obj_primeiro_milhar') isAchieved = gameData.money >= 1000;
                  if (obj.id === 'obj_energia_segura') isAchieved = gameData.completedActions.includes('consertar_eletricidade');
                  if (obj.id === 'obj_especializacao') isAchieved = (gameData.specializedActionsCompleted?.length || 0) >= 1;
                  if (obj.id === 'obj_pronto_operar') isAchieved = gameData.currentStageId >= 5;
                  if (obj.id === 'obj_primeira_venda') isAchieved = (gameData.stats.businessCyclesRun || 0) >= 1;
                  if (obj.id === 'obj_alta_reputacao') isAchieved = (gameData.reputation || 50) >= 75;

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
