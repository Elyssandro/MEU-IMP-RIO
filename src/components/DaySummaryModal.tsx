/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DayHistoryEntry, PropertyStageInfo } from '../types/game';
import { sound } from '../services/audio';
import {
  Calendar,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Award,
  Wallet,
  Sun,
  Wind,
  CloudRain,
} from 'lucide-react';
import { getNextDayWeather } from '../game/graphics/environmentCycle';

interface DaySummaryModalProps {
  summary: DayHistoryEntry;
  newStageNotification?: PropertyStageInfo;
  onAdvanceDay: () => void;
}

export const DaySummaryModal: React.FC<DaySummaryModalProps> = ({
  summary,
  newStageNotification,
  onAdvanceDay,
}) => {
  const isPositive = summary.financialChange >= 0;
  const fixedDeductions =
    (summary.loanDeduction || 0) + (summary.utilityDeduction || 0) + (summary.wagesDeduction || 0);
  const franchiseRoyalties = summary.franchiseRoyaltyIncome || 0;
  const branchIncome = summary.branchNetIncome || 0;
  const previousBalance = Math.max(
    0,
    summary.resultingBalance -
      summary.financialChange +
      fixedDeductions -
      franchiseRoyalties -
      branchIncome
  );
  const nextDayForecast = getNextDayWeather(summary.day);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-6">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        {/* Topo / Selo do Dia */}
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-800 text-slate-300 text-xs font-semibold rounded-full border border-slate-700 mb-2">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>Fechamento do Dia {summary.day}</span>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            {summary.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
            {summary.description}
          </p>
        </div>

        {/* Notificação Especial de Evolução de Estágio (se houver) */}
        {newStageNotification && (
          <div className="p-4 bg-emerald-950/40 border border-emerald-500/50 rounded-xl flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-lg shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block">
                Novo Estágio do Imóvel Desbloqueado!
              </span>
              <span className="text-sm font-bold text-white">
                Estágio {newStageNotification.id}: {newStageNotification.name}
              </span>
              <p className="text-xs text-slate-300 mt-0.5">
                {newStageNotification.tagline}
              </p>
            </div>
          </div>
        )}

        {/* Aviso de Parcela de Empréstimo em Atraso */}
        {summary.missedLoanCount && summary.missedLoanCount > 0 && (
          <div className="p-3.5 bg-red-950/40 border border-red-500/50 rounded-xl text-xs text-red-200">
            <strong className="text-red-300 block mb-0.5">
              Atenção: {summary.missedLoanCount} parcela(s) de empréstimo em atraso!
            </strong>
            <span>
              Seu caixa não foi suficiente para cobrir a parcela diária. Você perdeu{' '}
              <strong>-{summary.missedLoanCount * 5} pts</strong> de reputação.
            </span>
          </div>
        )}

        {/* Extrato Financeiro do Dia */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Saldo Anterior</span>
            <span className="font-mono-numbers text-slate-300">
              R$ {previousBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-400">
              {isPositive ? (
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-400" />
              )}
              {isPositive ? 'Rendimento da Atividade' : 'Custo da Operação / Reforma'}
            </span>

            <span
              className={`font-mono-numbers font-bold text-sm ${
                isPositive ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {isPositive ? '+' : '-'}R${' '}
              {Math.abs(summary.financialChange).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {branchIncome > 0 && (
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span>Lucro Líquido das Filiais</span>
              <span className="font-mono-numbers font-bold">
                +R$ {branchIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {franchiseRoyalties > 0 && (
            <div className="flex items-center justify-between text-xs text-violet-300">
              <span>Royalties da Rede de Franquias</span>
              <span className="font-mono-numbers font-bold">
                +R$ {franchiseRoyalties.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {summary.loanDeduction !== undefined && summary.loanDeduction > 0 && (
            <div className="flex items-center justify-between text-xs text-red-400">
              <span>Parcela de Empréstimo Automática</span>
              <span className="font-mono-numbers font-bold">
                -R$ {summary.loanDeduction.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {summary.utilityDeduction !== undefined && summary.utilityDeduction > 0 && (
            <div className="flex items-center justify-between text-xs text-amber-400">
              <span>Energia Elétrica & Utilidades</span>
              <span className="font-mono-numbers font-bold">
                -R$ {summary.utilityDeduction.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {summary.wagesDeduction !== undefined && summary.wagesDeduction > 0 && (
            <div className="flex items-center justify-between text-xs text-orange-400">
              <span>Folha de Equipe & Manutenção</span>
              <span className="font-mono-numbers font-bold">
                -R$ {summary.wagesDeduction.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {summary.reputationChange !== undefined && summary.reputationChange !== 0 && (
            <div className="flex items-center justify-between text-xs text-sky-400 pt-1 border-t border-slate-900">
              <span>Reputação Empresarial</span>
              <span className="font-mono-numbers font-bold">
                {summary.reputationChange > 0 ? `+${summary.reputationChange}` : summary.reputationChange} pts
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-sm">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-400" />
              Novo Saldo Disponível
            </span>
            <span className="font-mono-numbers font-extrabold text-base text-emerald-400">
              R$ {summary.resultingBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Previsão do Tempo para o Próximo Dia */}
        <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
          <span className="text-slate-400">
            Previsão para o Dia {summary.day + 1}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
            {nextDayForecast.weather === 'rain' ? (
              <CloudRain className="w-4 h-4 text-sky-400" />
            ) : nextDayForecast.weather === 'breeze' ? (
              <Wind className="w-4 h-4 text-teal-300" />
            ) : (
              <Sun className="w-4 h-4 text-amber-300" />
            )}
            <span>{nextDayForecast.label}</span>
          </span>
        </div>

        {/* Botão de Avanço do Dia */}
        <button
          onClick={() => {
            sound.playClick();
            onAdvanceDay();
          }}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-950/40 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Iniciar Dia {summary.day + 1}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
