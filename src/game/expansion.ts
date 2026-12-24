/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BranchDefinition,
  BranchOperationFocus,
  CampaignChapter,
  CustomerProfileType,
  DailyEvent,
  FranchiseRoyaltyPolicy,
  FranchiseTerritoryDefinition,
  GameSaveData,
  OwnedBranch,
  OwnedFranchise,
  PricingStrategy,
  RivalCompetitor,
  ShopAccentColorId,
  ShopCustomization,
  ShopFacadeStyleId,
  ShopFloorFinishId,
  ShopLightingMoodId,
  ShopShowcaseStyleId,
  ShopSignageStyleId,
  ShopWallColorId,
  SupplyPack,
} from '../types/game';
import { addMoney, multiplyMoney } from './money';

export const DEFAULT_SHOP_CUSTOMIZATION: ShopCustomization = {
  wallColor: 'padrao',
  accentColor: 'segmento',
  lightingMood: 'natural',
  floorFinish: 'padrao',
  facadeStyle: 'classica',
  signageStyle: 'padrao',
  showcaseStyle: 'padrao',
};

export const WALL_COLOR_OPTIONS: Array<{
  id: ShopWallColorId;
  label: string;
  swatch: string;
  tintHex: number | null;
}> = [
  { id: 'padrao', label: 'Original', swatch: '#cbd5e1', tintHex: null },
  { id: 'areia', label: 'Areia Quente', swatch: '#e7dcc8', tintHex: 0xf1e5cf },
  { id: 'ardosia', label: 'Ardósia Moderna', swatch: '#475569', tintHex: 0x64748b },
  { id: 'esmeralda', label: 'Verde Império', swatch: '#10b981', tintHex: 0x6ee7b7 },
  { id: 'terracota', label: 'Terracota', swatch: '#ea580c', tintHex: 0xfdba74 },
  { id: 'azul_noite', label: 'Azul Executivo', swatch: '#1e3a8a', tintHex: 0x60a5fa },
];

export const ACCENT_COLOR_OPTIONS: Array<{
  id: ShopAccentColorId;
  label: string;
  swatch: string;
  hex: number | null;
}> = [
  { id: 'segmento', label: 'Cor do Ramo', swatch: '#14b8a6', hex: null },
  { id: 'esmeralda', label: 'Esmeralda', swatch: '#10b981', hex: 0x10b981 },
  { id: 'dourado', label: 'Dourado Luxo', swatch: '#f59e0b', hex: 0xf59e0b },
  { id: 'azul_ceo', label: 'Azul Corporativo', swatch: '#38bdf8', hex: 0x38bdf8 },
  { id: 'coral', label: 'Coral Vibrante', swatch: '#f43f5e', hex: 0xf43f5e },
  { id: 'violeta', label: 'Violeta Studio', swatch: '#8b5cf6', hex: 0x8b5cf6 },
];

export const LIGHTING_MOOD_OPTIONS: Array<{
  id: ShopLightingMoodId;
  label: string;
  description: string;
  lightHex: number;
  intensityMultiplier: number;
}> = [
  {
    id: 'natural',
    label: 'Luz Natural',
    description: 'Branco equilibrado para destaque limpo da loja.',
    lightHex: 0xfff6e5,
    intensityMultiplier: 1.0,
  },
  {
    id: 'quente',
    label: 'Aconchegante',
    description: 'Tons âmbar acolhedores para vitrine convidativa.',
    lightHex: 0xffc980,
    intensityMultiplier: 1.15,
  },
  {
    id: 'galeria',
    label: 'Galeria Fria',
    description: 'Branco cristalino estilo showroom corporativo.',
    lightHex: 0xdbeafe,
    intensityMultiplier: 1.2,
  },
  {
    id: 'neon',
    label: 'Noturno Neon',
    description: 'Realce esmeralda/ciano de alta presença noturna.',
    lightHex: 0x5eead4,
    intensityMultiplier: 1.25,
  },
];

export const FLOOR_FINISH_OPTIONS: Array<{
  id: ShopFloorFinishId;
  label: string;
  swatch: string;
  tintHex: number | null;
  roughness: number;
}> = [
  { id: 'padrao', label: 'Padrão', swatch: '#94a3b8', tintHex: null, roughness: 0.24 },
  { id: 'marmore', label: 'Mármore Claro', swatch: '#f1f5f9', tintHex: 0xf8fafc, roughness: 0.14 },
  { id: 'madeira', label: 'Madeira Nobre', swatch: '#92400e', tintHex: 0xc08457, roughness: 0.48 },
  { id: 'cimento', label: 'Cimento Queimado', swatch: '#475569', tintHex: 0x64748b, roughness: 0.62 },
];

