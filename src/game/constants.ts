/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  PropertyStageId,
  PropertyStageInfo,
  RestorationAction,
  TemporaryJob,
  EnterpriseDefinition,
  LoanPlan,
  GameObjective,
  BusinessLevelInfo,
  BusinessUpgrade,
  CustomerOrder,
  EnterpriseId,
  DailyEvent,
  EntrepreneurSkill,
  StaffCandidate,
  PricingStrategy,
  ShopCustomization,
} from '../types/game';
import { computeStorefrontAttraction, PRICING_STRATEGIES } from './expansion';

export const INITIAL_MONEY = 500;
export const INITIAL_REPUTATION = 50;

export const PROPERTY_STAGES: Record<PropertyStageId, PropertyStageInfo> = {
  1: {
    id: 1,
    name: 'Abandonado',
    tagline: 'Em ruínas e tomado por entulho',
    description:
      'O imóvel está inabitável. Há restos de alvenaria quebrada, fiação solta, lixo e paredes tomadas por infiltração e mofo.',
    badgeColor: 'text-amber-500 bg-amber-950/40 border-amber-800/60',
  },
  2: {
    id: 2,
    name: 'Limpeza',
    tagline: 'Desobstruído e higienizado',
    description:
      'Todo o entulho e poeira foram removidos. O espaço está livre para o início das obras de alvenaria e infraestrutura.',
    badgeColor: 'text-blue-400 bg-blue-950/40 border-blue-800/60',
  },
  3: {
    id: 3,
    name: 'Estrutura Recuperada',
    tagline: 'Paredes seladas e elétrica refeita',
    description:
      'As rachaduras foram tratadas, a rede elétrica foi reestruturada com segurança e o teto não apresenta mais goteiras.',
    badgeColor: 'text-indigo-400 bg-indigo-950/40 border-indigo-800/60',
  },
  4: {
    id: 4,
    name: 'Preparação',
    tagline: 'Acabamentos e portas instaladas',
    description:
      'Piso cerâmico nivelado, paredes com massa corrida e pintura uniforme, e novas esquadrias envidraçadas instaladas.',
    badgeColor: 'text-emerald-400 bg-emerald-950/40 border-emerald-800/60',
  },
  5: {
    id: 5,
    name: 'Operacional',
    tagline: 'Pronto para abrir as portas',
    description:
      'Fachada revitalizada, letreiro elegante iluminado e instalações prontas para receber o primeiro negócio e gerar lucro!',
    badgeColor: 'text-emerald-300 bg-emerald-900/60 border-emerald-500',
  },
};

export const RESTORATION_ACTIONS: RestorationAction[] = [
  {
    id: 'retirar_entulho',
    name: 'Retirar Entulho e Sucata',
    category: 'Descarte',
    description:
      'Contratar caçamba e carregar toneladas de tijolos quebrados, madeiras podres e dejetos acumulados ao longo dos anos.',
    cost: 120,
    prerequisites: [],
    targetStage: 2,
    visualEffectDescription: 'Remove as pilhas de lixo, caixas podres e tijolos do interior do imóvel.',
    progressContribution: 12,
  },
  {
    id: 'fazer_limpeza',
    name: 'Limpeza Pesada & Higienização',
    category: 'Higienização',
    description:
      'Varrer a poeira grossa, desinfetar chão e teto, retirar teias de aranha e eliminar focos de umidade.',
    cost: 80,
    prerequisites: ['retirar_entulho'],
    targetStage: 2,
    visualEffectDescription: 'Elimina as teias de aranha e manchas densas de sujeira no chão de cimento.',
    progressContribution: 13,
  },
  {
    id: 'reparar_paredes',
    name: 'Reparar Alvenaria & Rachaduras',
    category: 'Estrutura',
    description:
      'Rebocar buracos nas paredes, aplicar impermeabilizante contra infiltrações e selar trincas estruturais.',
    cost: 250,
    prerequisites: ['fazer_limpeza'],
    targetStage: 3,
    visualEffectDescription: 'Paredes recuperadas sem tijolos à mostra e sem rachaduras escuras.',
    progressContribution: 15,
  },
  {
    id: 'consertar_eletricidade',
    name: 'Refazer Instalação Elétrica',
    category: 'Instalações',
    description:
      'Trocar fiações descascadas, instalar conduítes antichamas e montar um novo quadro de distribuição de energia com disjuntores.',
    cost: 320,
    prerequisites: ['reparar_paredes'],
    targetStage: 3,
    visualEffectDescription: 'Fios pendurados somem; caixa de luz e tubulações organizadas passam a conduzir energia.',
    progressContribution: 15,
  },
  {
    id: 'restaurar_piso',
    name: 'Assentar Piso Cerâmico',
    category: 'Acabamento',
    description:
      'Nivelar o contrapiso de cimento com argamassa autonivelante e assentar cerâmica durável de alto tráfego com rejunte cinza claro.',
    cost: 380,
    prerequisites: ['reparar_paredes'],
    targetStage: 4,
    visualEffectDescription: 'O chão de cimento áspero dá lugar a um piso cerâmico limpo e brilhante com reflexos sutis.',
    progressContribution: 15,
  },
  {
    id: 'trocar_portas_janelas',
    name: 'Instalar Portas & Vitrine de Vidro',
    category: 'Acabamento',
    description:
      'Substituir tapumes de madeira e janelas estilhaçadas por esquadrias de alumínio com vidro temperado de alta segurança.',
    cost: 340,
    prerequisites: ['consertar_eletricidade'],
    targetStage: 4,
    visualEffectDescription: 'A entrada ganha porta de vidro moderna transparente e esquadrias de alumínio novas.',
    progressContribution: 10,
  },
  {
    id: 'pintar_imovel',
    name: 'Pintura Interna e Externa',
    category: 'Acabamento',
    description:
      'Lixar superfícies, passar selador e aplicar duas demãos de tinta lavável de alto padrão nas paredes internas e externas.',
    cost: 260,
    prerequisites: ['restaurar_piso', 'trocar_portas_janelas'],
    targetStage: 4,
    visualEffectDescription: 'Paredes ganham cor viva, limpa e acabamento moderno.',
    progressContribution: 10,
  },
  {
    id: 'restaurar_fachada',
    name: 'Fachada & Letreiro Comercial',
    category: 'Identidade',
    description:
      'Instalar iluminação externa em LED, marquise renovada e letreiro personalizado com o nome do seu futuro empreendimento.',
    cost: 420,
    prerequisites: ['pintar_imovel'],
    targetStage: 5,
    visualEffectDescription: 'Fachada impecável com letreiro iluminado da sua empresa e calçada frontal pavimentada.',
    progressContribution: 10,
  },
];

export const TEMPORARY_JOBS: TemporaryJob[] = [
  {
    id: 'panfletagem',
    title: 'Panfletagem no Semáforo',
    employer: 'Restaurante Central',
    category: 'Marketing de Rua',
    description:
      'Passar o dia sob o sol distribuindo cupons promocionais para motoristas e pedestres na avenida comercial.',
    basePay: 70,
    tipChance: 0.35,
    maxTip: 25,
    narrativeOutcome: 'Você distribuiu mais de 600 panfletos e conversou com diversos comerciantes da região.',
  },
  {
    id: 'ajudante_ceasa',
    title: 'Ajudante de Carga no Ceasa',
    employer: 'Distribuidora Horta Boa',
    category: 'Trabalho Braçal',
    description:
      'Descarregar caminhões de hortifrúti, empilhar caixotes pesados e organizar o galpão de distribuição.',
    basePay: 120,
    tipChance: 0.25,
    maxTip: 35,
    narrativeOutcome: 'Trabalho pesado e puxado, mas o feirante elogiou sua pontualidade e pagou a diária com bônus.',
  },
  {
    id: 'servente_obra',
    title: 'Servente em Obra Vizinha',
    employer: 'Construtora Silva',
    category: 'Construção Civil',
    description:
      'Misturar concreto, transportar carrinhos de tijolos e auxiliar o mestre de obras na reforma de um sobrado.',
    basePay: 140,
    tipChance: 0.3,
    maxTip: 40,
    narrativeOutcome: 'O mestre de obras gostou da sua dedicação e ainda te deu dicas valiosas sobre restauração!',
  },
  {
    id: 'faxina_loja',
    title: 'Faxina Pesada Comercial',
    employer: 'Boutique Elegância',
    category: 'Serviços Gerais',
    description:
      'Fazer faxina detalhada pós-reforma em uma loja de roupas antes da grande inauguração de fim de semana.',
    basePay: 95,
    tipChance: 0.4,
    maxTip: 30,
    narrativeOutcome: 'A dona da boutique ficou impressionada com o brilho dos vidros e pagou uma boa gorjeta.',
  },
  {
    id: 'entregador_bike',
    title: 'Entregador Noturno de Bicicleta',
    employer: 'Pizzaria Bella Napoli',
    category: 'Logística',
    description:
      'Fazer entregas rápidas pelas ruas do bairro pedalando contra o relógio para entregar os pedidos quentes.',
    basePay: 135,
    tipChance: 0.5,
    maxTip: 45,
    narrativeOutcome: 'Muitas entregas subindo e descendo ladeiras. Os clientes gostaram da agilidade.',
  },
];

