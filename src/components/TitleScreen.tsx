/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { GameSaveData } from '../types/game';
import { sound } from '../services/audio';
import {
  Play,
  RotateCcw,
  Info,
  Trash2,
  Calendar,
  Sliders,
  Compass,
  Users,
  TrendingUp,
  ChevronRight,
  X,
} from 'lucide-react';
import { PROPERTY_STAGES } from '../game/constants';
import { SaveSlotId, SaveSlotSummary, SAVE_SLOT_IDS } from '../services/db';
import { formatBRL } from '../game/money';
import { PWAInstallButton } from './PWAInstallButton';
import heroCityArt from '../assets/images/empire_title_hero_1798154271170.jpg';
import appEmblemArt from '../assets/images/empire_app_icon_1798154271361.jpg';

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
    <div className="relative w-full h-full bg-slate-950 text-slate-100 overflow-y-auto">
      {/* Arte de fundo da cidade comercial em crepúsculo dourado */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <img
          src={heroCityArt}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-center scale-105 opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/96 via-slate-950/82 to-slate-950/94" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/75" />
      </div>

      {/* Conteúdo Principal */}
      <div className="relative z-10 min-h-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Coluna Esquerda: Marca, Identidade e Visão do Simulador */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="lg:col-span-7 flex flex-col items-start text-left space-y-6"
          >
            <div className="flex items-center gap-3.5">
              <img
                src={appEmblemArt}
                alt="Emblema Império Comercial"
                className="w-14 h-14 rounded-xl border border-amber-400/35 shadow-xl shadow-black/50 object-cover shrink-0"
              />
              <div>
                <span className="block text-[11px] font-bold tracking-[0.22em] uppercase text-emerald-400">
                  Meu Império · Tycoon 3D
                </span>
                <span className="block text-xs text-slate-400 mt-0.5">
                  Simulador de Empreendedorismo, Reconstrução e Gestão
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl xl:text-6xl font-black tracking-tight text-white leading-[1.04]">
                IMPÉRIO
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300">
                  COMERCIAL
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                Comece com apenas{' '}
                <span className="text-emerald-400 font-bold font-mono-numbers">R$ 500,00</span> e um
                imóvel comercial abandonado. Reconstrua sua loja, contrate equipe ativa em 3D,
                domine 5 ramos de gestão e construa sua rede de negócios.
              </p>
            </div>

            {/* 3 Pilares Arquiteturais */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/90">
                <Compass className="w-4 h-4 text-emerald-400 mb-2" />
                <div className="text-xs font-bold text-white">Cidade Viva 3D</div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Ciclo dia e noite, clima dinâmico, minimapa interativo e IA urbana autônoma.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/90">
                <Users className="w-4 h-4 text-sky-400 mb-2" />
                <div className="text-xs font-bold text-white">Equipe & 10 Ramos</div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Balconistas e auxiliares trabalhando no balcão 3D em 10 segmentos reais.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/90">
                <TrendingUp className="w-4 h-4 text-amber-400 mb-2" />
                <div className="text-xs font-bold text-white">Gestão & Franquias</div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Relatórios financeiros reais, logística avançada, royalties e modo offline.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <PWAInstallButton />
            </div>
          </motion.div>

          {/* Coluna Direita: Painel de Comando e Slots de Partida */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06, ease: 'easeOut' }}
            className="lg:col-span-5 w-full bg-slate-900/95 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl shadow-black/60"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-white">Central de Partidas</h2>
                <p className="text-[11px] text-slate-400">
                  Selecione um slot para continuar ou iniciar um novo negócio
                </p>
              </div>
              <span className="text-[10px] font-mono-numbers font-bold text-emerald-400 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-800/60">
                3 SLOTS
              </span>
            </div>

            {/* Seletor de Slots */}
            <div className="grid grid-cols-3 gap-2 mb-4">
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
                        ? 'bg-slate-950 border-emerald-500 text-white shadow-sm shadow-emerald-900/30'
                        : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold">{SLOT_LABELS[slotId]}</span>
                      {summary && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] truncate mt-1 text-slate-300">
                      {summary ? summary.businessName : 'Vazio'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Cartão de Resumo do Slot Selecionado */}
            {selectedSummary ? (
              <div className="w-full p-4 rounded-xl bg-slate-950 border border-slate-800 text-left flex flex-col gap-2 mb-4">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Progresso salvo · {SLOT_LABELS[activeSlotId]}</span>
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
                  <span className="text-emerald-400 font-extrabold font-mono-numbers shrink-0">
                    {formatBRL(selectedSummary.money)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    Dia {selectedSummary.day}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{PROPERTY_STAGES[selectedSummary.currentStageId].name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedSummary.completedActionsCount}/8 Reformas</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300 font-semibold">
                    Nível {selectedSummary.businessLevel}
                  </span>
                </div>
              </div>
            ) : (
              <div className="w-full p-4 rounded-xl bg-slate-950/70 border border-dashed border-slate-800 text-left mb-4">
                <div className="text-xs font-semibold text-slate-200">
                  {SLOT_LABELS[activeSlotId]} pronto para um novo império
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Escolha entre 10 ramos comerciais e transforme um ponto abandonado em referência na cidade.
                </p>
              </div>
            )}

            {/* Ações Principais */}
            <div className="flex flex-col gap-2.5">
              {hasSelectedSave && (
                <button
                  onClick={() => {
                    sound.playClick();
                    onContinueGame(activeSlotId);
                  }}
                  className="w-full py-3.5 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-950/40 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <RotateCcw className="w-4 h-4" />
                    <span>Continuar {SLOT_LABELS[activeSlotId]}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-80" />
                </button>
              )}

              <button
                onClick={() => {
                  sound.playClick();
                  onStartNewGame(activeSlotId);
                }}
                className={`w-full py-3.5 px-5 font-bold text-sm rounded-xl transition-colors flex items-center justify-between cursor-pointer ${
                  hasSelectedSave
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {hasSelectedSave
                      ? `Novo Jogo no ${SLOT_LABELS[activeSlotId]}`
                      : 'Iniciar Novo Império'}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 opacity-80" />
              </button>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => {
                    sound.playClick();
                    onOpenSettings();
                  }}
                  className="flex-1 py-2.5 px-3.5 bg-slate-950 hover:bg-slate-800 text-slate-200 text-xs font-semibold rounded-lg border border-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-sky-400" />
                  <span>Gráficos e Backup</span>
                </button>

                <button
                  onClick={() => {
                    sound.playClick();
                    setShowAboutModal(true);
                  }}
                  className="flex-1 py-2.5 px-3.5 bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 text-slate-400" />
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
                    className="py-2.5 px-3 bg-slate-950 hover:bg-red-950/60 text-slate-400 hover:text-red-400 text-xs font-medium rounded-lg border border-slate-800 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {confirmDeleteSlot === activeSlotId && selectedSummary && (
                <div className="p-3 rounded-lg bg-red-950/50 border border-red-800/70 flex items-center justify-between gap-3 text-left">
                  <span className="text-xs text-red-200">
                    Apagar permanentemente &ldquo;{selectedSummary.businessName}&rdquo;?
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
          </motion.div>
        </div>
      </div>

      {/* Modal Sobre o Projeto */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto text-left">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  Meu Império · Tycoon 3D
                </span>
                <h2 className="text-xl font-bold text-white">Sobre o Império Comercial</h2>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  setShowAboutModal(false);
                }}
                aria-label="Fechar janela sobre"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Simulador empresarial em 3D (com modo 2D de compatibilidade) focado em reconstrução
              progressiva, atendimento com equipe ativa, finanças reais e expansão de franquias.
            </p>

            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <h3 className="font-semibold text-emerald-400 mb-1">10 Segmentos Empresariais</h3>
                <p>
                  Gráfica, Assistência Técnica, Loja de Roupas, Eletrônicos, Padaria, Oficina
                  Mecânica, Estúdio Fotográfico, Loja de Brinquedos, Marcenaria ou Agência de
                  Publicidade.
                </p>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <h3 className="font-semibold text-emerald-400 mb-1">
                  5 Estágios de Reconstrução Visual
                </h3>
                <ul className="space-y-1 list-disc list-inside text-slate-400">
                  <li>
                    <strong>1. Abandonado:</strong> Entulhos, paredes deterioradas e fachada
                    fechada.
                  </li>
                  <li>
                    <strong>2. Limpeza:</strong> Espaço higienizado e livre de escombros.
                  </li>
                  <li>
                    <strong>3. Estrutura Recuperada:</strong> Alvenaria restaurada e rede elétrica
                    segura.
                  </li>
                  <li>
                    <strong>4. Preparação:</strong> Piso polido, vitrine de vidro e pintura nova.
                  </li>
                  <li>
                    <strong>5. Operacional:</strong> Fachada completa, letreiro iluminado e
                    equipamentos instalados.
                  </li>
                </ul>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <h3 className="font-semibold text-emerald-400 mb-1">
                  Desempenho Mobile e Modo Offline (PWA)
                </h3>
                <p>
                  Renderização 3D otimizada com fallback automático para 2D, salvamento local no
                  IndexedDB com backup JSON e suporte offline para jogar em computadores e
                  celulares.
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
