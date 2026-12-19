/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  toCents,
  fromCents,
  addMoney,
  subtractMoney,
  multiplyMoney,
  clampNonNegativeMoney,
  formatBRL,
} from '../game/money';

describe('Precisão monetária em centavos inteiros', () => {
  it('evita erro de ponto flutuante clássico (0.1 + 0.2)', () => {
    expect(addMoney(0.1, 0.2)).toBe(0.3);
    expect(subtractMoney(500, 149.99)).toBe(350.01);
  });

  it('converte reais para centavos e de volta com exatidão', () => {
    expect(toCents(500)).toBe(50000);
    expect(toCents(19.99)).toBe(1999);
    expect(fromCents(1999)).toBe(19.99);
  });

  it('multiplica e protege contra valores negativos ou inválidos', () => {
    expect(multiplyMoney(100, 1.15)).toBe(115);
    expect(clampNonNegativeMoney(-42.5)).toBe(0);
    expect(toCents(Number.NaN)).toBe(0);
  });

  it('formata valores no padrão brasileiro R$', () => {
    expect(formatBRL(500)).toMatch(/R\$\s*500,00/);
  });
});
