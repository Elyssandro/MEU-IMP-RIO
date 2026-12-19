/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameSaveData } from '../types/game';
import { sound } from '../services/audio';
import {
  Play,
  RotateCcw,
  Info,
  Trash2,
  Building2,
  Calendar,
  Sliders,
} from 'lucide-react';
import { PROPERTY_STAGES } from '../game/constants';
import { SaveSlotId, SaveSlotSummary, SAVE_SLOT_IDS } from '../services/db';
import { formatBRL } from '../game/money';

interface TitleScreenProps {
  onStartNewGame: (slotId: SaveSlotId) => void;
  onContinueGame: (slotId: SaveSlotId) => void;
  onOpenSettings: () => void;
  savedGame: GameSaveData | null;
  saveSlots: Record<SaveSlotId, SaveSlotSummary | null>;
  activeSlotId: SaveSlotId;
  onSelectSlot: (slotId: SaveSlotId) => void;
  onDeleteSave: (slotId: SaveSlotId) => void;
}

const SLOT_LABELS: Record<SaveSlotId, string> = {
  slot_1: 'Slot 1',
  slot_2: 'Slot 2',
  slot_3: 'Slot 3',
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartNewGame,
  onContinueGame,
  onOpenSettings,
  savedGame,
  saveSlots,
  activeSlotId,
  onSelectSlot,
  onDeleteSave,
}) => {
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);

  const selectedSummary = saveSlots[activeSlotId];
  const hasSelectedSave = Boolean(selectedSummary || (activeSlotId === 'slot_1' && savedGame));

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-100 p-6 overflow-y-auto">
      {/* Grade sutil de fundo */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(#38bdf8 1px, transparent 1px), radial-gradient(#64748b 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          backgroundPosition: '0 0, 16px 16px',
        }}
      />

      <div className="relative z-10 max-w-xl w-full flex flex-col items-center text-center my-auto">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-widest text-emerald-400 mb-3">
          <Building2 className="w-4 h-4" />
          <span>Simulador 3D de Empreendedorismo e Gestão</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 text-balance">
          MEU IMPÉRIO
        </h1>

        <p className="text-sm sm:text-base text-slate-400 max-w-md mb-6 leading-relaxed">
          Comece do zero com apenas{' '}
          <span className="text-emerald-400 font-semibold font-mono-numbers">R$ 500,00</span> e um
          imóvel comercial abandonado. Reconstrua, conquiste clientes e construa seu império.
        </p>

        {/* Seletor de Slots de Partida */}
        <div className="w-full mb-5">
          <div className="grid grid-cols-3 gap-2 mb-3">
            {SAVE_SLOT_IDS.map((slotId) => {
              const summary = saveSlots[slotId];
              const isSelected = activeSlotId === slotId;
              return (
                <button
                  key={slotId}
                  onClick={() => {
                    sound.playClick();
                    setConfirmDeleteSlot(null);
                    onSelectSlot(slotId);
                  }}
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-emerald-500 text-white'
                      : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-bold">{SLOT_LABELS[slotId]}</div>
                  <div className="text-[11px] truncate mt-0.5">
                    {summary ? summary.businessName : 'Vazio'}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedSummary && (
            <div className="w-full p-4 rounded-xl bg-slate-900/95 border border-slate-800 text-left flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Progresso salvo ({SLOT_LABELS[activeSlotId]})</span>
                <span className="font-mono-numbers">
                  {new Date(selectedSummary.updatedAt).toLocaleDateString('pt-BR')}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="font-bold text-white truncate">
                  {selectedSummary.businessName}{' '}
                  <span className="text-xs text-slate-400 font-normal">
                    ({selectedSummary.playerName})
                  </span>
                </div>
                <span className="text-emerald-400 font-bold font-mono-numbers shrink-0">
                  {formatBRL(selectedSummary.money)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 pt-1.5 border-t border-slate-800/80">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  Dia {selectedSummary.day}
                </span>
                <span aria-hidden="true">·</span>
                <span>Estágio: {PROPERTY_STAGES[selectedSummary.currentStageId].name}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedSummary.completedActionsCount}/8 Reformas</span>
                <span aria-hidden="true">·</span>
                <span>Nível {selectedSummary.businessLevel}</span>
              </div>
            </div>
          )}
        </div>

        {/* Botões de Ação do Menu */}
        <div className="w-full flex flex-col gap-3">
          {hasSelectedSave && (
            <button
              onClick={() => {
                sound.playClick();
                onContinueGame(activeSlotId);
              }}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-lg shadow-emerald-900/20 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Continuar {SLOT_LABELS[activeSlotId]}</span>
            </button>
          )}

          <button
            onClick={() => {
              sound.playClick();
              onStartNewGame(activeSlotId);
            }}
            className={`w-full py-3.5 px-6 font-bold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              hasSelectedSave
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {hasSelectedSave
                ? `Novo Jogo no ${SLOT_LABELS[activeSlotId]}`
                : 'Novo Jogo (Escolher Negócio)'}
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                sound.playClick();
                onOpenSettings();
              }}
              className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-slate-200 text-sm font-medium rounded-lg border border-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-sky-400" />
              <span>Gráficos e Backup</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                setShowAboutModal(true);
              }}
              className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-slate-300 text-sm font-medium rounded-lg border border-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Info className="w-4 h-4 text-slate-400" />
              <span>Sobre</span>
            </button>

            {selectedSummary && (
              <button
                onClick={() => {
                  sound.playClick();
                  setConfirmDeleteSlot(confirmDeleteSlot === activeSlotId ? null : activeSlotId);
                }}
                title="Apagar slot selecionado"
                aria-label="Apagar slot selecionado"
                className="py-2.5 px-3 bg-slate-900 hover:bg-red-950/60 text-slate-400 hover:text-red-400 text-sm font-medium rounded-lg border border-slate-800 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {confirmDeleteSlot === activeSlotId && selectedSummary && (
            <div className="p-3 rounded-lg bg-red-950/40 border border-red-800/70 flex items-center justify-between gap-3 text-left">
              <span className="text-xs text-red-200">
                Apagar permanentemente "{selectedSummary.businessName}"?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setConfirmDeleteSlot(null)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    sound.playClick();
                    onDeleteSave(activeSlotId);
                    setConfirmDeleteSlot(null);
                  }}
                  className="px-2.5 py-1 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded cursor-pointer"
                >
                  Apagar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Sobre o Projeto */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto text-left">
            <h2 className="text-xl font-bold text-white mb-2">Sobre o MEU IMPÉRIO</h2>
            <p className="text-xs text-slate-400 mb-4">
              Simulador empresarial em 3D (com modo 2D de compatibilidade) focado em reconstrução progressiva, gestão financeira e expansão.
            </p>

            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                <h3 className="font-semibold text-emerald-400 mb-1">10 Segmentos Empresariais</h3>
                <p>
                  Escolha entre Gráfica, Assistência Técnica, Loja de Roupas, Eletrônicos, Padaria, Oficina Mecânica, Estúdio Fotográfico, Loja de Brinquedos, Marcenaria ou Agência de Publicidade.
                </p>
              </div>

              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                <h3 className="font-semibold text-emerald-400 mb-1">5 Estágios de Reconstrução Visual</h3>
                <ul className="space-y-1.5 list-disc list-inside text-slate-400">
                  <li><strong>1. Abandonado:</strong> Entulhos, paredes deterioradas e fachada fechada.</li>
                  <li><strong>2. Limpeza:</strong> Espaço higienizado e livre de escombros.</li>
                  <li><strong>3. Estrutura Recuperada:</strong> Alvenaria restaurada e rede elétrica segura.</li>
                  <li><strong>4. Preparação:</strong> Piso polido, vitrine de vidro e pintura nova.</li>
                  <li><strong>5. Operacional:</strong> Fachada completa, letreiro iluminado e equipamentos instalados.</li>
                </ul>
              </div>

              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                <h3 className="font-semibold text-emerald-400 mb-1">Estabilidade e Salvamento Local</h3>
                <p>
                  Suporte a 3D WebGL com fallback automático para 2D, qualidade ajustável, controles de toque e múltiplos slots salvos no IndexedDB com exportação/importação JSON.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                setShowAboutModal(false);
              }}
              className="w-full mt-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