export interface StorefrontStyleOption<T extends string> {
  id: T;
  label: string;
  subtitle: string;
  swatch: string;
  attracts: CustomerProfileType[];
  profileWeights: Partial<Record<CustomerProfileType, number>>;
  demandBonusRatio: number;
  tipBonusRatio: number;
  marketPowerBonus: number;
}

export const FACADE_STYLE_OPTIONS: Array<StorefrontStyleOption<ShopFacadeStyleId>> = [
  {
    id: 'classica',
    label: 'Clássica de Bairro',
    subtitle: 'Toldo listrado tradicional e jardineiras acolhedoras.',
    swatch: '#0284c7',
    attracts: ['Família', 'Comerciante'],
    profileWeights: { Família: 16, Comerciante: 12 },
    demandBonusRatio: 0,
    tipBonusRatio: 0.03,
    marketPowerBonus: 2,
  },
  {
    id: 'vidro_executivo',
    label: 'Corporativa de Vidro',
    subtitle: 'Brises metálicos escovados e marquise arquitetônica executiva.',
    swatch: '#38bdf8',
    attracts: ['Corporativo', 'Empresário'],
    profileWeights: { Corporativo: 24, Empresário: 18 },
    demandBonusRatio: 0.05,
    tipBonusRatio: 0.04,
    marketPowerBonus: 7,
  },
  {
    id: 'industrial_urbano',
    label: 'Industrial Urbana',
    subtitle: 'Pórticos de aço grafite, toldo corrugado e arandelas quentes.',
    swatch: '#f97316',
    attracts: ['Estudante', 'Comerciante'],
    profileWeights: { Estudante: 24, Comerciante: 16 },
    demandBonusRatio: 0.03,
    tipBonusRatio: 0.05,
    marketPowerBonus: 5,
  },
  {
    id: 'boutique_premium',
    label: 'Boutique Luxo',
    subtitle: 'Pilastras douradas, frontão iluminado e moldura de galeria.',
    swatch: '#eab308',
    attracts: ['Empresário', 'Corporativo'],
    profileWeights: { Empresário: 26, Corporativo: 20 },
    demandBonusRatio: 0.06,
    tipBonusRatio: 0.08,
    marketPowerBonus: 8,
  },
];

export const SIGNAGE_STYLE_OPTIONS: Array<StorefrontStyleOption<ShopSignageStyleId>> = [
  {
    id: 'padrao',
    label: 'Letreiro Padrão',
    subtitle: 'Placa comercial nítida com moldura da marca.',
    swatch: '#64748b',
    attracts: ['Comerciante', 'Família'],
    profileWeights: { Comerciante: 8, Família: 8 },
    demandBonusRatio: 0,
    tipBonusRatio: 0,
    marketPowerBonus: 0,
  },
  {
    id: 'neon_urbano',
    label: 'Neon Urbano',
    subtitle: 'Tubos luminosos de alto brilho que chamam atenção de longe.',
    swatch: '#22d3ee',
    attracts: ['Estudante', 'Comerciante'],
    profileWeights: { Estudante: 26, Comerciante: 12 },
    demandBonusRatio: 0.03,
    tipBonusRatio: 0.04,
    marketPowerBonus: 6,
  },
  {
    id: 'letras_caixa_ouro',
    label: 'Letras Caixa Ouro',
    subtitle: 'Acabamento metálico dourado com refletores arquitetônicos.',
    swatch: '#f59e0b',
    attracts: ['Empresário', 'Corporativo'],
    profileWeights: { Empresário: 22, Corporativo: 22 },
    demandBonusRatio: 0.05,
    tipBonusRatio: 0.06,
    marketPowerBonus: 8,
  },
  {
    id: 'painel_led_digital',
    label: 'Painel LED Digital',
    subtitle: 'Display luminoso de alta visibilidade na avenida principal.',
    swatch: '#10b981',
    attracts: ['Comerciante', 'Corporativo'],
    profileWeights: { Comerciante: 24, Corporativo: 16 },
    demandBonusRatio: 0.04,
    tipBonusRatio: 0.03,
    marketPowerBonus: 9,
  },
  {
    id: 'madeira_artesanal',
    label: 'Madeira Artesanal',
    subtitle: 'Ripado nobre com letreiro esculpido e arandelas âmbar.',
    swatch: '#b45309',
    attracts: ['Família', 'Comerciante'],
    profileWeights: { Família: 28, Comerciante: 10 },
    demandBonusRatio: 0.02,
    tipBonusRatio: 0.06,
    marketPowerBonus: 5,
  },
];

