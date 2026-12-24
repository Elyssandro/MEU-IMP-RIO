/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ActiveLoan,
  CustomerOrder,
  DailyEvent,
  GameObjective,
  GameSaveData,
  MinigameBand,
  MinigameResult,
  OwnedBranch,
  OwnedFranchise,
  PricingStrategy,
  PropertyStageId,
  ShopCustomization,
} from '../types/game';
import {
  BUSINESS_LEVELS,
  BUSINESS_UPGRADES,
  DAILY_EVENTS,
  GAME_OBJECTIVES,
  STAFF_ROSTER,
} from './constants';
import {
  computeStorefrontAttraction,
  computeTotalDailyBranchIncome,
  computeTotalDailyCityFranchiseRoyalties,
  PRICING_STRATEGIES,
  STOCK_SUPPLIES_DISCOUNT_RATIO,
} from './expansion';
import { addMoney, clampNonNegativeMoney, multiplyMoney, subtractMoney } from './money';

export interface SkillBonusesSummary {
  fixedCostDiscountRatio: number;
  suppliesDiscountRatio: number;
  wasteReductionRatio: number;
  netMarginBonusRatio: number;
  tipBonusRatio: number;
  qualityBonusPoints: number;
  extraDailyOrders: number;
  maxOrderLimitCapBonus: number;
  demandBonusRatio: number;
  reputationGainBonusRatio: number;
  reputationLossReductionRatio: number;
  staffServiceSpeedBonusRatio: number;
  dailyFranchiseRoyalties: number;
}

export interface StaffBonusesSummary {
  activeCount: number;
  balconistasCount: number;
  auxiliaresCount: number;
  dailyPayroll: number;
  qualityBonusPoints: number;
  extraDailyOrders: number;
  tipBonusRatio: number;
  suppliesDiscountRatio: number;
  wasteReductionRatio: number;
}

export interface BusinessBonuses {
  qualityBonusPoints: number;
  demandMultiplier: number;
  suppliesDiscountRatio: number;
  tipMultiplier: number;
  netMarginBonusRatio: number;
  wasteReductionRatio: number;
  fixedCostDiscountRatio: number;
  reputationGainMultiplier: number;
  reputationLossReductionRatio: number;
  staffServiceSpeedBonusRatio: number;
  dailyFranchiseRoyalties: number;
  dailyOrderLimit: number;
  dailyWages: number;
  hasCorporateTraffic: boolean;
}

