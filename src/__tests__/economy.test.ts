/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  calculateEarlyLoanPayoff,
  computeBusinessBonuses,
  computeDailyClosing,
  computeSkillBonuses,
  computeStaffBonuses,
  computeStaffOrderResult,
  getEffectiveJobPay,
  getEffectiveRenovationCost,
  rollDailyEvent,
} from '../game/economy';
import {
  CUSTOMER_ORDER_TEMPLATES,
  DAILY_EVENTS,
  ENTREPRENEUR_SKILLS,
  STAFF_ROSTER,
  generateDailyOrders,
} from '../game/constants';
import { ENTERPRISE_IDS } from '../services/saveSchema';

describe('Motor Econômico, Melhorias, Eventos Diários e Fechamento', () => {
  it('garante pelo menos 4 templates distintos de pedidos para cada um dos 10 segmentos', () => {
    for (const id of ENTERPRISE_IDS) {
      const list = CUSTOMER_ORDER_TEMPLATES[id];
      expect(list, `Templates ausentes para ${id}`).toBeDefined();
      expect(list.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('calcula bônus reais de qualidade, demanda, desconto de insumos e capacidade diária', () => {
    const base = computeBusinessBonuses(1, []);
    expect(base.qualityBonusPoints).toBe(0);
    expect(base.dailyOrderLimit).toBe(3); // Nv.1 inicia com 3 atendimentos/dia balanceados
    expect(base.suppliesDiscountRatio).toBe(0);

    const upgraded = computeBusinessBonuses(3, [
      'upg_equip_calibrador',
      'upg_prod_estoque_atacado',
      'upg_atend_balcao_lounge',
      'upg_exp_deposito_anexo',
      'upg_func_ajudante',
    ]);
    expect(upgraded.qualityBonusPoints).toBeGreaterThanOrEqual(10);
    expect(upgraded.qualityBonusPoints).toBeLessThanOrEqual(25);
    expect(upgraded.suppliesDiscountRatio).toBe(0.25);
    expect(upgraded.tipMultiplier).toBeGreaterThan(1.2);
    expect(upgraded.dailyOrderLimit).toBe(7); // Nv.3 (5) + Depósito Anexo (1) + Assistente (1)
    expect(upgraded.dailyWages).toBe(61); // 0 + 0 + 6 + 20 + 35

    const maxed = computeBusinessBonuses(5, [
      'upg_func_ajudante',
      'upg_exp_deposito_anexo',
      'upg_atend_totem_digital',
    ]);
    expect(maxed.dailyOrderLimit).toBe(8); // Cap máximo saudável de 8 atendimentos/dia
  });

  it('aplica descontos de fornecedor atacadista e eventos de mercado nos pedidos gerados', () => {
    const evtFeira = DAILY_EVENTS.find((e) => e.id === 'evt_feira_bairro')!;
    const lv1Orders = generateDailyOrders('grafica', 1, 50, [], null);
    const normalOrders = generateDailyOrders('grafica', 2, 60, [], null);
    const boostedOrders = generateDailyOrders(
      'grafica',
      2,
      60,
      ['upg_prod_estoque_atacado', 'upg_mkt_trafego_pago', 'upg_func_ajudante'],
      evtFeira
    );

    expect(lv1Orders.length).toBeGreaterThanOrEqual(3);
    expect(normalOrders.length).toBeGreaterThanOrEqual(4);
    expect(boostedOrders.length).toBeGreaterThanOrEqual(5);

    const avgNormalBudget = normalOrders.reduce((a, b) => a + b.budget, 0) / normalOrders.length;
    const avgBoostedBudget = boostedOrders.reduce((a, b) => a + b.budget, 0) / boostedOrders.length;
    expect(avgBoostedBudget).toBeGreaterThan(avgNormalBudget);
  });

  it('calcula fechamento diário com parcelas, energia, folha e penalidade de atraso corretamente', () => {
    const evtEnergia = DAILY_EVENTS.find((e) => e.id === 'evt_bandeira_vermelha')!;
    const closingOk = computeDailyClosing(
      {
        money: 500,
        reputation: 60,
        loans: [
          {
            id: 'emprestimo_comunitario',
            title: 'Crédito Solidário',
            originalAmount: 400,
            remainingAmount: 450,
            dailyInstallment: 90,
            installmentsRemaining: 5,
            totalPaid: 0,
          },
        ],
        completedActions: ['consertar_eletricidade'],
        purchasedUpgrades: ['upg_func_ajudante'],
        businessLevel: 2,
      },
      evtEnergia
    );

    expect(closingOk.loanDeduction).toBe(90);
    expect(closingOk.utilityDeduction).toBe(22); // 10 base + 12 bandeira vermelha
    expect(closingOk.wagesDeduction).toBe(35);
    expect(closingOk.missedLoanCount).toBe(0);
    expect(closingOk.resultingBalance).toBe(353);
    expect(closingOk.updatedLoans[0].installmentsRemaining).toBe(4);

    // Teste de atraso sem saldo
    const closingMissed = computeDailyClosing(
      {
        money: 30,
        reputation: 60,
        loans: [
          {
            id: 'emprestimo_comunitario',
            title: 'Crédito Solidário',
            originalAmount: 400,
            remainingAmount: 450,
            dailyInstallment: 90,
            installmentsRemaining: 5,
            totalPaid: 0,
          },
        ],
        completedActions: [],
        purchasedUpgrades: [],
        businessLevel: 1,
      },
      null
    );

    expect(closingMissed.missedLoanCount).toBe(1);
    expect(closingMissed.reputationPenalty).toBe(5);
    expect(closingMissed.resultingReputation).toBe(55);
    expect(closingMissed.resultingBalance).toBe(30);
  });

  it('concede 10% de desconto na quitação antecipada de empréstimo e aplica descontos de eventos', () => {
    const payoff = calculateEarlyLoanPayoff({
      id: 'emprestimo_mei',
      title: 'Microcrédito MEI',
      originalAmount: 1000,
      remainingAmount: 800,
      dailyInstallment: 145,
      installmentsRemaining: 6,
      totalPaid: 360,
    });
    expect(payoff).toBe(720);

    const evtConstrucao = DAILY_EVENTS.find((e) => e.id === 'evt_mutirao_construcao')!;
    expect(getEffectiveRenovationCost(200, evtConstrucao)).toBe(170);

    const evtBicos = DAILY_EVENTS.find((e) => e.id === 'evt_feriado_bicos')!;
    expect(getEffectiveJobPay(120, evtBicos)).toBe(150);

    expect(rollDailyEvent(1, 1, () => 0.1)).toBeNull();
    expect(rollDailyEvent(2, 5, () => 0.2)).not.toBeNull();
  });

  it('aplica corretamente os bônus passivos da árvore de habilidades (5 ramos estratégicos)', () => {
    expect(ENTREPRENEUR_SKILLS).toHaveLength(15);

    const skills = computeSkillBonuses([
      'skill_adm_controle_caixa',
      'skill_adm_compras_estrategicas',
      'skill_vnd_negociacao',
      'skill_vnd_atendimento_premium',
      'skill_mkt_presenca_local',
      'skill_mkt_vitrine_magnetica',
    ]);

    expect(skills.fixedCostDiscountRatio).toBe(0.15);
    expect(skills.suppliesDiscountRatio).toBe(0.12);
    expect(skills.netMarginBonusRatio).toBe(0.08);
    expect(skills.tipBonusRatio).toBe(0.25);
    expect(skills.qualityBonusPoints).toBe(5);
    expect(skills.reputationGainBonusRatio).toBe(0.2);
    expect(skills.demandBonusRatio).toBe(0.12);

    const combined = computeBusinessBonuses(
      1,
      [],
      ['skill_adm_controle_caixa', 'skill_vnd_fechamento_alto_ticket', 'skill_mkt_autoridade_marca'],
      ['staff_balconista_1', 'staff_auxiliar_1']
    );

    expect(combined.dailyOrderLimit).toBe(5); // Nv.1 (3) + skill alto ticket (1) + balconista (1)
    expect(combined.qualityBonusPoints).toBe(9); // balconista (4) + auxiliar (5)
    expect(combined.suppliesDiscountRatio).toBe(0.1); // auxiliar 1 (-10%)
    expect(combined.reputationLossReductionRatio).toBe(0.35);
    // Folha bruta: 28 + 24 = 52; com -15% de Controle de Caixa = 44.20
    expect(combined.dailyWages).toBe(44.2);
  });

  it('calcula folha salarial e bônus de balconistas e auxiliares no fechamento diário', () => {
    expect(STAFF_ROSTER.filter((s) => s.role === 'balconista')).toHaveLength(2);
    expect(STAFF_ROSTER.filter((s) => s.role === 'auxiliar')).toHaveLength(2);

    const staffSummary = computeStaffBonuses(['staff_balconista_1', 'staff_auxiliar_2']);
    expect(staffSummary.balconistasCount).toBe(1);
    expect(staffSummary.auxiliaresCount).toBe(1);
    expect(staffSummary.dailyPayroll).toBe(68); // 28 + 40

    const closing = computeDailyClosing(
      {
        money: 400,
        reputation: 65,
        loans: [],
        completedActions: ['consertar_eletricidade'],
        purchasedUpgrades: [],
        unlockedSkills: ['skill_adm_controle_caixa', 'skill_adm_gestao_enxuta'], // -30% custos fixos
        hiredStaff: ['staff_balconista_1', 'staff_auxiliar_2'],
        businessLevel: 2,
      },
      null
    );

    expect(closing.utilityDeduction).toBe(7); // 10 * 0.70
    expect(closing.wagesDeduction).toBe(47.6); // 68 * 0.70
    expect(closing.resultingBalance).toBe(345.4);
  });

  it('calcula corretamente receita, gorjeta, insumos e reputação quando balconista atende na loja 3D', () => {
    const bonuses = computeBusinessBonuses(
      2,
      [],
      ['skill_vnd_negociacao', 'skill_mkt_presenca_local'],
      ['staff_balconista_1', 'staff_auxiliar_1']
    );
    const sampleOrder = {
      id: 'ord_staff_test',
      enterpriseId: 'grafica' as const,
      customerName: 'Ana Paula',
      customerType: 'Comerciante' as const,
      title: 'Cartões de Visita',
      description: 'Pedido de teste',
      budget: 200,
      suppliesCost: 50,
      tipMax: 40,
      minScoreForSuccess: 60,
      repGainOnSuccess: 3,
      repLossOnFailure: 3,
      tolerance: 'Padrão' as const,
    };

    const res = computeStaffOrderResult(sampleOrder, 84, 'Camila Rocha', bonuses, 1);
    expect(res.score).toBe(96); // 84 + 3 (Nv.2) + 4 (balconista) + 5 (auxiliar)
    expect(res.band).toBe('excelente');
    expect(res.grossRevenue).toBeGreaterThan(200); // inclui gorjeta e margem de Vendas
    expect(res.tipAmount).toBeGreaterThan(0);
    expect(res.suppliesCost).toBe(50);
    expect(res.netProfit).toBeGreaterThan(150);
    expect(res.reputationChange).toBeGreaterThanOrEqual(4);
  });

  it('aplica corretamente os ramos de Logística Avançada e Gestão de Franquias (velocidade 3D, teto 10 e royalties diários)', () => {
    const logisticsSkills = [
      'skill_log_cadeia_agil',
      'skill_log_estoque_inteligente',
      'skill_log_hub_distribuicao',
    ];
    const franchiseSkills = [
      'skill_frq_manual_padroes',
      'skill_frq_licenciamento_marca',
      'skill_frq_rede_unidades',
    ];

    const summary = computeSkillBonuses([...logisticsSkills, ...franchiseSkills]);
    expect(summary.suppliesDiscountRatio).toBe(0.2); // 0.10 + 0.10
    expect(summary.wasteReductionRatio).toBe(0.15);
    expect(summary.staffServiceSpeedBonusRatio).toBe(0.33); // 0.18 + 0.15
    expect(summary.extraDailyOrders).toBe(2);
    expect(summary.maxOrderLimitCapBonus).toBe(2);
    expect(summary.qualityBonusPoints).toBe(6);
    expect(summary.fixedCostDiscountRatio).toBe(0.1);
    expect(summary.demandBonusRatio).toBe(0.1);
    expect(summary.netMarginBonusRatio).toBe(0.16); // 0.06 + 0.10
    expect(summary.reputationGainBonusRatio).toBe(0.2);
    expect(summary.dailyFranchiseRoyalties).toBe(200); // 65 + 135

    const scaled = computeBusinessBonuses(
      5,
      ['upg_func_ajudante', 'upg_exp_deposito_anexo'],
      [...logisticsSkills, ...franchiseSkills],
      ['staff_balconista_1']
    );
    expect(scaled.dailyOrderLimit).toBe(10); // Teto ampliado para 10 com Centro de Distribuição Integrado
    expect(scaled.staffServiceSpeedBonusRatio).toBe(0.33);
    expect(scaled.dailyFranchiseRoyalties).toBe(200);

    const closing = computeDailyClosing(
      {
        money: 300,
        reputation: 70,
        loans: [],
        completedActions: ['consertar_eletricidade'],
        purchasedUpgrades: [],
        unlockedSkills: franchiseSkills,
        hiredStaff: [],
        businessLevel: 3,
      },
      null
    );
    expect(closing.franchiseRoyaltyIncome).toBe(200);
    expect(closing.utilityDeduction).toBe(9); // 10 * (1 - 0.10)
    expect(closing.resultingBalance).toBe(491); // 300 + 200 - 9
  });
});