export const SHOWCASE_STYLE_OPTIONS: Array<StorefrontStyleOption<ShopShowcaseStyleId>> = [
  {
    id: 'padrao',
    label: 'Vitrine Limpa',
    subtitle: 'Vidro amplo com visão direta para o interior da loja.',
    swatch: '#94a3b8',
    attracts: ['Família', 'Comerciante'],
    profileWeights: { Família: 6, Comerciante: 6 },
    demandBonusRatio: 0,
    tipBonusRatio: 0,
    marketPowerBonus: 0,
  },
  {
    id: 'vitrine_ofertas',
    label: 'Vitrine Ofertas',
    subtitle: 'Cubos promocionais em degraus que aceleram o fluxo diário.',
    swatch: '#f43f5e',
    attracts: ['Estudante', 'Comerciante'],
    profileWeights: { Estudante: 24, Comerciante: 22 },
    demandBonusRatio: 0.03,
    tipBonusRatio: 0.02,
    marketPowerBonus: 5,
  },
  {
    id: 'vitrine_tech',
    label: 'Vitrine Tech & Corp',
    subtitle: 'Totens digitais iluminados e pedestais em grafite fosco.',
    swatch: '#0ea5e9',
    attracts: ['Corporativo', 'Empresário'],
    profileWeights: { Corporativo: 28, Empresário: 16 },
    demandBonusRatio: 0.05,
    tipBonusRatio: 0.05,
    marketPowerBonus: 6,
  },
  {
    id: 'vitrine_familia',
    label: 'Vitrine Acolhedora',
    subtitle: 'Mesas expositoras em madeira clara, plantas e abajures quentes.',
    swatch: '#22c55e',
    attracts: ['Família', 'Estudante'],
    profileWeights: { Família: 30, Estudante: 12 },
    demandBonusRatio: 0.02,
    tipBonusRatio: 0.06,
    marketPowerBonus: 4,
  },
  {
    id: 'vitrine_luxo',
    label: 'Vitrine Galeria Luxo',
    subtitle: 'Pedestais em mármore, arcos dourados e iluminação de museu.',
    swatch: '#facc15',
    attracts: ['Empresário', 'Corporativo'],
    profileWeights: { Empresário: 28, Corporativo: 22 },
    demandBonusRatio: 0.06,
    tipBonusRatio: 0.08,
    marketPowerBonus: 7,
  },
];

export const ALL_CUSTOMER_PROFILES: CustomerProfileType[] = [
  'Estudante',
  'Comerciante',
  'Família',
  'Empresário',
  'Corporativo',
];

export interface StorefrontAttractionSummary {
  profileScores: Record<CustomerProfileType, number>;
  dominantProfiles: [CustomerProfileType, CustomerProfileType];
  demandBonusRatio: number;
  tipBonusRatio: number;
  marketPowerBonus: number;
  unlocksCorporateEarly: boolean;
  summaryLabel: string;
}

export function computeStorefrontAttraction(
  customization?: ShopCustomization
): StorefrontAttractionSummary {
  const facade =
    FACADE_STYLE_OPTIONS.find((f) => f.id === (customization?.facadeStyle ?? 'classica')) ??
    FACADE_STYLE_OPTIONS[0];
  const signage =
    SIGNAGE_STYLE_OPTIONS.find((s) => s.id === (customization?.signageStyle ?? 'padrao')) ??
    SIGNAGE_STYLE_OPTIONS[0];
  const showcase =
    SHOWCASE_STYLE_OPTIONS.find((v) => v.id === (customization?.showcaseStyle ?? 'padrao')) ??
    SHOWCASE_STYLE_OPTIONS[0];

  const scores: Record<CustomerProfileType, number> = {
    Estudante: 28,
    Comerciante: 30,
    Família: 30,
    Empresário: 26,
    Corporativo: 24,
  };

  for (const source of [facade, signage, showcase]) {
    for (const profile of ALL_CUSTOMER_PROFILES) {
      const add = source.profileWeights[profile] ?? 0;
      scores[profile] = Math.min(100, scores[profile] + add);
    }
  }

  const sorted = [...ALL_CUSTOMER_PROFILES].sort((a, b) => scores[b] - scores[a]);
  const dominantProfiles: [CustomerProfileType, CustomerProfileType] = [sorted[0], sorted[1]];

  const demandBonusRatio = Number(
    Math.min(
      0.16,
      facade.demandBonusRatio + signage.demandBonusRatio + showcase.demandBonusRatio
    ).toFixed(3)
  );
  const tipBonusRatio = Number(
    Math.min(
      0.2,
      facade.tipBonusRatio + signage.tipBonusRatio + showcase.tipBonusRatio
    ).toFixed(3)
  );
  const marketPowerBonus =
    facade.marketPowerBonus + signage.marketPowerBonus + showcase.marketPowerBonus;
  const unlocksCorporateEarly = scores.Corporativo >= 62 || scores.Empresário >= 62;

  return {
    profileScores: scores,
    dominantProfiles,
    demandBonusRatio,
    tipBonusRatio,
    marketPowerBonus,
    unlocksCorporateEarly,
    summaryLabel: `Atração principal: ${dominantProfiles[0]} e ${dominantProfiles[1]}`,
  };
}

