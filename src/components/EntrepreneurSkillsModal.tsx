/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  EntrepreneurSkill,
  EntrepreneurSkillCategory,
  GameSaveData,
} from '../types/game';
import { ENTREPRENEUR_SKILLS } from '../game/constants';
import { computeSkillBonuses } from '../game/economy';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';
import {
  X,
  CheckCircle2,
  Lock,
  Unlock,
  Award,
  Calculator,
  TrendingUp,
  ShieldCheck,
  Handshake,
  DollarSign,
  Megaphone,
  Globe,
  Star,
  GraduationCap,
  Truck,
  Boxes,
  Workflow,
  BookOpenCheck,
  Building2,
  Network,
} from 'lucide-react';

interface EntrepreneurSkillsModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onUnlockSkill: (skill: EntrepreneurSkill) => void;
}

const BRANCH_META: Record<
  EntrepreneurSkillCategory,
  {
    subtitle: string;
    accentText: string;
    activeBorder: string;
    activeSurface: string;
    connectorActive: string;
  }
> = {
  Administração: {
    subtitle: 'Eficiência operacional, insumos e controle de caixa',
    accentText: 'text-sky-400',
    activeBorder: 'border-sky-500/60',
    activeSurface: 'bg-sky-950/25',
    connectorActive: 'bg-sky-500',
  },
  Vendas: {
    subtitle: 'Margem por pedido, gorjetas e capacidade comercial',
    accentText: 'text-emerald-400',
    activeBorder: 'border-emerald-500/60',
    activeSurface: 'bg-emerald-950/25',
    connectorActive: 'bg-emerald-500',
  },
  Marketing: {
    subtitle: 'Reputação acelerada, atração de clientes e marca forte',
    accentText: 'text-amber-400',
    activeBorder: 'border-amber-500/60',
    activeSurface: 'bg-amber-950/25',
    connectorActive: 'bg-amber-500',
  },
  'Logística Avançada': {
    subtitle: 'Cadeia de insumos, velocidade da equipe 3D e alto volume',
    accentText: 'text-cyan-400',
    activeBorder: 'border-cyan-500/60',
    activeSurface: 'bg-cyan-950/25',
    connectorActive: 'bg-cyan-500',
  },
  'Gestão de Franquias': {
    subtitle: 'Padronização, licenciamento e royalties diários passivos',
    accentText: 'text-violet-400',
    activeBorder: 'border-violet-500/60',
    activeSurface: 'bg-violet-950/25',
    connectorActive: 'bg-violet-500',
  },
};

const CATEGORIES: EntrepreneurSkillCategory[] = [
  'Administração',
  'Vendas',
  'Marketing',
  'Logística Avançada',
  'Gestão de Franquias',
];

function renderSkillIcon(iconName: string, active: boolean) {
  const cls = active ? 'w-4 h-4 text-white' : 'w-4 h-4 text-slate-300';
  switch (iconName) {
    case 'Calculator':
      return <Calculator className={cls} />;
    case 'TrendingUp':
      return <TrendingUp className={cls} />;
    case 'ShieldCheck':
      return <ShieldCheck className={cls} />;
    case 'Handshake':
      return <Handshake className={cls} />;
    case 'DollarSign':
      return <DollarSign className={cls} />;
    case 'Award':
      return <Award className={cls} />;
    case 'Megaphone':
      return <Megaphone className={cls} />;
    case 'Globe':
      return <Globe className={cls} />;
    case 'Star':
      return <Star className={cls} />;
    case 'Truck':
      return <Truck className={cls} />;
    case 'Boxes':
      return <Boxes className={cls} />;
    case 'Workflow':
      return <Workflow className={cls} />;
    case 'BookOpenCheck':
      return <BookOpenCheck className={cls} />;
    case 'Building2':
      return <Building2 className={cls} />;
    case 'Network':
      return <Network className={cls} />;
    default:
      return <GraduationCap className={cls} />;
  }
}

