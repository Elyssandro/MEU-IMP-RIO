/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  X,
  Building2,
  TrendingUp,
  Package,
  Trophy,
  CheckCircle2,
  Lock,
  ArrowUpCircle,
  Tag,
  ShieldCheck,
  Sparkles,
  MapPin,
} from 'lucide-react';
import {
  BranchDefinition,
  CampaignChapter,
  DailyEvent,
  GameSaveData,
  PricingStrategy,
  SupplyPack,
} from '../types/game';
import { BusinessBonuses } from '../game/economy';
import {
  BRANCH_CATALOG,
  CAMPAIGN_CHAPTERS,
  computeMarketShare,
  computeTotalDailyBranchIncome,
  getBranchDailyProfit,
  getBranchUpgradeCost,
  getEffectiveSupplyPackCost,
  isCampaignChapterCompleted,
  PRICING_STRATEGIES,
  STOCK_SUPPLIES_DISCOUNT_RATIO,
  SUPPLY_PACKS,
} from '../game/expansion';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';

type ExpansionTab = 'branches' | 'market' | 'stock' | 'campaign';

interface ExpansionModalProps {
  gameData: GameSaveData;
  activeEvent: DailyEvent | null;
  bonuses: BusinessBonuses;
  initialTab?: ExpansionTab;
  onClose: () => void;
  onOpenBranch: (branch: BranchDefinition) => void;
  onUpgradeBranch: (branch: BranchDefinition) => void;
  onChangePricing: (strategy: PricingStrategy) => void;
  onBuySupplies: (pack: SupplyPack, effectiveCost: number) => void;
  onClaimCampaignChapter: (chapter: CampaignChapter) => void;
}

