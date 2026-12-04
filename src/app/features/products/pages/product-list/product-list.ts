import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';

import {
  LucidePackage,
  LucideCircleCheck,
  LucideCircleMinus,
  LucideSearch,
  LucidePencil,
  LucidePackageX,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';

import { Product } from '@models/product/product.model';
import { ProductService } from '@services/product.service';
import { SupplierService } from '@services/supplier.service';
import { PRODUCT_CATEGORIES, PRODUCT_UNITS } from '@config/product-catalogs';

type StatusFilter = 'all' | 'active' | 'inactive';
type StockFilter = 'all' | 'available' | 'low' | 'out';

@Component({
  selector: 'app-product-list',

  imports: [
    CurrencyPipe,
    FormsModule,

    ButtonModule,
    TableModule,
    InputTextModule,
    SelectModule,
    TagModule,
    ToastModule,
    ConfirmDialogModule,

    LucidePackage,
    LucideCircleCheck,
    LucideCircleMinus,
    LucideSearch,
    LucidePencil,
    LucidePackageX,
    LucideTriangleExclamationPoint,
  ],
  providers: [ConfirmationService],
  templateUrl: './product-list.html',
  styleUrl: './product-list.css',
})
export class ProductList implements OnInit {
  readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly search = signal('');
  readonly categoryFilter = signal('all');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly stockFilter = signal<StockFilter>('all');
  readonly saving = signal(false);
  readonly loadError = signal(false);
  readonly pageLoading = signal(false);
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

  readonly statusOptions = [
    { label: 'Todos los estados', value: 'all' },

    { label: 'Activos', value: 'active' },

    { label: 'Inactivos', value: 'inactive' },
  ];

  readonly stockOptions = [
    { label: 'Todas las existencias', value: 'all' },

    { label: 'Disponible', value: 'available' },

    { label: 'Stock bajo', value: 'low' },

    { label: 'Sin existencias', value: 'out' },
  ];

  readonly filteredProducts = computed(() => {
    const products = this.productService.search(this.search());
    const category = this.categoryFilter();
    const status = this.statusFilter();
    const stock = this.stockFilter();

    return products.filter((product) => {
      if (category !== 'all' && product.categoryId !== category) {
        return false;
      }

      if (status === 'active' && !product.active) {
        return false;
      }

      if (status === 'inactive' && product.active) {
        return false;
      }

      const inventory = this.productService.getInventory(product.id);

      if (stock === 'all') {
        return true;
      }

      if (!inventory) {
        return false;
      }

      switch (stock) {
        case 'available':
          return inventory.quantity > 0;

        case 'low':
          return inventory.quantity > 0 && inventory.quantity <= inventory.minimumStock;

        case 'out':
          return inventory.quantity === 0;

        default:
          return true;
      }
    });
  });

  ngOnInit(): void {
    void this.loadData();
  }

  async loadData(): Promise<void> {
    if (this.pageLoading()) {
      return;
    }

    this.pageLoading.set(true);
    this.loadError.set(false);

    try {
      await Promise.all([this.productService.load(), this.supplierService.load()]);

      if (!this.productService.initialized() || !this.supplierService.initialized()) {
        throw new Error('No se pudieron cargar los catálogos.');
      }
    } catch (error) {
      this.loadError.set(true);

      this.showError(error);
    } finally {
      this.pageLoading.set(false);
    }
  }

  openCreate(): void {
    void this.router.navigate(['/products', 'new']);
  }

  openEdit(product: Product): void {
    void this.router.navigate(['/products', product.id, 'edit']);
  }

  clearFilters(): void {
    this.search.set('');
    this.categoryFilter.set('all');
    this.statusFilter.set('all');
    this.stockFilter.set('all');
  }

  getCategoryName(product: Product): string {
    return (
      PRODUCT_CATEGORIES.find((category) => category.id === product.categoryId)?.name ??
      'Sin clasificar'
    );
  }

  getSubcategoryName(product: Product): string {
    const category = PRODUCT_CATEGORIES.find((item) => item.id === product.categoryId);

    return category?.subcategories.find((item) => item.id === product.subcategoryId)?.name ?? '';
  }

  getUnitLabel(product: Product): string {
    return PRODUCT_UNITS.find((unit) => unit.value === product.unit)?.label ?? '';
  }

  getQuantity(product: Product): number | null {
    return this.productService.getInventory(product.id)?.quantity ?? null;
  }

  getStockSeverity(product: Product): 'success' | 'warn' | 'danger' | 'secondary' {
    const inventory = this.productService.getInventory(product.id);

    if (!inventory) {
      return 'secondary';
    }

    if (inventory.quantity === 0) {
      return 'danger';
    }

    if (inventory.quantity <= inventory.minimumStock) {
      return 'warn';
    }

    return 'success';
  }

  getStockLabel(product: Product): string {
    const inventory = this.productService.getInventory(product.id);

    if (!inventory) {
      return 'Sin registro';
    }

    if (inventory.quantity === 0) {
      return 'Agotado';
    }

    if (inventory.quantity <= inventory.minimumStock) {
      return 'Stock bajo';
    }

    return 'Disponible';
  }

  confirmStatusChange(product: Product): void {
    const action = product.active ? 'desactivar' : 'activar';

    this.confirmationService.confirm({
      header: product.active ? 'Desactivar producto' : 'Activar producto',

      message: `¿Deseas ${action} el producto "${product.name}"?`,

      icon: 'pi pi-exclamation-triangle',

      acceptLabel: product.active ? 'Desactivar' : 'Activar',

      rejectLabel: 'Cancelar',

      accept: () => {
        void this.changeStatus(product);
      },
    });
  }

  private async changeStatus(product: Product): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);

    try {
      await this.productService.setActive(product.id, !product.active);

      this.messageService.add({
        severity: 'success',

        summary: 'Producto actualizado',

        detail: product.active ? 'El producto fue desactivado.' : 'El producto fue activado.',
      });
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving.set(false);
    }
  }

  private showError(error: unknown): void {
    this.messageService.add({
      severity: 'error',

      summary: 'No se pudo completar la operación',

      detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
    });
  }
}
