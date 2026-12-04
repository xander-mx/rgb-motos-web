import { Component, effect, inject, input, output } from '@angular/core';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { ButtonModule } from 'primeng/button';

import { Supplier, SupplierFormData } from '@models/supplier/supplier.model';

@Component({
  selector: 'app-supplier-form',
  imports: [ReactiveFormsModule, InputTextModule, TextareaModule, ToggleSwitchModule, ButtonModule],
  templateUrl: './supplier-form.html',
  styleUrl: './supplier-form.css',
})
export class SupplierForm {
  private readonly fb = inject(FormBuilder);
  readonly supplier = input<Supplier | null>(null);
  readonly saving = input(false);
  readonly saved = output<SupplierFormData>();
  readonly cancelled = output<void>();
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)]],
    contactName: ['', Validators.maxLength(120)],
    phone: ['', Validators.maxLength(30)],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    notes: ['', Validators.maxLength(500)],
    active: [true],
  });

  constructor() {
    effect(() => {
      const supplier = this.supplier();

      this.form.reset({
        name: supplier?.name ?? '',
        contactName: supplier?.contactName ?? '',
        phone: supplier?.phone ?? '',
        email: supplier?.email ?? '',
        notes: supplier?.notes ?? '',
        active: supplier?.active ?? true,
      });
    });
  }

  isInvalid(field: keyof SupplierFormData): boolean {
    const control = this.form.controls[field];

    return control.invalid && control.touched;
  }

  submit(): void {
    if (this.saving()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.saved.emit(this.form.getRawValue());
  }
}
