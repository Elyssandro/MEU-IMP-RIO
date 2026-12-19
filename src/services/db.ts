/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Dexie, { type EntityTable } from 'dexie';
import { EnterpriseId, GameSaveData, PropertyStageId } from '../types/game';
import {
  CURRENT_SAVE_VERSION,
  SaveBackupEnvelopeSchema,
  migrateAndValidateSave,
} from './saveSchema';

export type SaveSlotId = 'slot_1' | 'slot_2' | 'slot_3';
export const SAVE_SLOT_IDS: SaveSlotId[] = ['slot_1', 'slot_2', 'slot_3'];

export interface SaveSlotRecord {
  slotId: SaveSlotId;
  businessName: string;
  playerName: string;
  chosenEnterpriseId: EnterpriseId;
  day: number;
  money: number;
  currentStageId: PropertyStageId;
  businessLevel: 1 | 2 | 3 | 4 | 5;
  completedActionsCount: number;
  updatedAt: string;
  schemaVersion: number;
  data: GameSaveData;
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  businessName: string;
  playerName: string;
  chosenEnterpriseId: EnterpriseId;
  day: number;
  money: number;
  currentStageId: PropertyStageId;
  businessLevel: 1 | 2 | 3 | 4 | 5;
  completedActionsCount: number;
  updatedAt: string;
}

const LEGACY_DB_NAME = 'MeuImperioDB';
const LEGACY_STORE_NAME = 'save_slots';
const LEGACY_PRIMARY_KEY = 'main_save';
const LEGACY_LS_KEY = 'meu_imperio_save_backup';
const LS_SLOT_PREFIX = 'meu_imperio_slot_backup_';
const SCHEMA_VERSION = 3;

class MeuImperioDexieDB extends Dexie {
  slots!: EntityTable<SaveSlotRecord, 'slotId'>;

  constructor(name = 'MeuImperioV2DB') {
    super(name);
    this.version(1).stores({
      slots: 'slotId, updatedAt, businessName, day',
    });
  }
}

let dbInstance: MeuImperioDexieDB | null = null;
let legacyMigrationChecked = false;

function getDb(): MeuImperioDexieDB {
  if (!dbInstance) {
    dbInstance = new MeuImperioDexieDB();
  }
  return dbInstance;
}

/**
 * Permite resetar a instância do banco em ambientes de teste automatizados.
 */
export function resetDbForTesting(customDbName?: string) {
  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = new MeuImperioDexieDB(customDbName ?? `MeuImperioTest_${Date.now()}`);
  legacyMigrationChecked = true;
}

function buildRecord(slotId: SaveSlotId, validated: GameSaveData): SaveSlotRecord {
  return {
    slotId,
    businessName: validated.businessName,
    playerName: validated.playerName,
    chosenEnterpriseId: validated.chosenEnterpriseId,
    day: validated.day,
    money: validated.money,
    currentStageId: validated.currentStageId,
    businessLevel: validated.businessLevel,
    completedActionsCount: validated.completedActions.length,
    updatedAt: validated.lastSavedAt,
    schemaVersion: SCHEMA_VERSION,
    data: validated,
  };
}

function toSummary(rec: SaveSlotRecord): SaveSlotSummary {
  return {
    slotId: rec.slotId,
    businessName: rec.businessName,
    playerName: rec.playerName,
    chosenEnterpriseId: rec.chosenEnterpriseId,
    day: rec.day,
    money: rec.money,
    currentStageId: rec.currentStageId,
    businessLevel: rec.businessLevel,
    completedActionsCount: rec.completedActionsCount,
    updatedAt: rec.updatedAt,
  };
}

async function readLegacyIndexedDB(): Promise<unknown | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    return await new Promise<unknown | null>((resolve) => {
      const openReq = indexedDB.open(LEGACY_DB_NAME, 1);
      openReq.onupgradeneeded = () => {
        // Não criar tabela vazia se o banco legado nunca existiu
      };
      openReq.onerror = () => resolve(null);
      openReq.onsuccess = () => {
        const legacyDb = openReq.result;
        if (!legacyDb.objectStoreNames.contains(LEGACY_STORE_NAME)) {
          legacyDb.close();
          resolve(null);
          return;
        }
        try {
          const tx = legacyDb.transaction(LEGACY_STORE_NAME, 'readonly');
          const store = tx.objectStore(LEGACY_STORE_NAME);
          const getReq = store.get(LEGACY_PRIMARY_KEY);
          getReq.onsuccess = () => {
            const raw = getReq.result ?? null;
            legacyDb.close();
            resolve(raw);
          };
          getReq.onerror = () => {
            legacyDb.close();
            resolve(null);
          };
        } catch {
          legacyDb.close();
          resolve(null);
        }
      };
    });
  } catch {
    return null;
  }
}

