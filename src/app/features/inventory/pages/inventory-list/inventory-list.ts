import { Component, computed, inject, OnInit, signal } from '@angular/core';

import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { TabsModule } from 'primeng/tabs';

import { MessageService } from 'primeng/api';

import {
  LucidePackage,
  LucidePackageX,
  LucideTriangleExclamationPoint,
  LucideArrowLeftRight,
  LucideWarehouse,
  LucideRotateCcwClock,
} from '@lucide/angular';

import { InventoryService } from '@services/inventory.service';

import { InventoryStock } from '../../components/inventory-stock/inventory-stock';

import { InventoryMovements } from '../../components/inventory-movements/inventory-movements';

type InventoryTab = 'stock' | 'movements';

@Component({
  selector: 'app-inventory-list',

  imports: [
    ButtonModule,
    TabsModule,

    LucidePackage,
    LucidePackageX,
    LucideTriangleExclamationPoint,
    LucideArrowLeftRight,
    LucideWarehouse,
    LucideRotateCcwClock,

    InventoryStock,
    InventoryMovements,
  ],

  templateUrl: './inventory-list.html',

  styleUrl: './inventory-list.css',
})
export class InventoryList implements OnInit {
  readonly inventoryService = inject(InventoryService);

  private readonly router = inject(Router);

  private readonly messageService = inject(MessageService);

  readonly loading = signal(false);

  readonly loadError = signal(false);

  readonly activeTab = signal<InventoryTab>('stock');

  readonly today = signal(new Date());

  readonly todayMovementCount = computed(() =>
    this.inventoryService.getMovementCountByDate(this.today()),
  );

  ngOnInit(): void {
    void this.loadData();
  }

  async loadData(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);

    this.loadError.set(false);

    try {
      await this.inventoryService.load();

      this.today.set(new Date());
    } catch (error) {
      this.loadError.set(true);

      this.messageService.add({
        severity: 'error',

        summary: 'Error al cargar inventario',

        detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
      });
    } finally {
      this.loading.set(false);
    }
  }

  onTabChange(value: string | number | undefined): void {
    if (value === 'stock' || value === 'movements') {
      this.activeTab.set(value);

      this.today.set(new Date());
    }
  }

  openMovementForm(): void {
    void this.router.navigate(['/inventory', 'movements', 'new']);
  }
}