export function computeSkillBonuses(unlockedSkills: string[] = []): SkillBonusesSummary {
  const unlocked = new Set(unlockedSkills);
  return {
    fixedCostDiscountRatio: Number(
      Math.min(
        0.45,
        (unlocked.has('skill_adm_controle_caixa') ? 0.15 : 0) +
          (unlocked.has('skill_adm_gestao_enxuta') ? 0.15 : 0) +
          (unlocked.has('skill_frq_manual_padroes') ? 0.1 : 0)
      ).toFixed(2)
    ),
    suppliesDiscountRatio: Number(
      (
        (unlocked.has('skill_adm_compras_estrategicas') ? 0.12 : 0) +
        (unlocked.has('skill_log_cadeia_agil') ? 0.1 : 0) +
        (unlocked.has('skill_log_hub_distribuicao') ? 0.1 : 0)
      ).toFixed(2)
    ),
    wasteReductionRatio: Number(
      (
        (unlocked.has('skill_adm_gestao_enxuta') ? 0.3 : 0) +
        (unlocked.has('skill_log_cadeia_agil') ? 0.15 : 0)
      ).toFixed(2)
    ),
    netMarginBonusRatio: Number(
      (
        (unlocked.has('skill_vnd_negociacao') ? 0.08 : 0) +
        (unlocked.has('skill_vnd_fechamento_alto_ticket') ? 0.12 : 0) +
        (unlocked.has('skill_log_hub_distribuicao') ? 0.06 : 0) +
        (unlocked.has('skill_frq_rede_unidades') ? 0.1 : 0)
      ).toFixed(2)
    ),
    tipBonusRatio: unlocked.has('skill_vnd_atendimento_premium') ? 0.25 : 0,
    qualityBonusPoints:
      (unlocked.has('skill_vnd_atendimento_premium') ? 5 : 0) +
      (unlocked.has('skill_frq_manual_padroes') ? 6 : 0),
    extraDailyOrders:
      (unlocked.has('skill_vnd_fechamento_alto_ticket') ? 1 : 0) +
      (unlocked.has('skill_log_estoque_inteligente') ? 1 : 0) +
      (unlocked.has('skill_log_hub_distribuicao') ? 1 : 0),
    maxOrderLimitCapBonus: unlocked.has('skill_log_hub_distribuicao') ? 2 : 0,
    demandBonusRatio: Number(
      (
        (unlocked.has('skill_mkt_vitrine_magnetica') ? 0.12 : 0) +
        (unlocked.has('skill_frq_licenciamento_marca') ? 0.1 : 0)
      ).toFixed(2)
    ),
    reputationGainBonusRatio: Number(
      (
        (unlocked.has('skill_mkt_presenca_local') ? 0.2 : 0) +
        (unlocked.has('skill_mkt_autoridade_marca') ? 0.25 : 0) +
        (unlocked.has('skill_frq_rede_unidades') ? 0.2 : 0)
      ).toFixed(2)
    ),
    reputationLossReductionRatio: unlocked.has('skill_mkt_autoridade_marca') ? 0.35 : 0,
    staffServiceSpeedBonusRatio: Number(
      (
        (unlocked.has('skill_log_estoque_inteligente') ? 0.18 : 0) +
        (unlocked.has('skill_log_hub_distribuicao') ? 0.15 : 0)
      ).toFixed(2)
    ),
    dailyFranchiseRoyalties:
      (unlocked.has('skill_frq_licenciamento_marca') ? 65 : 0) +
      (unlocked.has('skill_frq_rede_unidades') ? 135 : 0),
  };
}

export function computeStaffBonuses(hiredStaff: string[] = []): StaffBonusesSummary {
  const uniqueIds = new Set(hiredStaff);
  let activeCount = 0;
  let balconistasCount = 0;
  let auxiliaresCount = 0;
  let dailyPayroll = 0;
  let qualityBonusPoints = 0;
  let extraDailyOrders = 0;
  let tipBonusRatio = 0;
  let suppliesDiscountRatio = 0;
  let wasteReductionRatio = 0;

  for (const id of uniqueIds) {
    const member = STAFF_ROSTER.find((s) => s.id === id);
    if (!member) continue;
    activeCount += 1;
    if (member.role === 'balconista') balconistasCount += 1;
    if (member.role === 'auxiliar') auxiliaresCount += 1;
    dailyPayroll = addMoney(dailyPayroll, member.dailySalary);
    qualityBonusPoints += member.qualityBonus;
    extraDailyOrders += member.extraDailyOrders;
    tipBonusRatio += member.tipBonusRatio;
    suppliesDiscountRatio += member.suppliesDiscountRatio;
    wasteReductionRatio += member.wasteReductionRatio;
  }

  return {
    activeCount,
    balconistasCount,
    auxiliaresCount,
    dailyPayroll,
    qualityBonusPoints,
    extraDailyOrders,
    tipBonusRatio: Number(tipBonusRatio.toFixed(2)),
    suppliesDiscountRatio: Number(suppliesDiscountRatio.toFixed(2)),
    wasteReductionRatio: Number(wasteReductionRatio.toFixed(2)),
  };
}

/**
 * Calcula todos os bônus reais concedidos pelo nível empresarial, melhorias,
 * árvore de habilidades do empreendedor e equipe contratada (balconistas e auxiliares).
 */
