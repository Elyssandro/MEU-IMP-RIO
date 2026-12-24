/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameSaveData, EntrepreneurSkill } from '../types/game';
import { ENTREPRENEUR_SKILLS } from '../game/constants';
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
  Sparkles,
} from 'lucide-react';
import { sound } from '../services/audio';

interface EntrepreneurSkillsModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onUnlockSkill: (skillId: string, cost: number) => void;
}

const getSkillIcon = (iconName: string) => {
  switch (iconName) {
    case 'Calculator': return <Calculator className="w-5 h-5 text-sky-400" />;
    case 'TrendingUp': return <TrendingUp className="w-5 h-5 text-emerald-400" />;
    case 'ShieldCheck': return <ShieldCheck className="w-5 h-5 text-indigo-400" />;
    case 'Handshake': return <Handshake className="w-5 h-5 text-amber-400" />;
    case 'DollarSign': return <DollarSign className="w-5 h-5 text-emerald-400" />;
    case 'Award': return <Award className="w-5 h-5 text-purple-400" />;
    case 'Megaphone': return <Megaphone className="w-5 h-5 text-rose-400" />;
    case 'Globe': return <Globe className="w-5 h-5 text-sky-400" />;
    case 'Star': return <Star className="w-5 h-5 text-yellow-400" />;
    default: return <Award className="w-5 h-5 text-emerald-400" />;
  }
};

export const EntrepreneurSkillsModal: React.FC<EntrepreneurSkillsModalProps> = ({
  gameData,
  onClose,
  onUnlockSkill,
}) => {
  const [activeTab, setActiveTab] = useState<'Administração' | 'Vendas' | 'Marketing'>('Administração');

  const unlockedIds = gameData.unlockedSkills || [];

  const categories: Array<'Administração' | 'Vendas' | 'Marketing'> = ['Administração', 'Vendas', 'Marketing'];

  const canUnlock = (skill: EntrepreneurSkill) => {
    if (unlockedIds.includes(skill.id)) return false;
    // Verificar pré-requisitos
    for (const preId of skill.prerequisites) {
      if (!unlockedIds.includes(preId)) return false;
    }
    return true;
  };

  const filteredSkills = ENTREPRENEUR_SKILLS.filter((s) => s.category === activeTab);
  const unlockedCount = unlockedIds.length;
  const totalSkills = ENTREPRENEUR_SKILLS.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Árvore de Habilidades do Empreendedor"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-800/60 text-emerald-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">Árvore de Habilidades do Empreendedor</h2>
              <p className="text-xs text-slate-400">
                Desenvolva competências passivas para turbinar seus negócios ({unlockedCount} de {totalSkills} desbloqueadas)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-emerald-400 text-xs font-mono font-bold">
              <span>Saldo: R$ {gameData.money.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Abas de Categoria */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-6 pt-2 gap-2">
          {categories.map((cat) => {
            const count = ENTREPRENEUR_SKILLS.filter((s) => s.category === cat && unlockedIds.includes(s.id)).length;
            const total = ENTREPRENEUR_SKILLS.filter((s) => s.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => {
                  sound.playClick();
                  setActiveTab(cat);
                }}
                className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  activeTab === cat
                    ? 'border-emerald-500 text-emerald-400 bg-slate-900/80'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{cat}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-300 font-mono">
                  {count}/{total}
                </span>
              </button>
            );
          })}
        </div>

        {/* Corpo da Lista de Habilidades */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSkills.map((skill) => {
            const isUnlocked = unlockedIds.includes(skill.id);
            const isReady = canUnlock(skill);
            const hasEnoughMoney = gameData.money >= skill.cost;

            // Verificar nomes dos pré-requisitos para exibição
            const prereqNames = skill.prerequisites
              .map((preId) => ENTREPRENEUR_SKILLS.find((s) => s.id === preId)?.name)
              .filter(Boolean);

            return (
              <div
                key={skill.id}
                className={`relative p-5 rounded-xl border flex flex-col justify-between transition-all ${
                  isUnlocked
                    ? 'bg-emerald-950/20 border-emerald-700/60 shadow-lg shadow-emerald-950/20'
                    : isReady
                    ? 'bg-slate-900/90 border-slate-700 hover:border-emerald-600/60 shadow-md'
                    : 'bg-slate-950/60 border-slate-800/80 opacity-60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-3 rounded-xl border ${isUnlocked ? 'bg-emerald-900/40 border-emerald-600' : 'bg-slate-800 border-slate-700'}`}>
                        {getSkillIcon(skill.icon)}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">{skill.name}</h3>
                        <span className="text-[10px] font-semibold text-emerald-400 font-mono uppercase tracking-wider">
                          {skill.category}
                        </span>
                      </div>
                    </div>
                    {isUnlocked ? (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-900/60 text-emerald-300 border border-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Desbloqueada</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Bloqueada</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed mb-3">{skill.description}</p>

                  <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 mb-4">
                    <span className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">
                      Efeito Passivo:
                    </span>
                    <p className="text-xs font-bold text-emerald-300">{skill.effectText}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                  <div>
                    {!isUnlocked && prereqNames.length > 0 && !isReady && (
                      <span className="text-[11px] text-amber-400 font-medium">
                        Requer: {prereqNames.join(', ')}
                      </span>
                    )}
                    {!isUnlocked && isReady && (
                      <span className="text-[11px] text-slate-400 font-mono">
                        Custo: <strong className="text-emerald-400">R$ {skill.cost.toLocaleString('pt-BR')}</strong>
                      </span>
                    )}
                  </div>

                  {!isUnlocked && (
                    <button
                      onClick={() => {
                        if (isReady && hasEnoughMoney) {
                          sound.playStageUpgrade();
                          onUnlockSkill(skill.id, skill.cost);
                        } else {
                          sound.playClick();
                        }
                      }}
                      disabled={!isReady || !hasEnoughMoney}
                      className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isReady && hasEnoughMoney
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>{hasEnoughMoney ? 'Desbloquear' : 'Saldo Insuficiente'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Rodapé informativo */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>💡 Habilidades passivas aplicam-se automaticamente após o desbloqueio.</span>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
