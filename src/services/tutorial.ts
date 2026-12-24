/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { driver, DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';

interface CandidateTourStep {
  selector: string;
  title: string;
  description: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

const CANDIDATE_STEPS: CandidateTourStep[] = [
  {
    selector: '[data-tour="brand-metrics"]',
    title: 'Painel do Empreendedor',
    description:
      'Acompanhe em tempo real o saldo da empresa, dia do expediente, reputação comercial e o estágio de reconstrução do imóvel.',
    side: 'bottom',
  },
  {
    selector: '[data-tour="planner-btn"]',
    title: 'Planejar o Dia',
    description:
      'Abra o Planejador para reformar o imóvel, trabalhar temporariamente, atender pedidos dos clientes, resgatar metas e contratar empréstimos.',
    side: 'bottom',
  },
  {
    selector: '[data-tour="staff-btn"]',
    title: 'Equipe 3D Ativa',
    description:
      'Contrate balconistas e auxiliares que trabalham ativamente no balcão 3D durante o expediente e aumentam sua capacidade diária.',
    side: 'bottom',
  },
  {
    selector: '[data-tour="skills-btn"]',
    title: 'Árvore de Habilidades (5 Ramos)',
    description:
      'Evolua passivamente Administração, Vendas, Marketing, Logística Avançada e Gestão de Franquias com royalties diários.',
    side: 'bottom',
  },
  {
    selector: '[data-tour="organizer-btn"]',
    title: 'Organizar Loja & Prioridade da Fila',
    description:
      'Arraste e solte para reorganizar os setores do estabelecimento e definir qual cliente será atendido primeiro.',
    side: 'bottom',
  },
  {
    selector: '[data-tour="minimap"]',
    title: 'Minimapa Urbano Interativo',
    description:
      'Visualize a avenida, frota de carros e pedestres com IA autônoma. Clique em qualquer ponto do minimapa para navegar rapidamente.',
    side: 'left',
  },
  {
    selector: '[data-tour="camera-controls"]',
    title: 'Câmeras 1ª/3ª Pessoa e Panorâmica',
    description:
      'Alterne entre caminhar dentro da sua loja em 1ª ou 3ª pessoa (tecla V) ou inspecionar a cidade em visão isométrica.',
    side: 'left',
  },
];

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function startInteractiveTutorial(): void {
  const steps: DriveStep[] = [];

  for (const item of CANDIDATE_STEPS) {
    const el = document.querySelector(item.selector);
    if (isElementVisible(el)) {
      steps.push({
        element: el,
        popover: {
          title: item.title,
          description: item.description,
          side: item.side ?? 'bottom',
          align: 'center',
        },
      });
    }
  }

  if (steps.length === 0) {
    steps.push({
      popover: {
        title: 'Bem-vindo ao Império Comercial!',
        description:
          'Clique em Planejar o Dia para iniciar suas reformas, atender clientes no balcão 3D e construir sua rede de negócios.',
      },
    });
  }

  const tour = driver({
    showProgress: true,
    allowClose: true,
    animate: true,
    overlayOpacity: 0.72,
    nextBtnText: 'Próximo',
    prevBtnText: 'Anterior',
    doneBtnText: 'Começar!',
    progressText: '{{current}} de {{total}}',
    popoverClass: 'imperio-driver-popover',
    steps,
  });

  tour.drive();
}