export const ENTERPRISES: Record<string, EnterpriseDefinition> = {
  grafica: {
    id: 'grafica',
    name: 'Gráfica & Personalizados',
    category: 'Comunicação Visual & Impressão',
    description:
      'Produção sob encomenda de cartões de visita, banners, panfletos, adesivos recortados, canecas personalizadas e brindes empresariais.',
    iconName: 'Printer',
    difficulty: 'Fácil',
    difficultyStars: 2,
    estimatedInvestment: 2400,
    revenuePotential: 'Alto',
    targetAudience: 'Comércios de bairro, autônomos, estudantes e agências locais.',
    keyEquipments: ['Plotter de Impressão Ecosolvente', 'Prensa Térmica Plana', 'Guilhotina Hidráulica', 'Computador de Editoração'],
    neededMaterials: ['Bobinas de Lona & Vinil', 'Resmas de Papel Couché 300g', 'Tintas Ecosolventes', 'Películas de Laminação'],
    coreProcessSteps: [
      '1. Recebimento e aprovação do layout digital',
      '2. RIP e envio para impressoras de alta definição',
      '3. Tempo de secagem e cura das tintas',
      '4. Corte, vinco e laminação protetora',
      '5. Embalagem e entrega no balcão',
    ],
    specializedRenovation: {
      id: 'especial_grafica',
      name: 'Instalação Elétrica Trifásica & Bancada de Acabamento',
      cost: 450,
      description: 'Reforçar a rede elétrica para suportar picos de plotters e prensas térmicas, instalando bancada emborrachada de 3 metros para corte e montagem.',
      visualEffectDescription: 'Bancada industrial de corte instalada e tomadas industriais de alta voltagem nas paredes.',
      prerequisiteActionId: 'consertar_eletricidade',
    },
    operationalMechanic: {
      operationName: 'Produzir Lote de Pedidos Gráficos',
      operationActionLabel: 'Imprimir e Acabar Pedidos',
      description: 'Consumir insumos de papel e tintas para produzir pedidos encomendados por empresas locais.',
      costPerCycle: 120,
      baseRevenueMin: 280,
      baseRevenueMax: 440,
      materialsUsedText: 'Resmas de couché, lona vinílica e tintas digitais',
      metricLabel: 'Tiragens entregues',
      narrativeSuccess: 'Você rodou 300 metros de impressões e 500 cartões. Os clientes elogiaram a fidelidade de cor!',
    },
  },

  assistencia: {
    id: 'assistencia',
    name: 'Assistência Técnica Especializada',
    category: 'Reparos e Eletrônica',
    description:
      'Diagnóstico de placas, troca de telas quebradas, baterias e reparo em smartphones, tablets e computadores portáteis.',
    iconName: 'Smartphone',
    difficulty: 'Médio',
    difficultyStars: 3,
    estimatedInvestment: 3200,
    revenuePotential: 'Alto',
    targetAudience: 'Pessoas físicas e profissionais que não podem ficar sem seus aparelhos por muito tempo.',
    keyEquipments: ['Estação de Solda e Retrabalho ESD', 'Microscópio Estereoscópico', 'Separadora de LCD a Vácuo', 'Fonte de Bancada Digital'],
    neededMaterials: ['Telas AMOLED/IPS de reposição', 'Baterias originais seladas', 'Fitas termocondutivas', 'Estanho e fluxo de solda'],
    coreProcessSteps: [
      '1. Abertura de ordem de serviço e teste de entrada',
      '2. Desmontagem minuciosa com pulseira antiestática',
      '3. Diagnóstico e micro-soldagem de componentes',
      '4. Testes de estresse de bateria e toque',
      '5. Fechamento com lacre de garantia de 90 dias',
    ],
    specializedRenovation: {
      id: 'especial_assistencia',
      name: 'Bancada Antiestática ESD & Armário de Segurança',
      cost: 420,
      description: 'Piso condutivo de bancada, manta ESD aterrada e armário trancado para guarda de aparelhos de clientes com protocolo blindado.',
      visualEffectDescription: 'Manta antiestática azul instalada nas bancadas com armário reforçado e lâmpadas lupas.',
      prerequisiteActionId: 'consertar_eletricidade',
    },
    operationalMechanic: {
      operationName: 'Executar Reparos de Aparelhos',
      operationActionLabel: 'Diagnosticar e Reparar',
      description: 'Realizar manutenção eletrônica, consumindo peças de reposição e gerando receita de mão de obra qualificada.',
      costPerCycle: 110,
      baseRevenueMin: 290,
      baseRevenueMax: 460,
      materialsUsedText: 'Telas, conectores de carga e chips CI',
      metricLabel: 'Aparelhos recuperados',
      narrativeSuccess: 'Diagnóstico preciso e troca rápida de tela. O cliente saiu muito satisfeito e recomendou para a família!',
    },
  },

  roupas: {
    id: 'roupas',
    name: 'Loja de Vestuário & Moda Urbana',
    category: 'Varejo e Confecção',
    description:
      'Curadoria de roupas femininas e masculinas, camisetas temáticas, jeans e acessórios de alta rotatividade.',
    iconName: 'ShoppingBag',
    difficulty: 'Fácil',
    difficultyStars: 2,
    estimatedInvestment: 3600,
    revenuePotential: 'Muito Alto',
    targetAudience: 'Jovens, trabalhadores e público urbano buscando tendências com preço justo.',
    keyEquipments: ['Araras Tubulares de Aço', 'Provadores com Cortina e Espelho', 'Manequins de Fibra', 'Vaporizador Portátil de Roupas'],
    neededMaterials: ['Estoque de Camisetas & Calças', 'Cabides de Madeira', 'Sacolas Personalizadas', 'Etiquetas de Segurança'],
    coreProcessSteps: [
      '1. Seleção e negociação com confeccionistas no atacado',
      '2. Passadoria a vapor e etiquetagem do estoque',
      '3. Organização de araras por paleta de cores e tamanhos',
      '4. Montagem de vitrines com looks da semana',
      '5. Atendimento consultivo e finalização de venda',
    ],
    specializedRenovation: {
      id: 'especial_roupas',
      name: 'Cabines de Provador com Espelho & Iluminação Focal',
      cost: 480,
      description: 'Construir dois provadores confortáveis com espelhos de corpo inteiro e spots de luz direcionados para realçar o caimento das peças.',
      visualEffectDescription: 'Cabines com cortinas de veludo e trilho de iluminação quente direcionado para as araras.',
      prerequisiteActionId: 'pintar_imovel',
    },
    operationalMechanic: {
      operationName: 'Lançar Araras & Atender Clientes',
      operationActionLabel: 'Vender Peças de Coleção',
      description: 'Repor o estoque de peças vendidas e realizar atendimento no salão de vendas com excelente margem comercial.',
      costPerCycle: 150,
      baseRevenueMin: 340,
      baseRevenueMax: 520,
      materialsUsedText: 'Peças de vestuário e sacolas de compra',
      metricLabel: 'Looks vendidos',
      narrativeSuccess: 'As novas peças na vitrine chamaram muita atenção! Vários clientes levaram mais de uma peça.',
    },
  },

  eletronicos: {
    id: 'eletronicos',
    name: 'Loja de Eletrônicos & Acessórios',
    category: 'Varejo de Tecnologia',
    description:
      'Venda de fones bluetooth, caixas de som, periféricos gamer, cabos reforçados, carregadores turbo e smartbands.',
    iconName: 'Headphones',
    difficulty: 'Médio',
    difficultyStars: 3,
    estimatedInvestment: 4200,
    revenuePotential: 'Muito Alto',
    targetAudience: 'Entusiastas de games, motoristas de app e usuários em busca de gadgets úteis.',
    keyEquipments: ['Vitrines de Vidro Iluminadas', 'Painéis Canaletados', 'Alarme Antifurto', 'Sistema de Teste de Cabos'],
    neededMaterials: ['Lotes de Acessórios Homologados', 'Embalagens Blister', 'Pilhas e Baterias', 'Displays Promocionais'],
    coreProcessSteps: [
      '1. Cotação de lotes com importadores autorizados',
      '2. Exposição em vitrines com painel iluminado',
      '3. Demonstração de áudio e testes de produtos para o cliente',
      '4. Venda cruzada (fone + capinha + carregador)',
      '5. Controle rígido de garantia de fábrica',
    ],
    specializedRenovation: {
      id: 'especial_eletronicos',
      name: 'Vitrines Blindadas & Sistema de Segurança Anti-Furto',
      cost: 510,
      description: 'Vitrines de alta transparência com travas de segurança e iluminação embutida de LED branco frio para destacar os circuitos e gadgets.',
      visualEffectDescription: 'Vitrines envidraçadas e painéis canaletados modernos instalados nas paredes.',
      prerequisiteActionId: 'trocar_portas_janelas',
    },
    operationalMechanic: {
      operationName: 'Realizar Vendas de Gadgets & Periféricos',
      operationActionLabel: 'Vender Acessórios Tech',
      description: 'Comercializar lotes de eletrônicos e gadgets com alta procura no comércio de passagem.',
      costPerCycle: 160,
      baseRevenueMin: 350,
      baseRevenueMax: 550,
      materialsUsedText: 'Acessórios tech e garantias de balcão',
      metricLabel: 'Gadgets vendidos',
      narrativeSuccess: 'Dia excelente! Fones bluetooth e cabos turbo esgotaram na primeira hora da tarde.',
    },
  },

  padaria: {
    id: 'padaria',
    name: 'Padaria & Confeitaria Artesanal',
    category: 'Alimentação & Gastronomia',
    description:
      'Pães franceses quentinhos a toda hora, pães de fermentação lenta, bolos caseiros, salgados assados e café expresso.',
    iconName: 'Cake',
    difficulty: 'Difícil',
    difficultyStars: 4,
    estimatedInvestment: 5800,
    revenuePotential: 'Massivo',
    targetAudience: 'Famílias locais, trabalhadores pela manhã e público de lanche da tarde.',
    keyEquipments: ['Forno Turbo Industrial a Gás', 'Masseira Espiral 25kg', 'Câmara de Fermentação', 'Vitrine Quente e Fria'],
    neededMaterials: ['Farinhas especiais tipo 1', 'Fermentos biológicos & Levain', 'Manteiga, açúcar e ovos frescos', 'Grãos de café expresso'],
    coreProcessSteps: [
      '1. Pesagem milimétrica de ingredientes e hidratação da massa',
      '2. Cilindragem e fermentação cronometrada',
      '3. Fornada matinal e vespertina com vaporização',
      '4. Montagem de vitrine com doces e salgados frescos',
      '5. Atendimento dinâmico de balcão e cafeteria',
    ],
    specializedRenovation: {
      id: 'especial_padaria',
      name: 'Sistema de Exaustão, Coifa & Área Sanitária de Inox',
      cost: 560,
      description: 'Instalar tubulação de exaustão externa com coifa em inox e paredes azulejadas aprovadas pelas normas de vigilância sanitária.',
      visualEffectDescription: 'Coifa metálica industrial e bancadas reluzentes de aço inoxidável na área de preparo.',
      prerequisiteActionId: 'reparar_paredes',
    },
    operationalMechanic: {
      operationName: 'Assar Fornadas & Servir Cafeteria',
      operationActionLabel: 'Produzir e Vender Pães e Doces',
      description: 'Transformar ingredientes em pães frescos e doces que atraem clientes pelo aroma irresistível.',
      costPerCycle: 140,
      baseRevenueMin: 360,
      baseRevenueMax: 580,
      materialsUsedText: 'Farinhas nobres, ovos, manteiga e café',
      metricLabel: 'Fornadas vendidas',
      narrativeSuccess: 'O aroma de pão recém-saído do forno formou fila na calçada! O café expresso bateu recorde de saída.',
    },
  },

  oficina: {
    id: 'oficina',
    name: 'Oficina Mecânica Rápida & Troca de Óleo',
    category: 'Automotivo & Manutenção',
    description:
      'Revisão preventiva, troca de óleo e filtros, suspensão, freios, diagnóstico computadorizado e baterias.',
    iconName: 'Wrench',
    difficulty: 'Difícil',
    difficultyStars: 4,
    estimatedInvestment: 6200,
    revenuePotential: 'Massivo',
    targetAudience: 'Motoristas particulares, frotistas e motoristas de aplicativo com alta quilometragem.',
    keyEquipments: ['Elevador Eletro-Hidráulico 4T', 'Scanner Automotivo OBD2', 'Carrinho de Ferramentas Completo', 'Pingadeira de Óleo Pneumática'],
    neededMaterials: ['Óleos sintéticos e semissintéticos', 'Filtros de óleo, ar e combustível', 'Pastilhas de freio', 'Fluidos e aditivos'],
    coreProcessSteps: [
      '1. Checklist de inspeção visual e varredura via scanner',
      '2. Elevação do veículo para drenagem e desmontagem',
      '3. Substituição de componentes desgastados com torque correto',
      '4. Sangria de fluidos e teste de pressão',
      '5. Liberação do veículo com ficha de revisão assinada',
    ],
    specializedRenovation: {
      id: 'especial_oficina',
      name: 'Piso Reforçado Epóxi de Alta Carga & Fossa Técnica',
      cost: 580,
      description: 'Piso com concreto usinado resinado para suportar veículos pesados, calhas separadoras de água e óleo e ponto de ar comprimido.',
      visualEffectDescription: 'Piso cinza automotivo resinado com demarcação amarela de segurança para veículos.',
      prerequisiteActionId: 'restaurar_piso',
    },
    operationalMechanic: {
      operationName: 'Atender Veículos & Fazer Revisões',
      operationActionLabel: 'Revisar Carros e Trocar Óleo',
      description: 'Executar serviços mecânicos com alta demanda e excelente margem agregada de mão de obra e fluidos.',
      costPerCycle: 170,
      baseRevenueMin: 390,
      baseRevenueMax: 610,
      materialsUsedText: 'Óleos lubrificantes, pastilhas e filtros',
      metricLabel: 'Veículos revisados',
      narrativeSuccess: 'Duas revisões completas e quatro trocas de óleo realizadas sem contratempos. Clientes elogiaram a transparência!',
    },
  },

  estudio: {
    id: 'estudio',
    name: 'Estúdio Fotográfico & Criativo',
    category: 'Produção Audiovisual & Eventos',
    description:
      'Ensaios fotográficos de família, fotos corporativas para LinkedIn, fotografia de produtos para e-commerce e estúdio de podcast.',
    iconName: 'Camera',
    difficulty: 'Médio',
    difficultyStars: 3,
    estimatedInvestment: 3900,
    revenuePotential: 'Alto',
    targetAudience: 'Profissionais autônomos, modelos, casais, famílias e pequenos comércios vendendo online.',
    keyEquipments: ['Câmeras Mirrorless Full-Frame', 'Flashes Tocha e Softboxes', 'Fundo Infinito Móvel', 'Workstation de Edição'],
    neededMaterials: ['Géis coloridos de iluminação', 'Props e cenários modulares', 'Mídias e impressões fotográficas fine art'],
    coreProcessSteps: [
      '1. Briefing conceitual e alinhamento do estilo visual',
      '2. Montagem e medição de luz no estúdio',
      '3. Direção de poses e sessão de fotos',
      '4. Curadoria, color grading e retoque no Photoshop',
      '5. Entrega em galeria online privativa com alta resolução',
    ],
    specializedRenovation: {
      id: 'especial_estudio',
      name: 'Isolamento Acústico & Pintura Anti-Reflexo Fosca',
      cost: 440,
      description: 'Tratamento acústico de paredes com painéis de espuma fonoabsorvente e pintura cinza 18% para controle absoluto de luz.',
      visualEffectDescription: 'Paredes escuras de estúdio com painéis acústicos e trilho aéreo para iluminação cenográfica.',
      prerequisiteActionId: 'pintar_imovel',
    },
    operationalMechanic: {
      operationName: 'Realizar Sessões Fotográficas',
      operationActionLabel: 'Fotografar e Tratar Ensaios',
      description: 'Produzir ensaios fotográficos no estúdio e entregar materiais digitais com alta margem de lucro intelectual.',
      costPerCycle: 90,
      baseRevenueMin: 270,
      baseRevenueMax: 430,
      materialsUsedText: 'Iluminação, props e armazenamento em nuvem',
      metricLabel: 'Ensaios entregues',
      narrativeSuccess: 'Ensaio corporativo impecável! A cliente já atualizou a foto de perfil e marcou a empresa nas redes sociais.',
    },
  },

  brinquedos: {
    id: 'brinquedos',
    name: 'Loja de Brinquedos & Jogos Educativos',
    category: 'Varejo Infantil & Lazer',
    description:
      'Jogos de tabuleiro modernos, blocos de montar, bonecas, miniaturas colecionáveis e brinquedos sensoriais educativos.',
    iconName: 'Gift',
    difficulty: 'Fácil',
    difficultyStars: 2,
    estimatedInvestment: 3800,
    revenuePotential: 'Alto',
    targetAudience: 'Pais, avós, tios e crianças em datas comemorativas e fins de semana.',
    keyEquipments: ['Prateleiras Modulares Coloridas', 'Mesa de Experimentação Lúdica', 'Expositores Centrais', 'Embalador de Presentes'],
    neededMaterials: ['Estoque de Jogos Homologados Inmetro', 'Papéis de presente e fitas decorativas', 'Displays interativos'],
    coreProcessSteps: [
      '1. Aquisição de linhas de brinquedos com certificação de segurança',
      '2. Criação de mesas interativas onde crianças podem testar os brinquedos',
      '3. Ambientação colorida e acolhedora na loja',
      '4. Atendimento amigável com foco em datas comemorativas',
      '5. Embalagem caprichada para presente sem custo extra',
    ],
    specializedRenovation: {
      id: 'especial_brinquedos',
      name: 'Espaço Lúdico Interativo & Decoração Colorida',
      cost: 410,
      description: 'Cantinho de experimentação de brinquedos com piso macio emborrachado e estantes rebaixadas para fácil alcance das crianças.',
      visualEffectDescription: 'Estantes coloridas com tapete emborrachado lúdico e vitrine decorada.',
      prerequisiteActionId: 'pintar_imovel',
    },
    operationalMechanic: {
      operationName: 'Vender Brinquedos & Jogos',
      operationActionLabel: 'Atender Famílias e Embalar Presentes',
      description: 'Vender brinquedos com alto apelo emocional e excelente saída em presentes de aniversário.',
      costPerCycle: 130,
      baseRevenueMin: 310,
      baseRevenueMax: 480,
      materialsUsedText: 'Brinquedos, laços e embalagens de presente',
      metricLabel: 'Brinquedos vendidos',
      narrativeSuccess: 'Uma festa de aniversário na rua vizinha fez vários pais comprarem presentes na loja hoje!',
    },
  },

  marcenaria: {
    id: 'marcenaria',
    name: 'Marcenaria Fina & Móveis Planejados',
    category: 'Fabricação Sob Medida',
    description:
      'Móveis planejados para cozinhas e escritórios, mesas em madeira nobre, nichos decorativos e restauro de móveis antigos.',
    iconName: 'Hammer',
    difficulty: 'Desafiador',
    difficultyStars: 5,
    estimatedInvestment: 5200,
    revenuePotential: 'Muito Alto',
    targetAudience: 'Proprietários de apartamentos novos, arquitetos e escritórios corporativos.',
    keyEquipments: ['Serra Esquadrejadeira de Precisão', 'Coladeira de Borda Automática', 'Tupia de Bancada', 'Coletor de Cavacos e Serragem'],
    neededMaterials: ['Chapas de MDF e compensado naval', 'Fitas de borda PVC', 'Ferragens, corrediças e amortecedores', 'Vernizes e óleos naturais'],
    coreProcessSteps: [
      '1. Medição no imóvel do cliente e elaboração de projeto 3D',
      '2. Plano de corte e etiquetagem das peças de MDF',
      '3. Usinagem de furações para ferragens e aplicação de bordas',
      '4. Pré-montagem e checagem de esquadro na oficina',
      '5. Instalação e regulagem fina de portas e gavetas',
    ],
    specializedRenovation: {
      id: 'especial_marcenaria',
      name: 'Sistema de Sucção de Serragem & Rede Pneumática',
      cost: 540,
      description: 'Tubulação aérea com coletor de pó e serragem para proteger os motores das máquinas e manter o ar limpo na área de marcenaria.',
      visualEffectDescription: 'Tubos aéreos de sucção de ar e bancada robusta de madeira maciça com morsa instalada.',
      prerequisiteActionId: 'consertar_eletricidade',
    },
    operationalMechanic: {
      operationName: 'Produzir Módulos e Móveis Sob Medida',
      operationActionLabel: 'Cortar e Montar Móveis',
      description: 'Executar projetos de marcenaria sob encomenda com altíssimo valor agregado por metro quadrado.',
      costPerCycle: 155,
      baseRevenueMin: 380,
      baseRevenueMax: 590,
      materialsUsedText: 'Chapas de MDF, ferragens de gaveta e lixas',
      metricLabel: 'Módulos entregues',
      narrativeSuccess: 'Armário planejado concluído com alinhamento perfeito. O arquiteto elogiou o acabamento das bordas!',
    },
  },

  publicidade: {
    id: 'publicidade',
    name: 'Agência de Publicidade & Marketing Local',
    category: 'Estratégia & Serviços Criativos',
    description:
      'Gestão de redes sociais para empresas, identidade visual de marcas, campanhas de tráfego pago e produção de conteúdo.',
    iconName: 'Megaphone',
    difficulty: 'Médio',
    difficultyStars: 3,
    estimatedInvestment: 3500,
    revenuePotential: 'Alto',
    targetAudience: 'Empresários e profissionais liberais que buscam aumentar suas vendas na internet.',
    keyEquipments: ['Estações de Trabalho Apple/PC de Alto Desempenho', 'Monitores Calibrados 4K', 'Mesa de Reuniões com TV', 'Servidor de Arquivos'],
    neededMaterials: ['Assinaturas de Softwares Criativos', 'Crédito de Anúncios', 'Bancos de Imagens e Fontes Comerciais'],
    coreProcessSteps: [
      '1. Reunião de briefing e diagnóstico de mercado do cliente',
      '2. Criação de conceito visual e roteiro de campanha',
      '3. Design de artes, copys persuasivas e edição de vídeos',
      '4. Configuração e monitoramento de anúncios patrocinados',
      '5. Relatório mensal de retorno sobre investimento (ROI)',
    ],
    specializedRenovation: {
      id: 'especial_publicidade',
      name: 'Sala de Briefing & Cabeamento de Fibra Óptica',
      cost: 430,
      description: 'Construir sala de apresentações acústica com TV para reuniões de clientes e cabeamento estruturado de rede de alta velocidade.',
      visualEffectDescription: 'Mesa de conferência moderna com monitor de parede e iluminação de design elegante.',
      prerequisiteActionId: 'pintar_imovel',
    },
    operationalMechanic: {
      operationName: 'Desenvolver Campanhas & Gerenciar Mídias',
      operationActionLabel: 'Criar Campanhas de Marketing',
      description: 'Prestar consultoria criativa e campanhas digitais para clientes que pagam mensalidade fixa ou por projeto.',
      costPerCycle: 85,
      baseRevenueMin: 270,
      baseRevenueMax: 450,
      materialsUsedText: 'Horas de software criativo e dados de mercado',
      metricLabel: 'Campanhas veiculadas',
      narrativeSuccess: 'Campanha de tráfego gerou centenas de leads para o cliente! Ele renovou o contrato de assessoria por mais 3 meses.',
    },
  },
};

