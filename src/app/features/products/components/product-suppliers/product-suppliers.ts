import { Component, computed, inject, input, model, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe } from '@angular/common';
import { v4 as uuidv4 } from 'uuid';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';

import { LucideTruck, LucidePencil, LucideTrash, LucideInfo } from '@lucide/angular';
import { ProductSupplier } from '@models/product/product-supplier.model';
import { SupplierService } from '@services/supplier.service';

@Component({
  selector: 'app-product-suppliers',
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,

    ButtonModule,
    SelectModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    TagModule,

    LucideTruck,
    LucidePencil,
    LucideTrash,
    LucideInfo,
  ],
  templateUrl: './product-suppliers.html',
  styleUrl: './product-suppliers.css',
})
export class ProductSuppliers {
  private readonly fb = inject(FormBuilder);

  private readonly supplierService = inject(SupplierService);
  readonly suppliers = model<ProductSupplier[]>([]);
  readonly disabled = input(false);
  readonly editingId = signal<string | null>(null);
  readonly error = signal('');
  readonly form = this.fb.group({
    supplierId: this.fb.nonNullable.control('', Validators.required),
    supplierPartNumber: this.fb.nonNullable.control('', Validators.maxLength(100)),
    purchaseCost: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    unitsPerPackage: this.fb.control<number | null>(1, [Validators.required, Validators.min(1)]),
    notes: this.fb.nonNullable.control('', Validators.maxLength(500)),
  });

  private readonly formValues = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly unitCost = computed(() => {
    const values = this.formValues();
    const cost = values.purchaseCost;
    const units = values.unitsPerPackage;

    if (
      cost == null ||
      units == null ||
      !Number.isFinite(cost) ||
      cost < 0 ||
      !Number.isInteger(units) ||
      units < 1
    ) {
      return null;
    }

    return cost / units;
  });

  readonly supplierOptions = computed(() => {
    const editing = this.suppliers().find((item) => item.id === this.editingId());

    return this.supplierService
      .suppliers()
      .filter((supplier) => {
        if (supplier.id === editing?.supplierId) {
          return true;
        }

        if (!supplier.active) {
          return false;
        }

        return !this.suppliers().some((item) => item.supplierId === supplier.id);
      })
      .map((supplier) => ({
        label: supplier.active ? supplier.name : `${supplier.name} (Inactivo)`,

        value: supplier.id,
      }));
  });

  isInvalid(control: keyof typeof this.form.controls): boolean {
    const field = this.form.controls[control];
    return field.invalid && field.touched;
  }

  addSupplier(): void {
    if (this.disabled()) {
      return;
    }

    this.error.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.error.set('Revisa los datos del proveedor.');

      return;
    }

    const values = this.form.getRawValue();

    const { supplierId, purchaseCost, unitsPerPackage } = values;

    if (purchaseCost === null || !Number.isFinite(purchaseCost) || purchaseCost < 0) {
      this.error.set('Captura un costo de compra válido.');
      return;
    }

    if (unitsPerPackage === null || !Number.isInteger(unitsPerPackage) || unitsPerPackage < 1) {
      this.error.set('Las unidades por empaque deben ser un entero mayor a cero.');
      return;
    }

    const supplier = this.supplierService.findById(supplierId);

    if (!supplier) {
      this.error.set('El proveedor seleccionado no existe.');
      return;
    }

    const current = this.suppliers().find((item) => item.id === this.editingId());

    if (!supplier.active && current?.supplierId !== supplierId) {
      this.error.set('No puedes asociar un proveedor inactivo.');
      return;
    }

    const duplicated = this.suppliers().some(
      (item) => item.id !== this.editingId() && item.supplierId === supplierId,
    );

    if (duplicated) {
      this.error.set('Este proveedor ya está asociado al producto.');
      return;
    }

    const relation: ProductSupplier = {
      id: this.editingId() ?? uuidv4(),
      supplierId,
      supplierPartNumber: values.supplierPartNumber.trim(),
      purchaseCost,
      unitsPerPackage,
      notes: values.notes.trim(),
    };

    const editingId = this.editingId();

    if (editingId !== null) {
      this.suppliers.update((items) =>
        items.map((item) => (item.id === editingId ? relation : item)),
      );
    } else {
      this.suppliers.update((items) => [...items, relation]);
    }

    this.resetForm();
  }

  editSupplier(relation: ProductSupplier): void {
    if (this.disabled()) {
      return;
    }

    this.editingId.set(relation.id);
    this.error.set('');

    this.form.reset({
      supplierId: relation.supplierId,
      supplierPartNumber: relation.supplierPartNumber,
      purchaseCost: relation.purchaseCost,
      unitsPerPackage: relation.unitsPerPackage,
      notes: relation.notes,
    });
  }

  removeSupplier(id: string): void {
    if (this.disabled()) {
      return;
    }

    this.suppliers.update((items) => items.filter((item) => item.id !== id));

    if (this.editingId() === id) {
      this.resetForm();
    }

    this.error.set('');
  }

  resetForm(): void {
    this.form.reset({
      supplierId: '',
      supplierPartNumber: '',
      purchaseCost: null,
      unitsPerPackage: 1,
      notes: '',
    });

    this.editingId.set(null);
    this.error.set('');
  }

  getSupplierName(supplierId: string): string {
    return this.supplierService.findById(supplierId)?.name ?? 'Proveedor no encontrado';
  }

  isSupplierActive(supplierId: string): boolean {
    return this.supplierService.findById(supplierId)?.active ?? false;
  }

  getUnitCost(relation: ProductSupplier): number {
    return relation.purchaseCost / relation.unitsPerPackage;
  }

  onEnter(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.addSupplier();
  }

  hasPendingChanges(): boolean {
    const values = this.form.getRawValue();

    return (
      this.editingId() !== null ||
      !!values.supplierId ||
      values.supplierPartNumber.trim() !== '' ||
      values.purchaseCost !== null ||
      values.unitsPerPackage !== 1 ||
      values.notes.trim() !== ''
    );
  }
}
