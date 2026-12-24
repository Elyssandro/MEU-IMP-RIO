import { describe, expect, it } from 'vitest';
import { excellentStreak, streakBonus } from '../game/streak';

const h = (...bands: (string | undefined)[]) => bands.map((minigameBand) => ({ minigameBand })) as never;

describe('sequência de entregas', () => {
  it('ignora dias sem pedido e para na primeira entrega não excelente', () => {
    expect(excellentStreak(h('excelente', undefined, 'excelente', 'ruim', 'excelente'))).toBe(2);
  });
  it('limita o bônus a 25%', () => {
    expect(streakBonus(0, 200)).toBe(0);
    expect(streakBonus(2, 200)).toBe(20);
    expect(streakBonus(9, 200)).toBe(50);
  });
});
