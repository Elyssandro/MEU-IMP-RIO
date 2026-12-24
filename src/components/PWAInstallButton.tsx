/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { sound } from '../services/audio';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { canInstall, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <div
        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-xs font-semibold text-emerald-300 ${className}`}
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>App instalado · Modo offline pronto</span>
      </div>
    );
  }

  if (!canInstall && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    sound.playClick();
    if (canInstall) {
      await promptInstall();
    } else if (isIOS) {
      setShowIOSGuide((prev) => !prev);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-600/50 text-emerald-300 text-xs font-bold transition-colors cursor-pointer ${className}`}
      >
        {isIOS ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
        <span>{compact ? 'Instalar App' : 'Instalar App Offline'}</span>
      </button>

      {showIOSGuide && isIOS && (
        <div className="mt-2 p-3 rounded-lg bg-slate-900 border border-slate-700 text-left text-xs text-slate-300 shadow-xl max-w-xs">
          <div className="flex items-center justify-between gap-2 mb-1">
            <strong className="text-white">Instalar no iOS (Safari)</strong>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Fechar guia"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Toque em <strong className="text-slate-200">Compartilhar</strong> na barra do Safari e
            selecione <strong className="text-emerald-300">Adicionar à Tela de Início</strong> para
            jogar em tela cheia e offline.
          </p>
        </div>
      )}
    </div>
  );
};
