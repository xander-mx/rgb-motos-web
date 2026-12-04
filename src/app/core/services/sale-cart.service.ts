import { computed, inject, Injectable, signal } from '@angular/core';

import { Product } from '@models/product/product.model';

import { SaleCartItem } from '@models/sale/sale-cart-item.model';

import { SaleCartRow } from '@models/sale/sale-cart-row.model';

import { SaleFormData, SalePaymentData } from '@models/sale/sale-form.model';

import { ProductService } from '@services/product.service';

import { isValidQuantity, addQuantity } from '@utils/quantity.util';

import { toCents, fromCents, addCents, calculateSubtotalCents } from '@utils/money.util';

@Injectable({
  providedIn: 'root',
})
export class SaleCartService {
  private readonly productService = inject(ProductService);

  private readonly state = signal<SaleCartItem[]>([]);

  readonly items = this.state.asReadonly();

  readonly notes = signal('');

  readonly itemCount = computed(() => this.items().length);

  readonly isEmpty = computed(() => this.itemCount() === 0);

  readonly rows = computed<SaleCartRow[]>(() => this.items().map((item) => this.buildRow(item)));

  readonly invalidItemCount = computed(
    () => this.rows().filter((row) => row.error !== null).length,
  );

  readonly totalCents = computed<number | null>(() => {
    if (this.invalidItemCount() > 0) {
      return null;
    }

    try {
      return this.rows().reduce(
        (total, row) =>
          addCents(
            total,

            toCents(row.subtotal ?? 0),
          ),

        0,
      );
    } catch {
      return null;
    }
  });

  readonly total = computed<number | null>(() => {
    const cents = this.totalCents();

    return cents === null ? null : fromCents(cents);
  });

  readonly canCheckout = computed(() => {
    const total = this.totalCents();

    return !this.isEmpty() && this.invalidItemCount() === 0 && total !== null && total > 0;
  });

  readonly hasUnsavedChanges = computed(() => !this.isEmpty() || this.notes().trim().length > 0);

  findItem(productId: string): SaleCartItem | undefined {
    return this.items().find((item) => item.product.id === productId);
  }

  hasProduct(productId: string): boolean {
    return this.findItem(productId) !== undefined;
  }

  getQuantity(productId: string): number | null {
    return this.findItem(productId)?.quantity ?? null;
  }

  getAvailableQuantity(productId: string): number {
    return this.productService.getInventory(productId)?.quantity ?? 0;
  }

  addProduct(product: Product, quantity: number = 1): void {
    const currentProduct = this.productService.findById(product.id);

    if (!currentProduct) {
      throw new Error('El producto no existe.');
    }

    if (!currentProduct.active) {
      throw new Error('El producto está inactivo.');
    }

    const inventory = this.productService.getInventory(product.id);

    if (!inventory) {
      throw new Error('No se encontró el inventario del producto.');
    }

    if (inventory.quantity <= 0) {
      throw new Error('El producto no tiene existencias disponibles.');
    }

    if (!isValidQuantity(quantity, currentProduct.unit) || quantity <= 0) {
      throw new Error('La cantidad no es válida.');
    }

    if (currentProduct.salePrice <= 0) {
      throw new Error('El precio de venta no es válido.');
    }

    toCents(currentProduct.salePrice);

    const existing = this.findItem(product.id);

    if (existing) {
      if (
        existing.quantity === null ||
        !isValidQuantity(existing.quantity, currentProduct.unit) ||
        existing.quantity <= 0
      ) {
        throw new Error('Corrige la cantidad actual de la partida.');
      }

      if (
        existing.product.unit !== currentProduct.unit ||
        existing.unitPrice !== currentProduct.salePrice
      ) {
        throw new Error(
          'La información del producto cambió. ' + 'Actualiza la partida antes de continuar.',
        );
      }

      const resultingQuantity = addQuantity(
        existing.quantity,

        quantity,

        currentProduct.unit,
      );

      this.validateStock(currentProduct, resultingQuantity);

      this.updateQuantity(currentProduct.id, resultingQuantity);

      return;
    }

    this.validateStock(currentProduct, quantity);

    const item: SaleCartItem = {
      product: currentProduct,
      quantity,
      unitPrice: currentProduct.salePrice,
    };

    this.state.update((items) => [...items, item]);
  }

