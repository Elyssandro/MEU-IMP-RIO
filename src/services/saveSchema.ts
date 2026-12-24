/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { z } from 'zod';
import {
  EnterpriseId,
  GameSaveData,
  PropertyStageId,
  RestorationActionId,
} from '../types/game';
import {
  INITIAL_MONEY,
  INITIAL_REPUTATION,
  generateDailyOrders,
} from '../game/constants';
import { fromCents, toCents } from '../game/money';

export const CURRENT_SAVE_VERSION = '0.3.0';

export const ENTERPRISE_IDS = [
  'grafica',
  'assistencia',
  'roupas',
  'eletronicos',
  'padaria',
  'oficina',
  'estudio',
  'brinquedos',
  'marcenaria',
  'publicidade',
] as const;

export const RESTORATION_ACTION_IDS = [
  'retirar_entulho',
  'fazer_limpeza',
  'reparar_paredes',
  'consertar_eletricidade',
  'restaurar_piso',
  'trocar_portas_janelas',
  'pintar_imovel',
  'restaurar_fachada',
] as const;

const ActiveLoanSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  originalAmount: z.number().nonnegative(),
  remainingAmount: z.number().nonnegative(),
  dailyInstallment: z.number().nonnegative(),
  installmentsRemaining: z.number().int().nonnegative(),
  totalPaid: z.number().nonnegative(),
});

const CustomerOrderSchema = z.object({
  id: z.string().min(1),
  customerName: z.string().min(1),
  customerType: z.enum(['Estudante', 'Comerciante', 'Empresário', 'Família', 'Corporativo']),
  title: z.string().min(1),
  description: z.string(),
  budget: z.number().nonnegative(),
  suppliesCost: z.number().nonnegative(),
  tolerance: z.enum(['Tolerante', 'Padrão', 'Exigente']),
  minScoreForSuccess: z.number().min(0).max(100),
  tipMax: z.number().nonnegative(),
  repGainOnSuccess: z.number().nonnegative(),
  repLossOnFailure: z.number().nonnegative(),
  enterpriseId: z.enum(ENTERPRISE_IDS),
});

const PropertyStageInfoSchema = z.object({
  id: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  name: z.string(),
  tagline: z.string(),
  description: z.string(),
  badgeColor: z.string(),
});

const DayHistoryEntrySchema = z.object({
  day: z.number().int().positive(),
  actionType: z.enum([
    'reforma',
    'trabalho',
    'empresa',
    'reforma_especial',
    'pedido_minigame',
    'descanso',
  ]),
  title: z.string(),
  description: z.string(),
  financialChange: z.number(),
  loanDeduction: z.number().optional(),
  utilityDeduction: z.number().optional(),
  wagesDeduction: z.number().optional(),
  franchiseRoyaltyIncome: z.number().nonnegative().optional(),
  branchNetIncome: z.number().nonnegative().optional(),
  missedLoanCount: z.number().int().nonnegative().optional(),
  resultingBalance: z.number(),
  reputationChange: z.number().optional(),
  stageReached: PropertyStageInfoSchema.optional(),
  minigameScore: z.number().optional(),
  minigameBand: z.enum(['ruim', 'bom', 'excelente']).optional(),
});

const OwnedBranchSchema = z.object({
  id: z.string().min(1),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  openedOnDay: z.number().int().positive(),
  operationFocus: z.enum(['padrao', 'foco_lucro', 'foco_mercado']).optional(),
});

