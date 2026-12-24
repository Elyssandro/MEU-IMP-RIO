/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  GameSaveData,
  BusinessUpgrade,
  BusinessUpgradeCategory,
} from '../types/game';
import { BUSINESS_UPGRADES, BUSINESS_LEVELS } from '../game/constants';
import { computeBusinessBonuses } from '../game/economy';
import { sound } from '../services/audio';
import {
  Sparkles,
  TrendingUp,
  X,
  CheckCircle2,
  Lock,
  Coins,
  ShieldAlert,
  Users,
  Wrench,
  Building,
  Layers,
  ArrowUpCircle,
} from 'lucide-react';

interface CompanyUpgradesModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onPurchaseUpgrade: (upgrade: BusinessUpgrade) => void;
  onUpgradeLevel: (nextLevel: 2 | 3 | 4 | 5, cost: number) => void;
  onOpenStaff?: () => void;
}

const CATEGORIES: BusinessUpgradeCategory[] = [
  'Equipamentos',
  'Estrutura',
  'Produção',
  'Atendimento',
  'Marketing',
  'Funcionários',
  'Tecnologia',
  'Expansão',
];

export const CompanyUpgradesModal: React.FC<CompanyUpgradesModalProps> = ({
  gameData,
  onClose,
  onPurchaseUpgrade,
  onUpgradeLevel,
  onOpenStaff,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<BusinessUpgradeCategory | 'Todos'>('Todos');

  const currentLevel = gameData.businessLevel || 1;
  const levelInfo = BUSINESS_LEVELS[currentLevel];
  const nextLevelInfo = currentLevel < 5 ? BUSINESS_LEVELS[currentLevel + 1] : null;

  // Checagem de requisitos para subir de nível
  const completedOrders = gameData.stats.businessCyclesRun || 0;
  const purchasedCount = gameData.purchasedUpgrades?.length || 0;
  const currentRep = gameData.reputation ?? 50;
  const bonuses = computeBusinessBonuses(
    currentLevel,
    gameData.purchasedUpgrades,
    gameData.unlockedSkills,
    gameData.hiredStaff
  );

  const canLevelUp =
    nextLevelInfo !== null &&
    purchasedCount >= nextLevelInfo.requiredUpgradesCount &&
    completedOrders >= nextLevelInfo.requiredOrdersCount &&
    currentRep >= nextLevelInfo.requiredReputation &&
    gameData.money >= nextLevelInfo.upgradeCost;

  const filteredUpgrades = BUSINESS_UPGRADES.filter((upg) => {
    if (selectedCategory !== 'Todos' && upg.category !== selectedCategory) return false;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Topo do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <span>EVOLUÇÃO & INVESTIMENTO EMPRESARIAL</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Melhorias da Empresa
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="block text-[11px] text-slate-400">Caixa Atual</span>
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

        {/* Nível da Empresa & Requisitos para Subir de Nível */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded border border-emerald-500/30">
                NÍVEL {currentLevel}
              </span>
              <h3 className="text-base font-bold text-white">{levelInfo.title}</h3>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-xs font-semibold text-sky-300 font-mono-numbers">
                Até {bonuses.dailyOrderLimit} atendimentos/dia
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-lg">
              {levelInfo.description}
            </p>
          </div>

          {nextLevelInfo ? (
            <div className="flex flex-col sm:items-end gap-1.5 w-full sm:w-auto">
              <div className="text-xs text-slate-300 flex items-center gap-3">
                <span>
                  Melhorias: <strong>{purchasedCount}/{nextLevelInfo.requiredUpgradesCount}</strong>
                </span>
                <span>·</span>
                <span>
                  Pedidos: <strong>{completedOrders}/{nextLevelInfo.requiredOrdersCount}</strong>
                </span>
                <span>·</span>
                <span>
                  Rep: <strong>{currentRep}/{nextLevelInfo.requiredReputation}</strong>
                </span>
              </div>

              <button
                disabled={!canLevelUp}
                onClick={() => {
                  sound.playStageUpgrade();
                  onUpgradeLevel(nextLevelInfo.level as 2 | 3 | 4 | 5, nextLevelInfo.upgradeCost);
                }}
                className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  canLevelUp
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-lg shadow-emerald-950/40 ring-1 ring-emerald-400'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                <span>
                  Evoluir para Nível {nextLevelInfo.level} (R$ {nextLevelInfo.upgradeCost})
                </span>
              </button>
            </div>
          ) : (
            <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>Nível Máximo Atingido (Grande Empreendimento)</span>
            </div>
          )}
        </div>

        {/* Filtros de Categoria */}
        <div className="flex items-center gap-1.5 px-4 sm:px-6 py-2.5 bg-slate-950 border-b border-slate-800 overflow-x-auto text-xs">
          <button
            onClick={() => {
              sound.playClick();
              setSelectedCategory('Todos');
            }}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
              selectedCategory === 'Todos'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Todos
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                sound.playClick();
                setSelectedCategory(cat);
              }}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
                selectedCategory === cat
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Grade de Melhorias */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
          {onOpenStaff && (selectedCategory === 'Todos' || selectedCategory === 'Funcionários') && (
            <div className="md:col-span-2 p-4 rounded-xl bg-emerald-950/35 border border-emerald-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Contratação de Balconistas e Auxiliares 3D
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Contrate profissionais que atuam ao vivo no balcão e estoque da loja 3D, atendendo a fila de clientes automaticamente.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  onOpenStaff();
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Abrir Equipe 3D ({gameData.hiredStaff?.length || 0}/4)
              </button>
            </div>
          )}

          {filteredUpgrades.map((upg) => {
            const isPurchased = gameData.purchasedUpgrades?.includes(upg.id);
            const levelMet = currentLevel >= upg.minBusinessLevel;
            const prereqsMet = upg.prerequisites.every((p: string) => gameData.purchasedUpgrades?.includes(p));
            const hasMoney = gameData.money >= upg.cost;
            const canBuy = !isPurchased && levelMet && prereqsMet && hasMoney;

            return (
              <div
                key={upg.id}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                  isPurchased
                    ? 'bg-emerald-950/20 border-emerald-800/40 text-slate-300'
                    : canBuy
                    ? 'bg-slate-800/70 border-slate-700 hover:border-slate-600'
                    : 'bg-slate-900/50 border-slate-800/60 opacity-70'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wide">
                      {upg.category}
                    </span>
                    <span
                      className={`font-mono-numbers text-xs font-bold ${
                        isPurchased ? 'text-emerald-400' : hasMoney ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {isPurchased ? 'Adquirida' : `R$ ${upg.cost.toFixed(2)}`}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white mb-1">{upg.name}</h4>
                  <p className="text-xs text-slate-400 mb-2.5 leading-relaxed">{upg.description}</p>

                  <div className="p-2.5 bg-slate-950/70 rounded-lg border border-slate-800 text-[11px] space-y-1 mb-2">
                    <div className="text-emerald-400">
                      <strong>Benefício:</strong> {upg.benefits}
                    </div>
                    {upg.dailyCost > 0 && (
                      <div className="text-amber-400">
                        <strong>Custo Operacional:</strong> -R$ {upg.dailyCost.toFixed(2)}/dia (salários/manutenção)
                      </div>
                    )}
                  </div>

                  {!levelMet && !isPurchased && (
                    <div className="text-[11px] text-amber-400 bg-amber-950/30 p-2 rounded border border-amber-900/40 mb-2 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Requer Empresa Nível {upg.minBusinessLevel}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-800">
                  {isPurchased ? (
                    <span className="text-xs font-bold text-emerald-400 flex items-center justify-center gap-1 py-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Melhoria Ativa
                    </span>
                  ) : (
                    <button
                      disabled={!canBuy}
                      onClick={() => {
                        sound.playCoin();
                        onPurchaseUpgrade(upg);
                      }}
                      className={`w-full py-2 px-3 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                        canBuy
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-sm'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Coins className="w-4 h-4" />
                      <span>Comprar Melhoria (R$ {upg.cost.toFixed(2)})</span>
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
};
