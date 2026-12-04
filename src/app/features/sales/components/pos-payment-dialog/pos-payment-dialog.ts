import { Component, computed, input, output, signal } from '@angular/core';

import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import {
  LucideWallet,
  LucideBanknote,
  LucideCreditCard,
  LucideLandmark,
  LucideCircleCheck,
  LucideInfo,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';

import { QuantityInput } from '@components/quantity-input/quantity-input';
import { SalePaymentMethod } from '@models/sale/sale-payment.model';
import { SalePaymentData } from '@models/sale/sale-form.model';
import { toCents, fromCents } from '@utils/money.util';

@Component({
  selector: 'app-pos-payment-dialog',
  imports: [
    CurrencyPipe,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    QuantityInput,
    LucideWallet,
    LucideBanknote,
    LucideCreditCard,
    LucideLandmark,
    LucideCircleCheck,
    LucideInfo,
    LucideTriangleExclamationPoint,
  ],
  templateUrl: './pos-payment-dialog.html',
  styleUrl: './pos-payment-dialog.css',
})
export class PosPaymentDialog {
  readonly visible = input(false);
  readonly total = input<number | null>(null);
  readonly itemCount = input(0);
  readonly processing = input(false);
  readonly error = input<string | null>(null);
  readonly paymentConfirmed = output<SalePaymentData>();
  readonly closeRequested = output<void>();
  readonly dialogHidden = output<void>();
  readonly method = signal<SalePaymentMethod>('cash');
  readonly receivedAmount = signal<number | null>(null);
  readonly reference = signal('');
  readonly submitted = signal(false);
  readonly totalCents = computed<number | null>(() => {
    const total = this.total();

    if (total === null || total <= 0) {
      return null;
    }

    try {
      const cents = toCents(total);

      return cents > 0 ? cents : null;
    } catch {
      return null;
    }
  });
  readonly receivedCents = computed<number | null>(() => {
    const amount = this.receivedAmount();

    if (amount === null) {
      return null;
    }

    try {
      return toCents(amount);
    } catch {
      return null;
    }
  });
  readonly change = computed<number | null>(() => {
    if (this.method() !== 'cash') {
      return 0;
    }

    const total = this.totalCents();
    const received = this.receivedCents();

    if (total === null || received === null || received < total) {
      return null;
    }

    return fromCents(received - total);
  });
  readonly paymentError = computed<string | null>(() => {
    const total = this.totalCents();

    if (total === null || this.itemCount() <= 0) {
      return 'El total de la venta no es válido.';
    }

    if (this.method() === 'cash') {
      const received = this.receivedCents();

      if (received === null) {
        return 'Captura un importe recibido válido.';
      }

      if (received < total) {
        return 'El efectivo recibido es insuficiente.';
      }
    } else if (this.reference().trim().length > 100) {
      return 'La referencia excede la longitud permitida.';
    }

    return null;
  });
  readonly canConfirm = computed(
    () => this.visible() && !this.processing() && this.paymentError() === null,
  );
  readonly showPaymentError = computed(
    () =>
      this.paymentError() !== null &&
      (this.submitted() || (this.method() === 'cash' && this.receivedAmount() !== null)),
  );
  readonly suggestedAmounts = computed<number[]>(() => {
    const total = this.totalCents();

    if (total === null) {
      return [];
    }

    const denominations = [2000, 5000, 10000, 20000, 50000, 100000];

    const suggestions = new Set<number>();

    for (const denomination of denominations) {
      const rounded = Math.ceil(total / denomination) * denomination;

      if (Number.isSafeInteger(rounded) && rounded > total) {
        suggestions.add(rounded);
      }
    }

    return [...suggestions]
      .sort((a, b) => a - b)
      .slice(0, 3)
      .map((cents) => fromCents(cents));
  });

  reset(): void {
    this.method.set('cash');
    this.receivedAmount.set(null);
    this.reference.set('');
    this.submitted.set(false);
  }

  selectMethod(method: SalePaymentMethod): void {
    if (this.processing() || this.method() === method) {
      return;
    }

    this.method.set(method);
    this.reference.set('');
    this.submitted.set(false);
  }

  updateReceivedAmount(amount: number | null): void {
    if (!this.processing()) {
      this.receivedAmount.set(amount);
    }
  }

  updateReference(reference: string): void {
    if (!this.processing()) {
      this.reference.set(reference);
    }
  }

  selectExactAmount(): void {
    const cents = this.totalCents();

    if (!this.processing() && cents !== null) {
      this.receivedAmount.set(fromCents(cents));
    }
  }

  selectSuggestedAmount(amount: number): void {
    if (!this.processing()) {
      this.receivedAmount.set(amount);
    }
  }

  confirmPayment(): void {
    if (this.processing()) {
      return;
    }

    this.submitted.set(true);

    if (!this.canConfirm()) {
      return;
    }

    const totalCents = this.totalCents();

    if (totalCents === null) {
      return;
    }

    const method = this.method();

    const receivedCents = method === 'cash' ? this.receivedCents() : totalCents;

    if (receivedCents === null) {
      return;
    }

    const payment: SalePaymentData = {
      method,
      receivedAmount: fromCents(receivedCents),
      reference: method === 'cash' ? '' : this.reference().trim(),
    };

    this.paymentConfirmed.emit(payment);
  }

  requestClose(): void {
    if (!this.processing()) {
      this.closeRequested.emit();
    }
  }

  onVisibleChange(visible: boolean): void {
    if (!visible) {
      this.requestClose();
    }
  }

  onHide(): void {
    this.dialogHidden.emit();
  }
}