export function computeBusinessBonuses(
  businessLevel: number,
  purchasedUpgrades: string[] = [],
  unlockedSkills: string[] = [],
  hiredStaff: string[] = [],
  pricingStrategy: PricingStrategy = 'equilibrado',
  marketDominanceBonus = 0,
  shopCustomization?: ShopCustomization,
  ownedFranchises: OwnedFranchise[] = []
): BusinessBonuses {
  const owned = new Set(purchasedUpgrades);
  const skills = computeSkillBonuses(unlockedSkills);
  const staff = computeStaffBonuses(hiredStaff);
  const pricing = PRICING_STRATEGIES[pricingStrategy] ?? PRICING_STRATEGIES.equilibrado;
  const storefront = computeStorefrontAttraction(shopCustomization);
  const cityFranchiseRoyalties = computeTotalDailyCityFranchiseRoyalties(ownedFranchises);

  let rawQuality = 0;
  let totalDemandBonus = 0;
  let rawDailyWages = staff.dailyPayroll;

  for (const upgId of owned) {
    const found = BUSINESS_UPGRADES.find((u) => u.id === upgId);
    if (!found) continue;
    rawQuality += found.qualityBonus;
    totalDemandBonus += found.customerDemandBonus;
    rawDailyWages = addMoney(rawDailyWages, found.dailyCost);
  }

  // Pontos de qualidade reais (0 a 32) somados à nota 0..100 nos minigames
  const levelQuality = Math.max(0, businessLevel - 1) * 3;
  const upgradeQuality = Math.round(rawQuality * 0.2);
  const qualityBonusPoints = Math.min(
    32,
    levelQuality + upgradeQuality + skills.qualityBonusPoints + staff.qualityBonusPoints
  );

  const demandMultiplier = Number(
    (
      (1 +
        totalDemandBonus / 250 +
        skills.demandBonusRatio +
        marketDominanceBonus +
        storefront.demandBonusRatio) *
      pricing.budgetMultiplier
    ).toFixed(3)
  );
  const suppliesDiscountRatio = Number(
    Math.min(
      0.55,
      (owned.has('upg_prod_estoque_atacado') ? 0.25 : 0) +
        skills.suppliesDiscountRatio +
        staff.suppliesDiscountRatio
    ).toFixed(2)
  );
  const tipMultiplier = Number(
    (
      (1 +
        (owned.has('upg_atend_balcao_lounge') ? 0.25 : 0) +
        (owned.has('upg_atend_totem_digital') ? 0.15 : 0) +
        skills.tipBonusRatio +
        staff.tipBonusRatio +
        storefront.tipBonusRatio) *
      pricing.tipBonusMultiplier
    ).toFixed(2)
  );
  const netMarginBonusRatio = Number(
    (
      (owned.has('upg_prod_linha_otimizada') ? 0.12 : 0) +
      (owned.has('upg_tec_pdv_cloud') ? 0.08 : 0) +
      skills.netMarginBonusRatio
    ).toFixed(2)
  );
  const wasteReductionRatio = Number(
    Math.min(
      0.78,
      (owned.has('upg_equip_calibrador') ? 0.3 : 0) +
        (owned.has('upg_tec_pdv_cloud') ? 0.2 : 0) +
        skills.wasteReductionRatio +
        staff.wasteReductionRatio
    ).toFixed(2)
  );

  const dailyWages =
    skills.fixedCostDiscountRatio > 0
      ? clampNonNegativeMoney(multiplyMoney(rawDailyWages, 1 - skills.fixedCostDiscountRatio))
      : rawDailyWages;

  // Capacidade balanceada de atendimentos executáveis no mesmo dia (3 no Nv.1 até 8 base, ou 10 com Logística Avançada)
  const baseLimit =
    BUSINESS_LEVELS[businessLevel]?.maxDailyOrders ??
    Math.min(7, Math.max(3, businessLevel + 2));
  const extraCapacity =
    (owned.has('upg_func_ajudante') ? 1 : 0) +
    (owned.has('upg_exp_deposito_anexo') ? 1 : 0) +
    (owned.has('upg_atend_totem_digital') ? 1 : 0) +
    skills.extraDailyOrders +
    staff.extraDailyOrders +
    pricing.extraDailyOrders;
  const maxOrderCap = 8 + skills.maxOrderLimitCapBonus + pricing.extraDailyOrders;
  const dailyOrderLimit = Math.min(maxOrderCap, baseLimit + extraCapacity);

  return {
    qualityBonusPoints,
    demandMultiplier,
    suppliesDiscountRatio,
    tipMultiplier,
    netMarginBonusRatio,
    wasteReductionRatio,
    fixedCostDiscountRatio: skills.fixedCostDiscountRatio,
    reputationGainMultiplier: Number((1 + skills.reputationGainBonusRatio).toFixed(2)),
    reputationLossReductionRatio: skills.reputationLossReductionRatio,
    staffServiceSpeedBonusRatio: skills.staffServiceSpeedBonusRatio,
    dailyFranchiseRoyalties: addMoney(skills.dailyFranchiseRoyalties, cityFranchiseRoyalties),
    dailyOrderLimit,
    dailyWages,
    hasCorporateTraffic: owned.has('upg_mkt_trafego_pago') || storefront.unlocksCorporateEarly,
  };
}