export const LOAN_PLANS: LoanPlan[] = [
  {
    id: 'emprestimo_comunitario',
    title: 'Crédito Solidário de Bairro',
    lender: 'Banco Popular Comunitário',
    amount: 400,
    totalInstallments: 5,
    dailyInstallment: 90,
    totalRepayment: 450,
    requirementsText: 'Sem exigência de histórico. Juros sociais moderados para socorro inicial.',
    minReputation: 0,
  },
  {
    id: 'emprestimo_mei',
    title: 'Linha de Microcrédito MEI',
    lender: 'Cooperativa de Crédito Central',
    amount: 1000,
    totalInstallments: 8,
    dailyInstallment: 145,
    totalRepayment: 1160,
    requirementsText: 'Exige reputação mínima de 40 e alvenaria tratada.',
    minReputation: 40,
  },
  {
    id: 'emprestimo_comercial',
    title: 'Crédito Comercial de Expansão',
    lender: 'Banco de Desenvolvimento Regional',
    amount: 2500,
    totalInstallments: 10,
    dailyInstallment: 300,
    totalRepayment: 3000,
    requirementsText: 'Para grandes investimentos. Exige reputação de 55.',
    minReputation: 55,
  },
];

export const GAME_OBJECTIVES: GameObjective[] = [
  {
    id: 'obj_primeiro_passo',
    title: 'Primeiro Passo',
    description: 'Realize sua primeira ação de restauração no imóvel.',
    rewardMoney: 60,
    rewardReputation: 5,
    category: 'Início',
  },
  {
    id: 'obj_trabalho_duro',
    title: 'Trabalho Duro',
    description: 'Complete 3 dias de trabalhos temporários para capitalizar.',
    rewardMoney: 90,
    rewardReputation: 5,
    category: 'Início',
  },
  {
    id: 'obj_primeiro_milhar',
    title: 'Primeiro Milhar',
    description: 'Alcance pelo menos R$ 1.000 em caixa.',
    rewardMoney: 100,
    rewardReputation: 10,
    category: 'Financeiro',
  },
  {
    id: 'obj_energia_segura',
    title: 'Instalação Elétrica Segura',
    description: 'Refaça a rede elétrica e disjuntores do imóvel.',
    rewardMoney: 120,
    rewardReputation: 8,
    category: 'Infraestrutura',
  },
  {
    id: 'obj_especializacao',
    title: 'Adequação Especializada',
    description: 'Conclua a reforma estrutural exclusiva exigida pelo seu segmento empresarial.',
    rewardMoney: 150,
    rewardReputation: 10,
    category: 'Negócio',
  },
  {
    id: 'obj_pronto_operar',
    title: 'Inauguração Oficial',
    description: 'Atinja o Estágio 5 (Operacional) com o letreiro e fachada instalados.',
    rewardMoney: 300,
    rewardReputation: 15,
    category: 'Infraestrutura',
  },
  {
    id: 'obj_primeira_venda',
    title: 'Primeiro Ciclo de Negócio',
    description: 'Execute a primeira operação comercial própria da sua empresa.',
    rewardMoney: 200,
    rewardReputation: 15,
    category: 'Negócio',
  },
  {
    id: 'obj_alta_reputacao',
    title: 'Nome Respeitado na Cidade',
    description: 'Conquiste 75 pontos de reputação empresarial.',
    rewardMoney: 250,
    rewardReputation: 20,
    category: 'Financeiro',
  },
];

