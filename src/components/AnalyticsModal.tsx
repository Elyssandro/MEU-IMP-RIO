/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { GameSaveData } from '../types/game';
import { computeBusinessBonuses } from '../game/economy';
import { computeMarketShare, computeTotalDailyBranchIncome } from '../game/expansion';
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
type ChartTab = 'balance' | 'cashflow';

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
  label?: string;
}

const DarkFinancialTooltip: React.FC<ChartTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 shadow-xl text-xs">
      <div className="font-bold text-slate-200 mb-1">{label}</div>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 font-mono-numbers">
          <span className="text-slate-400">{entry.name}:</span>
          <span className="font-bold" style={{ color: entry.color || '#34d399' }}>
            {formatBRL(Number(entry.value ?? 0))}
          </span>
        </div>
      ))}
    </div>
  );
};

export const AnalyticsModal: React.FC<AnalyticsModalProps> = ({ gameData, onClose }) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [chartTab, setChartTab] = useState<ChartTab>('balance');

  const enterprise = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES.grafica;
  const marketShare = useMemo(() => computeMarketShare(gameData), [gameData]);
  const dailyBranchIncome = useMemo(
    () => computeTotalDailyBranchIncome(gameData.ownedBranches),
    [gameData.ownedBranches]
  );
  const bonuses = useMemo(
    () =>
      computeBusinessBonuses(
        gameData.businessLevel || 1,
        gameData.purchasedUpgrades,
        gameData.unlockedSkills,
        gameData.hiredStaff,
        gameData.pricingStrategy,
        marketShare.demandBonusFromDominance,
        gameData.shopCustomization,
        gameData.ownedFranchises
      ),
    [
      gameData.businessLevel,
      gameData.purchasedUpgrades,
      gameData.unlockedSkills,
      gameData.hiredStaff,
      gameData.pricingStrategy,
      marketShare.demandBonusFromDominance,
      gameData.shopCustomization,
      gameData.ownedFranchises,
    ]
  );

  // Série cronológica real de saldo para o AreaChart (Recharts)
  const balanceSeries = useMemo(() => {
    const chrono = [...(gameData.history || [])].reverse().slice(-24);
    if (chrono.length === 0) {
      return [
        { label: 'Início', day: 1, saldo: gameData.money },
        { label: `Dia ${gameData.day}`, day: gameData.day, saldo: gameData.money },
      ];
    }
    const first = chrono[0];
    const firstFixed =
      (first.loanDeduction || 0) + (first.utilityDeduction || 0) + (first.wagesDeduction || 0);
    const startBalance = Math.max(0, first.resultingBalance - first.financialChange + firstFixed);
    const points = [
      { label: 'Início', day: Math.max(0, first.day - 1), saldo: Number(startBalance.toFixed(2)) },
    ];
    for (const entry of chrono) {
      points.push({
        label: `D${entry.day}`,
        day: entry.day,
        saldo: Number(entry.resultingBalance.toFixed(2)),
      });
    }
    return points;
  }, [gameData.history, gameData.day, gameData.money]);

  // Série diária real de Entradas vs Saídas para o BarChart (Recharts)
  const dailyCashflowSeries = useMemo(() => {
    const byDay = new Map<number, { label: string; receitas: number; despesas: number }>();
    const chrono = [...(gameData.history || [])].reverse();
    for (const entry of chrono) {
      const current = byDay.get(entry.day) ?? {
        label: `Dia ${entry.day}`,
        receitas: 0,
        despesas: 0,
      };
      if (entry.financialChange >= 0) {
        current.receitas += entry.financialChange;
      } else {
        current.despesas += Math.abs(entry.financialChange);
      }
      if (entry.franchiseRoyaltyIncome) {
        current.receitas += entry.franchiseRoyaltyIncome;
      }
      if (entry.branchNetIncome) {
        current.receitas += entry.branchNetIncome;
      }
      current.despesas +=
        (entry.loanDeduction || 0) + (entry.utilityDeduction || 0) + (entry.wagesDeduction || 0);
      byDay.set(entry.day, current);
    }

    const rows = Array.from(byDay.entries())
      .sort((a, b) => a[0] - b[0])
      .slice(-12)
      .map(([, v]) => ({
        label: v.label,
        receitas: Number(v.receitas.toFixed(2)),
        despesas: Number(v.despesas.toFixed(2)),
      }));

    if (rows.length === 0) {
      return [{ label: `Dia ${gameData.day}`, receitas: 0, despesas: 0 }];
    }
    return rows;
  }, [gameData.history, gameData.day]);

  const peakBalance = useMemo(
    () => Math.max(...balanceSeries.map((p) => p.saldo), gameData.money, 500),
    [balanceSeries, gameData.money]
  );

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
              <BarChart3 className="w-4 h-4" />
              <span>GESTÃO & CONTABILIDADE · {enterprise.name.toUpperCase()}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Relatório Financeiro & Histórico Real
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

          {/* Gráficos Interativos Recharts */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-xs text-slate-100 block">
                  {chartTab === 'balance'
                    ? 'Evolução do Saldo em Caixa'
                    : 'Receitas vs Despesas por Dia'}
                </span>
                <span className="text-[11px] text-slate-400 font-mono-numbers">
                  Pico registrado: {formatBRL(peakBalance)} · Dia {gameData.day}
                </span>
              </div>

              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setChartTab('balance');
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    chartTab === 'balance'
                      ? 'bg-emerald-600/25 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Saldo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setChartTab('cashflow');
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    chartTab === 'cashflow'
                      ? 'bg-sky-600/25 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Entradas × Saídas
                </button>
              </div>
            </div>

            <div className="w-full h-48">
              <ResponsiveContainer width="100%" height="100%">
                {chartTab === 'balance' ? (
                  <AreaChart
                    data={balanceSeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="rechartsCashGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.42} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      tickFormatter={(v) => `R$${v}`}
                      width={56}
                      tickLine={false}
                    />
                    <Tooltip content={<DarkFinancialTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="saldo"
                      name="Saldo"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      fill="url(#rechartsCashGrad)"
                      activeDot={{ r: 5, fill: '#10b981', stroke: '#020617', strokeWidth: 2 }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={dailyCashflowSeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      tickFormatter={(v) => `R$${v}`}
                      width={56}
                      tickLine={false}
                    />
                    <Tooltip content={<DarkFinancialTooltip />} />
                    <Bar dataKey="receitas" name="Receitas" fill="#34d399" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="despesas" name="Saídas" fill="#f87171" radius={[4, 4, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Painel de Bônus Ativos da Empresa */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Indicadores & Bônus Ativos da Operação</span>
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Qualidade Minigames</span>
                <strong className="text-sky-300 font-mono-numbers">
                  +{bonuses.qualityBonusPoints} pts
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Valor dos Pedidos</span>
                <strong className="text-emerald-400 font-mono-numbers">
                  {bonuses.demandMultiplier >= 1 ? '+' : ''}
                  {Math.round((bonuses.demandMultiplier - 1) * 100)}%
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
                <span className="text-[10px] text-slate-400 block">Filiais / Dia</span>
                <strong className="text-emerald-300 font-mono-numbers">
                  +{formatBRL(dailyBranchIncome)}
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">
                  Mercado (#{marketShare.playerRank})
                </span>
                <strong className="text-amber-300 font-mono-numbers">
                  {marketShare.playerSharePercent}%
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Royalties / Dia</span>
                <strong className="text-teal-300 font-mono-numbers">
                  +{formatBRL(bonuses.dailyFranchiseRoyalties)}
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Custo Fixo / Dia</span>
                <strong className="text-red-400 font-mono-numbers">
                  -
                  {formatBRL(
                    bonuses.dailyWages +
                      (gameData.completedActions.includes('consertar_eletricidade') ? 10 : 0)
                  )}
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
                      filter === key
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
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
                          {entry.actionType === 'pedido_minigame' ||
                          entry.actionType === 'empresa' ? (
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
                        <p className="text-[11px] text-slate-400 line-clamp-2">
                          {entry.description}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0 font-mono-numbers">
                        <span
                          className={`font-bold block ${
                            isPos ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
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
