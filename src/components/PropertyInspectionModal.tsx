/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameSaveData, RestorationActionId, EnterpriseId } from '../types/game';
import { RESTORATION_ACTIONS, ENTERPRISES } from '../game/constants';
import { sound } from '../services/audio';
import { X, CheckCircle2, Lock, Wrench, Sparkles, AlertCircle } from 'lucide-react';

interface PropertyInspectionModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onOpenPlanner: () => void;
}

export const PropertyInspectionModal: React.FC<PropertyInspectionModalProps> = ({
  gameData,
  onClose,
  onOpenPlanner,
}) => {
  const enterprise = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES['grafica'];
  const spec = enterprise.specializedRenovation;
  const isSpecCompleted = gameData.specializedActionsCompleted?.includes(spec.id);

  const stagesInfo = [
    { id: 1, name: 'Estágio 1: Abandonado', desc: 'Entulhos, paredes danificadas e tapumes.' },
    { id: 2, name: 'Estágio 2: Limpeza', desc: 'Entulhos removidos e piso varrido.' },
    { id: 3, name: 'Estágio 3: Estrutura', desc: 'Paredes reparadas e eletricidade segura.' },
    { id: 4, name: 'Estágio 4: Preparação', desc: 'Piso polido, portas de vidro e pintura.' },
    { id: 5, name: 'Estágio 5: Operacional', desc: 'Fachada completa e letreiro luminoso neon.' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div>
            <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider block">
              INSPEÇÃO DO IMÓVEL COMERCIAL
            </span>
            <h2 className="text-lg font-bold text-white">
              {gameData.businessName} (Estágio {gameData.currentStageId}/5)
            </h2>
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

        <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-300">
          {/* Estágios */}
          <div className="space-y-2">
            <span className="font-bold text-slate-400 uppercase tracking-wider text-[11px] block">
              Evolução da Edificação
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {stagesInfo.map((st) => {
                const isCurrent = gameData.currentStageId === st.id;
                const isPast = gameData.currentStageId > st.id;
                return (
                  <div
                    key={st.id}
                    className={`p-3 rounded-xl border text-left flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-sky-950/60 border-sky-400 text-white shadow-md'
                        : isPast
                        ? 'bg-emerald-950/30 border-emerald-800/50 text-slate-300'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold">Nv. {st.id}</span>
                        {isPast && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                      <div className="font-bold text-white text-[11px]">{st.name.split(':')[1]}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Status das Reformas Básicas e Especializadas */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Reformas Realizadas</span>
              <span className="font-mono-numbers text-emerald-400 font-bold">
                {gameData.completedActions.length}/8 Básicas
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RESTORATION_ACTIONS.map((act) => {
                const done = gameData.completedActions.includes(act.id);
                return (
                  <div
                    key={act.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between ${
                      done ? 'bg-emerald-950/30 border-emerald-800/40 text-emerald-200' : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span>{act.name}</span>
                    {done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Lock className="w-3.5 h-3.5 text-slate-600" />}
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              <div>
                <strong className="text-white block">Reforma Específica ({enterprise.name}):</strong>
                <span className="text-slate-400">{spec.name}</span>
              </div>
              <span className={isSpecCompleted ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                {isSpecCompleted ? 'Concluída' : 'Pendente'}
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            onClick={() => {
              sound.playClick();
              onClose();
              onOpenPlanner();
            }}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <Wrench className="w-4 h-4" />
            <span>Abrir Painel de Planejamento e Obras</span>
          </button>
        </div>
      </div>
    </div>
  );
};
