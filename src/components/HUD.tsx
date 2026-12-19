/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { GameSaveData } from '../types/game';
import { PROPERTY_STAGES, ENTERPRISES, BUSINESS_LEVELS } from '../game/constants';
import {
  ZoomIn,
  ZoomOut,
  Crosshair,
  Volume2,
  VolumeX,
  ClipboardList,
  HelpCircle,
  Home,
  Layers,
  Compass,
  Eye,
  Sliders,
} from 'lucide-react';
import { sound } from '../services/audio';
import { CameraPreset, ResolvedRenderMode } from '../types/graphics';

interface HUDProps {
  gameData: GameSaveData;
  onOpenDailyPlanner: () => void;
  onOpenEnterprises: () => void;
  onOpenUpgrades?: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onReturnToMenu: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCenterCamera: () => void;
  onSetCameraPreset?: (preset: CameraPreset) => void;
  activeRenderMode: ResolvedRenderMode;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  gameData,
  onOpenDailyPlanner,
  onOpenUpgrades,
  onOpenSettings,
  onOpenHelp,
  onReturnToMenu,
  onZoomIn,
  onZoomOut,
  onCenterCamera,
  onSetCameraPreset,
  activeRenderMode,
  soundEnabled,
  onToggleSound,
}) => {
  const currentStage = PROPERTY_STAGES[gameData.currentStageId];
  const progressPercent = Math.round((gameData.completedActions.length / 8) * 100);

  return (
    <>
      {/* Top Bar seguindo o Top Bar Contract de 3 Zonas */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-4 md:gap-8 px-4 md:px-6 py-3 bg-slate-950/95 border-b border-slate-800">
        {/* Zona 1: Wordmark da marca */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => {
              sound.playClick();
              onReturnToMenu();
            }}
            title="Menu Principal"
            aria-label="Voltar ao menu principal"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
          <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            MEU IMPÉRIO
          </span>
        </div>

        {/* Zona 2: Métricas e Links de Status em linha única */}
        <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-300">
          {/* Saldo Financeiro em Destaque */}
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400">Saldo:</span>
            <span className="font-bold text-emerald-400 font-mono-numbers text-sm">
              R$ {gameData.money.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">·</span>

          {/* Calendário */}
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400">Dia:</span>
            <span className="font-semibold text-slate-200">
              {gameData.day} (Mês {gameData.month})
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">·</span>

          {/* Empreendimento Escolhido */}
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400">Ramo:</span>
            <span className="font-bold text-emerald-300">
              {ENTERPRISES[gameData.chosenEnterpriseId]?.name || 'Empresa'}
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">·</span>

          {/* Reputação */}
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400">Reputação:</span>
            <span className="font-semibold text-amber-300 font-mono-numbers">
              {gameData.reputation ?? 50}/100
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">·</span>

          {/* Estágio do Imóvel */}
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400">Imóvel:</span>
            <span className="font-semibold text-sky-300">
              {currentStage.id}. {currentStage.name}
            </span>
            <span className="text-[11px] text-slate-400 font-mono-numbers">
              ({progressPercent}%)
            </span>
          </div>

          {/* Nível do Negócio */}
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400">Nível:</span>
            <span className="font-semibold text-emerald-300">
              Nv. {gameData.businessLevel || 1} ({BUSINESS_LEVELS[gameData.businessLevel || 1]?.title || 'Iniciante'})
            </span>
          </div>

          {/* Empréstimos Ativos (se houver) */}
          {gameData.loans && gameData.loans.length > 0 && (
            <>
              <span className="text-slate-700" aria-hidden="true">·</span>
              <div className="flex items-center gap-1 text-red-400 font-mono-numbers whitespace-nowrap shrink-0">
                <span>Dívida:</span>
                <span>-R$ {gameData.loans.reduce((acc, l) => acc + l.dailyInstallment, 0).toFixed(0)}/dia</span>
              </div>
            </>
          )}
        </nav>

        {/* Zona 3: Ação Primária */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Mobile display de saldo se tela for estreita */}
          <div className="md:hidden text-right pr-2">
            <span className="block text-[10px] text-slate-400 leading-none">Saldo</span>
            <span className="font-bold text-emerald-400 font-mono-numbers text-xs">
              R$ {gameData.money.toFixed(2)}
            </span>
          </div>

          {onOpenUpgrades && (
            <button
              onClick={() => {
                sound.playClick();
                onOpenUpgrades();
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-sky-300 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-700/60 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-4 h-4 text-sky-400" />
              <span>Melhorias</span>
            </button>
          )}

          <button
            onClick={() => {
              sound.playClick();
              onOpenDailyPlanner();
            }}
            className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-md shadow-emerald-950/40 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <ClipboardList className="w-4 h-4" />
            <span>Planejar o Dia</span>
          </button>
        </div>
      </header>

      {/* Controles Flutuantes da Câmera & Sistema 3D */}
      <aside className="absolute right-4 bottom-6 z-20 flex flex-col gap-2">
        {/* Presets de Visualização 3D */}
        {onSetCameraPreset && (
          <div className="flex flex-col bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden text-[10px] font-bold">
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('isometric');
              }}
              title="Câmera 3D Isométrica"
              className="px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-sky-400" />
              <span>3D Isométrica</span>
            </button>
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('front');
              }}
              title="Vista Frontal da Fachada"
              className="px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border-t border-slate-800 text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-400" />
              <span>Vista Fachada</span>
            </button>
            <button
              onClick={() => {
                sound.playClick();
                onSetCameraPreset('top');
              }}
              title="Vista Aérea Top-Down"
              className="px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border-t border-slate-800 text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              <span>Vista Aérea</span>
            </button>
          </div>
        )}

        <div className="flex flex-col bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden">
          <button
            onClick={() => {
              sound.playClick();
              onZoomIn();
            }}
            title="Aproximar Câmera (+)"
            className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onZoomOut();
            }}
            title="Afastar Câmera (-)"
            className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border-t border-slate-800 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onCenterCamera();
            }}
            title="Centralizar no Meu Imóvel"
            className="p-2.5 text-sky-400 hover:text-sky-300 hover:bg-slate-800 transition-colors border-t border-slate-800 cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        <div className="flex bg-slate-900/95 border border-slate-800 rounded-lg shadow-lg overflow-hidden">
          <button
            onClick={() => {
              sound.playClick();
              onToggleSound();
            }}
            title={soundEnabled ? 'Desativar Som' : 'Ativar Som'}
            aria-label={soundEnabled ? 'Desativar Som' : 'Ativar Som'}
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors flex-1 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onOpenSettings();
            }}
            title="Configurações, Gráficos e Backup"
            aria-label="Abrir configurações gráficas e backup"
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors border-l border-slate-800 flex-1 flex items-center justify-center cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-sky-400" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onOpenHelp();
            }}
            title="Ajuda e Instruções"
            aria-label="Abrir ajuda e instruções"
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors border-l border-slate-800 flex-1 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Dica de Navegação no rodapé */}
      <div className="absolute left-6 bottom-4 z-20 pointer-events-none hidden sm:flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950/90 px-3 py-1.5 rounded-md border border-slate-800">
        {activeRenderMode === '3d' ? (
          <>
            <span>Modo 3D</span>
            <span aria-hidden="true">·</span>
            <span>Girar: Botão esquerdo</span>
            <span aria-hidden="true">·</span>
            <span>Mover: Botão direito ou WASD</span>
            <span aria-hidden="true">·</span>
            <span>Zoom: Scroll</span>
            <span aria-hidden="true">·</span>
            <span>Clique no imóvel para planejar</span>
          </>
        ) : (
          <>
            <span>Modo 2D Compatível</span>
            <span aria-hidden="true">·</span>
            <span>Arraste ou WASD para mover</span>
            <span aria-hidden="true">·</span>
            <span>Scroll ou pinça para zoom</span>
            <span aria-hidden="true">·</span>
            <span>Clique no imóvel para planejar</span>
          </>
        )}
      </div>
    </>
  );
};
