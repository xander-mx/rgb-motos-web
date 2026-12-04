import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';

import { LucideSearch, LucideEye, LucidePackage, LucideRotateCcwClock } from '@lucide/angular';

import {
  InventoryMovement,
  InventoryMovementType,
} from '@models/inventory/inventory-movement.model';
import { InventoryMovementDetails } from '../inventory-movement-details/inventory-movement-details';

import { InventoryMovementRow } from '@models/inventory/inventory-movement-row.model';
import { InventoryService } from '@services/inventory.service';
import { INVENTORY_MOVEMENT_TYPES, MovementSeverity } from '@config/inventory-catalogs';

type MovementTypeFilter = 'all' | InventoryMovementType;
type MovementDateFilter = 'all' | 'today' | 'last7' | 'last30';

@Component({
  selector: 'app-inventory-movements',

  imports: [
    DatePipe,
    FormsModule,

    ButtonModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    DialogModule,

    LucideSearch,
    LucideEye,
    LucidePackage,
    LucideRotateCcwClock,

    InventoryMovementDetails,
  ],
  templateUrl: './inventory-movements.html',
  styleUrl: './inventory-movements.css',
})
export class InventoryMovements {
  private readonly inventoryService = inject(InventoryService);

  readonly search = signal('');
  readonly typeFilter = signal<MovementTypeFilter>('all');
  readonly dateFilter = signal<MovementDateFilter>('all');
  readonly selectedMovement = signal<InventoryMovement | null>(null);
  readonly detailVisible = signal(false);
  readonly total = computed(() => this.inventoryService.movements().length);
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
  readonly filteredMovements = computed(() => {
    const rows = this.inventoryService.searchMovements(this.search());

    const type = this.typeFilter();

    const date = this.dateFilter();

    return rows.filter((row) => {
      if (type !== 'all' && row.movement.type !== type) {
        return false;
      }

      return this.matchesDate(row.movement.createdAt, date);
    });
  });

  getMovementLabel(type: InventoryMovementType): string {
    return INVENTORY_MOVEMENT_TYPES.find((item) => item.value === type)?.label ?? 'Desconocido';
  }

  getMovementSeverity(type: InventoryMovementType): MovementSeverity {
    return INVENTORY_MOVEMENT_TYPES.find((item) => item.value === type)?.severity ?? 'secondary';
  }

  clearFilters(): void {
    this.search.set('');

    this.typeFilter.set('all');

    this.dateFilter.set('all');
  }

  openDetails(row: InventoryMovementRow): void {
    this.selectedMovement.set(row.movement);

    this.detailVisible.set(true);
  }

  onDetailVisibleChange(visible: boolean): void {
    this.detailVisible.set(visible);

    if (!visible) {
      this.selectedMovement.set(null);
    }
  }

  private matchesDate(createdAt: string, filter: MovementDateFilter): boolean {
    if (filter === 'all') {
      return true;
    }

    const now = new Date();

    const from = new Date(now);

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
