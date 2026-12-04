import { Component, computed, inject, input } from '@angular/core';

import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';

import { TagModule } from 'primeng/tag';

import { InventoryService } from '@services/inventory.service';

import { Sale } from '@models/sale/sale.model';

import { ProductUnit } from '@models/product/product.model';

import { PRODUCT_UNITS } from '@config/product-catalogs';

import { getSalePaymentLabel } from '@config/sale-catalogs';

@Component({
  selector: 'app-sale-details',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, TagModule],
  templateUrl: './sale-details.html',
  styleUrl: './sale-details.css',
})
export class SaleDetails {
  private readonly inventoryService = inject(InventoryService);

  readonly sale = input.required<Sale>();

  readonly paymentLabel = computed(() => getSalePaymentLabel(this.sale().payment.method));

  readonly movement = computed(() =>
    this.inventoryService.findMovementById(this.sale().inventoryMovementId),
  );

  readonly itemCount = computed(() => this.sale().details.length);

  getUnitLabel(unit: ProductUnit): string {
    return PRODUCT_UNITS.find((item) => item.value === unit)?.label ?? unit;
  }
}