  updateQuantity(productId: string, quantity: number | null): void {
    if (!this.hasProduct(productId)) {
      throw new Error('La partida no existe en la venta.');
    }

    this.state.update((items) =>
      items.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity,
            }
          : item,
      ),
    );
  }

  removeProduct(productId: string): void {
    this.state.update((items) => items.filter((item) => item.product.id !== productId));
  }

  clear(): void {
    this.state.set([]);
    this.notes.set('');
  }

  //Métodos Privados

  private validateStock(product: Product, quantity: number): void {
    if (!isValidQuantity(quantity, product.unit) || quantity <= 0) {
      throw new Error('La cantidad solicitada no es válida.');
    }

    const inventory = this.productService.getInventory(product.id);

    if (!inventory) {
      throw new Error('No se encontró el inventario del producto.');
    }

    if (quantity > inventory.quantity) {
      throw new Error(
        `Existencias insuficientes de "${product.name}". ` + `Disponibles: ${inventory.quantity}.`,
      );
    }
  }

  private getItemError(item: SaleCartItem): string | null {
    const product = this.productService.findById(item.product.id);

    if (!product) {
      return 'El producto ya no existe.';
    }

    if (!product.active) {
      return 'El producto está inactivo.';
    }

    if (product.unit !== item.product.unit) {
      return 'La unidad de venta del producto cambió.';
    }

    if (product.salePrice !== item.unitPrice) {
      return 'El precio del producto cambió.';
    }

    if (item.quantity === null) {
      return 'Captura una cantidad.';
    }

    if (!isValidQuantity(item.quantity, product.unit) || item.quantity <= 0) {
      return 'La cantidad capturada no es válida.';
    }

    const inventory = this.productService.getInventory(product.id);

    if (!inventory) {
      return 'El producto no tiene registro de inventario.';
    }

    if (item.quantity > inventory.quantity) {
      return `Solo hay ${inventory.quantity} disponibles.`;
    }

    if (item.unitPrice <= 0) {
      return 'El precio de venta no es válido.';
    }

    try {
      calculateSubtotalCents(
        item.quantity,

        item.unitPrice,
      );
    } catch {
      return 'El importe de la partida no es válido.';
    }

    return null;
  }

  private buildRow(item: SaleCartItem): SaleCartRow {
    const product = this.productService.findById(item.product.id);

    const error = this.getItemError(item);

    const availableQuantity = this.getAvailableQuantity(item.product.id);

    const priceChanged = product !== undefined && product.salePrice !== item.unitPrice;

    let subtotal: number | null = null;

    if (error === null && item.quantity !== null) {
      subtotal = fromCents(calculateSubtotalCents(item.quantity, item.unitPrice));
    }

    return {
      item,
      availableQuantity,
      subtotal,
      error,
      priceChanged,
    };
  }

  refreshPrice(productId: string): void {
    const item = this.findItem(productId);

    const product = this.productService.findById(productId);

    if (!item || !product || !product.active) {
      throw new Error('El producto no está disponible.');
    }

    if (item.product.unit !== product.unit) {
      throw new Error(
        'La unidad del producto cambió. ' + 'Elimina la partida y agrégala nuevamente.',
      );
    }

    if (product.salePrice <= 0) {
      throw new Error('El precio de venta no es válido.');
    }

    toCents(product.salePrice);

    this.state.update((items) =>
      items.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              product,
              unitPrice: product.salePrice,
            }
          : item,
      ),
    );
  }

  buildSaleData(payment: SalePaymentData): SaleFormData {
    if (!this.canCheckout()) {
      throw new Error('La venta contiene partidas incorrectas ' + 'o no está lista para cobrarse.');
    }

    return {
      items: this.items().map((item) => {
        if (item.quantity === null) {
          throw new Error('Existe una cantidad sin capturar.');
        }

        return {
          productId: item.product.id,

          quantity: item.quantity,

          expectedUnitPrice: item.unitPrice,
        };
      }),
      payment: {
        ...payment,
      },
      notes: this.notes().trim(),
    };
  }
}