const OwnedFranchiseSchema = z.object({
  id: z.string().min(1),
  openedOnDay: z.number().int().positive(),
  royaltyPolicy: z.enum(['expansao', 'padrao', 'maximo']),
  supportLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

const ShopCustomizationSchema = z.object({
  wallColor: z.enum(['padrao', 'areia', 'ardosia', 'esmeralda', 'terracota', 'azul_noite']),
  accentColor: z.enum(['segmento', 'esmeralda', 'dourado', 'azul_ceo', 'coral', 'violeta']),
  lightingMood: z.enum(['natural', 'quente', 'galeria', 'neon']),
  floorFinish: z.enum(['padrao', 'marmore', 'madeira', 'cimento']),
  facadeStyle: z
    .enum(['classica', 'vidro_executivo', 'industrial_urbano', 'boutique_premium'])
    .optional(),
  signageStyle: z
    .enum(['padrao', 'neon_urbano', 'letras_caixa_ouro', 'painel_led_digital', 'madeira_artesanal'])
    .optional(),
  showcaseStyle: z
    .enum(['padrao', 'vitrine_ofertas', 'vitrine_tech', 'vitrine_familia', 'vitrine_luxo'])
    .optional(),
});

const StatsSchema = z.object({
  totalEarnedFromJobs: z.number().nonnegative().default(0),
  totalEarnedFromBusiness: z.number().nonnegative().default(0),
  totalSpentOnRenovation: z.number().nonnegative().default(0),
  totalSpentOnSupplies: z.number().nonnegative().default(0),
  totalSpentOnUpgrades: z.number().nonnegative().default(0),
  totalSpentOnWages: z.number().nonnegative().default(0),
  totalLoansTaken: z.number().int().nonnegative().default(0),
  daysWorked: z.number().int().nonnegative().default(0),
  renovationDays: z.number().int().nonnegative().default(0),
  businessCyclesRun: z.number().int().nonnegative().default(0),
  customersServed: z.number().int().nonnegative().default(0),
  perfectMinigamesCount: z.number().int().nonnegative().default(0),
});

export const GameSaveSchema = z.object({
  version: z.string().min(1),
  playerName: z.string().trim().min(1).max(60),
  businessName: z.string().trim().min(1).max(60),
  chosenEnterpriseId: z.enum(ENTERPRISE_IDS),
  money: z.number().finite().min(0),
  reputation: z.number().min(0).max(100),
  day: z.number().int().positive(),
  month: z.number().int().positive(),
  year: z.number().int().min(2020),
  currentStageId: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  completedActions: z.array(z.enum(RESTORATION_ACTION_IDS)),
  specializedActionsCompleted: z.array(z.string()),
  loans: z.array(ActiveLoanSchema),
  claimedObjectiveIds: z.array(z.string()),
  businessLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  purchasedUpgrades: z.array(z.string()),
  unlockedSkills: z.array(z.string()).default([]),
  hiredStaff: z.array(z.string()).default([]),
  shopLayoutSlots: z.array(z.string()).optional(),
  pricingStrategy: z.enum(['economico', 'equilibrado', 'premium']).optional(),
  suppliesStock: z.number().int().nonnegative().optional(),
  ownedBranches: z.array(OwnedBranchSchema).optional(),
  ownedFranchises: z.array(OwnedFranchiseSchema).optional(),
  claimedCampaignChapterIds: z.array(z.string()).optional(),
  shopCustomization: ShopCustomizationSchema.optional(),
  activeOrders: z.array(CustomerOrderSchema),
  activeEventId: z.string().nullable().optional(),
  ordersCompletedToday: z.number().int().nonnegative().optional(),
  history: z.array(DayHistoryEntrySchema),
  lastSavedAt: z.string(),
  stats: StatsSchema,
});

export const SaveBackupEnvelopeSchema = z.object({
  app: z.literal('MEU_IMPERIO'),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string(),
  save: z.unknown(),
});

function clampStage(val: unknown): PropertyStageId {
  const n = Number(val);
  if (n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 1;
}

function clampBusinessLevel(val: unknown): 1 | 2 | 3 | 4 | 5 {
  const n = Number(val);
  if (n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 1;
}

function sanitizeEnterpriseId(val: unknown): EnterpriseId {
  if (typeof val === 'string' && (ENTERPRISE_IDS as readonly string[]).includes(val)) {
    return val as EnterpriseId;
  }
  return 'grafica';
}

function sanitizeActions(val: unknown): RestorationActionId[] {
  if (!Array.isArray(val)) return [];
  const valid = new Set<string>(RESTORATION_ACTION_IDS);
  const seen = new Set<RestorationActionId>();
  for (const item of val) {
    if (typeof item === 'string' && valid.has(item)) {
      seen.add(item as RestorationActionId);
    }
  }
  return Array.from(seen);
}

/**
 * Migra e sanitiza saves de versões anteriores (0.1.0, 0.2.0) ou dados parciais
 * para o formato atual validado por Zod sem perda de progresso.
 */
export function migrateAndValidateSave(raw: unknown): GameSaveData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Arquivo de salvamento inválido ou vazio.');
  }

  const obj = raw as Record<string, unknown>;
  const chosenEnterpriseId = sanitizeEnterpriseId(obj.chosenEnterpriseId);
  const businessLevel = clampBusinessLevel(obj.businessLevel);
  const reputation =
    typeof obj.reputation === 'number' && Number.isFinite(obj.reputation)
      ? Math.max(0, Math.min(100, Math.round(obj.reputation)))
      : INITIAL_REPUTATION;

  const rawMoney =
    typeof obj.money === 'number' && Number.isFinite(obj.money)
      ? Math.max(0, fromCents(toCents(obj.money)))
      : INITIAL_MONEY;

  const rawDay =
    typeof obj.day === 'number' && Number.isFinite(obj.day) && obj.day >= 1
      ? Math.floor(obj.day)
      : 1;

  const rawStats = (obj.stats && typeof obj.stats === 'object'
    ? obj.stats
    : {}) as Record<string, unknown>;

  const numOrZero = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? fromCents(toCents(v)) : 0;
  const intOrZero = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;

  const existingOrders = Array.isArray(obj.activeOrders) ? obj.activeOrders : [];
  const parsedOrders = existingOrders
    .map((o) => CustomerOrderSchema.safeParse(o))
    .filter((r) => r.success)
    .map((r) => r.data);

  const candidate = {
    version: CURRENT_SAVE_VERSION,
    playerName:
      typeof obj.playerName === 'string' && obj.playerName.trim().length > 0
        ? obj.playerName.trim().slice(0, 60)
        : 'Empreendedor',
    businessName:
      typeof obj.businessName === 'string' && obj.businessName.trim().length > 0
        ? obj.businessName.trim().slice(0, 60)
        : 'Meu Império',
    chosenEnterpriseId,
    money: rawMoney,
    reputation,
    day: rawDay,
    month:
      typeof obj.month === 'number' && Number.isFinite(obj.month) && obj.month >= 1
        ? Math.floor(obj.month)
        : Math.floor((rawDay - 1) / 30) + 1,
    year:
      typeof obj.year === 'number' && Number.isFinite(obj.year) && obj.year >= 2020
        ? Math.floor(obj.year)
        : 2026,
    currentStageId: clampStage(obj.currentStageId),
    completedActions: sanitizeActions(obj.completedActions),
    specializedActionsCompleted: Array.isArray(obj.specializedActionsCompleted)
      ? obj.specializedActionsCompleted.filter((x): x is string => typeof x === 'string')
      : [],
    loans: Array.isArray(obj.loans)
      ? obj.loans
          .map((l) => ActiveLoanSchema.safeParse(l))
          .filter((r) => r.success)
          .map((r) => r.data)
      : [],
    claimedObjectiveIds: Array.isArray(obj.claimedObjectiveIds)
      ? obj.claimedObjectiveIds.filter((x): x is string => typeof x === 'string')
      : [],
    businessLevel,
    purchasedUpgrades: Array.isArray(obj.purchasedUpgrades)
      ? obj.purchasedUpgrades.filter((x): x is string => typeof x === 'string')
      : [],
    unlockedSkills: Array.isArray(obj.unlockedSkills)
      ? obj.unlockedSkills.filter((x): x is string => typeof x === 'string')
      : [],
    hiredStaff: Array.isArray(obj.hiredStaff)
      ? obj.hiredStaff.filter((x): x is string => typeof x === 'string')
      : [],
    shopLayoutSlots: Array.isArray(obj.shopLayoutSlots)
      ? obj.shopLayoutSlots.filter((x): x is string => typeof x === 'string')
      : undefined,
    pricingStrategy:
      obj.pricingStrategy === 'economico' ||
      obj.pricingStrategy === 'equilibrado' ||
      obj.pricingStrategy === 'premium'
        ? obj.pricingStrategy
        : undefined,
    suppliesStock:
      typeof obj.suppliesStock === 'number' && Number.isFinite(obj.suppliesStock) && obj.suppliesStock >= 0
        ? Math.floor(obj.suppliesStock)
        : undefined,
    ownedBranches: Array.isArray(obj.ownedBranches)
      ? obj.ownedBranches
          .map((b) => OwnedBranchSchema.safeParse(b))
          .filter((r) => r.success)
          .map((r) => r.data)
      : undefined,
    ownedFranchises: Array.isArray(obj.ownedFranchises)
      ? obj.ownedFranchises
          .map((f) => OwnedFranchiseSchema.safeParse(f))
          .filter((r) => r.success)
          .map((r) => r.data)
      : undefined,
    claimedCampaignChapterIds: Array.isArray(obj.claimedCampaignChapterIds)
      ? obj.claimedCampaignChapterIds.filter((x): x is string => typeof x === 'string')
      : undefined,
    shopCustomization: ShopCustomizationSchema.safeParse(obj.shopCustomization).success
      ? ShopCustomizationSchema.parse(obj.shopCustomization)
      : undefined,
    activeOrders:
      parsedOrders.length > 0
        ? parsedOrders
        : generateDailyOrders(chosenEnterpriseId, businessLevel, reputation),
    activeEventId:
      typeof obj.activeEventId === 'string' && obj.activeEventId.length > 0
        ? obj.activeEventId
        : null,
    ordersCompletedToday: intOrZero(obj.ordersCompletedToday),
    history: Array.isArray(obj.history)
      ? obj.history
          .map((h) => DayHistoryEntrySchema.safeParse(h))
          .filter((r) => r.success)
          .map((r) => r.data)
      : [],
    lastSavedAt:
      typeof obj.lastSavedAt === 'string' && obj.lastSavedAt.length > 0
        ? obj.lastSavedAt
        : new Date().toISOString(),
    stats: {
      totalEarnedFromJobs: numOrZero(rawStats.totalEarnedFromJobs),
      totalEarnedFromBusiness: numOrZero(rawStats.totalEarnedFromBusiness),
      totalSpentOnRenovation: numOrZero(rawStats.totalSpentOnRenovation),
      totalSpentOnSupplies: numOrZero(rawStats.totalSpentOnSupplies),
      totalSpentOnUpgrades: numOrZero(rawStats.totalSpentOnUpgrades),
      totalSpentOnWages: numOrZero(rawStats.totalSpentOnWages),
      totalLoansTaken: intOrZero(rawStats.totalLoansTaken),
      daysWorked: intOrZero(rawStats.daysWorked),
      renovationDays: intOrZero(rawStats.renovationDays),
      businessCyclesRun: intOrZero(rawStats.businessCyclesRun),
      customersServed: intOrZero(rawStats.customersServed),
      perfectMinigamesCount: intOrZero(rawStats.perfectMinigamesCount),
    },
  };

  const result = GameSaveSchema.safeParse(candidate);
  if (!result.success) {
    throw new Error('Dados do salvamento não passaram na validação de integridade.');
  }

  return result.data as GameSaveData;
}