export const ExpansionModal: React.FC<ExpansionModalProps> = ({
  gameData,
  activeEvent,
  bonuses,
  initialTab = 'branches',
  onClose,
  onOpenBranch,
  onUpgradeBranch,
  onChangePricing,
  onBuySupplies,
  onClaimCampaignChapter,
}) => {
  const [activeTab, setActiveTab] = useState<ExpansionTab>(initialTab);

  const ownedBranches = gameData.ownedBranches ?? [];
  const totalBranchDailyIncome = useMemo(
    () => computeTotalDailyBranchIncome(ownedBranches),
    [ownedBranches]
  );
  const market = useMemo(() => computeMarketShare(gameData), [gameData]);
  const activePricing = gameData.pricingStrategy ?? 'equilibrado';
  const suppliesStock = gameData.suppliesStock ?? 0;
  const claimedChapters = useMemo(
    () => new Set(gameData.claimedCampaignChapterIds ?? []),
    [gameData.claimedCampaignChapterIds]
  );
  const claimableChaptersCount = useMemo(
    () =>
      CAMPAIGN_CHAPTERS.filter(
        (ch) => !claimedChapters.has(ch.id) && isCampaignChapterCompleted(gameData, ch.id)
      ).length,
    [claimedChapters, gameData]
  );

  const tabs: Array<{ id: ExpansionTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'branches',
      label: `Filiais (${ownedBranches.length}/${BRANCH_CATALOG.length})`,
      icon: <Building2 className="w-3.5 h-3.5" />,
    },
    {
      id: 'market',
      label: `Concorrência (${market.playerSharePercent}%)`,
      icon: <TrendingUp className="w-3.5 h-3.5" />,
    },
    {
      id: 'stock',
      label: `Estoque (${suppliesStock} un)`,
      icon: <Package className="w-3.5 h-3.5" />,
    },
    {
      id: 'campaign',
      label: 'Campanha Franquias',
      icon: <Trophy className="w-3.5 h-3.5" />,
      badge: claimableChaptersCount > 0 ? claimableChaptersCount : undefined,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3 sm:p-6">
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Building2 className="w-4 h-4" />
              <span>EXPANSÃO COMERCIAL, MERCADO & CAMPANHA</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Central de Crescimento do Império
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <span className="block text-[10px] text-slate-400">Caixa Disponível</span>
              <span className="text-sm font-extrabold text-emerald-400 font-mono-numbers">
                {formatBRL(gameData.money)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              aria-label="Fechar central de expansão"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Abas */}
        <div className="flex items-center gap-1.5 px-4 sm:px-6 py-2.5 bg-slate-950/60 border-b border-slate-800 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setActiveTab(tab.id);
                }}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600/20 border border-emerald-500/60 text-emerald-300'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="ml-1 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold inline-flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Conteúdo das Abas */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* ABA 1: FILIAIS COMERCIAIS */}
          {activeTab === 'branches' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] text-slate-400 block">Filiais Operando</span>
                  <strong className="text-lg font-extrabold text-white font-mono-numbers">
                    {ownedBranches.length} / {BRANCH_CATALOG.length}
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] text-slate-400 block">Lucro Líquido / Dia das Filiais</span>
                  <strong className="text-lg font-extrabold text-emerald-400 font-mono-numbers">
                    +{formatBRL(totalBranchDailyIncome)}/dia
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] text-slate-400 block">Ranking no Bairro</span>
                  <strong className="text-lg font-extrabold text-amber-300 font-mono-numbers">
                    #{market.playerRank} · {market.playerSharePercent}% share
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {BRANCH_CATALOG.map((branch) => {
                  const owned = ownedBranches.find((b) => b.id === branch.id);
                  const meetsStage = gameData.currentStageId >= branch.minStageId;
                  const meetsLevel = (gameData.businessLevel || 1) >= branch.minBusinessLevel;
                  const meetsBranches = ownedBranches.length >= branch.minOwnedBranches;
                  const unlocked = meetsStage && meetsLevel && meetsBranches;
                  const canAffordOpen = gameData.money >= branch.openCost;

                  const upgradeCost = owned ? getBranchUpgradeCost(branch, owned.tier) : 0;
                  const canAffordUpgrade = owned ? owned.tier < 3 && gameData.money >= upgradeCost : false;
                  const currentDailyProfit = owned
                    ? getBranchDailyProfit(branch, owned.tier)
                    : branch.baseDailyNetProfit;
                  const nextTierProfit =
                    owned && owned.tier < 3
                      ? getBranchDailyProfit(branch, (owned.tier + 1) as 2 | 3)
                      : null;

                  return (
                    <div
                      key={branch.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        owned
                          ? 'bg-emerald-950/20 border-emerald-700/60'
                          : unlocked
                          ? 'bg-slate-950 border-slate-800'
                          : 'bg-slate-950/60 border-slate-800/70 opacity-85'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 text-[11px] text-sky-400 font-semibold">
                              <MapPin className="w-3.5 h-3.5" />
                              <span>{branch.district}</span>
                            </div>
                            <h3 className="text-sm font-bold text-white mt-0.5">{branch.name}</h3>
                          </div>

                          {owned ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-600/25 border border-emerald-500/50 text-[10px] font-bold text-emerald-300 shrink-0">
                              Nível {owned.tier}/3
                            </span>
                          ) : unlocked ? (
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-300 shrink-0">
                              Disponível
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-semibold text-slate-400 flex items-center gap-1 shrink-0">
                              <Lock className="w-3 h-3" />
                              Bloqueada
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed">{branch.description}</p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1">
                          <span className="text-emerald-400 font-bold font-mono-numbers">
                            +{formatBRL(currentDailyProfit)}/dia
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="text-sky-300 font-semibold">
                            +{branch.marketPowerBonus} força de mercado
                          </span>
                        </div>
                      </div>

                      {!owned ? (
                        <div className="pt-2 border-t border-slate-800/80 space-y-2">
                          {!unlocked && (
                            <div className="text-[11px] text-amber-300/90">
                              Requisitos: Estágio {branch.minStageId}
                              {branch.minBusinessLevel > 1
                                ? ` · Empresa Nv.${branch.minBusinessLevel}`
                                : ''}
                              {branch.minOwnedBranches > 0
                                ? ` · ${branch.minOwnedBranches} filial(is) ativa(s)`
                                : ''}
                            </div>
                          )}
                          <button
                            type="button"
                            disabled={!unlocked || !canAffordOpen}
                            onClick={() => {
                              sound.playStageUpgrade();
                              onOpenBranch(branch);
                            }}
                            className="w-full py-2.5 px-4 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-between"
                          >
                            <span>Abrir Filial</span>
                            <span className="font-mono-numbers">{formatBRL(branch.openCost)}</span>
                          </button>
                        </div>
                      ) : owned.tier < 3 ? (
                        <div className="pt-2 border-t border-emerald-900/50">
                          <button
                            type="button"
                            disabled={!canAffordUpgrade}
                            onClick={() => {
                              sound.playStageUpgrade();
                              onUpgradeBranch(branch);
                            }}
                            className="w-full py-2.5 px-4 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-between"
                          >
                            <span className="flex items-center gap-1.5">
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              <span>
                                Ampliar para Nv.{owned.tier + 1} (+
                                {formatBRL((nextTierProfit ?? 0) - currentDailyProfit)}/dia)
                              </span>
                            </span>
                            <span className="font-mono-numbers">{formatBRL(upgradeCost)}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-emerald-900/50 flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Filial em capacidade máxima (Nível 3)</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ABA 2: CONCORRÊNCIA NO BAIRRO & PRECIFICAÇÃO DINÂMICA */}
          {activeTab === 'market' && (
            <div className="space-y-5">
              {/* Participação de Mercado */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Disputa de Mercado no Quarteirão Comercial
                    </h3>
                    <p className="text-xs text-slate-400">
                      Sua posição atual: <strong className="text-amber-300">#{market.playerRank}º lugar</strong> ·
                      Bônus de demanda por liderança:{' '}
                      <strong className="text-emerald-400">
                        +{Math.round(market.demandBonusFromDominance * 100)}%
                      </strong>
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-emerald-950 border border-emerald-700/60 text-xs font-extrabold text-emerald-300 font-mono-numbers">
                    {market.playerSharePercent}% de Fatia
                  </span>
                </div>

                {/* Barras comparativas */}
                <div className="space-y-2.5 pt-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-300">
                        {gameData.businessName} (Seu Império)
                      </span>
                      <span className="font-mono-numbers font-bold text-emerald-400">
                        {market.playerSharePercent}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${market.playerSharePercent}%` }}
                      />
                    </div>
                  </div>

                  {market.rivals.map((rival) => (
                    <div key={rival.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-slate-200">{rival.name}</span>
                          <span className="text-[11px] text-slate-500 ml-2 hidden sm:inline">
                            {rival.specialty}
                          </span>
                        </div>
                        <span className="font-mono-numbers text-slate-400">
                          {rival.sharePercent}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-slate-600 rounded-full transition-all"
                          style={{ width: `${rival.sharePercent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Precificação Dinâmica */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-sky-400" />
                  <h3 className="text-sm font-bold text-white">Política de Precificação Dinâmica</h3>
                </div>
                <p className="text-xs text-slate-400">
                  Ajuste como sua empresa se posiciona frente aos concorrentes. A mudança já reflete na
                  fila de pedidos e no cálculo de participação de mercado.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(['economico', 'equilibrado', 'premium'] as PricingStrategy[]).map((id) => {
                    const spec = PRICING_STRATEGIES[id];
                    const selected = activePricing === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          onChangePricing(id);
                        }}
                        className={`p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                          selected
                            ? 'bg-sky-950/50 border-sky-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold">{spec.name}</span>
                            {selected && <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                            {spec.tagline}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-800/80 text-[11px] space-y-0.5 font-mono-numbers">
                          <div className="text-emerald-400">
                            Ticket: {Math.round(spec.budgetMultiplier * 100)}%
                          </div>
                          <div className="text-sky-300">
                            Pedidos extras: +{spec.extraDailyOrders}/dia
                          </div>
                          <div className="text-amber-300">
                            Pressão nos rivais:{' '}
                            {spec.marketPowerBonus >= 0
                              ? `+${spec.marketPowerBonus}`
                              : spec.marketPowerBonus}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: ESTOQUE ESTRATÉGICO DE INSUMOS */}
          {activeTab === 'stock' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    <span>Depósito de Insumos Ativo</span>
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-0.5 font-mono-numbers">
                    {suppliesStock} {suppliesStock === 1 ? 'unidade disponível' : 'unidades disponíveis'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Cada pedido atendido por você ou pela equipe 3D consome 1 unidade do estoque e reduz
                    o custo de insumos em{' '}
                    <strong className="text-emerald-400">
                      {Math.round(STOCK_SUPPLIES_DISCOUNT_RATIO * 100)}%
                    </strong>
                    .
                  </p>
                </div>

                {activeEvent?.suppliesCostMultiplier && activeEvent.suppliesCostMultiplier !== 1 && (
                  <div className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs shrink-0">
                    <span className="text-slate-400 block text-[10px]">Mercado Hoje</span>
                    <strong
                      className={
                        activeEvent.suppliesCostMultiplier < 1
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }
                    >
                      Insumos {activeEvent.suppliesCostMultiplier < 1 ? 'em baixa' : 'em alta'} (
                      {Math.round(activeEvent.suppliesCostMultiplier * 100)}%)
                    </strong>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {SUPPLY_PACKS.map((pack) => {
                  const effectiveCost = getEffectiveSupplyPackCost(
                    pack,
                    bonuses.suppliesDiscountRatio,
                    activeEvent
                  );
                  const unitCost = effectiveCost / pack.units;
                  const canAfford = gameData.money >= effectiveCost;

                  return (
                    <div
                      key={pack.id}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-white">{pack.name}</h4>
                          <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-700/50 text-[11px] font-mono-numbers font-bold text-emerald-300">
                            +{pack.units} un
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">{pack.description}</p>
                        <div className="text-[11px] text-sky-300 font-mono-numbers pt-1">
                          Custo unitário: {formatBRL(unitCost)} / pedido
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          sound.playCoin();
                          onBuySupplies(pack, effectiveCost);
                        }}
                        className="w-full py-2.5 px-4 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-between"
                      >
                        <span>Comprar Lote</span>
                        <span className="font-mono-numbers">{formatBRL(effectiveCost)}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ABA 4: CAMPANHA PROGRESSIVA ATÉ REDE DE FRANQUIAS */}
          {activeTab === 'campaign' && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Jornada do Empreendedor · Da Garagem à Rede de Franquias</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Conclua cada capítulo para resgatar aportes em caixa, prestígio e títulos do império.
                  </p>
                </div>
                <span className="text-xs font-mono-numbers font-bold text-amber-300 shrink-0">
                  {claimedChapters.size}/{CAMPAIGN_CHAPTERS.length} concluídos
                </span>
              </div>

              <div className="space-y-2.5">
                {CAMPAIGN_CHAPTERS.map((chapter) => {
                  const isClaimed = claimedChapters.has(chapter.id);
                  const isDone = isCampaignChapterCompleted(gameData, chapter.id);

                  return (
                    <div
                      key={chapter.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isClaimed
                          ? 'bg-emerald-950/20 border-emerald-800/60'
                          : isDone
                          ? 'bg-amber-950/25 border-amber-500/60'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono-numbers font-bold text-slate-300">
                            CAPÍTULO {chapter.chapterNumber}
                          </span>
                          <strong className="text-sm text-white">{chapter.title}</strong>
                          {chapter.badgeTitle && (
                            <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-600/50 text-[10px] font-bold text-amber-300 inline-flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              {chapter.badgeTitle}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">{chapter.goalText}</p>
                        <div className="text-[11px] font-mono-numbers text-emerald-400 font-semibold">
                          Recompensa: +{formatBRL(chapter.rewardMoney)} · +{chapter.rewardReputation} Rep
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isClaimed ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/80 border border-emerald-700/50 text-xs font-bold text-emerald-300">
                            <CheckCircle2 className="w-4 h-4" />
                            Resgatado
                          </span>
                        ) : isDone ? (
                          <button
                            type="button"
                            onClick={() => {
                              sound.playStageUpgrade();
                              onClaimCampaignChapter(chapter);
                            }}
                            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
                          >
                            Resgatar Recompensa
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-500">
                            Em andamento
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
