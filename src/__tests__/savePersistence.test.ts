/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  saveGame,
  loadGame,
  listSaveSlots,
  deleteSave,
  exportSaveToJson,
  parseImportedSaveJson,
  importSaveToSlot,
  resetDbForTesting,
} from '../services/db';
import { migrateAndValidateSave, CURRENT_SAVE_VERSION, ENTERPRISE_IDS } from '../services/saveSchema';
import { ENTERPRISES, INITIAL_MONEY } from '../game/constants';

describe('Persistência IndexedDB (Dexie), Migração e Backup JSON', () => {
  beforeEach(() => {
    resetDbForTesting(`TestDB_${Math.random().toString(36).slice(2)}`);
  });

  it('preserva os 10 segmentos empresariais e o capital inicial de R$ 500', () => {
    expect(INITIAL_MONEY).toBe(500);
    expect(ENTERPRISE_IDS).toHaveLength(10);
    for (const id of ENTERPRISE_IDS) {
      expect(ENTERPRISES[id]).toBeDefined();
      expect(ENTERPRISES[id].name.length).toBeGreaterThan(2);
    }
  });

  it('migra um save legado v0.1 sem campos novos preservando progresso', () => {
    const legacyV1 = {
      version: '0.1.0',
      playerName: 'Ana Paula',
      businessName: 'Gráfica Central',
      money: 842.5,
      day: 7,
      month: 1,
      year: 2026,
      currentStageId: 3,
      completedActions: ['retirar_entulho', 'fazer_limpeza', 'reparar_paredes'],
      history: [],
      lastSavedAt: '2026-05-01T12:00:00.000Z',
      stats: {
        totalEarnedFromJobs: 650,
        totalSpentOnRenovation: 307.5,
        daysWorked: 4,
        renovationDays: 3,
      },
    };

    const migrated = migrateAndValidateSave(legacyV1);
    expect(migrated.version).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.playerName).toBe('Ana Paula');
    expect(migrated.businessName).toBe('Gráfica Central');
    expect(migrated.chosenEnterpriseId).toBe('grafica');
    expect(migrated.money).toBe(842.5);
    expect(migrated.currentStageId).toBe(3);
    expect(migrated.completedActions).toEqual([
      'retirar_entulho',
      'fazer_limpeza',
      'reparar_paredes',
    ]);
    expect(migrated.businessLevel).toBe(1);
    expect(migrated.activeOrders.length).toBeGreaterThan(0);
    expect(migrated.stats.totalEarnedFromBusiness).toBe(0);
  });

  it('salva, lista, carrega e apaga múltiplos slots no IndexedDB', async () => {
    const save1 = migrateAndValidateSave({
      playerName: 'Carlos',
      businessName: 'Padaria Pão Quente',
      chosenEnterpriseId: 'padaria',
      money: 500,
      day: 1,
    });
    const save2 = migrateAndValidateSave({
      playerName: 'Mariana',
      businessName: 'Oficina Turbo',
      chosenEnterpriseId: 'oficina',
      money: 1250.75,
      day: 12,
      currentStageId: 4,
    });

    await saveGame(save1, 'slot_1');
    await saveGame(save2, 'slot_2');

    const slots = await listSaveSlots();
    expect(slots.slot_1?.businessName).toBe('Padaria Pão Quente');
    expect(slots.slot_2?.businessName).toBe('Oficina Turbo');
    expect(slots.slot_3).toBeNull();

    const loaded2 = await loadGame('slot_2');
    expect(loaded2?.money).toBe(1250.75);
    expect(loaded2?.chosenEnterpriseId).toBe('oficina');

    await deleteSave('slot_1');
    expect(await loadGame('slot_1')).toBeNull();
    expect(await loadGame('slot_2')).not.toBeNull();
  });

  it('exporta e importa backup JSON com validação Zod, preservando habilidades e equipe contratada', async () => {
    const original = migrateAndValidateSave({
      playerName: 'Roberto',
      businessName: 'TechFix Assistência',
      chosenEnterpriseId: 'assistencia',
      money: 930.25,
      day: 9,
      completedActions: ['retirar_entulho', 'fazer_limpeza'],
      unlockedSkills: ['skill_adm_controle_caixa', 'skill_vnd_negociacao'],
      hiredStaff: ['staff_balconista_1', 'staff_auxiliar_1'],
      currentStageId: 2,
    });

    const json = exportSaveToJson(original);
    const imported = await importSaveToSlot(json, 'slot_3');
    expect(imported.businessName).toBe('TechFix Assistência');
    expect(imported.money).toBe(930.25);
    expect(imported.unlockedSkills).toEqual(['skill_adm_controle_caixa', 'skill_vnd_negociacao']);
    expect(imported.hiredStaff).toEqual(['staff_balconista_1', 'staff_auxiliar_1']);

    const fromSlot3 = await loadGame('slot_3');
    expect(fromSlot3?.day).toBe(9);
    expect(fromSlot3?.hiredStaff).toEqual(['staff_balconista_1', 'staff_auxiliar_1']);

    expect(() => parseImportedSaveJson('{json-invalido')).toThrow();
    expect(() => parseImportedSaveJson(JSON.stringify({ random: true }))).toThrow();
  });
});