export const BUSINESS_LEVELS: Record<number, BusinessLevelInfo> = {
  1: {
    level: 1,
    title: 'Negócio Iniciante',
    description: 'Portas recém-abertas. Operação solo, até 3 atendimentos por dia e clientes de bairro.',
    requiredUpgradesCount: 0,
    requiredOrdersCount: 0,
    requiredReputation: 40,
    upgradeCost: 0,
    maxDailyOrders: 3,
  },
  2: {
    level: 2,
    title: 'Negócio em Crescimento',
    description: 'Clientela fidelizada, equipamentos calibrados e até 4 atendimentos diários.',
    requiredUpgradesCount: 2,
    requiredOrdersCount: 6,
    requiredReputation: 55,
    upgradeCost: 650,
    maxDailyOrders: 4,
  },
  3: {
    level: 3,
    title: 'Empresa Consolidada',
    description: 'Marca reconhecida no distrito comercial. Até 5 atendimentos/dia e contratos recorrentes.',
    requiredUpgradesCount: 5,
    requiredOrdersCount: 16,
    requiredReputation: 70,
    upgradeCost: 1400,
    maxDailyOrders: 5,
  },
  4: {
    level: 4,
    title: 'Empresa Avançada',
    description: 'Referência regional. Alta tecnologia, atendimento corporativo e até 6 atendimentos/dia.',
    requiredUpgradesCount: 8,
    requiredOrdersCount: 30,
    requiredReputation: 82,
    upgradeCost: 2800,
    maxDailyOrders: 6,
  },
  5: {
    level: 5,
    title: 'Grande Empreendimento',
    description: 'Líder de mercado absoluto. Até 7 atendimentos/dia base (8 com estrutura completa).',
    requiredUpgradesCount: 12,
    requiredOrdersCount: 50,
    requiredReputation: 92,
    upgradeCost: 5000,
    maxDailyOrders: 7,
  },
};

export const BUSINESS_UPGRADES: BusinessUpgrade[] = [
  // Categoria: Equipamentos
  {
    id: 'upg_equip_calibrador',
    name: 'Kit de Ferramentas & Calibração de Precisão',
    category: 'Equipamentos',
    description: 'Equipamentos de medição laser e calibração fina que reduzem erros e retrabalho.',
    cost: 380,
    minBusinessLevel: 1,
    prerequisites: [],
    benefits: '+15% de precisão nos minigames e -20% de desperdício de insumos.',
    qualityBonus: 15,
    dailyCost: 0,
    customerDemandBonus: 5,
  },
  {
    id: 'upg_equip_maquinario_pro',
    name: 'Maquinário de Alta Produtividade',
    category: 'Equipamentos',
    description: 'Substituição de máquinas manuais por versões semi-industriais de alta velocidade.',
    cost: 850,
    minBusinessLevel: 2,
    prerequisites: ['upg_equip_calibrador'],
    benefits: '+25% no rendimento dos pedidos e maior tolerância a pequenas falhas.',
    qualityBonus: 20,
    dailyCost: 15,
    customerDemandBonus: 15,
  },

  // Categoria: Estrutura
  {
    id: 'upg_est_climatizacao',
    name: 'Sistema de Climatização & Ar-Condicionado',
    category: 'Estrutura',
    description: 'Ambiente climatizado e confortável para clientes e preservação dos materiais.',
    cost: 480,
    minBusinessLevel: 1,
    prerequisites: [],
    benefits: '+8 de Reputação e maior paciência dos clientes nos prazos.',
    qualityBonus: 10,
    dailyCost: 12,
    customerDemandBonus: 10,
  },
  {
    id: 'upg_est_showroom',
    name: 'Showroom de Amostras & Vitrine Premium',
    category: 'Estrutura',
    description: 'Área dedicada para demonstração dos melhores produtos e serviços acabados.',
    cost: 720,
    minBusinessLevel: 2,
    prerequisites: ['upg_est_climatizacao'],
    benefits: 'Atrai clientes de alto padrão com orçamentos 30% maiores.',
    qualityBonus: 10,
    dailyCost: 8,
    customerDemandBonus: 30,
  },

  // Categoria: Produção
  {
    id: 'upg_prod_estoque_atacado',
    name: 'Contrato com Fornecedor Atacadista Direto',
    category: 'Produção',
    description: 'Compra direta da fábrica com descontos em lotes fechados de matérias-primas.',
    cost: 550,
    minBusinessLevel: 2,
    prerequisites: [],
    benefits: 'Reduz o custo unitário de insumos em 25% para todos os pedidos.',
    qualityBonus: 5,
    dailyCost: 0,
    customerDemandBonus: 10,
  },
  {
    id: 'upg_prod_linha_otimizada',
    name: 'Bancada Modular de Produção Contínua',
    category: 'Produção',
    description: 'Layout enxuto (Kaizen) que organiza ferramentas e insumos ao alcance das mãos.',
    cost: 640,
    minBusinessLevel: 2,
    prerequisites: ['upg_prod_estoque_atacado'],
    benefits: 'Aumenta a margem líquida dos serviços em +15%.',
    qualityBonus: 12,
    dailyCost: 5,
    customerDemandBonus: 10,
  },

  // Categoria: Atendimento
  {
    id: 'upg_atend_balcao_lounge',
    name: 'Balcão de Recepção com Café Gourmet',
    category: 'Atendimento',
    description: 'Recepção aconchegante com poltronas confortáveis e café cortesia.',
    cost: 320,
    minBusinessLevel: 1,
    prerequisites: [],
    benefits: '+20% de probabilidade de gorjetas generosas e clientes recorrentes.',
    qualityBonus: 8,
    dailyCost: 6,
    customerDemandBonus: 10,
  },
  {
    id: 'upg_atend_totem_digital',
    name: 'Terminal de Autoatendimento & Pagamento Instantâneo',
    category: 'Atendimento',
    description: 'Agiliza fechamento de pedidos e reduz filas no horário de pico.',
    cost: 680,
    minBusinessLevel: 3,
    prerequisites: ['upg_atend_balcao_lounge'],
    benefits: '+1 atendimento por dia, +15% de gorjetas e reduz filas no horário de pico.',
    qualityBonus: 10,
    dailyCost: 10,
    customerDemandBonus: 20,
  },

  // Categoria: Marketing
  {
    id: 'upg_mkt_panfletagem_vip',
    name: 'Campanha de Marketing Local & Banners',
    category: 'Marketing',
    description: 'Divulgação pesada no comércio da vizinhança e anúncios impressos.',
    cost: 290,
    minBusinessLevel: 1,
    prerequisites: [],
    benefits: '+25% no fluxo diário de clientes interessados.',
    qualityBonus: 0,
    dailyCost: 5,
    customerDemandBonus: 25,
  },
  {
    id: 'upg_mkt_trafego_pago',
    name: 'Marketing Digital Geolocalizado & Redes',
    category: 'Marketing',
    description: 'Anúncios patrocinados que atraem empresas e clientes de toda a região metropolitana.',
    cost: 620,
    minBusinessLevel: 2,
    prerequisites: ['upg_mkt_panfletagem_vip'],
    benefits: 'Desbloqueia pedidos da categoria Corporativo com orçamentos de até R$ 900.',
    qualityBonus: 0,
    dailyCost: 18,
    customerDemandBonus: 40,
  },

  // Categoria: Funcionários
  {
    id: 'upg_func_ajudante',
    name: 'Contratar Assistente Operacional',
    category: 'Funcionários',
    description: 'Profissional dedicado para separar insumos, preparar área e agilizar acabamento.',
    cost: 450,
    minBusinessLevel: 2,
    prerequisites: [],
    benefits: 'Salário de R$ 35/dia. +1 atendimento por dia e bônus de qualidade em cada serviço.',
    qualityBonus: 15,
    dailyCost: 35,
    customerDemandBonus: 15,
  },
  {
    id: 'upg_func_especialista',
    name: 'Contratar Mestre Técnico / Especialista Sênior',
    category: 'Funcionários',
    description: 'Especialista com vasta experiência para garantir perfeição nos serviços difíceis.',
    cost: 950,
    minBusinessLevel: 3,
    prerequisites: ['upg_func_ajudante'],
    benefits: 'Salário de R$ 60/dia. Garante sucesso em pedidos complexos e bônus de qualidade.',
    qualityBonus: 25,
    dailyCost: 60,
    customerDemandBonus: 30,
  },

  // Categoria: Tecnologia
  {
    id: 'upg_tec_pdv_cloud',
    name: 'Software ERP de Gestão em Nuvem & Controle',
    category: 'Tecnologia',
    description: 'Emissão fiscal automática, controle rigoroso de estoque e fluxo de caixa.',
    cost: 420,
    minBusinessLevel: 2,
    prerequisites: [],
    benefits: 'Elimina desperdícios invisíveis e gera +10% de lucro líquido contínuo.',
    qualityBonus: 10,
    dailyCost: 8,
    customerDemandBonus: 15,
  },

  // Categoria: Expansão
  {
    id: 'upg_exp_deposito_anexo',
    name: 'Depósito Anexo de Insumos & Matérias-Primas',
    category: 'Expansão',
    description: 'Ampliação do espaço traseiro do imóvel para estocar grandes volumes com segurança.',
    cost: 1100,
    minBusinessLevel: 3,
    prerequisites: [],
    benefits: '+1 atendimento por dia (até 8 no total) e maior fluxo de encomendas.',
    qualityBonus: 10,
    dailyCost: 20,
    customerDemandBonus: 35,
  },
];

