/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { GameSaveData, StaffCandidate, StaffRole } from '../types/game';
import { STAFF_ROSTER } from '../game/constants';
import { computeBusinessBonuses, computeStaffBonuses } from '../game/economy';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';
import {
  X,
  UserPlus,
  UserMinus,
  CheckCircle2,
  Lock,
  Users,
  Briefcase,
  Package,
  Play,
  Pause,
} from 'lucide-react';

interface StaffManagementModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onHireStaff: (candidate: StaffCandidate) => void;
  onDismissStaff: (candidate: StaffCandidate) => void;
  autoServeByStaff?: boolean;
  onToggleAutoServe?: () => void;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export const StaffManagementModal: React.FC<StaffManagementModalProps> = ({
  gameData,
  onClose,
  onHireStaff,
  onDismissStaff,
  autoServeByStaff = true,
  onToggleAutoServe,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [confirmDismissId, setConfirmDismissId] = useState<string | null>(null);

  const hiredIds = gameData.hiredStaff || [];
  const hiredSet = useMemo(() => new Set(hiredIds), [hiredIds]);
  const staffSummary = useMemo(() => computeStaffBonuses(hiredIds), [hiredIds]);
  const bonuses = useMemo(
    () =>
      computeBusinessBonuses(
        gameData.businessLevel || 1,
        gameData.purchasedUpgrades,
        gameData.unlockedSkills,
        hiredIds
      ),
    [gameData.businessLevel, gameData.purchasedUpgrades, gameData.unlockedSkills, hiredIds]
  );

  const currentLevel = gameData.businessLevel || 1;
  const visibleCandidates = STAFF_ROSTER.filter((member) =>
    roleFilter === 'all' ? true : member.role === roleFilter
  );

  const effectiveStaffPayroll = Math.round(
    staffSummary.dailyPayroll * (1 - bonuses.fixedCostDiscountRatio)
  );
  const isShopOpen =
    gameData.currentStageId >= 5 && (gameData.specializedActionsCompleted?.length || 0) > 0;
  const hasSeniorClerk = hiredSet.has('staff_balconista_2');
  const estimatedServiceSeconds = useMemo(() => {
    if (staffSummary.balconistasCount === 0) return null;
    const base =
      staffSummary.balconistasCount >= 2 ? 8.5 : hasSeniorClerk ? 10.5 : 13;
    const speedBoost =
      (1 + Math.min(3, staffSummary.auxiliaresCount) * 0.16) *
      (1 + bonuses.staffServiceSpeedBonusRatio);
    return Math.max(4.0, Number((base / speedBoost).toFixed(1)));
  }, [
    bonuses.staffServiceSpeedBonusRatio,
    hasSeniorClerk,
    staffSummary.auxiliaresCount,
    staffSummary.balconistasCount,
  ]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Contratação e Equipe da Loja"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5"
    >
      <div className="relative w-full max-w-5xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 bg-slate-950 border-b border-slate-800">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Equipe da Loja (Balconistas & Auxiliares)
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span>Funcionários trabalham ativamente na loja 3D durante todo o expediente</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-numbers text-slate-300">
                {staffSummary.activeCount} de {STAFF_ROSTER.length} contratados
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <span className="block text-[11px] text-slate-400">Caixa Atual</span>
              <span className="text-sm sm:text-base font-bold text-emerald-400 font-mono-numbers">
                {formatBRL(gameData.money)}
              </span>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label="Fechar gestão de equipe"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Resumo Operacional + Filtro de Cargo */}
        <div className="px-5 sm:px-6 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="font-mono-numbers text-slate-200">
              Balconistas: <strong className="text-sky-400">{staffSummary.balconistasCount}/2</strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Auxiliares: <strong className="text-emerald-400">{staffSummary.auxiliaresCount}/2</strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Capacidade: <strong className="text-white">{bonuses.dailyOrderLimit} atend./dia</strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Folha da equipe:{' '}
              <strong className={effectiveStaffPayroll > 0 ? 'text-amber-300' : 'text-slate-400'}>
                {formatBRL(effectiveStaffPayroll)}/dia
              </strong>
              {bonuses.fixedCostDiscountRatio > 0 && staffSummary.dailyPayroll > 0 && (
                <span className="text-sky-400 ml-1">
                  (-{Math.round(bonuses.fixedCostDiscountRatio * 100)}% Adm.)
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start lg:self-auto">
            {(
              [
                { id: 'all', label: 'Toda a Equipe' },
                { id: 'balconista', label: 'Balconistas' },
                { id: 'auxiliar', label: 'Auxiliares' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  sound.playClick();
                  setRoleFilter(tab.id);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roleFilter === tab.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Barra de Atendimento Automático no Balcão 3D */}
        <div className="px-5 sm:px-6 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="text-slate-300">
            {staffSummary.balconistasCount === 0 ? (
              <span>
                Contrate ao menos <strong className="text-white">1 Balconista</strong> para atender a fila no balcão 3D automaticamente durante o expediente.
              </span>
            ) : !isShopOpen ? (
              <span className="text-amber-300">
                Inaugure a loja no Estágio 5 + Reforma Especializada para os balconistas atenderem a fila no balcão 3D.
              </span>
            ) : (
              <span>
                Atendimento no balcão 3D:{' '}
                <strong className="text-emerald-300 font-mono-numbers">
                  ~{estimatedServiceSeconds?.toFixed(1)}s por cliente
                </strong>
                {staffSummary.auxiliaresCount > 0 && (
                  <span className="text-slate-400">
                    {' '}
                    (acelerado por {staffSummary.auxiliaresCount}{' '}
                    {staffSummary.auxiliaresCount === 1 ? 'auxiliar' : 'auxiliares'})
                  </span>
                )}
              </span>
            )}
          </div>

          {onToggleAutoServe && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onToggleAutoServe();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer ${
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

        {/* Grade de Candidatos */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleCandidates.map((candidate) => {
            const isHired = hiredSet.has(candidate.id);
            const levelMet = currentLevel >= candidate.minBusinessLevel;
            const hasMoney = gameData.money >= candidate.hiringCost;
            const canHire = !isHired && levelMet && hasMoney;
            const isBalconista = candidate.role === 'balconista';
            const effectiveSalary = Math.round(
              candidate.dailySalary * (1 - bonuses.fixedCostDiscountRatio)
            );

            return (
              <article
                key={candidate.id}
                className={`p-5 rounded-xl border flex flex-col justify-between transition-colors ${
                  isHired
                    ? 'bg-emerald-950/20 border-emerald-600/50'
                    : canHire
                    ? 'bg-slate-900 border-slate-700 hover:border-slate-500'
                    : 'bg-slate-950/60 border-slate-800/80 opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl border border-white/15 flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: hexToCss(candidate.shirtAccentHex) }}
                      >
                        {isBalconista ? (
                          <Briefcase className="w-5 h-5" />
                        ) : (
                          <Package className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <span className={isBalconista ? 'text-sky-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                            {candidate.roleTitle}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Nível {candidate.minBusinessLevel}+</span>
                        </div>
                        <h3 className="text-base font-bold text-white truncate">{candidate.name}</h3>
                      </div>
                    </div>

                    {isHired ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Ativo na 3D</span>
                      </span>
                    ) : !levelMet ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Nv. {candidate.minBusinessLevel}</span>
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed mt-3">
                    {candidate.description}
                  </p>

                  <div className="mt-3 pt-3 border-t border-slate-800/70 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Atuação na loja 3D</span>
                      <span className="text-slate-200 font-medium text-right">
                        {candidate.workstationLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Salário diário</span>
                      <span className="font-mono-numbers text-amber-300 font-semibold">
                        -{formatBRL(effectiveSalary)}/dia
                      </span>
                    </div>
                    <p className="text-emerald-300 font-semibold pt-1">{candidate.benefits}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                  {isHired ? (
                    confirmDismissId === candidate.id ? (
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs text-amber-300">Confirmar desligamento?</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              sound.playClick();
                              setConfirmDismissId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={() => {
                              sound.playClick();
                              setConfirmDismissId(null);
                              onDismissStaff(candidate);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-red-600 hover:bg-red-500 cursor-pointer"
                          >
                            Dispensar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="text-xs text-slate-400 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Trabalhando no expediente atual</span>
                        </span>
                        <button
                          onClick={() => {
                            sound.playClick();
                            setConfirmDismissId(candidate.id);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-red-300 bg-slate-800 hover:bg-red-950/50 border border-slate-700 hover:border-red-700/50 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Dispensar</span>
                        </button>
                      </>
                    )
                  ) : (
                    <>
                      <span className="text-xs font-mono-numbers text-slate-300">
                        Contratação: <strong className="text-emerald-400">{formatBRL(candidate.hiringCost)}</strong>
                      </span>
                      <button
                        disabled={!canHire}
                        onClick={() => {
                          if (!canHire) return;
                          sound.playStageUpgrade();
                          onHireStaff(candidate);
                        }}
                        className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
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
                            ? 'Contratar'
                            : 'Saldo insuficiente'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Rodapé */}
        <div className="px-5 sm:px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-400">
          <span>
            Ao contratar, o balconista ou auxiliar entra pela porta da loja 3D e inicia suas rotinas no balcão e estoque.
          </span>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
