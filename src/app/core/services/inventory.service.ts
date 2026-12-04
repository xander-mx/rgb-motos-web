import { computed, inject, Injectable, signal } from '@angular/core';
import { v4 as uuidv4 } from 'uuid';
import { ProductService } from '@services/product.service';
import { SupplierService } from '@services/supplier.service';
import { InventoryMovement } from '@models/inventory/inventory-movement.model';
import { InventoryMovementDetail } from '@models/inventory/inventory-movement-detail.model';
import { InventoryMovementFormData } from '@models/inventory/inventory-movement-form.model';
import { InventoryUpdate } from '@models/inventory/inventory-update.model';
import { InventoryStock, InventoryStockStatus } from '@models/inventory/inventory-stock.model';
import { InventoryMovementRow } from '@models/inventory/inventory-movement-row.model';
import { INVENTORY_MOVEMENT_TYPES } from '@config/inventory-catalogs';
import { matchesSearch } from '@utils/search.util';

import {
  isValidQuantity,
  addQuantity,
  subtractQuantity,
  roundQuantity,
} from '@utils/quantity.util';
import { InventoryKardexRow } from '@models/inventory/inventory-kardex-row.model';

@Injectable({
  providedIn: 'root',
})
export class InventoryService {
  private readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  readonly saving = signal(false);
  readonly inventories = this.productService.inventories;
  readonly movements = this.productService.movements;
  readonly lowStockCount = this.productService.lowStockCount;
  readonly outOfStockCount = this.productService.outOfStockCount;
  readonly availableCount = computed(
    () =>
      this.productService.products().filter((product) => {
        const inventory = this.productService.getInventory(product.id);

        return product.active && inventory !== undefined && inventory.quantity > 0;
      }).length,
  );
  readonly sortedMovements = computed(() =>
    [...this.movements()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  private readonly salesByMovementId = computed(
    () =>
      new Map(this.productService.sales().map((sale) => [sale.inventoryMovementId, sale] as const)),
  );
  readonly stocks = computed<InventoryStock[]>(() => {
    const result: InventoryStock[] = [];

    for (const product of this.productService.products()) {
      const inventory = this.productService.getInventory(product.id);

      if (!inventory) {
        continue;
      }

      let status: InventoryStockStatus = 'available';

      if (inventory.quantity === 0) {
        status = 'out';
      } else if (inventory.quantity <= inventory.minimumStock) {
        status = 'low';
      }

      result.push({
        product,
        inventory,
        status,
      });
    }

    return result;
  });
  readonly movementRows = computed<InventoryMovementRow[]>(() =>
    this.sortedMovements().map((movement) => ({
      movement,

      supplierName: movement.supplierId
        ? (this.supplierService.findById(movement.supplierId)?.name ?? 'Proveedor no encontrado')
        : '',

      productCount: movement.details.length,
    })),
  );

  async load(): Promise<void> {
    await this.productService.load();

    await this.supplierService.load();

    if (!this.productService.initialized() || !this.supplierService.initialized()) {
      throw new Error('No se pudieron cargar los catálogos.');
    }
  }

  async createMovement(data: InventoryMovementFormData): Promise<InventoryMovement> {
    if (this.saving()) {
      throw new Error('Existe un movimiento en proceso.');
    }

    this.saving.set(true);

    try {
      await this.load();

      this.validateHeader(data);
      const details: InventoryMovementDetail[] = [];
      const updates: InventoryUpdate[] = [];
      const registeredProducts = new Set<string>();

      for (const item of data.items) {
        if (registeredProducts.has(item.productId)) {
          throw new Error('No se permiten productos repetidos.');
        }

        registeredProducts.add(item.productId);

        const product = this.productService.findById(item.productId);

        if (!product) {
          throw new Error('Uno de los productos no existe.');
        }

        if (!product.active && data.type === 'entry') {
          throw new Error(`El producto "${product.name}" ` + 'está inactivo.');
        }

        const inventory = this.productService.getInventory(product.id);

        if (!inventory) {
          throw new Error(`No existe un registro de inventario ` + `para "${product.name}".`);
        }

        if (!isValidQuantity(item.quantity, product.unit)) {
          throw new Error(
            `La cantidad de "${product.name}" ` + 'no es válida para su unidad de venta.',
          );
        }

        if (data.type !== 'adjustment' && item.quantity <= 0) {
          throw new Error(`La cantidad de "${product.name}" ` + 'debe ser mayor a cero.');
        }

        const previousQuantity = inventory.quantity;

        let resultingQuantity: number;

        switch (data.type) {
          case 'entry':
            resultingQuantity = addQuantity(
              previousQuantity,

              item.quantity,

              product.unit,
            );

            break;

          case 'exit':
            resultingQuantity = subtractQuantity(
              previousQuantity,

              item.quantity,

              product.unit,
            );

            break;

          case 'adjustment':
            resultingQuantity = item.quantity;

            break;

          default:
            throw new Error('Tipo de movimiento no permitido.');
        }

        if (!isValidQuantity(resultingQuantity, product.unit)) {
          throw new Error(
            `Las existencias resultantes de ` +
              `"${product.name}" no son válidas. ` +
              `Existencia actual: ${previousQuantity}.`,
          );
        }

        if (data.type === 'adjustment' && previousQuantity === resultingQuantity) {
          continue;
        }

        const unitCost = data.type === 'entry' ? item.unitCost : null;

        this.validateUnitCost(unitCost, product.name);

        const quantity = roundQuantity(
          Math.abs(resultingQuantity - previousQuantity),

          product.unit,
        );

        details.push({
          id: uuidv4(),
          productId: product.id,
          quantity,
          previousQuantity,
          resultingQuantity,
          unitCost,
        });

        updates.push({
          productId: product.id,
          previousQuantity,
          quantity: resultingQuantity,
        });
      }

      if (details.length === 0) {
        throw new Error('El movimiento no genera cambios de existencias.');
      }

      const movement: InventoryMovement = {
        id: uuidv4(),
        type: data.type,
        supplierId: data.type === 'entry' ? data.supplierId : null,
        reference: data.reference.trim(),
        notes: data.notes.trim(),
        details,
        createdAt: new Date().toISOString(),
      };

      await this.productService.applyInventoryMovement(movement, updates);

      return movement;
    } finally {
      this.saving.set(false);
    }
  }

  searchStocks(query: string): InventoryStock[] {
    return this.stocks().filter((stock) =>
      this.productService.matchesProduct(stock.product, query),
    );
  }

  getMovementCountByDate(date: Date): number {
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();

    return this.movements().filter((movement) => {
      const createdAt = new Date(movement.createdAt);

      return (
        createdAt.getFullYear() === year &&
        createdAt.getMonth() === month &&
        createdAt.getDate() === day
      );
    }).length;
  }

  searchMovements(query: string): InventoryMovementRow[] {
    return this.movementRows().filter((row) => {
      const movement = row.movement;
      const movementType = INVENTORY_MOVEMENT_TYPES.find((item) => item.value === movement.type);

      const values: (string | number | null | undefined)[] = [
        movement.id,
        movement.reference,
        movement.notes,
        movementType?.label,
        row.supplierName,
        ...movement.details.flatMap((detail) => {
          const product = this.productService.findById(detail.productId);

          return [
            product?.sku,
            product?.name,
            product?.brand,
            product?.model,
            product?.manufacturerPartNumber,
            ...(product?.barcodes.map((barcode) => barcode.code) ?? []),
          ];
        }),
      ];

      return matchesSearch(query, values);
    });
  }

  getKardexByProduct(productId: string): InventoryKardexRow[] {
    const salesByMovementId = this.salesByMovementId();

    return this.sortedMovements().flatMap((movement) => {
      const details = movement.details.filter((detail) => detail.productId === productId);

      const supplierName = movement.supplierId
        ? (this.supplierService.findById(movement.supplierId)?.name ?? 'Proveedor no encontrado')
        : '';

      const sale = movement.type === 'sale' ? salesByMovementId.get(movement.id) : undefined;

      return details.map((detail) => {
        const saleDetail = sale?.details.find((item) => item.productId === detail.productId);

        return {
          movement,

          detail,

          variation:
            detail.resultingQuantity < detail.previousQuantity ? -detail.quantity : detail.quantity,

          supplierName,

          saleUnitPrice: saleDetail?.unitPrice ?? null,
        };
      });
    });
  }

  private validateHeader(data: InventoryMovementFormData): void {
    if (!['entry', 'exit', 'adjustment'].includes(data.type)) {
      throw new Error('Selecciona un tipo de movimiento válido.');
    }

    if (data.items.length === 0) {
      throw new Error('Agrega al menos un producto.');
    }

    if ((data.type === 'exit' || data.type === 'adjustment') && !data.notes.trim()) {
      throw new Error('Captura el motivo del movimiento.');
    }

    if (data.type === 'entry' && data.supplierId !== null) {
      const supplier = this.supplierService.findById(data.supplierId);

      if (!supplier) {
        throw new Error('El proveedor seleccionado no existe.');
      }

      if (!supplier.active) {
        throw new Error('El proveedor seleccionado está inactivo.');
      }
    }
  }

  private validateUnitCost(unitCost: number | null, productName: string): void {
    if (unitCost === null) {
      return;
    }

    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error(`El costo unitario de "${productName}" ` + 'no es válido.');
    }
  }

  findMovementById(id: string): InventoryMovement | undefined {
    return this.movements().find((movement) => movement.id === id);
  }

  getMovementsByProduct(productId: string): InventoryMovement[] {
    return this.sortedMovements().filter((movement) =>
      movement.details.some((detail) => detail.productId === productId),
    );
  }
}