export const CUSTOMER_ORDER_TEMPLATES: Record<string, Omit<CustomerOrder, 'id'>[]> = {
  grafica: [
    {
      customerName: 'Dra. Vanessa Mendes',
      customerType: 'Corporativo',
      title: '1.000 Cartões de Visita em Papel Couché 300g',
      description: 'Cliente odontológica exigente. Exige corte impecável e alinhamento milimétrico das marcas de sangria.',
      budget: 340,
      suppliesCost: 75,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 60,
      repGainOnSuccess: 6,
      repLossOnFailure: 4,
      enterpriseId: 'grafica',
    },
    {
      customerName: 'Marcos Pizzaria Bella',
      customerType: 'Comerciante',
      title: 'Banner Promocional 2x1m em Lona com Ilhós',
      description: 'Banner de fachada para festival de pizzas. Requer cores vívidas e laminação uniforme.',
      budget: 280,
      suppliesCost: 60,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 40,
      repGainOnSuccess: 4,
      repLossOnFailure: 3,
      enterpriseId: 'grafica',
    },
    {
      customerName: 'Lucas Oliveira',
      customerType: 'Estudante',
      title: 'Adesivos Recortados para Feira Universitária',
      description: 'Tiragem rápida de adesivos circulares em vinil para eventos acadêmicos.',
      budget: 180,
      suppliesCost: 35,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 25,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'grafica',
    },
    {
      customerName: 'Construtora Metropolitana',
      customerType: 'Corporativo',
      title: 'Catálogos Institucionais de Alto Padrão',
      description: 'Tiragem de 200 catálogos com verniz localizado e encadernação wire-o.',
      budget: 580,
      suppliesCost: 140,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 100,
      repGainOnSuccess: 8,
      repLossOnFailure: 6,
      enterpriseId: 'grafica',
    },
  ],

  assistencia: [
    {
      customerName: 'Roberto Albuquerque',
      customerType: 'Empresário',
      title: 'Troca de Tela OLED & Bateria de Smartphone',
      description: 'Celular caiu no asfalto. Requer desmontagem cuidadosa, substituição do display e teste de touch.',
      budget: 360,
      suppliesCost: 85,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 60,
      repGainOnSuccess: 6,
      repLossOnFailure: 5,
      enterpriseId: 'assistencia',
    },
    {
      customerName: 'Carla Nogueira',
      customerType: 'Estudante',
      title: 'Reparo de Conector de Carga USB-C & Limpeza',
      description: 'Notebook não carrega e esquenta. Requer ressolda minuciosa de trilhas e pasta térmica.',
      budget: 260,
      suppliesCost: 45,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 35,
      repGainOnSuccess: 4,
      repLossOnFailure: 3,
      enterpriseId: 'assistencia',
    },
    {
      customerName: 'Clínica Bem Viver',
      customerType: 'Corporativo',
      title: 'Recuperação de Placa-Mãe de Tablet de Recepção',
      description: 'Curto na linha primária após queda de raio. Exige diagnóstico com multímetro e troca de capacitor.',
      budget: 490,
      suppliesCost: 95,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 80,
      repGainOnSuccess: 8,
      repLossOnFailure: 6,
      enterpriseId: 'assistencia',
    },
    {
      customerName: 'Dona Lúcia Ferreira',
      customerType: 'Família',
      title: 'Troca de Bateria & Película em Smartphone',
      description: 'Aparelho descarregando rápido. Serviço ágil e econômico com bateria homologada.',
      budget: 195,
      suppliesCost: 40,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 25,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'assistencia',
    },
  ],

  padaria: [
    {
      customerName: 'Mariana Guimarães',
      customerType: 'Família',
      title: 'Bolo Artístico Confeitado para Aniversário de 50 Anos',
      description: 'Bolo de 3 andares com recheio de frutas vermelhas e ponto preciso de forno e confeite.',
      budget: 380,
      suppliesCost: 75,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 70,
      repGainOnSuccess: 6,
      repLossOnFailure: 5,
      enterpriseId: 'padaria',
    },
    {
      customerName: 'Café do Ponto',
      customerType: 'Comerciante',
      title: 'Lote Matinal de 120 Croissants & Pães de Fermentação Lenta',
      description: 'Pães artesanais para fornecimento matinal. Crostas douradas e alveolagem perfeita.',
      budget: 320,
      suppliesCost: 65,
      tolerance: 'Padrão',
      minScoreForSuccess: 65,
      tipMax: 45,
      repGainOnSuccess: 5,
      repLossOnFailure: 3,
      enterpriseId: 'padaria',
    },
    {
      customerName: 'República Universitária',
      customerType: 'Estudante',
      title: 'Combo de 60 Salgados Assados & Café da Tarde',
      description: 'Encomenda descontraída para reunião de estudos. Valoriza sabor e entrega quentinha.',
      budget: 210,
      suppliesCost: 45,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 30,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'padaria',
    },
    {
      customerName: 'Escritório Atlas Invest',
      customerType: 'Corporativo',
      title: 'Coffee Break Executivo para 80 Convidados',
      description: 'Mesa completa com mini tortas, pães artesanais e confeitaria fina para conferência.',
      budget: 590,
      suppliesCost: 135,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 105,
      repGainOnSuccess: 8,
      repLossOnFailure: 6,
      enterpriseId: 'padaria',
    },
  ],

  roupas: [
    {
      customerName: 'Juliana Paes e Amigas',
      customerType: 'Família',
      title: 'Consultoria de Estilo & Venda de 3 Looks Completos',
      description: 'Seleção harmoniosa de peças, ajuste de numeração e combinação de cores para evento social.',
      budget: 420,
      suppliesCost: 110,
      tolerance: 'Padrão',
      minScoreForSuccess: 65,
      tipMax: 50,
      repGainOnSuccess: 5,
      repLossOnFailure: 4,
      enterpriseId: 'roupas',
    },
    {
      customerName: 'Boutique Executiva',
      customerType: 'Corporativo',
      title: 'Conjunto de Alfaiataria & Acessórios Sob Medida',
      description: 'Peças refinadas com caimento milimétrico e entrega no mesmo dia.',
      budget: 510,
      suppliesCost: 130,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 80,
      repGainOnSuccess: 7,
      repLossOnFailure: 5,
      enterpriseId: 'roupas',
    },
    {
      customerName: 'Gabriel Skate Club',
      customerType: 'Estudante',
      title: 'Kit Streetwear Casual & Acessórios Urbanos',
      description: 'Look despojado para final de semana com jaqueta, bermuda e boné combinando.',
      budget: 240,
      suppliesCost: 65,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 30,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'roupas',
    },
    {
      customerName: 'Hotel Mirante Central',
      customerType: 'Corporativo',
      title: 'Uniformes Sociais de Recepção (12 Conjuntos)',
      description: 'Blazers e calças de alfaiataria impecavelmente vaporizados para a equipe do hotel.',
      budget: 640,
      suppliesCost: 170,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 110,
      repGainOnSuccess: 8,
      repLossOnFailure: 6,
      enterpriseId: 'roupas',
    },
  ],

  oficina: [
    {
      customerName: 'Fernando Correia',
      customerType: 'Comerciante',
      title: 'Revisão Preventiva de Freios & Troca de Fluido Sintético',
      description: 'Sedan familiar com ruído na roda dianteira. Requer sangria, troca de pastilhas e aperto com torquímetro.',
      budget: 460,
      suppliesCost: 120,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 60,
      repGainOnSuccess: 6,
      repLossOnFailure: 5,
      enterpriseId: 'oficina',
    },
    {
      customerName: 'Uber Frota Express',
      customerType: 'Corporativo',
      title: 'Troca de Óleo 5W30, Filtros e Scanner de Injeção',
      description: 'Carro de aplicativo com luz de anomalia acesa. Exige diagnóstico rápido e substituição de filtros.',
      budget: 310,
      suppliesCost: 75,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 35,
      repGainOnSuccess: 4,
      repLossOnFailure: 3,
      enterpriseId: 'oficina',
    },
    {
      customerName: 'Seu Antônio Vieira',
      customerType: 'Família',
      title: 'Alinhamento de Rodas & Revisão Básica de Viagem',
      description: 'Checagem de freios e torqueamento das rodas antes da viagem de fim de semana.',
      budget: 230,
      suppliesCost: 50,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 30,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'oficina',
    },
    {
      customerName: 'Transportadora Rápido Sul',
      customerType: 'Corporativo',
      title: 'Manutenção Completa de Frota (3 Utilitários)',
      description: 'Torqueamento de cabeçote, fluido hidráulico e checklist rigoroso para frota comercial.',
      budget: 680,
      suppliesCost: 185,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 115,
      repGainOnSuccess: 9,
      repLossOnFailure: 6,
      enterpriseId: 'oficina',
    },
  ],

  estudio: [
    {
      customerName: 'Dr. Henrique Salles',
      customerType: 'Corporativo',
      title: 'Ensaio Fotográfico Corporativo & Retoque Fine Art',
      description: 'Retratos executivos para site de advocacia. Enquadramento áureo, foco cirúrgico e luz difusa.',
      budget: 440,
      suppliesCost: 60,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 70,
      repGainOnSuccess: 7,
      repLossOnFailure: 4,
      enterpriseId: 'estudio',
    },
    {
      customerName: 'Agência Models',
      customerType: 'Empresário',
      title: 'Fotos de Produto (Still) para Catálogo E-commerce',
      description: 'Fotografia de 15 produtos com fundo infinito e controle absoluto de reflexos.',
      budget: 350,
      suppliesCost: 40,
      tolerance: 'Padrão',
      minScoreForSuccess: 65,
      tipMax: 40,
      repGainOnSuccess: 5,
      repLossOnFailure: 3,
      enterpriseId: 'estudio',
    },
    {
      customerName: 'Família Costa',
      customerType: 'Família',
      title: 'Mini Ensaio de Família & Retratos Impressos',
      description: 'Sessão descontraída em estúdio com foco natural e iluminação aconchegante.',
      budget: 220,
      suppliesCost: 30,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 35,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'estudio',
    },
    {
      customerName: 'Joalheria Lumière',
      customerType: 'Corporativo',
      title: 'Editorial Macro de Alta Joalheria & Campanha',
      description: 'Fotografia de precisão extrema com controle de flashes e nitidez absoluta.',
      budget: 610,
      suppliesCost: 85,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 105,
      repGainOnSuccess: 8,
      repLossOnFailure: 6,
      enterpriseId: 'estudio',
    },
  ],

  eletronicos: [
    {
      customerName: 'Tech House Informática',
      customerType: 'Comerciante',
      title: 'Kit Periféricos Gamer & Fones de Alta Fidelidade',
      description: 'Venda de lotes montados com homologação e testes de áudio em tempo real.',
      budget: 390,
      suppliesCost: 110,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 45,
      repGainOnSuccess: 5,
      repLossOnFailure: 3,
      enterpriseId: 'eletronicos',
    },
    {
      customerName: 'Thiago Streamer',
      customerType: 'Empresário',
      title: 'Montagem de Workstation RGB & Refrigeração Líquida',
      description: 'Aplicação perfeita de pasta térmica e cable management limpo para transmissões 4K.',
      budget: 520,
      suppliesCost: 145,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 85,
      repGainOnSuccess: 7,
      repLossOnFailure: 5,
      enterpriseId: 'eletronicos',
    },
    {
      customerName: 'Beatriz Alves',
      customerType: 'Estudante',
      title: 'Upgrade de SSD & Kit Carregador Turbo USB-C',
      description: 'Melhoria rápida no setup de estudos com instalação limpa e teste de estabilidade.',
      budget: 225,
      suppliesCost: 60,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 30,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'eletronicos',
    },
    {
      customerName: 'Arena E-Sports Metro',
      customerType: 'Corporativo',
      title: 'Lote de 6 PCs Competitivos Calibrados',
      description: 'Montagem corporativa de alto desempenho com benchmark rigoroso e cabeamento impecável.',
      budget: 690,
      suppliesCost: 190,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 120,
      repGainOnSuccess: 9,
      repLossOnFailure: 6,
      enterpriseId: 'eletronicos',
    },
  ],

  brinquedos: [
    {
      customerName: 'Escola Pequeno Príncipe',
      customerType: 'Corporativo',
      title: 'Conjunto de Brinquedos Sensoriais e Jogos Educativos',
      description: 'Seleção pedagógica segura para salas de aula infantis.',
      budget: 360,
      suppliesCost: 95,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 40,
      repGainOnSuccess: 5,
      repLossOnFailure: 3,
      enterpriseId: 'brinquedos',
    },
    {
      customerName: 'Cláudia Nascimento',
      customerType: 'Família',
      title: 'Kit Presente de Aniversário com Embalagem Especial',
      description: 'Jogos de tabuleiro modernos e montagem de brinquedo mecânico embalados com laço de luxo.',
      budget: 245,
      suppliesCost: 60,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 35,
      repGainOnSuccess: 4,
      repLossOnFailure: 2,
      enterpriseId: 'brinquedos',
    },
    {
      customerName: 'Clube Geek da Avenida',
      customerType: 'Comerciante',
      title: 'Edição Colecionável de Boardgames & Miniaturas',
      description: 'Jogos importados com inspeção de peças mecânicas e embalagem sem nenhum amassado.',
      budget: 450,
      suppliesCost: 115,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 75,
      repGainOnSuccess: 6,
      repLossOnFailure: 4,
      enterpriseId: 'brinquedos',
    },
    {
      customerName: 'Buffet Alegria Kids',
      customerType: 'Corporativo',
      title: 'Lote de 40 Kits Lúdicos para Festa Corporativa',
      description: 'Brinquedos educativos testados e embalados em série com acabamento padronizado.',
      budget: 590,
      suppliesCost: 155,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 100,
      repGainOnSuccess: 8,
      repLossOnFailure: 5,
      enterpriseId: 'brinquedos',
    },
  ],

  marcenaria: [
    {
      customerName: 'Arquiteta Beatriz Fontes',
      customerType: 'Corporativo',
      title: 'Mesa de Reuniões em Madeira Nobre com Canaleta Elétrica',
      description: 'Corte em esquadro perfeito, acabamento em verniz fosco e encaixes precisos.',
      budget: 520,
      suppliesCost: 145,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 80,
      repGainOnSuccess: 7,
      repLossOnFailure: 5,
      enterpriseId: 'marcenaria',
    },
    {
      customerName: 'Casal Mendonça',
      customerType: 'Família',
      title: 'Painel Ripado & Rack Sob Medida para Sala',
      description: 'Projeto residencial em MDF amadeirado com cortes limpos e encaixe sem folgas.',
      budget: 390,
      suppliesCost: 105,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 50,
      repGainOnSuccess: 5,
      repLossOnFailure: 3,
      enterpriseId: 'marcenaria',
    },
    {
      customerName: 'Livraria Café & Letras',
      customerType: 'Comerciante',
      title: 'Conjunto de Nichos & Estante Modular',
      description: 'Módulos práticos em compensado naval para expor lançamentos na vitrine.',
      budget: 270,
      suppliesCost: 70,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 35,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'marcenaria',
    },
    {
      customerName: 'Construtora Horizonte',
      customerType: 'Corporativo',
      title: 'Cozinha Planejada de Apartamento Decorado',
      description: 'Acabamento premium com encaixes macho-fêmea perfeitos e cortes milimétricos.',
      budget: 710,
      suppliesCost: 195,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 125,
      repGainOnSuccess: 9,
      repLossOnFailure: 6,
      enterpriseId: 'marcenaria',
    },
  ],

  publicidade: [
    {
      customerName: 'Rede Farma Mais',
      customerType: 'Corporativo',
      title: 'Campanha de Tráfego Pago & 10 Peças Criativas',
      description: 'Copywriting persuasivo e peças visuais para captação de clientes locais.',
      budget: 450,
      suppliesCost: 50,
      tolerance: 'Exigente',
      minScoreForSuccess: 75,
      tipMax: 70,
      repGainOnSuccess: 7,
      repLossOnFailure: 4,
      enterpriseId: 'publicidade',
    },
    {
      customerName: 'Hamburgueria Brasa Viva',
      customerType: 'Comerciante',
      title: 'Lançamento de Cardápio & Anúncios no Instagram',
      description: 'Criação de gancho chamativo e criativos de alto contraste para atrair pedidos no delivery.',
      budget: 330,
      suppliesCost: 40,
      tolerance: 'Padrão',
      minScoreForSuccess: 60,
      tipMax: 45,
      repGainOnSuccess: 5,
      repLossOnFailure: 3,
      enterpriseId: 'publicidade',
    },
    {
      customerName: 'Personal Trainer Diego',
      customerType: 'Estudante',
      title: 'Pacote de Posts & Bio Estratégica para Redes',
      description: 'Identidade rápida e direta para divulgar consultoria esportiva no bairro.',
      budget: 215,
      suppliesCost: 25,
      tolerance: 'Tolerante',
      minScoreForSuccess: 45,
      tipMax: 30,
      repGainOnSuccess: 3,
      repLossOnFailure: 2,
      enterpriseId: 'publicidade',
    },
    {
      customerName: 'Grupo Solar Imóveis',
      customerType: 'Corporativo',
      title: 'Funil Completo de Lançamento Imobiliário',
      description: 'Copy de alta conversão e grid impecável para captar leads qualificados na região.',
      budget: 640,
      suppliesCost: 80,
      tolerance: 'Exigente',
      minScoreForSuccess: 80,
      tipMax: 115,
      repGainOnSuccess: 9,
      repLossOnFailure: 6,
      enterpriseId: 'publicidade',
    },
  ],
};