export interface PricingStrategySpec {
  id: PricingStrategy;
  name: string;
  tagline: string;
  budgetMultiplier: number;
  extraDailyOrders: number;
  marketPowerBonus: number;
  minScoreDelta: number;
  tipBonusMultiplier: number;
  repBonusOnSuccess: number;
}

export const PRICING_STRATEGIES: Record<PricingStrategy, PricingStrategySpec> = {
  economico: {
    id: 'economico',
    name: 'Popular (-12%)',
    tagline: 'Preço agressivo: +1 pedido/dia, ganha fatia dos rivais e reputação extra.',
    budgetMultiplier: 0.88,
    extraDailyOrders: 1,
    marketPowerBonus: 14,
    minScoreDelta: -3,
    tipBonusMultiplier: 0.95,
    repBonusOnSuccess: 1,
  },
  equilibrado: {
    id: 'equilibrado',
    name: 'Mercado (Padrão)',
    tagline: 'Margem saudável, expectativa equilibrada e crescimento constante.',
    budgetMultiplier: 1.0,
    extraDailyOrders: 0,
    marketPowerBonus: 0,
    minScoreDelta: 0,
    tipBonusMultiplier: 1.0,
    repBonusOnSuccess: 0,
  },
  premium: {
    id: 'premium',
    name: 'Premium (+18%)',
    tagline: 'Ticket alto e gorjetas maiores, exige padrão superior de entrega.',
    budgetMultiplier: 1.18,
    extraDailyOrders: 0,
    marketPowerBonus: -6,
    minScoreDelta: 5,
    tipBonusMultiplier: 1.15,
    repBonusOnSuccess: 0,
  },
};

export const SUPPLY_PACKS: SupplyPack[] = [
  {
    id: 'pack_rapido',
    name: 'Reposição Rápida',
    units: 5,
    baseCost: 85,
    description: '5 unidades em estoque. Reduz em 65% o custo de insumos nos próximos 5 pedidos.',
  },
  {
    id: 'pack_atacado',
    name: 'Lote Atacado',
    units: 15,
    baseCost: 210,
    description: '15 unidades com desconto de atacado. Excelente equilíbrio entre caixa e margem.',
  },
  {
    id: 'pack_distribuidora',
    name: 'Carreta Distribuidora',
    units: 35,
    baseCost: 420,
    description: '35 unidades pelo menor custo unitário. Ideal para operação com equipe 3D ativa.',
  },
];

export const STOCK_SUPPLIES_DISCOUNT_RATIO = 0.65;

export function getEffectiveSupplyPackCost(
  pack: SupplyPack,
  suppliesDiscountRatio: number,
  activeEvent: DailyEvent | null
): number {
  const eventMult = activeEvent?.suppliesCostMultiplier ?? 1;
  const skillDiscount = Math.max(0.55, 1 - suppliesDiscountRatio * 0.5);
  return Math.max(25, Math.round(multiplyMoney(pack.baseCost, eventMult * skillDiscount)));
}

export const BRANCH_FOCUS_OPTIONS: Record<
  BranchOperationFocus,
  {
    id: BranchOperationFocus;
    label: string;
    shortEffect: string;
    profitMultiplier: number;
    marketPowerMultiplier: number;
  }
