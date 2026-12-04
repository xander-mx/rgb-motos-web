export function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('El importe monetario no es válido.');
  }

  const scaled = amount * 100;
  const cents = Math.round(scaled);

  if (!Number.isSafeInteger(cents) || Math.abs(scaled - cents) > 0.000001) {
    throw new Error('El importe debe tener como máximo dos decimales.');
  }

  return cents;
}

export function fromCents(cents: number): number {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error('El importe en centavos no es válido.');
  }

  return cents / 100;
}

export function addCents(current: number, amount: number): number {
  const result = current + amount;

  if (
    !Number.isSafeInteger(current) ||
    !Number.isSafeInteger(amount) ||
    current < 0 ||
    amount < 0 ||
    !Number.isSafeInteger(result)
  ) {
    throw new Error('El importe acumulado no es válido.');
  }

  return result;
}

export function calculateSubtotalCents(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('La cantidad no es válida.');
  }

  const priceCents = toCents(unitPrice);

  const quantityScaled = Math.round(quantity * 1000);

  if (
    !Number.isSafeInteger(quantityScaled) ||
    quantityScaled <= 0 ||
    Math.abs(quantity * 1000 - quantityScaled) > 0.000001
  ) {
    throw new Error('La precisión de la cantidad no es válida.');
  }

  const result = (BigInt(quantityScaled) * BigInt(priceCents) + 500n) / 1000n;

  const cents = Number(result);

  if (!Number.isSafeInteger(cents)) {
    throw new Error('El importe de la partida excede el límite permitido.');
  }

  return cents;
}
