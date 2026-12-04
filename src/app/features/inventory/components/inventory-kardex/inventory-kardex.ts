import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { LucidePackage, LucideRotateCcwClock } from '@lucide/angular';
import { InventoryMovementType } from '@models/inventory/inventory-movement.model';
import { ProductService } from '@services/product.service';
import { InventoryService } from '@services/inventory.service';
import { INVENTORY_MOVEMENT_TYPES, MovementSeverity } from '@config/inventory-catalogs';
import { PRODUCT_UNITS } from '@config/product-catalogs';
import { roundQuantity } from '@utils/quantity.util';

type KardexTypeFilter = 'all' | InventoryMovementType;
type KardexDateFilter = 'all' | 'today' | 'last7' | 'last30';

@Component({
  selector: 'app-inventory-kardex',
  imports: [
    DatePipe,
    DecimalPipe,
    CurrencyPipe,
    FormsModule,

    SelectModule,
    TableModule,
    TagModule,
    ButtonModule,

    LucidePackage,
    LucideRotateCcwClock,
  ],
  templateUrl: './inventory-kardex.html',
  styleUrl: './inventory-kardex.css',
})
export class InventoryKardex {
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  readonly productId = input.required<string>();
  readonly typeFilter = signal<KardexTypeFilter>('all');
  readonly dateFilter = signal<KardexDateFilter>('all');
  readonly product = computed(() => this.productService.findById(this.productId()));
  readonly inventory = computed(() => this.productService.getInventory(this.productId()));
  readonly rows = computed(() => this.inventoryService.getKardexByProduct(this.productId()));
  readonly unitLabel = computed(
    () => PRODUCT_UNITS.find((item) => item.value === this.product()?.unit)?.label ?? '',);

  readonly totalMovements = computed(() => this.rows().length);
  readonly typeOptions = [
    {
      label: 'Todos los movimientos',
      value: 'all',
    },
    ...INVENTORY_MOVEMENT_TYPES.map((item) => ({
      label: item.label,
      value: item.value,
    })),
  ];

  readonly dateOptions = [
    {
      label: 'Todas las fechas',
      value: 'all',
    },

    {
      label: 'Hoy',
      value: 'today',
    },

    {
      label: 'Últimos 7 días',
      value: 'last7',
    },

    {
      label: 'Últimos 30 días',
      value: 'last30',
    },
  ];

  readonly filteredRows = computed(() => {
    const type = this.typeFilter();

    const date = this.dateFilter();

    return this.rows().filter((row) => {
      if (type !== 'all' && row.movement.type !== type) {
        return false;
      }

      return this.matchesDate(row.movement.createdAt, date);
    });
  });

  readonly totalEntries = computed(() => {
    const total = this.rows()
      .filter((row) => row.movement.type !== 'initial' && row.variation > 0)
      .reduce((sum, row) => sum + row.variation, 0);

    const product = this.product();

    return product ? roundQuantity(total, product.unit) : total;
  });

  readonly totalExits = computed(() => {
    const total = this.rows()
      .filter((row) => row.variation < 0)
      .reduce((sum, row) => sum + Math.abs(row.variation), 0);

    const product = this.product();

    return product ? roundQuantity(total, product.unit) : total;
  });

  getMovementLabel(type: InventoryMovementType): string {
    return INVENTORY_MOVEMENT_TYPES.find((item) => item.value === type)?.label ?? 'Desconocido';
  }

  getMovementSeverity(type: InventoryMovementType): MovementSeverity {
    return INVENTORY_MOVEMENT_TYPES.find((item) => item.value === type)?.severity ?? 'secondary';
  }

  clearFilters(): void {
    this.typeFilter.set('all');

    this.dateFilter.set('all');
  }

  private matchesDate(createdAt: string, filter: KardexDateFilter): boolean {
    if (filter === 'all') {
      return true;
    }

    const from = new Date();

    from.setHours(0, 0, 0, 0);

    const to = new Date(from);

    to.setDate(to.getDate() + 1);

    switch (filter) {
      case 'last7':
        from.setDate(from.getDate() - 6);

        break;

      case 'last30':
        from.setDate(from.getDate() - 29);

        break;
    }

    const timestamp = new Date(createdAt).getTime();

    return timestamp >= from.getTime() && timestamp < to.getTime();
  }
}
