import { Component, computed, inject, OnInit, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { ConfirmationService, MessageService } from 'primeng/api';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

import {
  LucideTruck,
  LucideCircleCheck,
  LucideCircleMinus,
  LucideSearch,
  LucideBuildingComplex,
  LucidePencil,
} from '@lucide/angular';

import { Supplier, SupplierFormData } from '@models/supplier/supplier.model';
import { SupplierService } from '@services/supplier.service';
import { SupplierForm } from '../../components/supplier-form/supplier-form';

type StatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-supplier-list',
  imports: [
    FormsModule,
    ButtonModule,
    TableModule,
    InputTextModule,
    SelectModule,
    DialogModule,
    TagModule,
    ToastModule,
    ConfirmDialogModule,
    SupplierForm,
    LucideTruck,
    LucideCircleCheck,
    LucideCircleMinus,
    LucideSearch,
    LucideBuildingComplex,
    LucidePencil,
  ],
  providers: [ConfirmationService],
  templateUrl: './supplier-list.html',
  styleUrl: './supplier-list.css',
})
export class SupplierList implements OnInit {
  readonly service = inject(SupplierService);

  private readonly messageService = inject(MessageService);

  private readonly confirmationService = inject(ConfirmationService);

  readonly search = signal('');

  readonly statusFilter = signal<StatusFilter>('all');

  readonly dialogVisible = signal(false);

  readonly selectedSupplier = signal<Supplier | null>(null);

  readonly saving = signal(false);

  readonly statusOptions = [
    { label: 'Todos', value: 'all' },
    { label: 'Activos', value: 'active' },
    { label: 'Inactivos', value: 'inactive' },
  ];

  readonly filteredSuppliers = computed(() => {
    const search = this.search().trim().toLowerCase();

    const status = this.statusFilter();

    return this.service.suppliers().filter((supplier) => {
      const matchesSearch = [
        supplier.name,
        supplier.contactName,
        supplier.phone,
        supplier.email,
      ].some((value) => value.toLowerCase().includes(search));

      const matchesStatus =
        status === 'all' ||
        (status === 'active' && supplier.active) ||
        (status === 'inactive' && !supplier.active);

      return matchesSearch && matchesStatus;
    });
  });

  ngOnInit(): void {
    void this.loadSuppliers();
  }

  async loadSuppliers(): Promise<void> {
    try {
      await this.service.load();
    } catch (error) {
      this.showError(error);
    }
  }

  openCreate(): void {
    this.selectedSupplier.set(null);

    this.dialogVisible.set(true);
  }

  openEdit(supplier: Supplier): void {
    this.selectedSupplier.set(supplier);

    this.dialogVisible.set(true);
  }

  closeDialog(): void {
    if (!this.saving()) {
      this.dialogVisible.set(false);
    }
  }

  async saveSupplier(data: SupplierFormData): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);

    try {
      const supplier = this.selectedSupplier();

      if (supplier) {
        await this.service.update(supplier.id, data);
      } else {
        await this.service.create(data);
      }

      this.messageService.add({
        severity: 'success',
        summary: 'Operación exitosa',
        detail: supplier
          ? 'Proveedor actualizado correctamente.'
          : 'Proveedor registrado correctamente.',
      });

      this.dialogVisible.set(false);
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving.set(false);
    }
  }

  confirmStatusChange(supplier: Supplier): void {
    const active = !supplier.active;

    const action = active ? 'activar' : 'desactivar';

    this.confirmationService.confirm({
      header: 'Confirmar operación',

      message: `¿Deseas ${action} al proveedor ${supplier.name}?`,

      icon: 'pi pi-exclamation-triangle',

      acceptLabel: 'Confirmar',

      rejectLabel: 'Cancelar',

      accept: () => {
        void this.changeStatus(supplier, active);
      },
    });
  }

  private async changeStatus(supplier: Supplier, active: boolean): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);

    try {
      await this.service.setActive(supplier.id, active);

      this.messageService.add({
        severity: 'success',
        summary: 'Estado actualizado',
        detail: active
          ? 'Proveedor activado correctamente.'
          : 'Proveedor desactivado correctamente.',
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
