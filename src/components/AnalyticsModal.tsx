/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { GameSaveData } from '../types/game';
import { computeBusinessBonuses } from '../game/economy';
import { ENTERPRISES } from '../game/constants';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';
import {
  X,
  BarChart3,
  TrendingUp,
  Wallet,
  Users,
  Award,
  Wrench,
  Briefcase,
  Store,
  Sparkles,
} from 'lucide-react';

interface AnalyticsModalProps {
  gameData: GameSaveData;
  onClose: () => void;
}

type HistoryFilter = 'all' | 'business' | 'renovation' | 'jobs';

export const AnalyticsModal: React.FC<AnalyticsModalProps> = ({ gameData, onClose }) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const enterprise = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES.grafica;
  const bonuses = useMemo(
    () =>
      computeBusinessBonuses(
        gameData.businessLevel || 1,
        gameData.purchasedUpgrades,
        gameData.unlockedSkills,
        gameData.hiredStaff
      ),
    [gameData.businessLevel, gameData.purchasedUpgrades, gameData.unlockedSkills, gameData.hiredStaff]
  );

  // Série cronológica de saldo para o gráfico SVG (inclui capital inicial para sempre formar linha)
  const balanceSeries = useMemo(() => {
    const chrono = [...(gameData.history || [])].reverse().slice(-19);
    if (chrono.length === 0) {
      return [
        { label: 'Início', day: 1, balance: gameData.money },
        { label: `Dia ${gameData.day}`, day: gameData.day, balance: gameData.money },
      ];
    }
    const first = chrono[0];
    const firstFixed = (first.loanDeduction || 0) + (first.utilityDeduction || 0) + (first.wagesDeduction || 0);
    const startBalance = Math.max(0, first.resultingBalance - first.financialChange + firstFixed);
    const points = [{ label: 'Início', day: Math.max(0, first.day - 1), balance: startBalance }];
    for (const entry of chrono) {
      points.push({ label: `Dia ${entry.day}`, day: entry.day, balance: entry.resultingBalance });
    }
    return points;
  }, [gameData.history, gameData.day, gameData.money]);

  const filteredHistory = useMemo(() => {
    return (gameData.history || []).filter((entry) => {
      if (filter === 'all') return true;
      if (filter === 'business') {
        return entry.actionType === 'empresa' || entry.actionType === 'pedido_minigame';
      }
      if (filter === 'renovation') {
        return entry.actionType === 'reforma' || entry.actionType === 'reforma_especial';
      }
      return entry.actionType === 'trabalho';
    });
  }, [gameData.history, filter]);

  const totalInvested =
    (gameData.stats.totalSpentOnRenovation || 0) + (gameData.stats.totalSpentOnUpgrades || 0);

  // Construção do polyline SVG com linhas de grade
  const chartSvg = useMemo(() => {
    const width = 560;
    const height = 136;
    const padLeft = 58;
    const padRight = 16;
    const padTop = 14;
    const padBottom = 22;
    const values = balanceSeries.map((p) => p.balance);
    const minVal = 0;
    const maxVal = Math.max(...values, 500);
    const span = Math.max(1, maxVal - minVal);
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const points = balanceSeries.map((pt, idx) => {
      const x =
        balanceSeries.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (balanceSeries.length - 1)) * plotW;
      const y = padTop + plotH - ((pt.balance - minVal) / span) * plotH;
      return { x, y, ...pt };
    });

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const baseY = (padTop + plotH).toFixed(1);
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`
        : '';

    const yTicks = [0, 0.5, 1].map((t) => ({
      y: padTop + plotH - t * plotH,
      value: Math.round(minVal + t * span),
    }));

    return { width, height, padLeft, padRight, points, linePath, areaPath, maxVal, minVal, yTicks };
  }, [balanceSeries]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
              <BarChart3 className="w-4 h-4" />
              <span>GESTÃO & CONTABILIDADE · {enterprise.name.toUpperCase()}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Relatório Financeiro & Histórico
            </h2>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Fechar relatório financeiro"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* KPIs Principais */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                Caixa Atual
              </span>
              <span className="text-base font-extrabold text-emerald-400 font-mono-numbers">
                {formatBRL(gameData.money)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                Receita da Empresa
              </span>
              <span className="text-base font-extrabold text-sky-400 font-mono-numbers">
                {formatBRL(gameData.stats.totalEarnedFromBusiness || 0)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
                <Wrench className="w-3.5 h-3.5 text-amber-400" />
                Total Investido
              </span>
              <span className="text-base font-extrabold text-amber-300 font-mono-numbers">
                {formatBRL(totalInvested)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                Clientes & Perfeitos
              </span>
              <span className="text-base font-extrabold text-white font-mono-numbers">
                {gameData.stats.customersServed || 0}{' '}
                <span className="text-xs text-emerald-400 font-semibold">
                  ({gameData.stats.perfectMinigamesCount || 0} ★)
                </span>
              </span>
            </div>
          </div>

          {/* Gráfico de Evolução do Caixa */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">Evolução do Saldo em Caixa</span>
              <span className="text-[11px] text-slate-400 font-mono-numbers">
                Pico: {formatBRL(chartSvg.maxVal)} · Dia {gameData.day}
              </span>
            </div>

            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${chartSvg.width} ${chartSvg.height}`}
                className="w-full h-36 block"
                role="img"
                aria-label="Gráfico de evolução do saldo"
              >
                <defs>
                  <linearGradient id="cashflowGrad" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {chartSvg.yTicks.map((tick, idx) => (
                  <g key={idx}>
                    <line
                      x1={chartSvg.padLeft}
                      x2={chartSvg.width - chartSvg.padRight}
                      y1={tick.y}
                      y2={tick.y}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text
                      x={chartSvg.padLeft - 6}
                      y={tick.y + 3.5}
                      textAnchor="end"
                      fill="#64748b"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      R${tick.value}
                    </text>
                  </g>
                ))}
                {chartSvg.areaPath && <path d={chartSvg.areaPath} fill="url(#cashflowGrad)" />}
                {chartSvg.points.length > 1 && (
                  <path
                    d={chartSvg.linePath}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {chartSvg.points.map((pt, i) => (
                  <g key={i}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="3.5"
                      fill="#10b981"
                      stroke="#020617"
                      strokeWidth="1.5"
                    >
                      <title>{`${pt.label}: ${formatBRL(pt.balance)}`}</title>
                    </circle>
                    {(i === 0 || i === chartSvg.points.length - 1 || chartSvg.points.length <= 6) && (
                      <text
                        x={pt.x}
                        y={chartSvg.height - 5}
                        textAnchor="middle"
                        fill="#64748b"
                        fontSize="9"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Painel de Bônus Ativos da Empresa */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Indicadores & Bônus Ativos da Operação</span>
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Qualidade Minigames</span>
                <strong className="text-sky-300 font-mono-numbers">+{bonuses.qualityBonusPoints} pts</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Valor dos Pedidos</span>
                <strong className="text-emerald-400 font-mono-numbers">
                  +{Math.round((bonuses.demandMultiplier - 1) * 100)}%
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Desconto Insumos</span>
                <strong className="text-amber-300 font-mono-numbers">
                  -{Math.round(bonuses.suppliesDiscountRatio * 100)}%
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Capacidade / Dia</span>
                <strong className="text-white font-mono-numbers">
                  {bonuses.dailyOrderLimit} {bonuses.dailyOrderLimit > 1 ? 'pedidos' : 'pedido'}
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Custo Fixo / Dia</span>
                <strong className="text-red-400 font-mono-numbers">
                  -{formatBRL(bonuses.dailyWages + (gameData.completedActions.includes('consertar_eletricidade') ? 10 : 0))}
                </strong>
              </div>
            </div>
          </div>

          {/* Diário de Operações */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Diário de Operações ({filteredHistory.length}{' '}
                {filteredHistory.length === 1 ? 'registro' : 'registros'})
              </h3>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
                {(
                  [
                    ['all', 'Todos'],
                    ['business', 'Negócio'],
                    ['renovation', 'Reformas'],
                    ['jobs', 'Trabalhos'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => {
                      sound.playClick();
                      setFilter(key);
                    }}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      filter === key ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-950 rounded-xl border border-slate-800">
                Nenhuma movimentação registrada nesta categoria ainda.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {filteredHistory.slice(0, 40).map((entry, idx) => {
                  const isPos = entry.financialChange >= 0;
                  return (
                    <div
                      key={`${entry.day}_${idx}`}
                      className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono-numbers text-[10px] font-bold">
                            Dia {entry.day}
                          </span>
                          {entry.actionType === 'pedido_minigame' || entry.actionType === 'empresa' ? (
                            <Store className="w-3.5 h-3.5 text-emerald-400" />
                          ) : entry.actionType === 'trabalho' ? (
                            <Briefcase className="w-3.5 h-3.5 text-sky-400" />
                          ) : (
                            <Wrench className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <strong className="text-white">{entry.title}</strong>
                          {entry.minigameScore !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                entry.minigameBand === 'excelente'
                                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/40'
                                  : entry.minigameBand === 'bom'
                                  ? 'bg-sky-950 text-sky-300 border border-sky-700/40'
                                  : 'bg-red-950 text-red-400 border border-red-700/40'
                              }`}
                            >
                              <Award className="w-2.5 h-2.5 inline mr-0.5" />
                              {entry.minigameScore}/100
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-2">{entry.description}</p>
                      </div>

                      <div className="text-left sm:text-right shrink-0 font-mono-numbers">
                        <span className={`font-bold block ${isPos ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isPos ? '+' : '-'}
                          {formatBRL(Math.abs(entry.financialChange))}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Saldo: {formatBRL(entry.resultingBalance)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
