import { Component, inject, input, model, signal } from '@angular/core';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { v4 as uuidv4 } from 'uuid';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';

import { LucideBike, LucideTrash, LucideInfo, LucidePencil } from '@lucide/angular';

import { ProductCompatibility } from '@models/product/product-compatibility.model';

import { normalizeSearch } from '@utils/search.util';

@Component({
  selector: 'app-product-compatibilities',

  imports: [
    ReactiveFormsModule,

    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,

    LucideBike,
    LucideTrash,
    LucideInfo,
    LucidePencil,
  ],
  templateUrl: './product-compatibilities.html',
  styleUrl: './product-compatibilities.css',
})
export class ProductCompatibilities {
  private readonly fb = inject(FormBuilder);

  readonly compatibilities = model<ProductCompatibility[]>([]);
  readonly disabled = input(false);
  readonly error = signal('');
  readonly editingId = signal<string | null>(null);
  readonly maxYear = new Date().getFullYear() + 2;
  readonly form = this.fb.group({
    motorcycleBrand: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(100),
    ]),
    motorcycleModel: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(100),
    ]),
    engineCapacity: this.fb.control<number | null>(null, Validators.min(1)),
    yearFrom: this.fb.control<number | null>(null, [
      Validators.min(1900),
      Validators.max(this.maxYear),
    ]),
    yearTo: this.fb.control<number | null>(null, [
      Validators.min(1900),
      Validators.max(this.maxYear),
    ]),
    notes: this.fb.nonNullable.control('', Validators.maxLength(500)),
  });

  isInvalid(control: keyof typeof this.form.controls): boolean {
    const field = this.form.controls[control];
    return field.invalid && field.touched;
  }

  addCompatibility(): void {
    if (this.disabled()) {
      return;
    }

    this.error.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.error.set('Revisa los datos de la motocicleta.');

      return;
    }

    const values = this.form.getRawValue();
    const { engineCapacity, yearFrom, yearTo } = values;

    if (yearFrom !== null && !Number.isInteger(yearFrom)) {
      this.error.set('El año inicial debe ser un número entero.');
      return;
    }

    if (yearTo !== null && !Number.isInteger(yearTo)) {
      this.error.set('El año final debe ser un número entero.');
      return;
    }

    if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
      this.error.set('El año inicial no puede ser mayor al año final.');
      return;
    }

    const compatibility: ProductCompatibility = {
      id: this.editingId() ?? uuidv4(),

      motorcycleBrand: values.motorcycleBrand.trim(),
      motorcycleModel: values.motorcycleModel.trim(),
      engineCapacity,
      yearFrom,
      yearTo,
      notes: values.notes.trim(),
    };

    if (this.isDuplicated(compatibility)) {
      this.error.set('Esta compatibilidad ya está registrada.');
      return;
    }

    const editingId = this.editingId();

    if (editingId !== null) {
      this.compatibilities.update((items) =>
        items.map((item) => (item.id === editingId ? compatibility : item)),
      );
    } else {
      this.compatibilities.update((items) => [...items, compatibility]);
    }

    this.resetForm();
  }

  editCompatibility(compatibility: ProductCompatibility): void {
    if (this.disabled()) {
      return;
    }

    this.editingId.set(compatibility.id);
    this.error.set('');

    this.form.reset({
      motorcycleBrand: compatibility.motorcycleBrand,
      motorcycleModel: compatibility.motorcycleModel,
      engineCapacity: compatibility.engineCapacity,
      yearFrom: compatibility.yearFrom,
      yearTo: compatibility.yearTo,
      notes: compatibility.notes,
    });
  }

  removeCompatibility(id: string): void {
    if (this.disabled()) {
      return;
    }

    this.compatibilities.update((items) => items.filter((item) => item.id !== id));

    if (this.editingId() === id) {
      this.resetForm();
    }

    this.error.set('');
  }

  resetForm(): void {
    this.form.reset({
      motorcycleBrand: '',
      motorcycleModel: '',
      engineCapacity: null,
      yearFrom: null,
      yearTo: null,
      notes: '',
    });

    this.editingId.set(null);
    this.error.set('');
  }

  formatYears(compatibility: ProductCompatibility): string {
    const { yearFrom, yearTo } = compatibility;

    if (yearFrom === null && yearTo === null) {
      return 'Años no especificados';
    }

    if (yearFrom !== null && yearTo === null) {
      return `Desde ${yearFrom}, fin no especificado`;
    }

    if (yearFrom === null && yearTo !== null) {
      return `Hasta ${yearTo}, inicio no especificado`;
    }

    if (yearFrom === yearTo) {
      return String(yearFrom);
    }

    return `${yearFrom} - ${yearTo}`;
  }

  onEnter(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.addCompatibility();
  }

  hasPendingChanges(): boolean {
    const values = this.form.getRawValue();

    return (
      this.editingId() !== null ||
      values.motorcycleBrand.trim() !== '' ||
      values.motorcycleModel.trim() !== '' ||
      values.engineCapacity !== null ||
      values.yearFrom !== null ||
      values.yearTo !== null ||
      values.notes.trim() !== ''
    );
  }

  private isDuplicated(compatibility: ProductCompatibility): boolean {
    return this.compatibilities().some(
      (item) =>
        item.id !== compatibility.id &&
        normalizeSearch(item.motorcycleBrand) === normalizeSearch(compatibility.motorcycleBrand) &&
        normalizeSearch(item.motorcycleModel) === normalizeSearch(compatibility.motorcycleModel) &&
        item.engineCapacity === compatibility.engineCapacity &&
        item.yearFrom === compatibility.yearFrom &&
        item.yearTo === compatibility.yearTo,
    );
  }
}
