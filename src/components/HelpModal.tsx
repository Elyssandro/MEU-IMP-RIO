/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { sound } from '../services/audio';
import { X, MousePointer, Calendar, Coins, Sparkles, Gamepad2 } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 sm:p-6">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-lg font-bold text-white">Guia Rápido — MEU IMPÉRIO</h2>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <div className="flex items-start gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
            <MousePointer className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block mb-0.5">Personagem em 1ª e 3ª Pessoa + Câmeras 3D</strong>
              Caminhe pelo bairro e entre no seu próprio imóvel usando <kbd className="px-1 bg-slate-800 rounded">WASD</kbd> ou setas, corra com <kbd className="px-1 bg-slate-800 rounded">Shift</kbd>, pule com <kbd className="px-1 bg-slate-800 rounded">Espaço</kbd> e olhe ao redor arrastando a tela. Aproxime-se do Balcão, da Bancada de Melhorias ou da Mesa de Gestão e pressione <kbd className="px-1 bg-slate-800 rounded">E</kbd> para interagir. Use <kbd className="px-1 bg-slate-800 rounded">V</kbd> (ou teclas <kbd className="px-1 bg-slate-800 rounded">1</kbd>–<kbd className="px-1 bg-slate-800 rounded">5</kbd>) para alternar entre 3ª Pessoa, 1ª Pessoa e câmeras panorâmicas, e <kbd className="px-1 bg-slate-800 rounded">C</kbd> para reposicionar.
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
            <Calendar className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block mb-0.5">Ciclo Diário & Eventos da Cidade</strong>
              A cada dia você pode reformar o imóvel, fazer trabalhos temporários ou atender clientes. Fique atento aos <strong>Eventos Diários</strong> (feirões, promoções de insumos, dias de alto movimento) para maximizar seus ganhos!
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
            <Gamepad2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block mb-0.5">Pedidos, Minigames & Capacidade</strong>
              Com o imóvel no Estágio 5 e a reforma especializada concluída, você recebe pedidos reais com 2 técnicas jogáveis por ramo. Nos minigames de precisão, você pode usar a tecla <kbd className="px-1 bg-slate-800 rounded">Espaço</kbd>. Evoluir o nível da empresa e construir o Depósito Anexo libera múltiplos pedidos no mesmo dia!
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block mb-0.5">Contratar Funcionários, Habilidades & Melhorias</strong>
              Abra <strong>Funcionários</strong> (tecla <kbd className="px-1 bg-slate-800 rounded">U</kbd> ou aba no Planejador Diário) para contratar balconistas que atendem a fila automaticamente na loja 3D e auxiliares que aceleram a operação e reduzem custos. Use <strong>Habilidades</strong> (<kbd className="px-1 bg-slate-800 rounded">K</kbd>) para desbloquear bônus passivos de Administração, Vendas, Marketing, Logística Avançada e Gestão de Franquias.
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
            <Coins className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block mb-0.5">Crédito & Relatórios</strong>
              Empréstimos têm débito automático no fechamento do dia, mas podem ser quitados antecipadamente com <strong>10% de desconto</strong>. Acompanhe seu fluxo de caixa no botão <strong>Relatório</strong>.
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          className="w-full mt-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg text-xs cursor-pointer"
        >
          Entendido, Voltar ao Jogo
        </button>
      </div>
    </div>
  );
};
