import { ProductUnit } from '@models/product/product.model';

const FRACTIONAL_UNITS: readonly ProductUnit[] = ['liter', 'meter'];

export function allowsFractionalQuantity(unit: ProductUnit): boolean {
  return FRACTIONAL_UNITS.includes(unit);
}

export function getQuantityDecimals(unit: ProductUnit): number {
  return allowsFractionalQuantity(unit) ? 3 : 0;
}

export function isValidQuantity(quantity: number, unit: ProductUnit): boolean {
  if (!Number.isFinite(quantity) || quantity < 0) {
    return false;
  }

  if (!allowsFractionalQuantity(unit)) {
    return Number.isSafeInteger(quantity);
  }

  const scaled = quantity * 1000;

  return (
    Number.isSafeInteger(Math.round(scaled)) && Math.abs(scaled - Math.round(scaled)) < 0.000001
  );
}

export function roundQuantity(quantity: number, unit: ProductUnit): number {
  const factor = 10 ** getQuantityDecimals(unit);

  return Math.round(quantity * factor) / factor;
}

export function addQuantity(current: number, quantity: number, unit: ProductUnit): number {
  return roundQuantity(current + quantity, unit);
}

export function subtractQuantity(current: number, quantity: number, unit: ProductUnit): number {
  return roundQuantity(current - quantity, unit);
}