export const DAILY_EVENTS: DailyEvent[] = [
  {
    id: 'evt_feira_bairro',
    title: 'Feira Comercial na Avenida',
    description: 'A rua está lotada de visitantes e comerciantes fechando novos contratos!',
    tone: 'positive',
    effectSummary: '+25% no valor dos pedidos de clientes hoje',
    orderBudgetMultiplier: 1.25,
    minStage: 5,
  },
  {
    id: 'evt_promocao_atacadao',
    title: 'Queima de Estoque no Atacadão',
    description: 'Fornecedores locais baixaram os preços de matérias-primas por 24 horas.',
    tone: 'positive',
    effectSummary: '-25% no custo de insumos dos pedidos hoje',
    suppliesCostMultiplier: 0.75,
    minStage: 5,
  },
  {
    id: 'evt_mutirao_construcao',
    title: 'Feirão de Materiais de Construção',
    description: 'O depósito da esquina lançou descontos especiais para reformas comerciais.',
    tone: 'positive',
    effectSummary: '-15% no custo de todas as reformas hoje',
    renovationCostMultiplier: 0.85,
    maxStage: 4,
  },
  {
    id: 'evt_feriado_bicos',
    title: 'Movimento Extra no Centro',
    description: 'Comércios vizinhos precisam de reforço urgente e estão pagando diárias maiores.',
    tone: 'positive',
    effectSummary: '+25% de pagamento nos trabalhos temporários hoje',
    jobPayMultiplier: 1.25,
  },
  {
    id: 'evt_guia_local',
    title: 'Visita do Guia Comercial Local',
    description: 'Um influenciador do bairro está avaliando negócios da rua hoje.',
    tone: 'positive',
    effectSummary: '+50% de ganho de reputação em serviços bem-sucedidos',
    reputationGainMultiplier: 1.5,
    minStage: 5,
  },
  {
    id: 'evt_chuva_forte',
    title: 'Frente Fria & Chuva Intensa',
    description: 'O movimento na rua caiu, mas entregadores e serviços internos são muito valorizados.',
    tone: 'warning',
    effectSummary: '-12% no valor dos pedidos · +20% em trabalhos temporários',
    orderBudgetMultiplier: 0.88,
    jobPayMultiplier: 1.2,
  },
  {
    id: 'evt_bandeira_vermelha',
    title: 'Tarifa de Energia em Bandeira Vermelha',
    description: 'O pico de consumo na cidade elevou temporariamente a taxa diária de eletricidade.',
    tone: 'warning',
    effectSummary: '+R$ 12,00 no custo de energia ao fechar o dia',
    extraUtilityCost: 12,
    minStage: 3,
  },
  {
    id: 'evt_parceria_vizinhos',
    title: 'Indicação dos Comerciantes Vizinhos',
    description: 'Lojistas da quadra indicaram o seu espaço para novos clientes exigentes.',
    tone: 'positive',
    effectSummary: '+15% no valor dos pedidos e +25% ganho de reputação',
    orderBudgetMultiplier: 1.15,
    reputationGainMultiplier: 1.25,
    minStage: 4,
  },
];

