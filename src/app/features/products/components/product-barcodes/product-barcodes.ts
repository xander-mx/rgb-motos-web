import { Component, ElementRef, inject, input, model, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import { v4 as uuidv4 } from 'uuid';
import { LucideBarcode, LucideTrash, LucideInfo } from '@lucide/angular';
import { ProductBarcode } from '@models/product/product-barcode.model';
import { ProductService } from '@services/product.service';

@Component({
  selector: 'app-product-barcodes',
  imports: [FormsModule, ButtonModule, InputTextModule, LucideBarcode, LucideTrash, LucideInfo],
  templateUrl: './product-barcodes.html',
  styleUrl: './product-barcodes.css',
})
export class ProductBarcodes {
  private readonly productService = inject(ProductService);

  readonly barcodes = model<ProductBarcode[]>([]);
  readonly productId = input<string | null>(null);
  readonly disabled = input(false);
  readonly barcodeInput = viewChild<ElementRef<HTMLInputElement>>('barcodeInput');
  readonly code = signal('');
  readonly error = signal('');

  onCodeChange(value: string): void {
    this.code.set(value);
    this.error.set('');
  }

  onEnter(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.addBarcode();
  }

  addBarcode(): void {
    if (this.disabled()) {
      return;
    }

    const code = this.code().trim();

    this.error.set('');

    if (!code) {
      this.error.set('Captura un código de barras.');
      this.focusInput();
      return;
    }

    if (code.length > 100) {
      this.error.set('El código no puede superar los 100 caracteres.');
      return;
    }

    const duplicated = this.barcodes().some((barcode) => barcode.code === code);

    if (duplicated) {
      this.error.set('Este código ya está registrado en el producto.');

      this.focusInput();

      return;
    }

    const associatedProduct = this.productService.findByBarcode(code);

    if (associatedProduct && associatedProduct.id !== this.productId()) {
      this.error.set(`Este código pertenece al producto "${associatedProduct.name}".`);

      return;
    }

    const barcode: ProductBarcode = {
      id: uuidv4(),
      code,
    };

    this.barcodes.update((items) => [...items, barcode]);
    this.code.set('');
    this.focusInput();
  }

  removeBarcode(id: string): void {
    if (this.disabled()) {
      return;
    }

    this.barcodes.update((items) => items.filter((item) => item.id !== id));
    this.error.set('');
  }

  hasPendingChanges(): boolean {
    return this.code().trim().length > 0;
  }

  clearEntry(): void {
    if (this.disabled()) {
      return;
    }

    this.code.set('');
    this.error.set('');
  }

  private focusInput(): void {
    this.barcodeInput()?.nativeElement.focus();
  }
}