/**
 * Aplica economia real de insumos quando há unidades em estoque estratégico.
 */
export function applyStockSuppliesSavings(
  order: CustomerOrder,
  suppliesStock: number
): {
  effectiveOrder: CustomerOrder;
  stockConsumed: boolean;
  stockSavedAmount: number;
} {
  if (suppliesStock <= 0) {
    return { effectiveOrder: order, stockConsumed: false, stockSavedAmount: 0 };
  }
  const discountedSupplies = Math.max(
    4,
    Math.round(order.suppliesCost * (1 - STOCK_SUPPLIES_DISCOUNT_RATIO))
  );
  const saved = clampNonNegativeMoney(subtractMoney(order.suppliesCost, discountedSupplies));
  return {
    effectiveOrder: {
      ...order,
      suppliesCost: discountedSupplies,
    },
    stockConsumed: true,
    stockSavedAmount: saved,
  };
}

export function getDailyEventById(id: string | null | undefined): DailyEvent | null {
  if (!id) return null;
  return DAILY_EVENTS.find((e) => e.id === id) ?? null;
}

export function rollDailyEvent(
  nextDay: number,
  currentStageId: PropertyStageId,
  rng: () => number = Math.random
): DailyEvent | null {
  if (nextDay <= 1) return null;
  // 60% de chance de ocorrer um evento de mercado/cidade a cada novo dia
  if (rng() > 0.6) return null;

  const eligible = DAILY_EVENTS.filter((evt) => {
    if (evt.minStage !== undefined && currentStageId < evt.minStage) return false;
    if (evt.maxStage !== undefined && currentStageId > evt.maxStage) return false;
    return true;
  });

  if (eligible.length === 0) return null;
  const idx = Math.floor(rng() * eligible.length);
  return eligible[Math.min(eligible.length - 1, idx)] ?? null;
}

export function getEffectiveRenovationCost(baseCost: number, activeEvent: DailyEvent | null): number {
  const mult = activeEvent?.renovationCostMultiplier ?? 1;
  if (mult === 1) return baseCost;
  return Math.max(10, Math.round(multiplyMoney(baseCost, mult)));
}

export function getEffectiveJobPay(basePay: number, activeEvent: DailyEvent | null): number {
  const mult = activeEvent?.jobPayMultiplier ?? 1;
  if (mult === 1) return basePay;
  return Math.max(10, Math.round(multiplyMoney(basePay, mult)));
}

/**
 * Quitação antecipada de empréstimo com 10% de desconto sobre o saldo devedor.
 */
export function calculateEarlyLoanPayoff(loan: ActiveLoan): number {
  return clampNonNegativeMoney(multiplyMoney(loan.remainingAmount, 0.9));
}

export interface DailyClosingResult {
  loanDeduction: number;
  utilityDeduction: number;
  wagesDeduction: number;
  franchiseRoyaltyIncome: number;
  branchNetIncome: number;
  totalDeductions: number;
  missedLoanCount: number;
  reputationPenalty: number;
  updatedLoans: ActiveLoan[];
  resultingBalance: number;
  resultingReputation: number;
}

/**
 * Calcula e aplica todos os débitos fixos, lucro de filiais e royalties de franquias do fechamento diário.
 */
