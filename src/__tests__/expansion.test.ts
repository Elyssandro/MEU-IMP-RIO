/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  BRANCH_CATALOG,
  CAMPAIGN_CHAPTERS,
  computeMarketShare,
  computeTotalDailyBranchIncome,
  DEFAULT_SHOP_CUSTOMIZATION,
  getBranchDailyProfit,
  getBranchUpgradeCost,
  getClaimableCampaignChapters,
  getEffectiveSupplyPackCost,
  isCampaignChapterCompleted,
  SUPPLY_PACKS,
} from '../game/expansion';
import {
  applyStockSuppliesSavings,
  computeBusinessBonuses,
  computeDailyClosing,
} from '../game/economy';
import { generateDailyOrders } from '../game/constants';
import { CURRENT_SAVE_VERSION, migrateAndValidateSave } from '../services/saveSchema';
import { CustomerOrder, GameSaveData } from '../types/game';

function makeBaseSave(overrides: Partial<GameSaveData> = {}): GameSaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    playerName: 'Carlos Silva',
    businessName: 'Express Art Gráfica',
    chosenEnterpriseId: 'grafica',
    money: 1500,
    reputation: 60,
    day: 5,
    month: 1,
    year: 2026,
    currentStageId: 5,
    completedActions: [
      'fazer_limpeza',
      'retirar_entulho',
      'consertar_eletricidade',
      'reparar_paredes',
      'pintar_imovel',
      'trocar_portas_janelas',
      'restaurar_piso',
      'restaurar_fachada',
    ],
    specializedActionsCompleted: ['spec_grafica'],
    loans: [],
    claimedObjectiveIds: [],
    businessLevel: 3,
    purchasedUpgrades: [],
    unlockedSkills: [],
    hiredStaff: [],
    activeOrders: [],
    activeEventId: null,
    ordersCompletedToday: 0,
    history: [],
    lastSavedAt: new Date().toISOString(),
    stats: {
      totalEarnedFromJobs: 0,
      totalEarnedFromBusiness: 1200,
      totalSpentOnRenovation: 700,
      totalSpentOnSupplies: 150,
      totalSpentOnUpgrades: 0,
      totalSpentOnWages: 0,
      totalLoansTaken: 0,
      daysWorked: 0,
      renovationDays: 5,
      businessCyclesRun: 4,
      customersServed: 6,
      perfectMinigamesCount: 2,
    },
    ...overrides,
  };
}

