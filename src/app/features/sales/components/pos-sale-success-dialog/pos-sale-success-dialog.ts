import { Component, computed, input, output, viewChild, ElementRef } from '@angular/core';

import { CurrencyPipe, DatePipe } from '@angular/common';

import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

import {
  LucideCircleCheck,
  LucideCheck,
  LucideBanknote,
  LucideCreditCard,
  LucideLandmark,
  LucideShoppingCart,
} from '@lucide/angular';

import { Sale } from '@models/sale/sale.model';

@Component({
  selector: 'app-pos-sale-success-dialog',
  imports: [
    CurrencyPipe,
    DatePipe,
    DialogModule,
    ButtonModule,
    LucideCircleCheck,
    LucideCheck,
    LucideBanknote,
    LucideCreditCard,
    LucideLandmark,
    LucideShoppingCart,
  ],
  templateUrl: './pos-sale-success-dialog.html',
  styleUrl: './pos-sale-success-dialog.css',
})
export class PosSaleSuccessDialog {
  readonly visible = input(false);

  readonly sale = input<Sale | null>(null);

  readonly newSaleRequested = output<void>();

  readonly dialogHidden = output<void>();

  readonly newSaleButton = viewChild<ElementRef<HTMLButtonElement>>('newSaleButton');

  readonly paymentMethodLabel = computed(() => {
    switch (this.sale()?.payment.method) {
      case 'cash':
        return 'Efectivo';

      case 'card':
        return 'Tarjeta';

      case 'transfer':
        return 'Transferencia';

      default:
        return '—';
    }
  });

  readonly itemCount = computed(() => this.sale()?.details.length ?? 0);

  requestNewSale(): void {
    if (this.visible()) {
      this.newSaleRequested.emit();
    }
  }

  onVisibleChange(visible: boolean): void {
    if (!visible) {
      this.requestNewSale();
    }
  }

  onShow(): void {
    this.newSaleButton()?.nativeElement.focus({
      preventScroll: true,
    });
  }

  onHide(): void {
    this.dialogHidden.emit();
  }
}