export function computeDailyClosing(
  gameData: Pick<
    GameSaveData,
    'money' | 'reputation' | 'loans' | 'completedActions' | 'purchasedUpgrades' | 'businessLevel'
  > & {
    unlockedSkills?: string[];
    hiredStaff?: string[];
    ownedBranches?: OwnedBranch[];
    ownedFranchises?: OwnedFranchise[];
    shopCustomization?: ShopCustomization;
  },
  activeEvent: DailyEvent | null
): DailyClosingResult {
  const bonuses = computeBusinessBonuses(
    gameData.businessLevel || 1,
    gameData.purchasedUpgrades,
    gameData.unlockedSkills,
    gameData.hiredStaff,
    'equilibrado',
    0,
    gameData.shopCustomization,
    gameData.ownedFranchises
  );

  const franchiseRoyaltyIncome = bonuses.dailyFranchiseRoyalties;
  const branchNetIncome = computeTotalDailyBranchIncome(gameData.ownedBranches);
  const passiveIncome = addMoney(franchiseRoyaltyIncome, branchNetIncome);

  let balance = passiveIncome > 0 ? addMoney(gameData.money, passiveIncome) : gameData.money;
  let loanDeduction = 0;
  let missedLoanCount = 0;
  let reputationPenalty = 0;
  const updatedLoans: ActiveLoan[] = [];

  for (const loan of gameData.loans || []) {
    if (balance >= loan.dailyInstallment) {
      balance = clampNonNegativeMoney(subtractMoney(balance, loan.dailyInstallment));
      loanDeduction = addMoney(loanDeduction, loan.dailyInstallment);
      const nextRemaining = loan.installmentsRemaining - 1;
      if (nextRemaining > 0) {
        updatedLoans.push({
          ...loan,
          installmentsRemaining: nextRemaining,
          remainingAmount: clampNonNegativeMoney(subtractMoney(loan.remainingAmount, loan.dailyInstallment)),
          totalPaid: addMoney(loan.totalPaid, loan.dailyInstallment),
        });
      }
    } else {
      missedLoanCount += 1;
      reputationPenalty += 5;
      updatedLoans.push(loan);
    }
  }

  let utilityDeduction = 0;
  if (gameData.completedActions.includes('consertar_eletricidade')) {
    const baseUtility = 10;
    const extraUtility = activeEvent?.extraUtilityCost ?? 0;
    const rawUtility = addMoney(baseUtility, extraUtility);
    const totalUtility =
      bonuses.fixedCostDiscountRatio > 0
        ? clampNonNegativeMoney(multiplyMoney(rawUtility, 1 - bonuses.fixedCostDiscountRatio))
        : rawUtility;
    utilityDeduction = Math.min(balance, totalUtility);
    balance = clampNonNegativeMoney(subtractMoney(balance, totalUtility));
  }

  let wagesDeduction = 0;
  if (bonuses.dailyWages > 0) {
    wagesDeduction = Math.min(balance, bonuses.dailyWages);
    balance = clampNonNegativeMoney(subtractMoney(balance, bonuses.dailyWages));
  }

  const totalDeductions = addMoney(addMoney(loanDeduction, utilityDeduction), wagesDeduction);
  const resultingReputation = Math.max(10, Math.min(100, (gameData.reputation ?? 50) - reputationPenalty));

  return {
    loanDeduction,
    utilityDeduction,
    wagesDeduction,
    franchiseRoyaltyIncome,
    branchNetIncome,
    totalDeductions,
    missedLoanCount,
    reputationPenalty,
    updatedLoans,
    resultingBalance: balance,
    resultingReputation,
  };
}

export function isObjectiveAchieved(gameData: GameSaveData, objectiveId: string): boolean {
  switch (objectiveId) {
    case 'obj_primeiro_passo':
      return gameData.completedActions.length >= 1;
    case 'obj_trabalho_duro':
      return (gameData.stats.daysWorked || 0) >= 3;
    case 'obj_primeiro_milhar':
      return gameData.money >= 1000;
    case 'obj_energia_segura':
      return gameData.completedActions.includes('consertar_eletricidade');
    case 'obj_especializacao':
      return (gameData.specializedActionsCompleted?.length || 0) >= 1;
    case 'obj_pronto_operar':
      return gameData.currentStageId >= 5;
    case 'obj_primeira_venda':
      return (gameData.stats.businessCyclesRun || 0) >= 1;
    case 'obj_alta_reputacao':
      return (gameData.reputation ?? 50) >= 75;
    default:
      return false;
  }
}