> = {
  padrao: {
    id: 'padrao',
    label: 'Equilibrada',
    shortEffect: '100% lucro · 100% marca',
    profitMultiplier: 1.0,
    marketPowerMultiplier: 1.0,
  },
  foco_lucro: {
    id: 'foco_lucro',
    label: 'Alta Margem',
    shortEffect: '+18% lucro · -10% marca',
    profitMultiplier: 1.18,
    marketPowerMultiplier: 0.9,
  },
  foco_mercado: {
    id: 'foco_mercado',
    label: 'Domínio Local',
    shortEffect: '-8% lucro · +35% marca',
    profitMultiplier: 0.92,
    marketPowerMultiplier: 1.35,
  },
};

export const BRANCH_CATALOG: BranchDefinition[] = [
  {
    id: 'branch_galeria_central',
    name: 'Filial Galeria Central',
    district: 'Ala Oeste da Avenida',
    description: 'Ponto comercial movimentado ao lado do centro financeiro com fluxo constante de clientes.',
    openCost: 1800,
    upgradeCostPerTier: 1100,
    baseDailyNetProfit: 145,
    marketPowerBonus: 18,
    minStageId: 5,
    minBusinessLevel: 1,
    minOwnedBranches: 0,
    minimapPos: { x: -26, z: -2 },
    mapCoords: { x: 24, y: 42 },
  },
  {
    id: 'branch_avenida_norte',
    name: 'Filial Avenida Norte',
    district: 'Calçadão Norte',
    description: 'Loja de esquina em frente à avenida principal capturando clientes dos concorrentes.',
    openCost: 3400,
    upgradeCostPerTier: 1900,
    baseDailyNetProfit: 280,
    marketPowerBonus: 24,
    minStageId: 5,
    minBusinessLevel: 2,
    minOwnedBranches: 0,
    minimapPos: { x: 26, z: 26 },
    mapCoords: { x: 66, y: 24 },
  },
  {
    id: 'branch_shopping_boulevard',
    name: 'Unidade Shopping Boulevard',
    district: 'Corredor Comercial Leste',
    description: 'Operação de alto ticket em centro de compras com forte visibilidade de marca.',
    openCost: 5800,
    upgradeCostPerTier: 3100,
    baseDailyNetProfit: 495,
    marketPowerBonus: 32,
    minStageId: 5,
    minBusinessLevel: 3,
    minOwnedBranches: 1,
    minimapPos: { x: 28, z: -2 },
    mapCoords: { x: 78, y: 54 },
  },
  {
    id: 'branch_hub_franquias',
    name: 'Hub Regional de Franquias',
    district: 'Distrito Corporativo Sul',
    description: 'Central franqueadora que distribui sua marca por toda a região metropolitana.',
    openCost: 10500,
    upgradeCostPerTier: 5200,
    baseDailyNetProfit: 920,
    marketPowerBonus: 46,
    minStageId: 5,
    minBusinessLevel: 4,
    minOwnedBranches: 2,
    minimapPos: { x: -24, z: 26 },
    mapCoords: { x: 34, y: 78 },
  },
];

export const FRANCHISE_ROYALTY_POLICIES: Record<
  FranchiseRoyaltyPolicy,
  {
    id: FranchiseRoyaltyPolicy;
    label: string;
    rateLabel: string;
    shortEffect: string;
    royaltyMultiplier: number;
    marketPowerMultiplier: number;
  }
> = {
  expansao: {
    id: 'expansao',
    label: 'Expansão',
    rateLabel: '6%',
    shortEffect: '85% royalty · +45% presença',
    royaltyMultiplier: 0.85,
    marketPowerMultiplier: 1.45,
  },
  padrao: {
    id: 'padrao',
    label: 'Padrão',
    rateLabel: '10%',
    shortEffect: '100% royalty · 100% presença',
    royaltyMultiplier: 1.0,
    marketPowerMultiplier: 1.0,
  },
  maximo: {
    id: 'maximo',
    label: 'Premium',
    rateLabel: '15%',
    shortEffect: '+24% royalty · -18% presença',
    royaltyMultiplier: 1.24,
    marketPowerMultiplier: 0.82,
  },
};

