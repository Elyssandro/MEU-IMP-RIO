import type { DayHistoryEntry } from '../types/game';

/** Entregas excelentes seguidas (histórico do mais novo para o mais antigo). */
export function excellentStreak(history: DayHistoryEntry[]): number {
  let streak = 0;
  for (const entry of history) {
    if (!entry.minigameBand) continue; // descanso, obra etc. não quebram a sequência
    if (entry.minigameBand !== 'excelente') break;
    streak++;
  }
  return streak;
}

/** +5% da receita por excelente anterior, até 25%. */
export function streakBonus(previousStreak: number, grossRevenue: number): number {
  return Math.round(grossRevenue * Math.min(previousStreak, 5) * 5) / 100;
}
