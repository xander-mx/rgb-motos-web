import { computed, inject, Injectable, signal } from '@angular/core';

import { v4 as uuidv4 } from 'uuid';

import { ProductService } from '@services/product.service';

import { Sale } from '@models/sale/sale.model';

import { SaleDetail } from '@models/sale/sale-detail.model';

import { SalePayment } from '@models/sale/sale-payment.model';

import { SaleFormData, SalePaymentData } from '@models/sale/sale-form.model';

import { SaleRegistration } from '@models/sale/sale-registration.model';

import { InventoryMovement } from '@models/inventory/inventory-movement.model';

import { InventoryMovementDetail } from '@models/inventory/inventory-movement-detail.model';

import { InventoryUpdate } from '@models/inventory/inventory-update.model';

import { isValidQuantity, subtractQuantity } from '@utils/quantity.util';

import { toCents, fromCents, addCents, calculateSubtotalCents } from '@utils/money.util';

@Injectable({
  providedIn: 'root',
})
export class SaleService {
  private readonly productService = inject(ProductService);

  private readonly processing = signal(false);

  readonly saving = this.processing.asReadonly();

  readonly sales = this.productService.sales;

  readonly sortedSales = computed(() =>
    [...this.sales()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  readonly totalSales = computed(() => this.sales().length);

  async load(): Promise<void> {
    await this.productService.load();

    if (!this.productService.initialized()) {
      throw new Error('No se pudo cargar la información de ventas.');
    }
  }

  findById(id: string): Sale | undefined {
    return this.sales().find((sale) => sale.id === id);
  }

  findByFolio(folio: string): Sale | undefined {
    const normalized = folio.trim().toUpperCase();

    return this.sales().find((sale) => sale.folio === normalized);
  }

  async createSale(data: SaleFormData): Promise<Sale> {
    if (this.saving()) {
      throw new Error('Existe una venta en proceso.');
    }

    this.processing.set(true);

    try {
      return await this.productService.registerSale(() => this.prepareSale(data));
    } finally {
      this.processing.set(false);
    }
  }

  // Métodos privados

  private prepareSale(data: SaleFormData): SaleRegistration {
    if (data.items.length === 0) {
      throw new Error('Agrega al menos un producto a la venta.');
    }

    if (data.notes.trim().length > 1000) {
      throw new Error('Las observaciones exceden la longitud permitida.');
    }

    const details: SaleDetail[] = [];
    const movementDetails: InventoryMovementDetail[] = [];
    const updates: InventoryUpdate[] = [];
    const registeredProducts = new Set<string>();

    let totalCents = 0;

    for (const item of data.items) {
      if (registeredProducts.has(item.productId)) {
        throw new Error('No se permiten productos repetidos.');
      }

      registeredProducts.add(item.productId);

      const product = this.productService.findById(item.productId);

      if (!product) {
        throw new Error('Uno de los productos no existe.');
      }

      if (!product.active) {
        throw new Error(`El producto "${product.name}" está inactivo.`);
      }

      const inventory = this.productService.getInventory(product.id);

      if (!inventory) {
        throw new Error(`No existe inventario para "${product.name}".`);
      }

      if (!isValidQuantity(item.quantity, product.unit) || item.quantity <= 0) {
        throw new Error(`La cantidad de "${product.name}" no es válida.`);
      }

      if (item.quantity > inventory.quantity) {
        throw new Error(
          `Existencias insuficientes de "${product.name}". ` +
            `Disponibles: ${inventory.quantity}.`,
        );
      }

      if (product.salePrice <= 0) {
        throw new Error(`El precio de "${product.name}" no es válido.`);
      }

      const currentPriceCents = toCents(product.salePrice);
      const expectedPriceCents = toCents(item.expectedUnitPrice);

      if (currentPriceCents !== expectedPriceCents) {
        throw new Error(
          `El precio de "${product.name}" cambió. ` + 'Actualiza la partida antes de continuar.',
        );
      }

      const subtotalCents = calculateSubtotalCents(item.quantity, product.salePrice);

      totalCents = addCents(totalCents, subtotalCents);

      const resultingQuantity = subtractQuantity(inventory.quantity, item.quantity, product.unit);

      if (!isValidQuantity(resultingQuantity, product.unit)) {
        throw new Error('La existencia resultante no es válida.');
      }

      details.push({
        id: uuidv4(),
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        unit: product.unit,
        quantity: item.quantity,
        unitPrice: product.salePrice,
        subtotal: fromCents(subtotalCents),
      });

      movementDetails.push({
        id: uuidv4(),
        productId: product.id,
        quantity: item.quantity,
        previousQuantity: inventory.quantity,
        resultingQuantity,
        unitCost: null,
      });

      updates.push({
        productId: product.id,
        previousQuantity: inventory.quantity,
        quantity: resultingQuantity,
      });
    }

    if (totalCents <= 0) {
      throw new Error('El total de la venta debe ser mayor a cero.');
    }

    const payment = this.preparePayment(data.payment, totalCents);
    const now = new Date().toISOString();
    const folio = this.generateFolio();

    const movement: InventoryMovement = {
      id: uuidv4(),
      type: 'sale',
      supplierId: null,
      reference: folio,
      notes: 'Salida automática por venta de mostrador.',
      details: movementDetails,
      createdAt: now,
    };

    const sale: Sale = {
      id: uuidv4(),
      folio,
      status: 'completed',
      details,
      subtotal: fromCents(totalCents),
      total: fromCents(totalCents),
      payment,
      inventoryMovementId: movement.id,
      notes: data.notes.trim(),
      createdAt: now,
    };

    return {
      sale,
      movement,
      updates,
    };
  }

  private generateFolio(): string {
    let maxSequence = 0;

    for (const sale of this.sales()) {
      const match = /^VTA-(\d+)$/.exec(sale.folio);

      if (!match) {
        continue;
      }

      const sequence = Number(match[1]);

      if (!Number.isSafeInteger(sequence)) {
        throw new Error('Existe un folio de venta no válido.');
      }

      maxSequence = Math.max(maxSequence, sequence);
    }

    const nextSequence = maxSequence + 1;

    if (!Number.isSafeInteger(nextSequence)) {
      throw new Error('Se alcanzó el límite de folios disponibles.');
    }

    return 'VTA-' + String(nextSequence).padStart(6, '0');
  }

  private preparePayment(data: SalePaymentData, totalCents: number): SalePayment {
    const total = fromCents(totalCents);

    const reference = data.reference.trim();

    if (reference.length > 100) {
      throw new Error('La referencia del pago es demasiado larga.');
    }

    switch (data.method) {
      case 'cash': {
        const receivedCents = toCents(data.receivedAmount);

        if (receivedCents < totalCents) {
          throw new Error('El efectivo recibido es insuficiente.');
        }

        return {
          method: 'cash',

          amount: total,

          receivedAmount: fromCents(receivedCents),

          change: fromCents(receivedCents - totalCents),

          reference: '',
        };
      }

      case 'card':

      case 'transfer':
        return {
          method: data.method,
          amount: total,
          receivedAmount: total,
          change: 0,
          reference,
        };

      default:
        throw new Error('El método de pago no es válido.');
    }
  }
}
