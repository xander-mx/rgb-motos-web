import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ElementRef,
  viewChild,
  DestroyRef,
} from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  LucideShoppingCart,
  LucideTrash,
  LucideWallet,
  LucideChevronDown,
  LucideChevronUp,
  LucideRefreshCw,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { QuantityInput } from '@components/quantity-input/quantity-input';
import { SaleCartService } from '@services/sale-cart.service';
import { ProductService } from '@services/product.service';
import { SaleCartRow } from '@models/sale/sale-cart-row.model';
import { PRODUCT_UNITS } from '@config/product-catalogs';
import { getQuantityDecimals, subtractQuantity } from '@utils/quantity.util';

@Component({
  selector: 'app-pos-cart',
  imports: [
    CurrencyPipe,
    DecimalPipe,
    FormsModule,
    ButtonModule,
    QuantityInput,
    LucideShoppingCart,
    LucideTrash,
    LucideWallet,
    LucideChevronDown,
    LucideChevronUp,
    LucideRefreshCw,
    LucideTriangleExclamationPoint,
  ],
  templateUrl: './pos-cart.html',
  styleUrl: './pos-cart.css',
})
export class PosCart {
  protected readonly cartService = inject(SaleCartService);
  private readonly productService = inject(ProductService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private highlightTimeout: ReturnType<typeof setTimeout> | null = null;
  readonly disabled = input(false);
  readonly checkoutRequested = output<void>();
  readonly cancelRequested = output<void>();
  readonly notesVisible = signal(false);
  readonly rows = this.cartService.rows;
  readonly itemCount = this.cartService.itemCount;
  readonly total = this.cartService.total;
  readonly canCheckout = computed(() => !this.disabled() && this.cartService.canCheckout());
  readonly quantityConfirmed = output<void>();
  readonly itemsContainer = viewChild<ElementRef<HTMLDivElement>>('itemsContainer');
  readonly highlightedProductId = signal<string | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.highlightTimeout !== null) {
        clearTimeout(this.highlightTimeout);
      }
    });
  }

  toggleNotes(): void {
    this.notesVisible.update((value) => !value);
  }

  getProductSubtitle(row: SaleCartRow): string {
    const product = row.item.product;

    return [product.sku, product.brand, product.model].filter(Boolean).join(' · ');
  }

  getUnitLabel(row: SaleCartRow): string {
    return PRODUCT_UNITS.find((unit) => unit.value === row.item.product.unit)?.label ?? '';
  }

  getDecimals(row: SaleCartRow): number {
    return getQuantityDecimals(row.item.product.unit);
  }

  getRemainingQuantity(row: SaleCartRow): number | null {
    if (row.error !== null || row.item.quantity === null) {
      return null;
    }

    return subtractQuantity(row.availableQuantity, row.item.quantity, row.item.product.unit);
  }

  getCurrentPrice(row: SaleCartRow): number | null {
    return this.productService.findById(row.item.product.id)?.salePrice ?? null;
  }

  updateQuantity(productId: string, quantity: number | null): void {
    if (this.disabled()) {
      return;
    }

    this.cartService.updateQuantity(productId, quantity);
  }

  updateNotes(notes: string): void {
    if (!this.disabled()) {
      this.cartService.notes.set(notes);
    }
  }

  removeProduct(productId: string): void {
    if (this.disabled()) {
      return;
    }

    this.cartService.removeProduct(productId);
  }

  refreshPrice(productId: string): void {
    if (this.disabled()) {
      return;
    }

    try {
      this.cartService.refreshPrice(productId);
    } catch (error) {
      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo actualizar el precio',
        detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
      });
    }
  }

  requestCheckout(): void {
    if (this.canCheckout()) {
      this.checkoutRequested.emit();
    }
  }

  requestCancel(): void {
    if (!this.disabled() && this.cartService.hasUnsavedChanges()) {
      this.cancelRequested.emit();
    }
  }

  highlightProduct(productId: string): void {
    this.highlightedProductId.set(productId);

    if (this.highlightTimeout !== null) {
      clearTimeout(this.highlightTimeout);
    }

    this.highlightTimeout = setTimeout(() => {
      this.highlightedProductId.set(null);
      this.highlightTimeout = null;
    }, 1800);
  }

  scrollToProduct(productId: string): void {
    const container = this.itemsContainer()?.nativeElement;

    const element = this.findProductElement(productId);

    if (!container || !element || container.clientHeight === 0) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const elementRect = element.getBoundingClientRect();
    const visibleTop = containerRect.top + container.clientTop;
    const visibleBottom = visibleTop + container.clientHeight;

    if (elementRect.top < visibleTop) {
      container.scrollTop += elementRect.top - visibleTop;
    } else if (elementRect.bottom > visibleBottom) {
      container.scrollTop += Math.min(
        elementRect.bottom - visibleBottom,
        elementRect.top - visibleTop,
      );
    }
  }

  focusQuantity(productId: string): void {
    if (this.disabled()) {
      return;
    }

    const element = this.findProductElement(productId);
    const input = element?.querySelector<HTMLInputElement>('app-quantity-input input');

    if (!input || input.disabled) {
      return;
    }

    this.scrollToProduct(productId);

    input.focus({
      preventScroll: true,
    });

    input.select();
  }

  onQuantityConfirmed(productId: string): void {
    if (this.disabled()) {
      return;
    }

    const row = this.rows().find((item) => item.item.product.id === productId);

    if (!row) {
      return;
    }

    if (row.error !== null) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Revisa la partida',
        detail: row.error,
      });

      this.focusQuantity(productId);

      return;
    }

    this.quantityConfirmed.emit();
  }

  // ########## Métodos Privados ##########

  private findProductElement(productId: string): HTMLElement | undefined {
    const container = this.itemsContainer()?.nativeElement;

    if (!container) {
      return undefined;
    }

    return Array.from(container.querySelectorAll<HTMLElement>('[data-product-id]')).find(
      (element) => element.dataset['productId'] === productId,
    );
  }
}