export function getClaimableObjectives(gameData: GameSaveData): GameObjective[] {
  const claimed = new Set(gameData.claimedObjectiveIds || []);
  return GAME_OBJECTIVES.filter((obj) => !claimed.has(obj.id) && isObjectiveAchieved(gameData, obj.id));
}

export function canLevelUpBusiness(gameData: GameSaveData): boolean {
  const currentLevel = gameData.businessLevel || 1;
  if (currentLevel >= 5) return false;
  const next = BUSINESS_LEVELS[currentLevel + 1];
  if (!next) return false;
  return (
    (gameData.purchasedUpgrades?.length || 0) >= next.requiredUpgradesCount &&
    (gameData.stats.businessCyclesRun || 0) >= next.requiredOrdersCount &&
    (gameData.reputation ?? 50) >= next.requiredReputation &&
    gameData.money >= next.upgradeCost
  );
}

/**
 * Calcula o resultado financeiro e de reputação quando um balconista 3D
 * conclui um atendimento no balcão durante o expediente.
 */
export function computeStaffOrderResult(
  order: CustomerOrder,
  staffBaseScore: number,
  staffName: string,
  bonuses: BusinessBonuses,
  eventRepMultiplier = 1
): MinigameResult {
  const clampedRaw = Math.max(60, Math.min(95, Math.round(staffBaseScore)));
  const boostedScore = Math.min(100, clampedRaw + bonuses.qualityBonusPoints);
  const goodThreshold = order.minScoreForSuccess;
  const excellentThreshold = Math.min(92, Math.max(82, goodThreshold + 12));
  const totalRepGainMult = eventRepMultiplier * (bonuses.reputationGainMultiplier ?? 1);

  let band: MinigameBand = 'bom';
  let tipAmount = 0;
  let wasteCost = 0;
  let reputationChange = 0;
  let feedbackMessage = '';

  if (boostedScore >= excellentThreshold) {
    band = 'excelente';
    // Equipe entrega atendimento excelente (75% da gorjeta máxima manual para manter o minigame do jogador ainda mais lucrativo)
    tipAmount = Math.round(order.tipMax * 0.75 * (boostedScore / 100) * bonuses.tipMultiplier);
    reputationChange = Math.max(1, Math.round((order.repGainOnSuccess + 1) * totalRepGainMult));
    feedbackMessage = `${staffName} concluiu o atendimento de ${order.customerName} com excelência no balcão 3D!`;
  } else if (boostedScore >= goodThreshold) {
    band = 'bom';
    tipAmount = Math.round(order.tipMax * 0.3 * bonuses.tipMultiplier);
    reputationChange = Math.max(1, Math.round(order.repGainOnSuccess * totalRepGainMult));
    feedbackMessage = `${staffName} atendeu ${order.customerName} no balcão com boa qualidade.`;
  } else {
    band = 'ruim';
    wasteCost = Math.round(order.suppliesCost * 0.3 * (1 - bonuses.wasteReductionRatio));
    reputationChange = -Math.max(
      1,
      Math.round(order.repLossOnFailure * 0.5 * (1 - (bonuses.reputationLossReductionRatio ?? 0)))
    );
    feedbackMessage = `${staffName} teve dificuldade com a exigência de ${order.customerName} (${boostedScore}/100).`;
  }

  const marginBonus = band !== 'ruim' ? Math.round(order.budget * bonuses.netMarginBonusRatio) : 0;
  const grossRevenue = addMoney(addMoney(order.budget, tipAmount), marginBonus);
  const netProfit = subtractMoney(subtractMoney(grossRevenue, order.suppliesCost), wasteCost);

  return {
    score: boostedScore,
    band,
    grossRevenue,
    netProfit,
    tipAmount,
    suppliesCost: order.suppliesCost,
    wasteCost,
    reputationChange,
    feedbackMessage,
  };
}
