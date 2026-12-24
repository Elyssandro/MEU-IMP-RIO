/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { EnterpriseId, EnterpriseDefinition } from '../types/game';
import { ENTERPRISES } from '../game/constants';
import { sound } from '../services/audio';
import {
  Printer,
  Smartphone,
  ShoppingBag,
  Headphones,
  Cake,
  Wrench,
  Camera,
  Gift,
  Hammer,
  Megaphone,
  ArrowLeft,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { formatBRL } from '../game/money';

interface EnterpriseSelectionScreenProps {
  onConfirm: (enterpriseId: EnterpriseId, businessName: string, playerName: string) => void;
  onCancel: () => void;
}

const enterpriseIcons: Record<string, React.ReactNode> = {
  grafica: <Printer className="w-5 h-5" />,
  assistencia: <Smartphone className="w-5 h-5" />,
  roupas: <ShoppingBag className="w-5 h-5" />,
  eletronicos: <Headphones className="w-5 h-5" />,
  padaria: <Cake className="w-5 h-5" />,
  oficina: <Wrench className="w-5 h-5" />,
  estudio: <Camera className="w-5 h-5" />,
  brinquedos: <Gift className="w-5 h-5" />,
  marcenaria: <Hammer className="w-5 h-5" />,
  publicidade: <Megaphone className="w-5 h-5" />,
};

const defaultNames: Record<EnterpriseId, string> = {
  grafica: 'Express Art Gráfica',
  assistencia: 'iFix Assistência Técnica',
  roupas: 'Vanguarda Moda Urbana',
  eletronicos: 'ByteTech Acessórios',
  padaria: 'Pão Dourado Artesanal',
  oficina: 'PitStop Mecânica Rápida',
  estudio: 'Lumina Estúdio Fotográfico',
  brinquedos: 'Mundo Mágico Brinquedos',
  marcenaria: 'Arte & Madeira Planejados',
  publicidade: 'Impacto Comunicação & Mídia',
};

export const EnterpriseSelectionScreen: React.FC<EnterpriseSelectionScreenProps> = ({
  onConfirm,
  onCancel,
}) => {
  const [selectedId, setSelectedId] = useState<EnterpriseId>('grafica');
  const [playerName, setPlayerName] = useState('Carlos Silva');
  const [businessName, setBusinessName] = useState(defaultNames['grafica']);

  const enterpriseList = Object.values(ENTERPRISES);
  const selectedEnterprise: EnterpriseDefinition = ENTERPRISES[selectedId];

  const handleSelectEnterprise = (id: EnterpriseId) => {
    sound.playClick();
    setSelectedId(id);
    setBusinessName(defaultNames[id]);
  };

  const handleStartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playStageUpgrade();
    onConfirm(selectedId, businessName.trim() || defaultNames[selectedId], playerName.trim() || 'Empreendedor');
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-slate-950 text-slate-100 p-4 sm:p-6 overflow-y-auto">
      {/* Background Decorativo */}
      <div 
        className="absolute inset-0 opacity-10 pointer-events-none" 
        style={{ 
          backgroundImage: 'radial-gradient(#38bdf8 1px, transparent 1px)', 
          backgroundSize: '28px 28px'
        }}
      />

      <div className="relative z-10 max-w-6xl w-full mx-auto flex flex-col gap-6 my-auto">
        {/* Topo / Voltar e Título */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                sound.playClick();
                onCancel();
              }}
              className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg border border-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest block">
                ETAPA 1: PLANEJAMENTO ESTRATÉGICO
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                QUAL SERÁ O SEU NEGÓCIO?
              </h1>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-xs text-slate-400">Capital Inicial Disponível</span>
            <span className="block text-xl font-extrabold text-emerald-400 font-mono-numbers">
              {formatBRL(500)}
            </span>
          </div>
        </div>

        {/* Formulário de Identificação do Jogador e da Empresa */}
        <form onSubmit={handleStartSubmit} className="flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Nome do Empreendedor
              </label>
              <input
                type="text"
                required
                maxLength={22}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500 font-medium"
                placeholder="Ex: Carlos Silva"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Nome da Empresa / Letreiro Comercial
              </label>
              <input
                type="text"
                required
                maxLength={26}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm focus:outline-hidden focus:border-emerald-500 font-medium"
                placeholder="Ex: Pão Dourado Artesanal"
              />
            </div>
          </div>

          {/* Grade de Seleção dos 10 Empreendimentos */}
          <div>
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
              Escolha um dos 10 Segmentos Empresariais
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {enterpriseList.map((ent) => {
                const isSelected = ent.id === selectedId;
                return (
                  <button
                    type="button"
                    key={ent.id}
                    onClick={() => handleSelectEnterprise(ent.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-slate-800 border-emerald-500 shadow-md shadow-emerald-950/40 ring-1 ring-emerald-500'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 hover:bg-slate-850'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`p-2 rounded-lg ${
                          isSelected
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {enterpriseIcons[ent.id]}
                      </div>

                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          ent.difficulty === 'Fácil'
                            ? 'text-emerald-400 bg-emerald-950/60'
                            : ent.difficulty === 'Médio'
                            ? 'text-sky-400 bg-sky-950/60'
                            : ent.difficulty === 'Difícil'
                            ? 'text-amber-400 bg-amber-950/60'
                            : 'text-red-400 bg-red-950/60'
                        }`}
                      >
                        {ent.difficulty}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xs font-bold text-white line-clamp-1">{ent.name}</h3>
                      <span className="text-[10px] text-slate-400 line-clamp-1">{ent.category}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Painel Expansivo de Detalhes do Empreendimento Selecionado */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 shrink-0">
                  {enterpriseIcons[selectedEnterprise.id]}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-extrabold text-white">{selectedEnterprise.name}</h2>
                    <span className="text-xs text-slate-400">· {selectedEnterprise.category}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 max-w-xl">
                    {selectedEnterprise.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Dificuldade</span>
                  <span className="font-bold text-white">
                    {selectedEnterprise.difficulty} {'★'.repeat(selectedEnterprise.difficultyStars)}{'☆'.repeat(5 - selectedEnterprise.difficultyStars)}
                  </span>
                </div>

                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Investimento Estimado</span>
                  <span className="font-bold text-emerald-400 font-mono-numbers">
                    {formatBRL(selectedEnterprise.estimatedInvestment)}
                  </span>
                </div>

                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Potencial de Lucro</span>
                  <span className="font-bold text-sky-400">{selectedEnterprise.revenuePotential}</span>
                </div>
              </div>
            </div>

            {/* Grid de Características Técnicas do Negócio */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800/80 space-y-3">
                <span className="font-bold text-slate-300 uppercase tracking-wider text-[11px] block">
                  Equipamentos & Materiais
                </span>

                <div>
                  <span className="text-slate-400 font-semibold block mb-1">Equipamentos Principais:</span>
                  <ul className="space-y-1 text-slate-300">
                    {selectedEnterprise.keyEquipments.map((eq, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                        <span>{eq}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-slate-800">
                  <span className="text-slate-400 font-semibold block mb-1">Insumos & Matérias-Primas:</span>
                  <ul className="space-y-1 text-slate-300">
                    {selectedEnterprise.neededMaterials.map((mat, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-sky-400 rounded-full" />
                        <span>{mat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800/80 space-y-3">
                <span className="font-bold text-slate-300 uppercase tracking-wider text-[11px] block">
                  Processo Operacional Único
                </span>

                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Este segmento possui etapas e gargalos específicos de atendimento e produção:
                </p>

                <div className="space-y-2">
                  {selectedEnterprise.coreProcessSteps.map((step, idx) => (
                    <div key={idx} className="p-2 bg-slate-900 rounded border border-slate-800 text-[11px] text-slate-300">
                      {step}
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800 text-[11px]">
                  <span className="text-slate-400 font-semibold">Público-Alvo:</span>
                  <p className="text-slate-300 mt-0.5">{selectedEnterprise.targetAudience}</p>
                </div>
              </div>

              <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800/80 space-y-3 flex flex-col justify-between">
                <div>
                  <span className="font-bold text-sky-400 uppercase tracking-wider text-[11px] block flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Reconstrução Direcionada
                  </span>

                  <p className="text-slate-400 text-[11px] mt-1 mb-2">
                    Além das reformas básicas, para inaugurar você precisará construir a melhoria específica deste ramo:
                  </p>

                  <div className="p-3 bg-sky-950/30 border border-sky-800/40 rounded-lg">
                    <span className="font-bold text-white block text-xs">
                      {selectedEnterprise.specializedRenovation.name}
                    </span>
                    <span className="text-emerald-400 font-bold font-mono-numbers text-xs block mt-0.5">
                      Custo: {formatBRL(selectedEnterprise.specializedRenovation.cost)}
                    </span>
                    <p className="text-slate-300 text-[11px] mt-1.5 leading-relaxed">
                      {selectedEnterprise.specializedRenovation.description}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 text-[11px] text-slate-400">
                  <span className="text-slate-200 font-semibold block mb-0.5">Mecânica de Funcionamento:</span>
                  Custo de {formatBRL(selectedEnterprise.operationalMechanic.costPerCycle)} por ciclo com receita prevista de {formatBRL(selectedEnterprise.operationalMechanic.baseRevenueMin)} a {formatBRL(selectedEnterprise.operationalMechanic.baseRevenueMax)}.
                </div>
              </div>
            </div>

            {/* Botão de Confirmação */}
            <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-slate-400">
                Você começará com <strong className="text-emerald-400 font-mono-numbers">R$ 500</strong> e o imóvel abandonado.
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-950/40 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Fundar {businessName || 'Empresa'} e Começar</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
