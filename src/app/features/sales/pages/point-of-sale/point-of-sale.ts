import {
  Component,
  inject,
  OnInit,
  signal,
  HostListener,
  viewChild,
  DestroyRef,
  computed,
} from '@angular/core';
import { PosCatalog } from '@features/sales/components/pos-catalog/pos-catalog';
import { SaleCatalogService } from '@services/sale-catalog.service';
import { SaleCartService } from '@services/sale-cart.service';
import { CurrencyPipe } from '@angular/common';
import { PosCart } from '@features/sales/components/pos-cart/pos-cart';
import { MessageService } from 'primeng/api';

import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ButtonModule } from 'primeng/button';

import { LucideTriangleExclamationPoint, LucideX } from '@lucide/angular';
import { UnsavedChanges } from '@core/interfaces/unsaved-changes.interface';
import { PosPaymentDialog } from '@features/sales/components/pos-payment-dialog/pos-payment-dialog';

import { SalePaymentData } from '@models/sale/sale-form.model';
import { SaleService } from '@services/sale.service';
import { Sale } from '@models/sale/sale.model';
import { PosSaleSuccessDialog } from '@features/sales/components/pos-sale-success-dialog/pos-sale-success-dialog';

@Component({
  selector: 'app-point-of-sale',
  imports: [
    PosCatalog,
    PosCart,
    CurrencyPipe,
    ConfirmDialogModule,
    ButtonModule,
    LucideTriangleExclamationPoint,
    LucideX,
    PosPaymentDialog,
    PosSaleSuccessDialog,
  ],
  templateUrl: './point-of-sale.html',
  styleUrl: './point-of-sale.css',
})
export class PointOfSale implements OnInit, UnsavedChanges {
  private readonly catalogService = inject(SaleCatalogService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  protected readonly cartService = inject(SaleCartService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly saleService = inject(SaleService);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly catalog = viewChild(PosCatalog);
  readonly mobileView = signal<'catalog' | 'cart'>('catalog');
  readonly cart = viewChild(PosCart);
  readonly lastAddedProductId = signal<string | null>(null);
  readonly cancelConfirmationVisible = signal(false);
  readonly paymentDialog = viewChild(PosPaymentDialog);
  readonly paymentDialogVisible = signal(false);
  readonly paymentProcessing = signal(false);
  readonly paymentError = signal<string | null>(null);
  readonly lastCompletedSale = signal<Sale | null>(null);
  readonly saleSuccessVisible = signal(false);
  readonly saleSuccessPending = signal(false);
  readonly saleSuccessClosing = signal(false);
  readonly posInteractionBlocked = computed(
    () =>
      this.paymentDialogVisible() ||
      this.paymentProcessing() ||
      this.cancelConfirmationVisible() ||
      this.saleSuccessPending() ||
      this.saleSuccessVisible() ||
      this.saleSuccessClosing(),
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cartService.clear();
    });
  }

  ngOnInit(): void {
    void this.loadData();
  }

  async loadData(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);

