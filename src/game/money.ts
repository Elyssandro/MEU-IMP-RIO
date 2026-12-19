/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Utilitários financeiros determinísticos em centavos inteiros.
 * Evita erros de arredondamento de ponto flutuante (IEEE 754) em cálculos monetários.
 */

export function toCents(reais: number): number {
  if (!Number.isFinite(reais)) return 0;
  return Math.round(reais * 100);
}

export function fromCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return Math.round(cents) / 100;
}

export function addMoney(aReais: number, bReais: number): number {
  return fromCents(toCents(aReais) + toCents(bReais));
}

export function subtractMoney(aReais: number, bReais: number): number {
  return fromCents(toCents(aReais) - toCents(bReais));
}

export function multiplyMoney(reais: number, factor: number): number {
  if (!Number.isFinite(reais) || !Number.isFinite(factor)) return 0;
  return fromCents(Math.round(toCents(reais) * factor));
}

export function clampNonNegativeMoney(reais: number): number {
  return Math.max(0, fromCents(toCents(reais)));
}

export function formatBRL(reais: number): string {
  const safe = fromCents(toCents(reais));
  return `R$ ${safe.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