export const FRANCHISE_CATALOG: FranchiseTerritoryDefinition[] = [
  {
    id: 'franq_parque_flores',
    name: 'Franquia Parque das Flores',
    zone: 'Zona Residencial Sul',
    partnerName: 'Clara & Associados',
    description: 'Licença de marca em bairro nobre familiar com alto índice de recompra.',
    licenseCost: 2400,
    supportUpgradeCost: 1350,
    baseDailyRoyalty: 185,
    marketPowerBonus: 16,
    minBusinessLevel: 2,
    minOwnedBranches: 1,
    mapCoords: { x: 18, y: 74 },
  },
  {
    id: 'franq_campus_uni',
    name: 'Franquia Campus Universitário',
    zone: 'Polo Estudantil Oeste',
    partnerName: 'Grupo Conecta',
    description: 'Operação jovem de altíssimo giro ao lado das faculdades e coworkings.',
    licenseCost: 3900,
    supportUpgradeCost: 2100,
    baseDailyRoyalty: 305,
    marketPowerBonus: 22,
    minBusinessLevel: 3,
    minOwnedBranches: 1,
    mapCoords: { x: 22, y: 18 },
  },
  {
    id: 'franq_distrito_ind',
    name: 'Franquia Distrito Empresarial',
    zone: 'Corredor Leste',
    partnerName: 'Vanguarda Comércio',
    description: 'Contrato B2B atendendo empresas e fornecedores corporativos do polo leste.',
    licenseCost: 5900,
    supportUpgradeCost: 3200,
    baseDailyRoyalty: 470,
    marketPowerBonus: 28,
    minBusinessLevel: 3,
    minOwnedBranches: 2,
    mapCoords: { x: 84, y: 26 },
  },
  {
    id: 'franq_terminal_metro',
    name: 'Franquia Terminal Metropolitano',
    zone: 'Eixo Central Metropolitano',
    partnerName: 'Holding Central',
    description: 'Unidade âncora no maior entroncamento da cidade com alcance regional.',
    licenseCost: 9200,
    supportUpgradeCost: 4800,
    baseDailyRoyalty: 760,
    marketPowerBonus: 38,
    minBusinessLevel: 4,
    minOwnedBranches: 3,
    mapCoords: { x: 76, y: 80 },
  },
];

export const RIVAL_COMPETITORS: RivalCompetitor[] = [
  {
    id: 'rival_apex',
    name: 'Mercantil Apex',
    specialty: 'Preço agressivo e volume',
    basePower: 42,
    pricingPosture: 'agressivo',
    tagline: 'Disputa cada cliente sensível a preço no quarteirão.',
  },
  {
    id: 'rival_vertice',
    name: 'Rede Vértice',
    specialty: 'Atendimento tradicional consolidado',
    basePower: 50,
    pricingPosture: 'equilibrado',
    tagline: 'Forte reputação entre moradores antigos da avenida.',
  },
  {
    id: 'rival_horizonte',
    name: 'Grupo Horizonte',
    specialty: 'Estrutura premium e franquias',
    basePower: 58,
    pricingPosture: 'luxo',
    tagline: 'Líder corporativo antes da chegada do seu império.',
  },
];

export function getBranchDailyProfit(
  branchDef: BranchDefinition,
  tier: 1 | 2 | 3,
  operationFocus: BranchOperationFocus = 'padrao'
): number {
  const tierMultiplier = tier === 1 ? 1 : tier === 2 ? 1.45 : 2.05;
  const focus = BRANCH_FOCUS_OPTIONS[operationFocus] ?? BRANCH_FOCUS_OPTIONS.padrao;
  return Math.round(branchDef.baseDailyNetProfit * tierMultiplier * focus.profitMultiplier);
}

export function getBranchUpgradeCost(branchDef: BranchDefinition, currentTier: 1 | 2 | 3): number {
  if (currentTier >= 3) return 0;
  return currentTier === 1
    ? branchDef.upgradeCostPerTier
    : Math.round(branchDef.upgradeCostPerTier * 1.65);
}

export function computeTotalDailyBranchIncome(ownedBranches: OwnedBranch[] = []): number {
  let total = 0;
  for (const owned of ownedBranches) {
    const def = BRANCH_CATALOG.find((b) => b.id === owned.id);
    if (!def) continue;
    total = addMoney(total, getBranchDailyProfit(def, owned.tier, owned.operationFocus ?? 'padrao'));
  }
  return total;
}

export function getFranchiseDailyRoyalty(
  franchiseDef: FranchiseTerritoryDefinition,
  owned: Pick<OwnedFranchise, 'royaltyPolicy' | 'supportLevel'>
): number {
  const supportMult = owned.supportLevel === 1 ? 1 : owned.supportLevel === 2 ? 1.38 : 1.85;
  const policy =
    FRANCHISE_ROYALTY_POLICIES[owned.royaltyPolicy] ?? FRANCHISE_ROYALTY_POLICIES.padrao;
  return Math.round(franchiseDef.baseDailyRoyalty * supportMult * policy.royaltyMultiplier);
}