function readLocalStorageSlot(slotId: SaveSlotId): unknown | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${LS_SLOT_PREFIX}${slotId}`);
    if (raw) return JSON.parse(raw);
    if (slotId === 'slot_1') {
      const legacyRaw = localStorage.getItem(LEGACY_LS_KEY);
      if (legacyRaw) return JSON.parse(legacyRaw);
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Migra automaticamente um save legado (v0.1/v0.2) para o slot_1 no Dexie
 * sem apagar os dados originais até confirmação de gravação.
 */
async function ensureLegacyMigration(): Promise<void> {
  if (legacyMigrationChecked) return;
  legacyMigrationChecked = true;

  try {
    const db = getDb();
    const existingCount = await db.slots.count();
    if (existingCount > 0) return;

    const legacyRaw = (await readLegacyIndexedDB()) ?? readLocalStorageSlot('slot_1');
    if (!legacyRaw) return;

    const cleaned = { ...(legacyRaw as Record<string, unknown>) };
    delete cleaned.id;
    const migrated = migrateAndValidateSave(cleaned);
    await db.slots.put(buildRecord('slot_1', migrated));
  } catch (err) {
    console.warn('Migração de save legado ignorada com segurança:', err);
  }
}

export async function saveGame(
  saveData: GameSaveData,
  slotId: SaveSlotId = 'slot_1'
): Promise<GameSaveData> {
  const validated = migrateAndValidateSave({
    ...saveData,
    version: CURRENT_SAVE_VERSION,
    lastSavedAt: new Date().toISOString(),
  });

  const record = buildRecord(slotId, validated);

  try {
    const db = getDb();
    await db.slots.put(record);
  } catch (err) {
    console.warn('Falha ao gravar no IndexedDB (Dexie), usando fallback localStorage:', err);
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${LS_SLOT_PREFIX}${slotId}`, JSON.stringify(validated));
      if (slotId === 'slot_1') {
        localStorage.setItem(LEGACY_LS_KEY, JSON.stringify({ id: LEGACY_PRIMARY_KEY, ...validated }));
      }
    }
  } catch (lsErr) {
    console.warn('Falha ao sincronizar backup localStorage:', lsErr);
  }

  return validated;
}

export async function loadGame(slotId: SaveSlotId = 'slot_1'): Promise<GameSaveData | null> {
  await ensureLegacyMigration();

  try {
    const db = getDb();
    const record = await db.slots.get(slotId);
    if (record?.data) {
      return migrateAndValidateSave(record.data);
    }
  } catch (err) {
    console.warn('Leitura Dexie falhou, tentando fallback localStorage:', err);
  }

  const localRaw = readLocalStorageSlot(slotId);
  if (localRaw) {
    try {
      const cleaned = { ...(localRaw as Record<string, unknown>) };
      delete cleaned.id;
      return migrateAndValidateSave(cleaned);
    } catch {
      return null;
    }
  }

  return null;
}

export async function listSaveSlots(): Promise<Record<SaveSlotId, SaveSlotSummary | null>> {
  await ensureLegacyMigration();

  const map: Record<SaveSlotId, SaveSlotSummary | null> = {
    slot_1: null,
    slot_2: null,
    slot_3: null,
  };

  try {
    const db = getDb();
    const all = await db.slots.toArray();
    for (const rec of all) {
      if (rec.slotId in map) {
        map[rec.slotId] = toSummary(rec);
      }
    }
  } catch {
    // Fallback por slot via localStorage
    for (const slotId of SAVE_SLOT_IDS) {
      const loaded = await loadGame(slotId);
      if (loaded) {
        map[slotId] = toSummary(buildRecord(slotId, loaded));
      }
    }
  }

  return map;
}

export async function hasSavedGame(slotId: SaveSlotId = 'slot_1'): Promise<boolean> {
  const save = await loadGame(slotId);
  return save !== null;
}

export async function deleteSave(slotId: SaveSlotId = 'slot_1'): Promise<void> {
  try {
    const db = getDb();
    await db.slots.delete(slotId);
  } catch (err) {
    console.warn('Erro ao deletar slot no Dexie:', err);
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`${LS_SLOT_PREFIX}${slotId}`);
      if (slotId === 'slot_1') {
        localStorage.removeItem(LEGACY_LS_KEY);
      }
    }
  } catch {
    // Silent fallback
  }
}

export function exportSaveToJson(saveData: GameSaveData): string {
  const validated = migrateAndValidateSave(saveData);
  const envelope = {
    app: 'MEU_IMPERIO' as const,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    save: validated,
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Valida e importa um JSON de backup (aceita envelope oficial ou save bruto legado).
 */
export function parseImportedSaveJson(jsonText: string): GameSaveData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('O arquivo selecionado não contém um JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estrutura de backup inválida.');
  }

  const envelopeCheck = SaveBackupEnvelopeSchema.safeParse(parsed);
  if (envelopeCheck.success) {
    return migrateAndValidateSave(envelopeCheck.data.save);
  }

  // Aceitar também exportação direta de GameSaveData (legado) desde que tenha campos mínimos
  const raw = parsed as Record<string, unknown>;
  if (typeof raw.businessName === 'string' && typeof raw.day === 'number') {
    return migrateAndValidateSave(raw);
  }

  throw new Error('Este arquivo não é um backup compatível com o MEU IMPÉRIO.');
}

export async function importSaveToSlot(
  jsonText: string,
  slotId: SaveSlotId = 'slot_1'
): Promise<GameSaveData> {
  const validated = parseImportedSaveJson(jsonText);
  return saveGame(validated, slotId);
}