export const EntrepreneurSkillsModal: React.FC<EntrepreneurSkillsModalProps> = ({
  gameData,
  onClose,
  onUnlockSkill,
}) => {
  const [branchFilter, setBranchFilter] = useState<EntrepreneurSkillCategory | 'Todas'>('Todas');
  const unlockedIds = gameData.unlockedSkills || [];
  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);
  const summary = useMemo(() => computeSkillBonuses(unlockedIds), [unlockedIds]);

  const totalSkills = ENTREPRENEUR_SKILLS.length;
  const unlockedCount = ENTREPRENEUR_SKILLS.filter((s) => unlockedSet.has(s.id)).length;

  const visibleBranches =
    branchFilter === 'Todas' ? CATEGORIES : CATEGORIES.filter((cat) => cat === branchFilter);

  const canUnlockSkill = (skill: EntrepreneurSkill) => {
    if (unlockedSet.has(skill.id)) return false;
    return skill.prerequisites.every((pre) => unlockedSet.has(pre));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Árvore de Habilidades do Empreendedor"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5"
    >
      <div className="relative w-full max-w-7xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 bg-slate-950 border-b border-slate-800">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Árvore de Habilidades do Empreendedor
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span>5 ramos estratégicos com passivas permanentes</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-numbers text-slate-300">
                {unlockedCount} de {totalSkills} desbloqueadas
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <span className="block text-[11px] text-slate-400">Caixa Disponível</span>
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
              aria-label="Fechar árvore de habilidades"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Resumo dos Bônus Passivos Ativos + Filtro de Ramo */}
        <div className="px-5 sm:px-6 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs">
            <span className="text-slate-400 font-medium">Bônus ativos:</span>
            <span className="font-mono-numbers text-slate-200">
              Custos fixos{' '}
              <strong className={summary.fixedCostDiscountRatio > 0 ? 'text-sky-400' : 'text-slate-500'}>
                -{Math.round(summary.fixedCostDiscountRatio * 100)}%
              </strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Insumos{' '}
              <strong className={summary.suppliesDiscountRatio > 0 ? 'text-sky-400' : 'text-slate-500'}>
                -{Math.round(summary.suppliesDiscountRatio * 100)}%
              </strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Margem{' '}
              <strong className={summary.netMarginBonusRatio > 0 ? 'text-emerald-400' : 'text-slate-500'}>
                +{Math.round(summary.netMarginBonusRatio * 100)}%
              </strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Vel. Equipe 3D{' '}
              <strong className={summary.staffServiceSpeedBonusRatio > 0 ? 'text-cyan-400' : 'text-slate-500'}>
                +{Math.round(summary.staffServiceSpeedBonusRatio * 100)}%
              </strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Royalties{' '}
              <strong className={summary.dailyFranchiseRoyalties > 0 ? 'text-violet-400' : 'text-slate-500'}>
                +{formatBRL(summary.dailyFranchiseRoyalties)}/dia
              </strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono-numbers text-slate-200">
              Reputação{' '}
              <strong className={summary.reputationGainBonusRatio > 0 ? 'text-amber-400' : 'text-slate-500'}>
                +{Math.round(summary.reputationGainBonusRatio * 100)}%
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg overflow-x-auto max-w-full">
            {(['Todas', ...CATEGORIES] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  sound.playClick();
                  setBranchFilter(tab);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  branchFilter === tab
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Grade da Árvore (5 Ramos Conectados em Níveis 1 → 2 → 3) */}
        <div
          className={`flex-1 overflow-y-auto p-5 sm:p-6 grid gap-6 ${
            visibleBranches.length === 1
              ? 'grid-cols-1 max-w-2xl mx-auto w-full'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {visibleBranches.map((category) => {
            const meta = BRANCH_META[category];
            const branchSkills = ENTREPRENEUR_SKILLS.filter((s) => s.category === category).sort(
              (a, b) => a.tier - b.tier
            );
            const branchUnlocked = branchSkills.filter((s) => unlockedSet.has(s.id)).length;

            return (
              <section key={category} className="flex flex-col">
                <div className="pb-3 mb-4 border-b border-slate-800 flex items-baseline justify-between gap-2">
                  <div>
                    <h3 className={`text-base font-bold ${meta.accentText}`}>{category}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{meta.subtitle}</p>
                  </div>
                  <span className="text-xs font-mono-numbers font-semibold text-slate-300 shrink-0">
                    {branchUnlocked}/{branchSkills.length}
                  </span>
                </div>

                <div className="flex flex-col">
                  {branchSkills.map((skill, idx) => {
                    const isUnlocked = unlockedSet.has(skill.id);
                    const isReady = canUnlockSkill(skill);
                    const hasMoney = gameData.money >= skill.cost;
                    const prereqNames = skill.prerequisites
                      .map((id) => ENTREPRENEUR_SKILLS.find((s) => s.id === id)?.name)
                      .filter(Boolean);
                    const prevUnlocked =
                      idx > 0 ? unlockedSet.has(branchSkills[idx - 1].id) : false;

                    return (
                      <React.Fragment key={skill.id}>
                        {idx > 0 && (
                          <div className="flex justify-center py-1" aria-hidden="true">
                            <div
                              className={`w-0.5 h-6 transition-colors ${
                                prevUnlocked ? meta.connectorActive : 'bg-slate-800'
                              }`}
                            />
                          </div>
                        )}

                        <article
                          className={`p-4 rounded-xl border transition-colors ${
                            isUnlocked
                              ? `${meta.activeSurface} ${meta.activeBorder}`
                              : isReady
                              ? 'bg-slate-900 border-slate-700 hover:border-slate-500'
                              : 'bg-slate-950/60 border-slate-800/80 opacity-75'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                                  isUnlocked
                                    ? `${meta.activeBorder} bg-slate-800`
                                    : 'border-slate-700 bg-slate-800/70'
                                }`}
                              >
                                {renderSkillIcon(skill.icon, isUnlocked)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                  <span className="font-mono-numbers">Nível {skill.tier}</span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={
                                      isUnlocked
                                        ? 'text-emerald-400 font-semibold'
                                        : isReady
                                        ? 'text-slate-200 font-medium'
                                        : 'text-slate-500'
                                    }
                                  >
                                    {isUnlocked ? 'Ativa' : isReady ? 'Disponível' : 'Bloqueada'}
                                  </span>
                                </div>
                                <h4 className="text-sm font-bold text-white leading-snug">
                                  {skill.name}
                                </h4>
                              </div>
                            </div>

                            {isUnlocked ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                            ) : !isReady ? (
                              <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                            ) : null}
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed mt-2.5">
                            {skill.description}
                          </p>

                          <p className={`text-xs font-semibold mt-2.5 ${meta.accentText}`}>
                            {skill.effectText}
                          </p>

                          <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                            {isUnlocked ? (
                              <span className="text-xs font-semibold text-emerald-400">
                                Passiva ativa no negócio
                              </span>
                            ) : !isReady ? (
                              <span className="text-[11px] text-amber-300/90">
                                Requer: {prereqNames.join(', ')}
                              </span>
                            ) : (
                              <>
                                <span className="text-xs font-mono-numbers text-slate-300">
                                  {formatBRL(skill.cost)}
                                </span>
                                <button
                                  onClick={() => {
                                    if (hasMoney) {
                                      sound.playStageUpgrade();
                                      onUnlockSkill(skill);
                                    } else {
                                      sound.playClick();
                                    }
                                  }}
                                  disabled={!hasMoney}
                                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                    hasMoney
                                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  <Unlock className="w-3.5 h-3.5" />
                                  <span>{hasMoney ? 'Desbloquear' : 'Saldo insuficiente'}</span>
                                </button>
                              </>
                            )}
                          </div>
                        </article>
                      </React.Fragment>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Rodapé */}
        <div className="px-5 sm:px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-400">
          <span>
            Todos os bônus passivos se acumulam com o nível da empresa, melhorias e equipe contratada.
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
