import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InventoryKardex } from '../inventory-kardex/inventory-kardex';

import {
  LucidePackage,
  LucideSearch,
  LucidePlus,
  LucideRotateCcwClock,
} from '@lucide/angular';
import { InventoryStock as InventoryStockRow } from '@models/inventory/inventory-stock.model';
import { InventoryService } from '@services/inventory.service';
import { PRODUCT_CATEGORIES, PRODUCT_UNITS } from '@config/product-catalogs';

type StockFilter = 'all' | 'available' | 'low' | 'out';
type ProductStatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-inventory-stock',
  imports: [
    FormsModule,
    DecimalPipe,

    ButtonModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,

    LucidePackage,
    LucideSearch,
    LucideRotateCcwClock,
    LucidePlus,

    DialogModule,
    InventoryKardex,
  ],
  templateUrl: './inventory-stock.html',
  styleUrl: './inventory-stock.css',
})
export class InventoryStock {
  private readonly inventoryService = inject(InventoryService);
  private readonly router = inject(Router);

  readonly search = signal('');
  readonly categoryFilter = signal('all');
  readonly stockFilter = signal<StockFilter>('all');
  readonly statusFilter = signal<ProductStatusFilter>('all');
  readonly total = computed(() => this.inventoryService.stocks().length);
  readonly kardexVisible = signal(false);
  readonly selectedProductId = signal<string | null>(null);
  readonly categoryOptions = [
    {
      label: 'Todas las categorías',
      value: 'all',
    },
    ...PRODUCT_CATEGORIES.map((category) => ({
      label: category.name,
      value: category.id,
    })),
  ];
  readonly stockOptions = [
    {
      label: 'Todas las existencias',
      value: 'all',
    },
    {
      label: 'Disponible',
      value: 'available',
    },
    {
      label: 'Stock bajo',
      value: 'low',
    },
    {
      label: 'Sin existencias',
      value: 'out',
    },
  ];
  readonly statusOptions = [
    {
      label: 'Todos los estados',
      value: 'all',
    },
    {
      label: 'Activos',
      value: 'active',
    },
    {
      label: 'Inactivos',
      value: 'inactive',
    },
  ];

  readonly filteredStocks = computed(() => {
    const stocks = this.inventoryService.searchStocks(this.search());
    const category = this.categoryFilter();
    const stock = this.stockFilter();
    const status = this.statusFilter();

    return stocks.filter((item) => {
      if (category !== 'all' && item.product.categoryId !== category) {
        return false;
      }

      if (status === 'active' && !item.product.active) {
        return false;
      }

      if (status === 'inactive' && item.product.active) {
        return false;
      }

      switch (stock) {
        case 'available':
          return item.inventory.quantity > 0;

        case 'low':
          return item.status === 'low';

        case 'out':
          return item.status === 'out';

        default:
          return true;
      }
    });
  });

  clearFilters(): void {
    this.search.set('');
    this.categoryFilter.set('all');
    this.stockFilter.set('all');
    this.statusFilter.set('all');
  }

  getCategoryName(stock: InventoryStockRow): string {
    return (
      PRODUCT_CATEGORIES.find((category) => category.id === stock.product.categoryId)?.name ??
      'Sin clasificar'
    );
  }

  getUnitLabel(stock: InventoryStockRow): string {
    return PRODUCT_UNITS.find((unit) => unit.value === stock.product.unit)?.label ?? '';
  }

  getStockLabel(stock: InventoryStockRow): string {
    switch (stock.status) {
      case 'available':
        return 'Disponible';

      case 'low':
        return 'Stock bajo';

      case 'out':
        return 'Agotado';
    }
  }

  getStockSeverity(stock: InventoryStockRow): 'success' | 'warn' | 'danger' {
    switch (stock.status) {
      case 'available':
        return 'success';

      case 'low':
        return 'warn';

      case 'out':
        return 'danger';
    }
  }

  openMovement(stock: InventoryStockRow): void {
    void this.router.navigate(
      ['/inventory', 'movements', 'new'],
      {
        queryParams: {
          productId: stock.product.id,
        },
      },
    );
  }

  openKardex(stock: InventoryStockRow): void {
    this.selectedProductId.set(stock.product.id);

    this.kardexVisible.set(true);
  }

  onKardexVisibleChange(visible: boolean): void {
    this.kardexVisible.set(visible);

    if (!visible) {
      this.selectedProductId.set(null);
    }
  }
}
