/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PropertyStageId = 1 | 2 | 3 | 4 | 5;

export interface PropertyStageInfo {
  id: PropertyStageId;
  name: string;
  tagline: string;
  description: string;
  badgeColor: string;
}

export type RestorationActionId =
  | 'retirar_entulho'
  | 'fazer_limpeza'
  | 'reparar_paredes'
  | 'consertar_eletricidade'
  | 'restaurar_piso'
  | 'trocar_portas_janelas'
  | 'pintar_imovel'
  | 'restaurar_fachada';

export interface RestorationAction {
  id: RestorationActionId;
  name: string;
  category: 'Descarte' | 'Higienização' | 'Estrutura' | 'Instalações' | 'Acabamento' | 'Identidade';
  description: string;
  cost: number;
  prerequisites: RestorationActionId[];
  targetStage: PropertyStageId;
  visualEffectDescription: string;
  progressContribution: number;
}

export type EnterpriseId =
  | 'grafica'
  | 'assistencia'
  | 'roupas'
  | 'eletronicos'
  | 'padaria'
  | 'oficina'
  | 'estudio'
  | 'brinquedos'
  | 'marcenaria'
  | 'publicidade';

export interface SpecializedRenovation {
  id: string;
  name: string;
  cost: number;
  description: string;
  visualEffectDescription: string;
  prerequisiteActionId: RestorationActionId;
}

export interface EnterpriseDefinition {
  id: EnterpriseId;
  name: string;
  category: string;
  description: string;
  iconName: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil' | 'Desafiador';
  difficultyStars: number;
  estimatedInvestment: number;
  revenuePotential: 'Moderado' | 'Alto' | 'Muito Alto' | 'Massivo';
  targetAudience: string;
  keyEquipments: string[];
  neededMaterials: string[];
  coreProcessSteps: string[];
  specializedRenovation: SpecializedRenovation;
  operationalMechanic: {
    operationName: string;
    operationActionLabel: string;
    description: string;
    costPerCycle: number;
    baseRevenueMin: number;
    baseRevenueMax: number;
    materialsUsedText: string;
    metricLabel: string;
    narrativeSuccess: string;
  };
}

export type BusinessUpgradeCategory =
  | 'Equipamentos'
  | 'Estrutura'
  | 'Produção'
  | 'Atendimento'
  | 'Marketing'
  | 'Funcionários'
  | 'Tecnologia'
  | 'Expansão';

export interface BusinessUpgrade {
  id: string;
  name: string;
  category: BusinessUpgradeCategory;
  description: string;
  cost: number;
  minBusinessLevel: number;
  prerequisites: string[];
  benefits: string;
  qualityBonus: number; // Ex: +10% de precisão nos minigames
  dailyCost: number; // Ex: R$ 35/dia para salário de atendente
  customerDemandBonus: number; // Ex: +20% no valor dos pedidos recebidos
  applicableEnterprises?: EnterpriseId[];
}

export interface BusinessLevelInfo {
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  requiredUpgradesCount: number;
  requiredOrdersCount: number;
  requiredReputation: number;
  upgradeCost: number;
  maxDailyOrders: number;
}

export interface CustomerOrder {
  id: string;
  customerName: string;
  customerType: 'Estudante' | 'Comerciante' | 'Empresário' | 'Família' | 'Corporativo';
  title: string;
  description: string;
  budget: number; // Payout em R$
  suppliesCost: number; // Custo de materiais
  tolerance: 'Tolerante' | 'Padrão' | 'Exigente';
  minScoreForSuccess: number;
  tipMax: number;
  repGainOnSuccess: number;
  repLossOnFailure: number;
  enterpriseId: EnterpriseId;
}

export type MinigameBand = 'ruim' | 'bom' | 'excelente';

export interface MinigameResult {
  score: number; // 0 a 100
  band: MinigameBand;
  grossRevenue: number;
  netProfit: number;
  tipAmount: number;
  suppliesCost: number;
  wasteCost: number;
  reputationChange: number;
  feedbackMessage: string;
}

export interface TemporaryJob {
  id: string;
  title: string;
  employer: string;
  category: string;
  description: string;
  basePay: number;
  tipChance: number;
  maxTip: number;
  riskPenaltyChance?: number;
  narrativeOutcome: string;
}

