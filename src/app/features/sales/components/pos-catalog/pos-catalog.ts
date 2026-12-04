import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  ElementRef,
} from '@angular/core';

import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import {
  LucideScanBarcode,
  LucideSearch,
  LucideSlidersHorizontal,
  LucidePlus,
  LucideX,
  LucideChevronLeft,
  LucideChevronRight,
  LucidePackageSearch,
  LucideBike,
} from '@lucide/angular';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';

import { QuantityInput } from '@components/quantity-input/quantity-input';
import { SaleCatalogService } from '@services/sale-catalog.service';
import { SaleCartService } from '@services/sale-cart.service';
import { SaleCatalogRow } from '@models/sale/sale-catalog-row.model';

import {
  SaleCatalogStockFilter,
  SaleCompatibilityFilter,
} from '@models/sale/sale-catalog-filter.model';

import {
  createDefaultSaleCatalogFilter,
  SALE_CATALOG_PAGE_SIZES,
  SALE_SEARCH_DEBOUNCE_MS,
} from '@config/sale-catalog.config';

import { PRODUCT_CATEGORIES, PRODUCT_UNITS } from '@config/product-catalogs';

import { isValidQuantity, getQuantityDecimals } from '@utils/quantity.util';

@Component({
  selector: 'app-pos-catalog',
  imports: [
    CurrencyPipe,
    DecimalPipe,
    ReactiveFormsModule,
    FormsModule,
    LucideScanBarcode,
    LucideSlidersHorizontal,
    LucidePlus,
    LucideX,
    LucideChevronLeft,
    LucideChevronRight,
    LucidePackageSearch,
    LucideBike,
    ButtonModule,
    InputTextModule,
    DialogModule,
    QuantityInput,
  ],
  templateUrl: './pos-catalog.html',
  styleUrl: './pos-catalog.css',
})
export class PosCatalog {
  private readonly catalogService = inject(SaleCatalogService);
  private readonly cartService = inject(SaleCartService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  readonly disabled = input(false);
  readonly productAdded = output<string>();
  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  readonly resultsContainer = viewChild<ElementRef<HTMLDivElement>>('resultsContainer');
  readonly searchControl = new FormControl('', {
    nonNullable: true,
  });
  readonly filter = signal(createDefaultSaleCatalogFilter());
  readonly filtersVisible = signal(false);
  readonly categories = PRODUCT_CATEGORIES;
  readonly pageSizes = SALE_CATALOG_PAGE_SIZES;
  readonly totalProducts = this.catalogService.totalProducts;
  readonly catalogPage = computed(() => this.catalogService.search(this.filter()));
  readonly rows = computed(() => this.catalogPage().rows);
  readonly firstRecord = computed(() => {
    const page = this.catalogPage();
    return page.totalRecords === 0 ? 0 : page.page * page.pageSize + 1;
  });
  readonly lastRecord = computed(() => {
    const page = this.catalogPage();
    return Math.min((page.page + 1) * page.pageSize, page.totalRecords);
  });
  readonly activeFilterCount = computed(() => {
    const filter = this.filter();
    const compatibility = filter.compatibility;

    return (
      Number(filter.categoryId !== null) +
      Number(filter.stock !== 'all') +
      Number(!!compatibility.motorcycleBrand.trim()) +
      Number(!!compatibility.motorcycleModel.trim()) +
      Number(compatibility.engineCapacity !== null) +
      Number(compatibility.year !== null)
    );
  });
  readonly quantityDialogVisible = signal(false);
  readonly selectedRow = signal<SaleCatalogRow | null>(null);
  readonly requestedQuantity = signal<number | null>(null);
  readonly selectedProductDecimals = computed(() => {
    const row = this.selectedRow();

    return row ? this.getQuantityDecimals(row) : 0;
  });
  readonly maximumRequestedQuantity = computed(() => {
    const row = this.selectedRow();

    if (!row) {
      return 0;
    }

    const stock = this.cartService.getAvailableQuantity(row.product.id);
    const item = this.cartService.findItem(row.product.id);
    const quantity = item ? item.quantity : 0;

    if (quantity === null || !isValidQuantity(quantity, row.product.unit)) {
      return 0;
    }

    const decimals = this.getQuantityDecimals(row);
    const factor = 10 ** decimals;

    return Math.max(0, Math.round((stock - quantity) * factor) / factor);
  });
  readonly validRequestedQuantity = computed(() => {
    const row = this.selectedRow();
    const quantity = this.requestedQuantity();

    return (
      row !== null &&
      quantity !== null &&
      isValidQuantity(quantity, row.product.unit) &&
      quantity > 0 &&
      quantity <= this.maximumRequestedQuantity()
    );
  });
  readonly selectedProductId = signal<string | null>(null);
  readonly selectedProductRow = computed(() => {
    const productId = this.selectedProductId();

    return this.rows().find((row) => row.product.id === productId);
  });
  private clearAfterAdd = false;

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(SALE_SEARCH_DEBOUNCE_MS), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        if (query !== this.searchControl.value) {
          return;
        }

        this.applySearch(query);
      });
  }

  focusSearch(): void {
    if (this.disabled()) {
      return;
    }

    this.searchInput()?.nativeElement.focus();
  }

  clearSearch(): void {
    this.searchControl.setValue('');
    this.selectedProductId.set(null);
    this.applySearch('');
    this.scrollToTop();
    this.focusSearch();
  }

  toggleFilters(): void {
    this.filtersVisible.update((visible) => !visible);
  }

  setCategory(categoryId: string): void {
    this.filter.update((current) => ({
      ...current,

      categoryId: categoryId || null,

      page: 0,
    }));

    this.scrollToTop();
  }

  setStockFilter(stock: SaleCatalogStockFilter): void {
    this.filter.update((current) => ({
      ...current,

      stock,

      page: 0,
    }));

    this.scrollToTop();
  }

  updateCompatibility<K extends keyof SaleCompatibilityFilter>(
    property: K,
    value: SaleCompatibilityFilter[K],
  ): void {
    this.filter.update((current) => ({
      ...current,
      compatibility: {
        ...current.compatibility,

        [property]: value,
      },
      page: 0,
    }));

    this.scrollToTop();
  }

  clearFilters(): void {
    this.filter.update((current) => ({
      ...createDefaultSaleCatalogFilter(),
      query: this.searchControl.value.trim(),
      pageSize: current.pageSize,
    }));

    this.scrollToTop();
  }

  setPage(page: number): void {
    this.filter.update((current) => ({
      ...current,

      page,
    }));

    this.scrollToTop();
  }

  previousPage(): void {
    const page = this.catalogPage().page;

    if (page > 0) {
      this.setPage(page - 1);
    }
  }

  nextPage(): void {
    const page = this.catalogPage();

    if (page.page + 1 < page.totalPages) {
      this.setPage(page.page + 1);
    }
  }

  setPageSize(pageSize: number): void {
    this.filter.update((current) => ({
      ...current,

      pageSize,

      page: 0,
    }));

    this.scrollToTop();
  }

  getUnitLabel(row: SaleCatalogRow): string {
    return PRODUCT_UNITS.find((unit) => unit.value === row.product.unit)?.label ?? '';
  }

  getStockLabel(row: SaleCatalogRow): string {
    switch (row.stockStatus) {
      case 'out':
        return 'Agotado';

      case 'low':
        return 'Stock bajo';

      default:
        return 'Disponible';
    }
  }

  getProductSubtitle(row: SaleCatalogRow): string {
    return [row.product.sku, row.product.brand, row.product.model].filter(Boolean).join(' · ');
  }

  getQuantityDecimals(row: SaleCatalogRow): number {
    return getQuantityDecimals(row.product.unit);
  }

  confirmRequestedQuantity(): void {
    const row = this.selectedRow();
    const quantity = this.requestedQuantity();

    if (!row || quantity === null || !this.validRequestedQuantity() || this.disabled()) {
      return;
    }

    if (this.addToCart(row, quantity)) {
      this.quantityDialogVisible.set(false);
    }
  }

  closeQuantityDialog(): void {
    this.quantityDialogVisible.set(false);
  }

  onQuantityDialogHide(): void {
    this.clearAfterAdd = false;
    this.selectedRow.set(null);
    this.requestedQuantity.set(null);
    this.focusSearch();
  }

  addProduct(row: SaleCatalogRow, clearSearchAfterAdd = false): void {
    if (this.disabled()) {
      return;
    }
    this.clearAfterAdd = clearSearchAfterAdd;

    if (!row.canAdd) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Producto no disponible',
        detail: 'Verifica las existencias y la cantidad capturada.',
      });

      if (clearSearchAfterAdd) {
        this.clearAfterAdd = false;
        this.searchInput()?.nativeElement.select();
      }

      return;
    }

    const remaining = row.remainingQuantity;

    if (remaining === null || remaining <= 0) {
      return;
    }

    if (remaining < 1) {
      if (this.getQuantityDecimals(row) === 0) {
        return;
      }

      this.selectedRow.set(row);
      this.requestedQuantity.set(remaining);
      this.quantityDialogVisible.set(true);

      return;
    }

    this.addToCart(row, 1);
  }

  onSearchKeydown(event: KeyboardEvent): void {
    if (this.disabled() || this.quantityDialogVisible() || event.isComposing) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.applySearch(this.searchControl.value);
        this.moveSelection(1);
        break;

      case 'ArrowUp':
        event.preventDefault();
        this.applySearch(this.searchControl.value);
        this.moveSelection(-1);
        break;

      case 'Enter':
        event.preventDefault();
        event.stopPropagation();

        if (!event.repeat) {
          this.handleSearchEnter();
        }

        break;

      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        this.clearSearch();
        break;
    }
  }

  //########## Métodos Privados ##########

  private addToCart(row: SaleCatalogRow, quantity: number): boolean {
    if (this.disabled()) {
      return false;
    }

    try {
      this.cartService.addProduct(row.product, quantity);
    } catch (error) {
      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo agregar el producto',
        detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
      });

      return false;
    }

    this.productAdded.emit(row.product.id);
    const clearSearch = this.clearAfterAdd;
    this.clearAfterAdd = false;

    if (clearSearch) {
      this.clearSearch();
    } else {
      this.focusSearch();
    }

    return true;
  }

  private scrollToTop(): void {
    this.resultsContainer()?.nativeElement.scrollTo({
      top: 0,
    });
  }

  private moveSelection(direction: 1 | -1): void {
    const rows = this.rows();

    if (rows.length === 0) {
      this.selectedProductId.set(null);
      return;
    }

    const currentIndex = rows.findIndex((row) => row.product.id === this.selectedProductId());

    const nextIndex =
      currentIndex === -1
        ? direction === 1
          ? 0
          : rows.length - 1
        : Math.max(0, Math.min(rows.length - 1, currentIndex + direction));

    const row = rows[nextIndex];

    this.selectedProductId.set(row.product.id);
    this.scrollToSelectedProduct();
  }

  private scrollToSelectedProduct(): void {
    const container = this.resultsContainer()?.nativeElement;

    const productId = this.selectedProductId();

    if (!container || !productId) {
      return;
    }

    const elements = container.querySelectorAll<HTMLElement>('[data-product-id]');
    const element = Array.from(elements).find((item) => item.dataset['productId'] === productId);

    element?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant',
    });
  }

  private applySearch(query: string): void {
    const normalized = query.trim();

    if (this.filter().query === normalized) {
      return;
    }

    this.selectedProductId.set(null);

    this.filter.update((current) => ({
      ...current,
      query: normalized,
      page: 0,
    }));

    this.scrollToTop();
  }

  private handleSearchEnter(): void {
    const query = this.searchControl.value.trim();

    if (query) {
      const exactRow = this.catalogService.findExactProduct(query);

      if (exactRow) {
        this.addProduct(exactRow, true);
        return;
      }
    }

    this.applySearch(query);

    const selectedRow = this.selectedProductRow();

    if (selectedRow) {
      this.addProduct(selectedRow);
      return;
    }

    const page = this.catalogPage();

    if (query && page.totalRecords === 1) {
      this.addProduct(page.rows[0]);
      return;
    }

    if (page.totalRecords === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Producto no encontrado',
        detail: 'Verifica el código o término de búsqueda.',
      });

      return;
    }

    if (query) {
      this.messageService.add({
        severity: 'info',
        summary: 'Selecciona un producto',
        detail: 'Utiliza las flechas para elegir una coincidencia.',
      });
    }
  }
}