    try {
      await this.catalogService.load();
    } catch (error) {
      this.loadError.set(
        error instanceof Error ? error.message : 'No se pudo cargar el punto de venta.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  toggleMobileView(): void {
    if (this.posInteractionBlocked()) {
      return;
    }

    this.mobileView.update((current) => (current === 'catalog' ? 'cart' : 'catalog'));
  }

  onCheckoutRequested(): void {
    if (
      this.loading() ||
      this.posInteractionBlocked() ||
      this.catalog()?.quantityDialogVisible() ||
      !this.cartService.canCheckout()
    ) {
      return;
    }

    const dialog = this.paymentDialog();

    if (!dialog) {
      return;
    }

    this.paymentError.set(null);
    dialog.reset();
    this.paymentDialogVisible.set(true);
  }

  onCancelRequested(): void {
    if (!this.cartService.hasUnsavedChanges() || this.posInteractionBlocked()) {
      return;
    }

    this.cancelConfirmationVisible.set(true);

    this.confirmationService.confirm({
      key: 'cancel-pos-sale',
      header: 'Cancelar venta',
      message: '¿Estás seguro de que deseas cancelar la venta actual?',
      accept: () => {
        this.cartService.clear();
        this.lastAddedProductId.set(null);
        this.cancelConfirmationVisible.set(false);
        this.messageService.add({
          severity: 'info',
          summary: 'Venta cancelada',
          detail: 'El carrito se ha limpiado correctamente.',
        });

        this.focusCatalog();
      },
      reject: () => {
        this.cancelConfirmationVisible.set(false);
      },
    });
  }

  onProductAdded(productId: string): void {
    this.lastAddedProductId.set(productId);

    this.cart()?.highlightProduct(productId);

    requestAnimationFrame(() => {
      this.cart()?.scrollToProduct(productId);
    });
  }

  focusCatalog(): void {
    this.mobileView.set('catalog');

    requestAnimationFrame(() => {
      this.catalog()?.focusSearch();
    });
  }

  focusLastProduct(): void {
    const items = this.cartService.items();

    if (items.length === 0) {
      this.focusCatalog();
      return;
    }

    const lastAddedId = this.lastAddedProductId();

    const productId =
      lastAddedId && this.cartService.hasProduct(lastAddedId)
        ? lastAddedId
        : items[items.length - 1].product.id;

    this.mobileView.set('cart');

    requestAnimationFrame(() => {
      this.cart()?.focusQuantity(productId);
    });
  }

  hasUnsavedChanges(): boolean {
    return this.cartService.hasUnsavedChanges();
  }

  onPaymentCloseRequested(): void {
    if (this.paymentProcessing()) {
      return;
    }

    this.paymentDialogVisible.set(false);
    this.paymentError.set(null);
  }

  async onPaymentConfirmed(payment: SalePaymentData): Promise<void> {
    if (!this.paymentDialogVisible() || this.paymentProcessing() || this.saleService.saving()) {
      return;
    }

    this.paymentProcessing.set(true);

    this.paymentError.set(null);

    let sale: Sale;

    try {
      const data = this.cartService.buildSaleData(payment);

      sale = await this.saleService.createSale(data);
    } catch (error) {
      this.paymentError.set(
        error instanceof Error ? error.message : 'No se pudo registrar la venta.',
      );

      return;
    } finally {
      this.paymentProcessing.set(false);
    }

    // La venta ya se encuentra registrada.
    this.lastCompletedSale.set(sale);
    this.cartService.clear();
    this.lastAddedProductId.set(null);
    this.saleSuccessPending.set(true);
    this.paymentDialogVisible.set(false);
  }

  isSaleProcessing(): boolean {
    return this.paymentProcessing() || this.saleService.saving();
  }

  onPaymentDialogHidden(): void {
    if (!this.saleSuccessPending()) {
      return;
    }

    this.saleSuccessVisible.set(true);
    this.saleSuccessPending.set(false);
  }

  onNewSaleRequested(): void {
    if (!this.saleSuccessVisible()) {
      return;
    }

    this.saleSuccessClosing.set(true);
    this.saleSuccessVisible.set(false);
  }

  onSaleSuccessHidden(): void {
    this.saleSuccessClosing.set(false);
    this.focusCatalog();
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyboardShortcut(event: KeyboardEvent): void {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    if (this.posInteractionBlocked()) {
      return;
    }

    const catalog = this.catalog();
    const cart = this.cart();

    if (
      this.loading() ||
      !catalog ||
      !cart ||
      catalog.disabled() ||
      cart.disabled() ||
      catalog.quantityDialogVisible()
    ) {
      return;
    }

    if (
      document.querySelector(
        '[role="dialog"][aria-modal="true"], ' + '[role="alertdialog"][aria-modal="true"]',
      )
    ) {
      return;
    }

    switch (event.key) {
      case 'F2':
        event.preventDefault();
        this.focusCatalog();
        break;

      case 'F4':
        event.preventDefault();
        this.focusLastProduct();
        break;

      case 'F8':
        event.preventDefault();

        if (this.cartService.canCheckout()) {
          this.onCheckoutRequested();
        }

        break;
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  handleBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.isSaleProcessing() || this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }
}
