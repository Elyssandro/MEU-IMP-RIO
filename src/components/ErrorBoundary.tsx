/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, Layers, RotateCcw, Monitor } from 'lucide-react';

interface ErrorBoundaryProps {
  scope: 'app' | 'viewport';
  onSwitchTo2D?: () => void;
  onRetry?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado de execução.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.scope}]`, error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onRetry?.();
  };

  private handleFallback2D = () => {
    this.props.onSwitchTo2D?.();
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.scope === 'viewport') {
      return (
        <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-200 p-6">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-xl p-6 text-center shadow-xl">
            <div className="w-11 h-11 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto mb-3">
              <Monitor className="w-5 h-5 text-amber-400" />
            </div>
            <h2 className="text-base font-bold text-white mb-1.5">
              Renderização gráfica temporariamente indisponível
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Seu progresso está salvo e todos os painéis de gestão da empresa continuam operando normalmente no topo da tela.
            </p>
            <p className="text-[11px] font-mono text-slate-500 bg-slate-950 border border-slate-800 rounded-md px-3 py-2 mb-4 break-words">
              {this.state.errorMessage}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {this.props.onSwitchTo2D && (
                <button
                  onClick={this.handleFallback2D}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span>Ativar Modo 2D</span>
                </button>
              )}
              <button
                onClick={this.handleReset}
                className="px-4 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Tentar Novamente</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="w-screen h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Ocorreu um erro inesperado</h1>
              <p className="text-xs text-slate-400">
                Seus dados salvos no navegador permanecem protegidos.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono text-slate-400 bg-slate-950 border border-slate-800 rounded-lg p-3 mb-5 break-words">
            {this.state.errorMessage}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {this.props.onSwitchTo2D && (
              <button
                onClick={this.handleFallback2D}
                className="px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>Abrir em Modo 2D Seguro</span>
              </button>
            )}
            <button
              onClick={this.handleReset}
              className="px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recuperar Interface</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