describe('Expansão de Filiais, Concorrência, Precificação, Estoque e Campanha', () => {
  it('calcula lucro diário real de filiais por porte e credita no fechamento do dia', () => {
    const branchA = BRANCH_CATALOG[0];
    const branchB = BRANCH_CATALOG[1];

    expect(getBranchDailyProfit(branchA, 1)).toBe(branchA.baseDailyNetProfit);
    expect(getBranchDailyProfit(branchA, 2)).toBeGreaterThan(branchA.baseDailyNetProfit);
    expect(getBranchDailyProfit(branchA, 3)).toBeGreaterThan(getBranchDailyProfit(branchA, 2));
    expect(getBranchUpgradeCost(branchA, 2)).toBeGreaterThan(getBranchUpgradeCost(branchA, 1));

    const ownedBranches = [
      { id: branchA.id, tier: 2 as const, openedOnDay: 4 },
      { id: branchB.id, tier: 1 as const, openedOnDay: 6 },
    ];
    const expectedIncome =
      getBranchDailyProfit(branchA, 2) + getBranchDailyProfit(branchB, 1);
    expect(computeTotalDailyBranchIncome(ownedBranches)).toBe(expectedIncome);

    const closing = computeDailyClosing(
      {
        money: 500,
        reputation: 70,
        loans: [],
        completedActions: ['consertar_eletricidade'],
        purchasedUpgrades: [],
        unlockedSkills: [],
        hiredStaff: [],
        ownedBranches,
        businessLevel: 3,
      },
      null
    );

    expect(closing.branchNetIncome).toBe(expectedIncome);
    expect(closing.resultingBalance).toBe(500 + expectedIncome - 10);
  });

  it('calcula fatia de mercado dinâmica frente aos 3 concorrentes do bairro', () => {
    const earlyGame = makeBaseSave({
      day: 2,
      reputation: 50,
      businessLevel: 1,
      ownedBranches: [],
      pricingStrategy: 'equilibrado',
    });
    const earlyShare = computeMarketShare(earlyGame);
    expect(earlyShare.rivals).toHaveLength(3);
    const totalEarly =
      earlyShare.playerSharePercent +
      earlyShare.rivals.reduce((acc, r) => acc + r.sharePercent, 0);
    expect(totalEarly).toBeGreaterThanOrEqual(98);
    expect(totalEarly).toBeLessThanOrEqual(102);

    const dominantGame = makeBaseSave({
      day: 12,
      reputation: 95,
      businessLevel: 5,
      purchasedUpgrades: ['upg_mkt_trafego_pago', 'upg_mkt_fachada_led'],
      unlockedSkills: ['skill_mkt_autoridade_marca', 'skill_frq_rede_unidades'],
      hiredStaff: ['staff_balconista_1', 'staff_auxiliar_1'],
      ownedBranches: BRANCH_CATALOG.slice(0, 3).map((b) => ({
        id: b.id,
        tier: 3 as const,
        openedOnDay: 8,
      })),
      pricingStrategy: 'economico',
    });
    const dominantShare = computeMarketShare(dominantGame);
    expect(dominantShare.playerSharePercent).toBeGreaterThan(earlyShare.playerSharePercent);
    expect(dominantShare.playerRank).toBe(1);
    expect(dominantShare.demandBonusFromDominance).toBeGreaterThan(0);
  });

  it('aplica precificação dinâmica (Econômico vs Premium) e desconto de 65% do estoque de insumos', () => {
    const ecoBonuses = computeBusinessBonuses(2, [], [], [], 'economico', 0);
    const eqBonuses = computeBusinessBonuses(2, [], [], [], 'equilibrado', 0);
    const premBonuses = computeBusinessBonuses(2, [], [], [], 'premium', 0);

    expect(ecoBonuses.dailyOrderLimit).toBe(eqBonuses.dailyOrderLimit + 1);
    expect(premBonuses.demandMultiplier).toBeGreaterThan(eqBonuses.demandMultiplier);
    expect(ecoBonuses.demandMultiplier).toBeLessThan(eqBonuses.demandMultiplier);
    expect(premBonuses.tipMultiplier).toBeGreaterThan(eqBonuses.tipMultiplier);

    const ecoOrders = generateDailyOrders('grafica', 2, 65, [], null, [], [], 'economico', 0);
    const premOrders = generateDailyOrders('grafica', 2, 65, [], null, [], [], 'premium', 0);
    const avgEco = ecoOrders.reduce((a, o) => a + o.budget, 0) / ecoOrders.length;
    const avgPrem = premOrders.reduce((a, o) => a + o.budget, 0) / premOrders.length;
    expect(avgPrem).toBeGreaterThan(avgEco);

    const sampleOrder: CustomerOrder = {
      id: 'ord_stock_test',
      enterpriseId: 'grafica',
      customerName: 'Marina',
      customerType: 'Comerciante',
      title: 'Banners Promocionais',
      description: 'Pedido com estoque',
      budget: 240,
      suppliesCost: 100,
      tipMax: 30,
      minScoreForSuccess: 60,
      repGainOnSuccess: 3,
      repLossOnFailure: 3,
      tolerance: 'Padrão',
    };

    const withoutStock = applyStockSuppliesSavings(sampleOrder, 0);
    expect(withoutStock.stockConsumed).toBe(false);
    expect(withoutStock.effectiveOrder.suppliesCost).toBe(100);

    const withStock = applyStockSuppliesSavings(sampleOrder, 4);
    expect(withStock.stockConsumed).toBe(true);
    expect(withStock.stockSavedAmount).toBe(65);
    expect(withStock.effectiveOrder.suppliesCost).toBe(35);

    expect(getEffectiveSupplyPackCost(SUPPLY_PACKS[0], 0.2, null)).toBeLessThan(
      SUPPLY_PACKS[0].baseCost
    );
  });

  it('acompanha a progressão dos 5 capítulos da Campanha de Franquias corretamente', () => {
    expect(CAMPAIGN_CHAPTERS).toHaveLength(5);

    const chapter1Only = makeBaseSave({
      currentStageId: 5,
      specializedActionsCompleted: ['spec_grafica'],
      businessLevel: 1,
      ownedBranches: [],
      claimedCampaignChapterIds: [],
    });
    expect(isCampaignChapterCompleted(chapter1Only, CAMPAIGN_CHAPTERS[0].id)).toBe(true);
    expect(isCampaignChapterCompleted(chapter1Only, CAMPAIGN_CHAPTERS[4].id)).toBe(false);
    expect(getClaimableCampaignChapters(chapter1Only).map((c) => c.id)).toContain(
      'camp_ch1_inauguracao'
    );

    const franchiseEmpire = makeBaseSave({
      currentStageId: 5,
      specializedActionsCompleted: ['spec_grafica'],
      businessLevel: 5,
      reputation: 92,
      suppliesStock: 10,
      hiredStaff: ['staff_balconista_1', 'staff_auxiliar_1'],
      unlockedSkills: ['skill_frq_manual_padroes', 'skill_frq_licenciamento_marca'],
      ownedBranches: BRANCH_CATALOG.map((b) => ({
        id: b.id,
        tier: 2 as const,
        openedOnDay: 10,
      })),
      stats: {
        ...makeBaseSave().stats,
        customersServed: 25,
      },
      claimedCampaignChapterIds: [],
    });
    for (const ch of CAMPAIGN_CHAPTERS) {
      expect(isCampaignChapterCompleted(franchiseEmpire, ch.id), ch.id).toBe(true);
    }
    expect(getClaimableCampaignChapters(franchiseEmpire)).toHaveLength(5);
  });

  it('preserva saves antigos e valida corretamente novos campos de expansão e customização 3D', () => {
    const legacy = makeBaseSave();
    delete legacy.pricingStrategy;
    delete legacy.suppliesStock;
    delete legacy.ownedBranches;
    delete legacy.shopCustomization;
    delete legacy.claimedCampaignChapterIds;

    const migratedLegacy = migrateAndValidateSave(legacy);
    expect(migratedLegacy).not.toBeNull();
    expect(migratedLegacy!.businessName).toBe('Express Art Gráfica');

    const modern = makeBaseSave({
      pricingStrategy: 'premium',
      suppliesStock: 9,
      ownedBranches: [{ id: 'branch_galeria_central', tier: 2, openedOnDay: 6 }],
      claimedCampaignChapterIds: ['camp_ch1_inauguracao'],
      shopCustomization: {
        ...DEFAULT_SHOP_CUSTOMIZATION,
        wallColor: 'ardosia',
        accentColor: 'dourado',
        lightingMood: 'quente',
        floorFinish: 'madeira',
      },
    });

    const validatedModern = migrateAndValidateSave(modern);
    expect(validatedModern).not.toBeNull();
    expect(validatedModern!.pricingStrategy).toBe('premium');
    expect(validatedModern!.suppliesStock).toBe(9);
    expect(validatedModern!.ownedBranches).toHaveLength(1);
    expect(validatedModern!.ownedBranches![0].tier).toBe(2);
    expect(validatedModern!.shopCustomization?.wallColor).toBe('ardosia');
    expect(validatedModern!.shopCustomization?.lightingMood).toBe('quente');
  });
});
