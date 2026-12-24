/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  X,
  Monitor,
  Sliders,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Eye,
  Save,
} from 'lucide-react';
import { GameSaveData } from '../types/game';
import { GraphicsQuality, RenderMode } from '../types/graphics';
import { useSettingsStore } from '../store/settingsStore';
import {
  SaveSlotId,
  SaveSlotSummary,
  SAVE_SLOT_IDS,
  exportSaveToJson,
  importSaveToSlot,
} from '../services/db';
import { sound } from '../services/audio';
import { formatBRL } from '../game/money';
import { PWAInstallButton } from './PWAInstallButton';

interface GraphicsSettingsModalProps {
  onClose: () => void;
  currentSave: GameSaveData | null;
  saveSlots: Record<SaveSlotId, SaveSlotSummary | null>;
  onManualSave?: (slotId: SaveSlotId) => Promise<void>;
  onImportedSave?: (data: GameSaveData, slotId: SaveSlotId) => void;
}

const SLOT_LABELS: Record<SaveSlotId, string> = {
  slot_1: 'Slot 1 (Principal)',
  slot_2: 'Slot 2',
  slot_3: 'Slot 3',
};

export const GraphicsSettingsModal: React.FC<GraphicsSettingsModalProps> = ({
  onClose,
  currentSave,
  saveSlots,
  onManualSave,
  onImportedSave,
}) => {
  const renderMode = useSettingsStore((s) => s.renderMode);
  const quality = useSettingsStore((s) => s.quality);
  const dynamicResolution = useSettingsStore((s) => s.dynamicResolution);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const highContrast = useSettingsStore((s) => s.highContrast);
  const textScale = useSettingsStore((s) => s.textScale);
  const weatherEffectsEnabled = useSettingsStore((s) => s.weatherEffectsEnabled);
  const activeSlotId = useSettingsStore((s) => s.activeSlotId);
  const capabilities = useSettingsStore((s) => s.capabilities);
  const activeRenderMode = useSettingsStore((s) => s.activeRenderMode);

  const setRenderMode = useSettingsStore((s) => s.setRenderMode);
  const setQuality = useSettingsStore((s) => s.setQuality);
  const setDynamicResolution = useSettingsStore((s) => s.setDynamicResolution);
  const setReducedMotion = useSettingsStore((s) => s.setReducedMotion);
  const setHighContrast = useSettingsStore((s) => s.setHighContrast);
  const setTextScale = useSettingsStore((s) => s.setTextScale);
  const setWeatherEffectsEnabled = useSettingsStore((s) => s.setWeatherEffectsEnabled);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleExport = () => {
    if (!currentSave) {
      setFeedback({ type: 'err', text: 'Nenhuma partida ativa para exportar.' });
      return;
    }
    try {
      sound.playClick();
      const json = exportSaveToJson(currentSave);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = currentSave.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `meu-imperio-${slug}-dia-${currentSave.day}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: 'Backup JSON exportado com sucesso.' });
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível gerar o arquivo de backup.' });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = await importSaveToSlot(text, activeSlotId);
      sound.playStageUpgrade();
      onImportedSave?.(imported, activeSlotId);
      setFeedback({
        type: 'ok',
        text: `Partida "${imported.businessName}" (Dia ${imported.day}) importada para ${SLOT_LABELS[activeSlotId]}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Arquivo de backup inválido.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSlotSave = async (slotId: SaveSlotId) => {
    if (!onManualSave) return;
    try {
      sound.playClick();
      await onManualSave(slotId);
      setFeedback({ type: 'ok', text: `Partida salva em ${SLOT_LABELS[slotId]}.` });
    } catch {
      setFeedback({ type: 'err', text: 'Erro ao salvar neste slot.' });
    }
  };

  const renderModes: Array<{ id: RenderMode; label: string; hint: string }> = [
    { id: 'auto', label: 'Automático', hint: capabilities.hasWebGL ? 'Usa 3D se disponível' : 'Usa 2D neste aparelho' },
    { id: '3d', label: '3D WebGL', hint: 'Cenário isométrico 3D' },
    { id: '2d', label: '2D Compatível', hint: 'Máxima leveza sem WebGL' },
  ];

  const qualities: Array<{ id: GraphicsQuality; label: string }> = [
    { id: 'auto', label: 'Automática' },
    { id: 'low', label: 'Baixa' },
    { id: 'medium', label: 'Média' },
    { id: 'high', label: 'Alta' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Configurações Gráficas, Acessibilidade e Backup"
        className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Configurações, Gráficos e Salvamento
            </h2>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Fechar configurações"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* 1. Motor Gráfico */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-400" />
                <span>Motor Gráfico e Desempenho</span>
              </h3>
              <span className="text-xs text-slate-400">
                Ativo: {activeRenderMode.toUpperCase()} · {capabilities.webgl2 ? 'WebGL 2' : capabilities.webgl1 ? 'WebGL 1' : 'Canvas 2D'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {renderModes.map((m) => {
                const disabled = m.id === '3d' && !capabilities.hasWebGL;
                const active = renderMode === m.id;
                return (
                  <button
                    key={m.id}
                    disabled={disabled}
                    onClick={() => {
                      sound.playClick();
                      setRenderMode(m.id);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-emerald-950/60 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{m.hint}</div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Qualidade Gráfica</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {qualities.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => {
                      sound.playClick();
                      setQuality(q.id);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      quality === q.id
                        ? 'bg-sky-600 border-sky-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  Resolução Dinâmica Automática
                </div>
                <div className="text-[11px] text-slate-400">
                  Ajusta automaticamente a escala de renderização para manter fluidez em celulares e notebooks.
                </div>
              </div>
              <input
                type="checkbox"
                checked={dynamicResolution}
                onChange={(e) => setDynamicResolution(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  Efeitos Climáticos e Atmosfera
                </div>
                <div className="text-[11px] text-slate-400">
                  Exibe nuvens em movimento e chuva leve nos modos 3D e 2D. Desative para máxima leveza mantendo o ciclo de iluminação dia/noite.
                </div>
              </div>
              <input
                type="checkbox"
                checked={weatherEffectsEnabled}
                onChange={(e) => {
                  sound.playClick();
                  setWeatherEffectsEnabled(e.target.checked);
                }}
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
            </label>
          </section>

          {/* 2. Acessibilidade */}
          <section className="space-y-3 pt-4 border-t border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-amber-400" />
              <span>Acessibilidade e Leitura</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => {
                  sound.playClick();
                  setTextScale(textScale === 'normal' ? 'large' : 'normal');
                }}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  textScale === 'large'
                    ? 'bg-amber-950/50 border-amber-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Tamanho do Texto</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {textScale === 'large' ? 'Ampliado (Ativo)' : 'Padrão'}
                </div>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setHighContrast(!highContrast);
                }}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  highContrast
                    ? 'bg-amber-950/50 border-amber-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Alto Contraste</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {highContrast ? 'Ativado' : 'Desativado'}
                </div>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setReducedMotion(!reducedMotion);
                }}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  reducedMotion
                    ? 'bg-amber-950/50 border-amber-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Reduzir Movimento</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {reducedMotion ? 'Ativado' : 'Desativado'}
                </div>
              </button>
            </div>
          </section>

          {/* 3. Salvamento Manual e Backup JSON */}
          <section className="space-y-3 pt-4 border-t border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Save className="w-4 h-4 text-emerald-400" />
              <span>Slots de Partida e Backup (IndexedDB)</span>
            </h3>

            {onManualSave && currentSave && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {SAVE_SLOT_IDS.map((slotId) => {
                  const summary = saveSlots[slotId];
                  return (
                    <button
                      key={slotId}
                      onClick={() => handleManualSlotSave(slotId)}
                      className="p-3 rounded-lg bg-slate-950 border border-slate-800 hover:border-emerald-600 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-white">
                        <span>{SLOT_LABELS[slotId]}</span>
                        <span className="text-[10px] text-emerald-400">Salvar aqui</span>
                      </div>
                      {summary ? (
                        <div className="text-[11px] text-slate-400 mt-1 truncate">
                          {summary.businessName} · Dia {summary.day} · {formatBRL(summary.money)}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 mt-1">Slot vazio</div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleExport}
                disabled={!currentSave}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                <span>Exportar Backup (.JSON)</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  fileInputRef.current?.click();
                }}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-sky-400" />
                <span>Importar Backup (.JSON)</span>
              </button>

              <PWAInstallButton />

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            {feedback && (
              <div
                className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                    : 'bg-red-950/60 border-red-700/60 text-red-300'
                }`}
              >
                {feedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-800 flex items-center justify-between bg-slate-950/60">
          <span className="text-[11px] text-slate-500 truncate max-w-md">
            GPU detectada: {capabilities.rendererInfo}
          </span>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