export interface DailyEvent {
  id: string;
  title: string;
  description: string;
  tone: 'positive' | 'neutral' | 'warning';
  effectSummary: string;
  orderBudgetMultiplier?: number;
  suppliesCostMultiplier?: number;
  renovationCostMultiplier?: number;
  jobPayMultiplier?: number;
  reputationGainMultiplier?: number;
  extraUtilityCost?: number;
  minStage?: PropertyStageId;
  maxStage?: PropertyStageId;
}

export interface DayHistoryEntry {
  day: number;
  actionType: 'reforma' | 'trabalho' | 'empresa' | 'reforma_especial' | 'pedido_minigame' | 'descanso';
  title: string;
  description: string;
  financialChange: number;
  loanDeduction?: number;
  utilityDeduction?: number;
  wagesDeduction?: number;
  franchiseRoyaltyIncome?: number;
  missedLoanCount?: number;
  resultingBalance: number;
  reputationChange?: number;
  stageReached?: PropertyStageInfo;
  minigameScore?: number;
  minigameBand?: MinigameBand;
}

export interface LoanPlan {
  id: string;
  title: string;
  lender: string;
  amount: number;
  totalInstallments: number;
  dailyInstallment: number;
  totalRepayment: number;
  requirementsText: string;
  minReputation: number;
}

export interface ActiveLoan {
  id: string;
  title: string;
  originalAmount: number;
  remainingAmount: number;
  dailyInstallment: number;
  installmentsRemaining: number;
  totalPaid: number;
}

export interface GameObjective {
  id: string;
  title: string;
  description: string;
  rewardMoney: number;
  rewardReputation: number;
  category: 'Início' | 'Infraestrutura' | 'Negócio' | 'Financeiro';
}

export interface GameSaveData {
  version: string;
  playerName: string;
  businessName: string;
  chosenEnterpriseId: EnterpriseId;
  money: number;
  reputation: number; // 0 a 100
  day: number;
  month: number;
  year: number;
  currentStageId: PropertyStageId;
  completedActions: RestorationActionId[];
  specializedActionsCompleted: string[];
  loans: ActiveLoan[];
  claimedObjectiveIds: string[];
  businessLevel: 1 | 2 | 3 | 4 | 5;
  purchasedUpgrades: string[];
  unlockedSkills: string[];
  hiredStaff: string[];
  shopLayoutSlots?: string[];
  activeOrders: CustomerOrder[];
  activeEventId?: string | null;
  ordersCompletedToday?: number;
  history: DayHistoryEntry[];
  lastSavedAt: string;
  stats: {
    totalEarnedFromJobs: number;
    totalEarnedFromBusiness: number;
    totalSpentOnRenovation: number;
    totalSpentOnSupplies: number;
    totalSpentOnUpgrades: number;
    totalSpentOnWages: number;
    totalLoansTaken: number;
    daysWorked: number;
    renovationDays: number;
    businessCyclesRun: number;
    customersServed: number;
    perfectMinigamesCount: number;
  };
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export type EntrepreneurSkillCategory =
  | 'Administração'
  | 'Vendas'
  | 'Marketing'
  | 'Logística Avançada'
  | 'Gestão de Franquias';

export interface EntrepreneurSkill {
  id: string;
  category: EntrepreneurSkillCategory;
  tier: 1 | 2 | 3;
  name: string;
  description: string;
  cost: number;
  prerequisites: string[];
  icon: string;
  effectText: string;
}

export type StaffRole = 'balconista' | 'auxiliar';

export interface StaffCandidate {
  id: string;
  name: string;
  role: StaffRole;
  roleTitle: string;
  description: string;
  workstationLabel: string;
  hiringCost: number;
  dailySalary: number;
  minBusinessLevel: 1 | 2 | 3 | 4 | 5;
  benefits: string;
  qualityBonus: number;
  extraDailyOrders: number;
  tipBonusRatio: number;
  suppliesDiscountRatio: number;
  wasteReductionRatio: number;
  shirtAccentHex: number;
  skinHex: number;
  hairHex: number;
}