const EXTRA_CUSTOMER_NAMES = [
  'Fernanda Costa',
  'Thiago Ribeiro',
  'Patrícia Gomes',
  'Bruno Martins',
  'Aline Ferreira',
  'Diego Souza',
  'Juliana Lima',
  'Marcelo Rocha',
];

// Escala unitária balanceada para múltiplos atendimentos por dia (3 a 8 clientes/dia)
const BALANCED_ORDER_UNIT_SCALE = 0.62;

export function generateDailyOrders(
  enterpriseId: EnterpriseId,
  level: number,
  reputation: number,
  purchasedUpgrades: string[] = [],
  activeEvent?: DailyEvent | null,
  unlockedSkills: string[] = [],
  hiredStaff: string[] = [],
  pricingStrategy: PricingStrategy = 'equilibrado',
  marketDominanceBonus = 0,
  shopCustomization?: ShopCustomization
): CustomerOrder[] {
  const templates = CUSTOMER_ORDER_TEMPLATES[enterpriseId] || CUSTOMER_ORDER_TEMPLATES['grafica'];
  const pricing = PRICING_STRATEGIES[pricingStrategy] ?? PRICING_STRATEGIES.equilibrado;
  const storefront = computeStorefrontAttraction(shopCustomization);
  const hasCorporateTraffic =
    purchasedUpgrades.includes('upg_mkt_trafego_pago') || storefront.unlocksCorporateEarly;
  const hasWholesale = purchasedUpgrades.includes('upg_prod_estoque_atacado');
  const hasHelper = purchasedUpgrades.includes('upg_func_ajudante');
  const hasAnnex = purchasedUpgrades.includes('upg_exp_deposito_anexo');
  const hasTotem = purchasedUpgrades.includes('upg_atend_totem_digital');
  const hasHighTicketSkill = unlockedSkills.includes('skill_vnd_fechamento_alto_ticket');
  const hasVitrineSkill = unlockedSkills.includes('skill_mkt_vitrine_magnetica');
  const hasStrategicBuyingSkill = unlockedSkills.includes('skill_adm_compras_estrategicas');
  const hasLogSupplySkill = unlockedSkills.includes('skill_log_cadeia_agil');
  const hasLogRoutesSkill = unlockedSkills.includes('skill_log_estoque_inteligente');
  const hasLogHubSkill = unlockedSkills.includes('skill_log_hub_distribuicao');
  const hasFranchiseLicenseSkill = unlockedSkills.includes('skill_frq_licenciamento_marca');

  let staffExtraSlots = 0;
  let staffSuppliesDiscount = 0;
  for (const staffId of hiredStaff) {
    const member = STAFF_ROSTER.find((s) => s.id === staffId);
    if (!member) continue;
    staffExtraSlots += member.extraDailyOrders;
    staffSuppliesDiscount += member.suppliesDiscountRatio;
  }

  // Filtrar pool: pedidos corporativos VIP mais comuns com tráfego pago, fachada executiva/luxo ou nível >= 2
  const eligiblePool =
    hasCorporateTraffic || level >= 2
      ? [...templates]
      : templates.filter((t) => t.customerType !== 'Corporativo' || templates.length <= 2);

  const pool = eligiblePool.length > 0 ? eligiblePool : [...templates];

  // Ordenação ponderada pela atração da fachada, letreiro e vitrine 3D (+ leve variedade aleatória)
  const weightedPool = pool
    .map((tmpl) => ({
      tmpl,
      sortScore: (storefront.profileScores[tmpl.customerType] ?? 30) + Math.random() * 22,
    }))
    .sort((a, b) => b.sortScore - a.sortScore)
    .map((item) => item.tmpl);

  const baseMax = BUSINESS_LEVELS[level]?.maxDailyOrders ?? Math.min(7, Math.max(3, level + 2));
  const extraSlots =
    (hasHelper ? 1 : 0) +
    (hasAnnex ? 1 : 0) +
    (hasTotem ? 1 : 0) +
    (hasHighTicketSkill ? 1 : 0) +
    (hasLogRoutesSkill ? 1 : 0) +
    (hasLogHubSkill ? 1 : 0) +
    staffExtraSlots +
    pricing.extraDailyOrders;
  const maxOrderCap = (hasLogHubSkill ? 10 : 8) + pricing.extraDailyOrders;
  const dailyCapacity = Math.min(maxOrderCap, baseMax + extraSlots);
  // Gera fila suficiente para preencher toda a capacidade diária (mínimo 3 pedidos)
  const maxOrders = Math.min(maxOrderCap, Math.max(3, dailyCapacity));

  // Soma real do customerDemandBonus das melhorias compradas + Marketing/Franquias + Mercado + Fachada 3D + Preço
  const totalDemandBonus = purchasedUpgrades.reduce((acc, upgId) => {
    const found = BUSINESS_UPGRADES.find((u) => u.id === upgId);
    return acc + (found?.customerDemandBonus ?? 0);
  }, 0);
  const demandMultiplier =
    (1 +
      totalDemandBonus / 250 +
      (hasVitrineSkill ? 0.12 : 0) +
      (hasFranchiseLicenseSkill ? 0.1 : 0) +
      marketDominanceBonus +
      storefront.demandBonusRatio) *
    pricing.budgetMultiplier;
  const eventBudgetMult = activeEvent?.orderBudgetMultiplier ?? 1;
  const eventSuppliesMult = activeEvent?.suppliesCostMultiplier ?? 1;
  const totalSuppliesDiscount = Math.min(
    0.55,
    (hasWholesale ? 0.25 : 0) +
      (hasStrategicBuyingSkill ? 0.12 : 0) +
      (hasLogSupplySkill ? 0.1 : 0) +
      (hasLogHubSkill ? 0.1 : 0) +
      staffSuppliesDiscount
  );
  const suppliesDiscountMult = 1 - totalSuppliesDiscount;

  const results: CustomerOrder[] = [];
  const nonce = Date.now();

  for (let i = 0; i < maxOrders; i++) {
    const tmpl = weightedPool[i % weightedPool.length];
    const isExtraCycle = i >= pool.length;
    const varietyFactor = isExtraCycle ? 0.94 + ((i * 7) % 13) * 0.01 : 1;
    const levelMultiplier = 1 + (level - 1) * 0.16;
    const repMultiplier = 0.88 + (reputation / 100) * 0.24;
    const finalBudget = Math.max(
      45,
      Math.round(
        tmpl.budget *
          BALANCED_ORDER_UNIT_SCALE *
          varietyFactor *
          levelMultiplier *
          repMultiplier *
          demandMultiplier *
          eventBudgetMult
      )
    );
    const finalSupplies = Math.max(
      10,
      Math.round(
        tmpl.suppliesCost *
          BALANCED_ORDER_UNIT_SCALE *
          varietyFactor *
          levelMultiplier *
          0.9 *
          suppliesDiscountMult *
          eventSuppliesMult
      )
    );

    results.push({
      ...tmpl,
      customerName: isExtraCycle
        ? EXTRA_CUSTOMER_NAMES[(i + level) % EXTRA_CUSTOMER_NAMES.length]
        : tmpl.customerName,
      id: `ord_${nonce}_${i}_${Math.floor(Math.random() * 1000)}`,
      budget: finalBudget,
      suppliesCost: finalSupplies,
      minScoreForSuccess: Math.max(
        45,
        Math.min(88, tmpl.minScoreForSuccess + pricing.minScoreDelta)
      ),
      tipMax: Math.max(
        10,
        Math.round(
          tmpl.tipMax *
            BALANCED_ORDER_UNIT_SCALE *
            levelMultiplier *
            demandMultiplier *
            pricing.tipBonusMultiplier
        )
      ),
      repGainOnSuccess: Math.max(1, Math.round(tmpl.repGainOnSuccess * 0.55) + pricing.repBonusOnSuccess),
      repLossOnFailure: Math.max(1, Math.round(tmpl.repLossOnFailure * 0.65)),
    });
  }

  return results;
}

