import { Component, computed, inject, input } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { TagModule } from 'primeng/tag';
import { InventoryMovement } from '@models/inventory/inventory-movement.model';
import { InventoryMovementDetail } from '@models/inventory/inventory-movement-detail.model';
import { ProductService } from '@services/product.service';
import { SupplierService } from '@services/supplier.service';
import { INVENTORY_MOVEMENT_TYPES } from '@config/inventory-catalogs';
import { PRODUCT_UNITS } from '@config/product-catalogs';
import { roundQuantity } from '@utils/quantity.util';

@Component({
  selector: 'app-inventory-movement-details',
  imports: [DatePipe, DecimalPipe, CurrencyPipe, TagModule],
  templateUrl: './inventory-movement-details.html',
  styleUrl: './inventory-movement-details.css',
})
export class InventoryMovementDetails {
  private readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  readonly movement = input.required<InventoryMovement>();
  readonly movementType = computed(() =>
    INVENTORY_MOVEMENT_TYPES.find((item) => item.value === this.movement().type),
  );
  readonly supplierName = computed(() => {
    const supplierId = this.movement().supplierId;

    if (!supplierId) {
      return 'No especificado';
    }

    return this.supplierService.findById(supplierId)?.name ?? 'Proveedor no encontrado';
  });

  getProductName(productId: string): string {
    return this.productService.findById(productId)?.name ?? 'Producto no encontrado';
  }

  getProductSku(productId: string): string {
    return this.productService.findById(productId)?.sku ?? 'Sin código';
  }

  getProductUnit(productId: string): string {
    const product = this.productService.findById(productId);

    return PRODUCT_UNITS.find((unit) => unit.value === product?.unit)?.label ?? '';
  }

  getVariation(detail: InventoryMovementDetail): number {
    if (detail.resultingQuantity < detail.previousQuantity) {
      return -detail.quantity;
    }

    return detail.quantity;
  }

  getLineTotal(detail: InventoryMovementDetail): number | null {
    if (detail.unitCost === null) {
      return null;
    }

    return detail.quantity * detail.unitCost;
  }
}
