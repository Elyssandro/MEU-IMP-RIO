/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ActiveLoan,
  DailyEvent,
  GameObjective,
  GameSaveData,
  PropertyStageId,
} from '../types/game';
import {
  BUSINESS_LEVELS,
  BUSINESS_UPGRADES,
  DAILY_EVENTS,
  GAME_OBJECTIVES,
} from './constants';
import { addMoney, clampNonNegativeMoney, multiplyMoney, subtractMoney } from './money';

export interface BusinessBonuses {
  qualityBonusPoints: number;
  demandMultiplier: number;
  suppliesDiscountRatio: number;
  tipMultiplier: number;
  netMarginBonusRatio: number;
  wasteReductionRatio: number;
  dailyOrderLimit: number;
  dailyWages: number;
  hasCorporateTraffic: boolean;
}

/**
 * Calcula todos os bônus reais concedidos pelo nível empresarial e melhorias adquiridas.
 */
export function computeBusinessBonuses(
  businessLevel: number,
  purchasedUpgrades: string[] = []
): BusinessBonuses {
  const owned = new Set(purchasedUpgrades);

  let rawQuality = 0;
  let totalDemandBonus = 0;
  let dailyWages = 0;

  for (const upgId of owned) {
    const found = BUSINESS_UPGRADES.find((u) => u.id === upgId);
    if (!found) continue;
    rawQuality += found.qualityBonus;
    totalDemandBonus += found.customerDemandBonus;
    dailyWages = addMoney(dailyWages, found.dailyCost);
  }

  // Pontos de qualidade reais (0 a 25) somados à nota 0..100 nos minigames
  const levelQuality = Math.max(0, businessLevel - 1) * 3;
  const upgradeQuality = Math.round(rawQuality * 0.2);
  const qualityBonusPoints = Math.min(25, levelQuality + upgradeQuality);

  const demandMultiplier = Number((1 + totalDemandBonus / 250).toFixed(3));
  const suppliesDiscountRatio = owned.has('upg_prod_estoque_atacado') ? 0.25 : 0;
  const tipMultiplier = Number(
    (
      1 +
      (owned.has('upg_atend_balcao_lounge') ? 0.25 : 0) +
      (owned.has('upg_atend_totem_digital') ? 0.15 : 0)
    ).toFixed(2)
  );
  const netMarginBonusRatio = Number(
    (
      (owned.has('upg_prod_linha_otimizada') ? 0.12 : 0) +
      (owned.has('upg_tec_pdv_cloud') ? 0.08 : 0)
    ).toFixed(2)
  );
  const wasteReductionRatio = Number(
    (
      (owned.has('upg_equip_calibrador') ? 0.3 : 0) +
      (owned.has('upg_tec_pdv_cloud') ? 0.2 : 0)
    ).toFixed(2)
  );

  // Capacidade de pedidos executáveis no mesmo dia
  const baseLimit = businessLevel >= 5 ? 3 : businessLevel >= 3 ? 2 : 1;
  const dailyOrderLimit = Math.min(4, baseLimit + (owned.has('upg_exp_deposito_anexo') ? 1 : 0));

  return {
    qualityBonusPoints,
    demandMultiplier,
    suppliesDiscountRatio,
    tipMultiplier,
    netMarginBonusRatio,
    wasteReductionRatio,
    dailyOrderLimit,
    dailyWages,
    hasCorporateTraffic: owned.has('upg_mkt_trafego_pago'),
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
  totalDeductions: number;
  missedLoanCount: number;
  reputationPenalty: number;
  updatedLoans: ActiveLoan[];
  resultingBalance: number;
  resultingReputation: number;
}

/**
 * Calcula e aplica todos os débitos fixos do fechamento diário de forma transparente.
 */
export function computeDailyClosing(
  gameData: Pick<
    GameSaveData,
    'money' | 'reputation' | 'loans' | 'completedActions' | 'purchasedUpgrades' | 'businessLevel'
  >,
  activeEvent: DailyEvent | null
): DailyClosingResult {
  let balance = gameData.money;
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
    const totalUtility = addMoney(baseUtility, extraUtility);
    utilityDeduction = Math.min(balance, totalUtility);
    balance = clampNonNegativeMoney(subtractMoney(balance, totalUtility));
  }

  const bonuses = computeBusinessBonuses(gameData.businessLevel || 1, gameData.purchasedUpgrades);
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