export function getFranchiseSupportUpgradeCost(
  franchiseDef: FranchiseTerritoryDefinition,
  currentLevel: 1 | 2 | 3
): number {
  if (currentLevel >= 3) return 0;
  return currentLevel === 1
    ? franchiseDef.supportUpgradeCost
    : Math.round(franchiseDef.supportUpgradeCost * 1.6);
}

export function computeTotalDailyCityFranchiseRoyalties(
  ownedFranchises: OwnedFranchise[] = []
): number {
  let total = 0;
  for (const owned of ownedFranchises) {
    const def = FRANCHISE_CATALOG.find((f) => f.id === owned.id);
    if (!def) continue;
    total = addMoney(total, getFranchiseDailyRoyalty(def, owned));
  }
  return total;
}

export interface MarketShareBreakdown {
  playerSharePercent: number;
  playerRank: 1 | 2 | 3 | 4;
  playerPower: number;
  demandBonusFromDominance: number;
  rivals: Array<
    RivalCompetitor & {
      power: number;
      sharePercent: number;
    }
  >;
}

export function computeMarketShare(
  gameData: Pick<
    GameSaveData,
    | 'currentStageId'
    | 'businessLevel'
    | 'reputation'
    | 'purchasedUpgrades'
    | 'hiredStaff'
    | 'unlockedSkills'
    | 'pricingStrategy'
    | 'ownedBranches'
    | 'ownedFranchises'
    | 'shopCustomization'
  >
): MarketShareBreakdown {
  const pricing = PRICING_STRATEGIES[gameData.pricingStrategy ?? 'equilibrado'];
  const ownedBranches = gameData.ownedBranches ?? [];
  const ownedFranchises = gameData.ownedFranchises ?? [];
  const storefront = computeStorefrontAttraction(gameData.shopCustomization);

  let branchPower = 0;
  for (const owned of ownedBranches) {
    const def = BRANCH_CATALOG.find((b) => b.id === owned.id);
    if (!def) continue;
    const focus = BRANCH_FOCUS_OPTIONS[owned.operationFocus ?? 'padrao'] ?? BRANCH_FOCUS_OPTIONS.padrao;
    branchPower +=
      def.marketPowerBonus *
      (owned.tier === 1 ? 1 : owned.tier === 2 ? 1.35 : 1.75) *
      focus.marketPowerMultiplier;
  }

  let franchisePower = 0;
  for (const owned of ownedFranchises) {
    const def = FRANCHISE_CATALOG.find((f) => f.id === owned.id);
    if (!def) continue;
    const policy =
      FRANCHISE_ROYALTY_POLICIES[owned.royaltyPolicy] ?? FRANCHISE_ROYALTY_POLICIES.padrao;
    franchisePower +=
      def.marketPowerBonus *
      (owned.supportLevel === 1 ? 1 : owned.supportLevel === 2 ? 1.3 : 1.65) *
      policy.marketPowerMultiplier;
  }

  const premiumRepCompensation =
    gameData.pricingStrategy === 'premium' && (gameData.reputation ?? 50) >= 75 ? 10 : 0;

  const playerPower = Math.max(
    12,
    Math.round(
      gameData.currentStageId * 5 +
        (gameData.businessLevel || 1) * 9 +
        (gameData.reputation ?? 50) * 0.45 +
        (gameData.purchasedUpgrades?.length || 0) * 4 +
        (gameData.hiredStaff?.length || 0) * 6 +
        (gameData.unlockedSkills?.length || 0) * 3 +
        branchPower +
        franchisePower +
        storefront.marketPowerBonus +
        pricing.marketPowerBonus +
        premiumRepCompensation
    )
  );

  // Rivais reagem dinamicamente ao preço e nível do jogador
  const rivalsWithPower = RIVAL_COMPETITORS.map((rival) => {
    let power = rival.basePower;
    if (gameData.pricingStrategy === 'economico' && rival.pricingPosture === 'agressivo') {
      power -= 6;
    } else if (gameData.pricingStrategy === 'premium' && rival.pricingPosture === 'luxo') {
      power -= 4;
    }
    return { ...rival, power: Math.max(20, power) };
  });

  const totalPower =
    playerPower + rivalsWithPower.reduce((acc, rival) => acc + rival.power, 0);

  const playerSharePercent = Math.min(82, Math.max(5, Math.round((playerPower / totalPower) * 100)));
  const rivals = rivalsWithPower.map((r) => ({
    ...r,
    sharePercent: Math.max(4, Math.round((r.power / totalPower) * 100)),
  }));

  const higherRivalsCount = rivals.filter((r) => r.power > playerPower).length;
  const playerRank = Math.min(4, higherRivalsCount + 1) as 1 | 2 | 3 | 4;

  // Liderança de mercado gera bônus real de demanda (até +15% quando acima de 50% de share)
  const demandBonusFromDominance =
    playerSharePercent >= 50 ? 0.15 : playerSharePercent >= 35 ? 0.08 : playerSharePercent >= 25 ? 0.04 : 0;

  return {
    playerSharePercent,
    playerRank,
    playerPower,
    demandBonusFromDominance,
    rivals,
  };
}