export const ENTREPRENEUR_SKILLS: EntrepreneurSkill[] = [
  // Ramo: Administração (3 Níveis)
  {
    id: 'skill_adm_controle_caixa',
    category: 'Administração',
    tier: 1,
    name: 'Controle de Caixa Enxuto',
    description: 'Elimina vazamentos financeiros no fechamento diário e disciplina gastos recorrentes.',
    cost: 180,
    prerequisites: [],
    icon: 'Calculator',
    effectText: '-15% nos custos fixos diários (energia elétrica e folha salarial).',
  },
  {
    id: 'skill_adm_compras_estrategicas',
    category: 'Administração',
    tier: 2,
    name: 'Compras Estratégicas',
    description: 'Negocia lotes menores direto com fornecedores para reduzir o custo de cada pedido.',
    cost: 380,
    prerequisites: ['skill_adm_controle_caixa'],
    icon: 'TrendingUp',
    effectText: '-12% no custo de insumos em todos os pedidos e ciclos operacionais.',
  },
  {
    id: 'skill_adm_gestao_enxuta',
    category: 'Administração',
    tier: 3,
    name: 'Gestão Enxuta & Processos',
    description: 'Padroniza fluxos internos para cortar retrabalho e otimizar a operação da equipe.',
    cost: 680,
    prerequisites: ['skill_adm_compras_estrategicas'],
    icon: 'ShieldCheck',
    effectText: '-30% em desperdício por falha e -15% extra nos custos fixos diários.',
  },

  // Ramo: Vendas (3 Níveis)
  {
    id: 'skill_vnd_negociacao',
    category: 'Vendas',
    tier: 1,
    name: 'Negociação Consultiva',
    description: 'Apresenta diferenciais com clareza para valorizar o preço final dos serviços.',
    cost: 220,
    prerequisites: [],
    icon: 'Handshake',
    effectText: '+8% de margem extra em todos os pedidos e ciclos concluídos.',
  },
  {
    id: 'skill_vnd_atendimento_premium',
    category: 'Vendas',
    tier: 2,
    name: 'Atendimento Memorável',
    description: 'Cria uma experiência acolhedora no balcão que converte clientes satisfeitos em gorjetas.',
    cost: 420,
    prerequisites: ['skill_vnd_negociacao'],
    icon: 'DollarSign',
    effectText: '+25% nas gorjetas e +5 pontos de qualidade nos atendimentos.',
  },
  {
    id: 'skill_vnd_fechamento_alto_ticket',
    category: 'Vendas',
    tier: 3,
    name: 'Fechamento de Alto Ticket',
    description: 'Domina combos e vendas adicionais rápidas sem atrasar o ritmo do balcão.',
    cost: 750,
    prerequisites: ['skill_vnd_atendimento_premium'],
    icon: 'Award',
    effectText: '+12% de margem adicional e +1 atendimento por dia (até o teto de 8).',
  },

  // Ramo: Marketing (3 Níveis)
  {
    id: 'skill_mkt_presenca_local',
    category: 'Marketing',
    tier: 1,
    name: 'Presença de Bairro',
    description: 'Ativa indicações orgânicas no comércio local e acelera o reconhecimento da loja.',
    cost: 240,
    prerequisites: [],
    icon: 'Megaphone',
    effectText: '+20% no ganho de reputação em entregas bem-sucedidas.',
  },
  {
    id: 'skill_mkt_vitrine_magnetica',
    category: 'Marketing',
    tier: 2,
    name: 'Vitrine Magnética',
    description: 'Transforma a fachada e o posicionamento da marca em ímã de pedidos maiores.',
    cost: 450,
    prerequisites: ['skill_mkt_presenca_local'],
    icon: 'Globe',
    effectText: '+12% no orçamento dos clientes atraídos para a loja.',
  },
  {
    id: 'skill_mkt_autoridade_marca',
    category: 'Marketing',
    tier: 3,
    name: 'Autoridade de Marca',
    description: 'Consolida a confiança do público, protegendo sua reputação mesmo em dias difíceis.',
    cost: 780,
    prerequisites: ['skill_mkt_vitrine_magnetica'],
    icon: 'Star',
    effectText: '+25% extra no ganho de reputação e -35% de perda em falhas.',
  },

  // Ramo: Logística Avançada (3 Níveis)
  {
    id: 'skill_log_cadeia_agil',
    category: 'Logística Avançada',
    tier: 1,
    name: 'Cadeia de Suprimentos Ágil',
    description: 'Sincroniza reposições frequentes com fornecedores para baratear lotes e cortar avarias.',
    cost: 260,
    prerequisites: [],
    icon: 'Truck',
    effectText: '-10% no custo de insumos e -15% em desperdício por falha.',
  },
  {
    id: 'skill_log_estoque_inteligente',
    category: 'Logística Avançada',
    tier: 2,
    name: 'Estoque Inteligente & Rotas',
    description: 'Organiza o estoque por curva de giro e acelera o despacho de pedidos no balcão 3D.',
    cost: 480,
    prerequisites: ['skill_log_cadeia_agil'],
    icon: 'Boxes',
    effectText: '+1 atendimento/dia e +18% de velocidade no atendimento da equipe 3D.',
  },
  {
    id: 'skill_log_hub_distribuicao',
    category: 'Logística Avançada',
    tier: 3,
    name: 'Centro de Distribuição Integrado',
    description: 'Integra compras em escala e fluxo expresso para multiplicar o volume diário da operação.',
    cost: 820,
    prerequisites: ['skill_log_estoque_inteligente'],
    icon: 'Workflow',
    effectText: '-10% extra em insumos, +15% velocidade da equipe 3D, +6% margem e teto de até 10 atend./dia.',
  },

  // Ramo: Gestão de Franquias (3 Níveis)
  {
    id: 'skill_frq_manual_padroes',
    category: 'Gestão de Franquias',
    tier: 1,
    name: 'Manual de Padronização',
    description: 'Documenta receitas, atendimento e processos replicáveis para transformar a loja em modelo franqueável.',
    cost: 320,
    prerequisites: [],
    icon: 'BookOpenCheck',
    effectText: '+6 pontos de qualidade nos atendimentos e -10% nos custos fixos diários.',
  },
  {
    id: 'skill_frq_licenciamento_marca',
    category: 'Gestão de Franquias',
    tier: 2,
    name: 'Licenciamento & Royalties',
    description: 'Licencia sua marca para unidades parceiras na região, garantindo receita diária de royalties.',
    cost: 620,
    prerequisites: ['skill_frq_manual_padroes'],
    icon: 'Building2',
    effectText: '+R$ 65/dia em royalties no fechamento do dia e +10% no valor dos pedidos.',
  },
  {
    id: 'skill_frq_rede_unidades',
    category: 'Gestão de Franquias',
    tier: 3,
    name: 'Rede de Franquias Consolidada',
    description: 'Expande sua rede franqueada com governança centralizada, multiplicando royalties e prestígio.',
    cost: 1100,
    prerequisites: ['skill_frq_licenciamento_marca'],
    icon: 'Network',
    effectText: '+R$ 135/dia extra em royalties (R$ 200/dia total), +10% de margem e +20% de reputação.',
  },
];

export const STAFF_ROSTER: StaffCandidate[] = [
  {
    id: 'staff_balconista_1',
    name: 'Camila Rocha',
    role: 'balconista',
    roleTitle: 'Balconista Júnior',
    description: 'Recepciona clientes na fila, opera o caixa atrás do balcão e organiza as entregas.',
    workstationLabel: 'Balcão de Operações & Caixa',
    hiringCost: 280,
    dailySalary: 28,
    minBusinessLevel: 1,
    benefits: '+1 atendimento/dia, +4 de qualidade e +10% nas gorjetas.',
    qualityBonus: 4,
    extraDailyOrders: 1,
    tipBonusRatio: 0.1,
    suppliesDiscountRatio: 0,
    wasteReductionRatio: 0,
    shirtAccentHex: 0x0ea5e9,
    skinHex: 0xe6b58a,
    hairHex: 0x2a1b14,
  },
  {
    id: 'staff_auxiliar_1',
    name: 'Lucas Ferreira',
    role: 'auxiliar',
    roleTitle: 'Auxiliar de Operações',
    description: 'Circula entre estoque, bancada e balcão repondo insumos e mantendo o salão pronto.',
    workstationLabel: 'Reposição de Estoque & Bancada',
    hiringCost: 250,
    dailySalary: 24,
    minBusinessLevel: 1,
    benefits: '-10% no custo de insumos e +5 de qualidade nos atendimentos.',
    qualityBonus: 5,
    extraDailyOrders: 0,
    tipBonusRatio: 0,
    suppliesDiscountRatio: 0.1,
    wasteReductionRatio: 0,
    shirtAccentHex: 0x10b981,
    skinHex: 0xc68652,
    hairHex: 0x0f172a,
  },
  {
    id: 'staff_balconista_2',
    name: 'Rafael Mendes',
    role: 'balconista',
    roleTitle: 'Balconista Sênior',
    description: 'Atende clientes VIP com prancheta na mão, agiliza a fila e eleva a satisfação geral.',
    workstationLabel: 'Recepção da Fila & Balcão VIP',
    hiringCost: 520,
    dailySalary: 45,
    minBusinessLevel: 2,
    benefits: '+1 atendimento/dia, +6 de qualidade e +15% nas gorjetas.',
    qualityBonus: 6,
    extraDailyOrders: 1,
    tipBonusRatio: 0.15,
    suppliesDiscountRatio: 0,
    wasteReductionRatio: 0,
    shirtAccentHex: 0x6366f1,
    skinHex: 0xf3cfb6,
    hairHex: 0x451a03,
  },
  {
    id: 'staff_auxiliar_2',
    name: 'Beatriz Santos',
    role: 'auxiliar',
    roleTitle: 'Auxiliar de Produção',
    description: 'Acompanha equipamentos técnicos, confere acabamento e corta desperdícios de material.',
    workstationLabel: 'Equipamentos Técnicos & Conferência',
    hiringCost: 480,
    dailySalary: 40,
    minBusinessLevel: 2,
    benefits: '-18% de desperdício por falha e +7 de qualidade nos serviços.',
    qualityBonus: 7,
    extraDailyOrders: 0,
    tipBonusRatio: 0,
    suppliesDiscountRatio: 0,
    wasteReductionRatio: 0.18,
    shirtAccentHex: 0xf59e0b,
    skinHex: 0x8d5524,
    hairHex: 0x1c1411,
  },
];
