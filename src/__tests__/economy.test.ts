/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  calculateEarlyLoanPayoff,
  computeBusinessBonuses,
  computeDailyClosing,
  getEffectiveJobPay,
  getEffectiveRenovationCost,
  rollDailyEvent,
} from '../game/economy';
import { CUSTOMER_ORDER_TEMPLATES, DAILY_EVENTS, generateDailyOrders } from '../game/constants';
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
    expect(base.dailyOrderLimit).toBe(1);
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
    expect(upgraded.dailyOrderLimit).toBe(3); // Nv.3 (2) + Depósito Anexo (1)
    expect(upgraded.dailyWages).toBe(61); // 0 + 0 + 6 + 20 + 35
  });

  it('aplica descontos de fornecedor atacadista e eventos de mercado nos pedidos gerados', () => {
    const evtFeira = DAILY_EVENTS.find((e) => e.id === 'evt_feira_bairro')!;
    const normalOrders = generateDailyOrders('grafica', 2, 60, [], null);
    const boostedOrders = generateDailyOrders(
      'grafica',
      2,
      60,
      ['upg_prod_estoque_atacado', 'upg_mkt_trafego_pago'],
      evtFeira
    );

    expect(normalOrders.length).toBeGreaterThanOrEqual(2);
    expect(boostedOrders.length).toBeGreaterThanOrEqual(2);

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
});