export const CAMPAIGN_CHAPTERS: CampaignChapter[] = [
  {
    id: 'camp_ch1_inauguracao',
    chapterNumber: 1,
    title: 'Da Ruína à Vitrine',
    subtitle: 'Reconstrua a sede e abra oficialmente para o bairro.',
    goalText: 'Alcance o Estágio 5 do imóvel e conclua a Adequação Técnica do seu segmento.',
    rewardMoney: 350,
    rewardReputation: 5,
  },
  {
    id: 'camp_ch2_operacao_inteligente',
    chapterNumber: 2,
    title: 'Operação Estratégica',
    subtitle: 'Domine margem, estoque e volume de atendimento.',
    goalText: 'Atenda 5 clientes e mantenha estoque estratégico (ou ajuste sua política de preço).',
    rewardMoney: 650,
    rewardReputation: 6,
  },
  {
    id: 'camp_ch3_lider_bairro',
    chapterNumber: 3,
    title: 'Líder do Quarteirão',
    subtitle: 'Forme sua equipe 3D e supere os concorrentes locais.',
    goalText: 'Contrate ao menos 1 funcionário 3D, alcance Reputação 70+ e 30% de fatia de mercado.',
    rewardMoney: 1200,
    rewardReputation: 8,
  },
  {
    id: 'camp_ch4_multi_filiais',
    chapterNumber: 4,
    title: 'Expansão Multi-Filiais',
    subtitle: 'Conquiste novos pontos comerciais na cidade.',
    goalText: 'Abra 2 filiais comerciais e evolua sua empresa para o Nível 3+.',
    rewardMoney: 2500,
    rewardReputation: 10,
  },
  {
    id: 'camp_ch5_rede_franquias',
    chapterNumber: 5,
    title: 'Império de Franquias',
    subtitle: 'Torne-se a maior potência comercial da região.',
    goalText: 'Abra todas as 4 filiais, conquiste 55%+ do mercado e desbloqueie ao menos 1 habilidade de Franquias.',
    rewardMoney: 5000,
    rewardReputation: 15,
    badgeTitle: 'Magnata das Franquias',
  },
];

export function isCampaignChapterCompleted(gameData: GameSaveData, chapterId: string): boolean {
  const share = computeMarketShare(gameData).playerSharePercent;
  const branchesCount = gameData.ownedBranches?.length ?? 0;

  switch (chapterId) {
    case 'camp_ch1_inauguracao':
      return (
        gameData.currentStageId >= 5 &&
        (gameData.specializedActionsCompleted?.length || 0) >= 1
      );
    case 'camp_ch2_operacao_inteligente':
      return (
        (gameData.stats.customersServed || 0) >= 5 &&
        ((gameData.suppliesStock ?? 0) > 0 ||
          (gameData.pricingStrategy !== undefined && gameData.pricingStrategy !== 'equilibrado'))
      );
    case 'camp_ch3_lider_bairro':
      return (
        (gameData.hiredStaff?.length || 0) >= 1 &&
        (gameData.reputation ?? 50) >= 70 &&
        share >= 30
      );
    case 'camp_ch4_multi_filiais':
      return branchesCount >= 2 && (gameData.businessLevel || 1) >= 3;
    case 'camp_ch5_rede_franquias':
      return (
        branchesCount >= 4 &&
        share >= 55 &&
        (gameData.unlockedSkills || []).some((id) => id.startsWith('skill_frq_'))
      );
    default:
      return false;
  }
}

export function getClaimableCampaignChapters(gameData: GameSaveData): CampaignChapter[] {
  const claimed = new Set(gameData.claimedCampaignChapterIds || []);
  return CAMPAIGN_CHAPTERS.filter(
    (ch) => !claimed.has(ch.id) && isCampaignChapterCompleted(gameData, ch.id)
  );
}
