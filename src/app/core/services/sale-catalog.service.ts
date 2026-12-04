import { computed, inject, Injectable } from '@angular/core';
import { Product } from '@models/product/product.model';
import { InventoryStockStatus } from '@models/inventory/inventory-stock.model';
import { SaleCatalogRow } from '@models/sale/sale-catalog-row.model';
import { SALE_CATALOG_PAGE_SIZES } from '@config/sale-catalog.config';

import {
  SaleCatalogFilter,
  SaleCatalogPage,
  SaleCompatibilityFilter,
} from '@models/sale/sale-catalog-filter.model';

import { ProductService } from '@services/product.service';

import { SupplierService } from '@services/supplier.service';

import { SaleCartService } from '@services/sale-cart.service';

import { normalizeSearch } from '@utils/search.util';

import { isValidQuantity, subtractQuantity } from '@utils/quantity.util';

import { toCents } from '@utils/money.util';

@Injectable({
  providedIn: 'root',
})
export class SaleCatalogService {
  private readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  private readonly cartService = inject(SaleCartService);

  readonly activeProducts = computed(() =>
    this.productService.products().filter((product) => product.active),
  );

  readonly totalProducts = computed(() => this.activeProducts().length);

  private readonly cartByProductId = computed(
    () => new Map(this.cartService.items().map((item) => [item.product.id, item])),
  );

  async load(): Promise<void> {
    await Promise.all([this.productService.load(), this.supplierService.load()]);

    if (!this.productService.initialized() || !this.supplierService.initialized()) {
      throw new Error('No se pudo cargar el catálogo de ventas.');
    }
  }

  // Agregaremos los métodos a continuación.

  search(filter: SaleCatalogFilter): SaleCatalogPage {
    const query = filter.query.trim();

    const matchedProducts = this.activeProducts()

      .filter((product) => {
        if (filter.categoryId && product.categoryId !== filter.categoryId) {
          return false;
        }

        if (query && !this.productService.matchesProduct(product, query)) {
          return false;
        }

        if (!this.matchesCompatibility(product, filter.compatibility)) {
          return false;
        }

        return !(filter.stock !== 'all' && this.getStockStatus(product.id) !== filter.stock);
      })

      .sort((a, b) => {
        const priorityA = this.getSearchPriority(a, query);

        const priorityB = this.getSearchPriority(b, query);

        return (
          priorityA - priorityB || a.name.localeCompare(b.name, 'es') || a.sku.localeCompare(b.sku)
        );
      });

    return this.paginate(matchedProducts, filter.page, filter.pageSize);
  }

  findExactProduct(code: string): SaleCatalogRow | undefined {
    const value = code.trim();

    if (!value) {
      return undefined;
    }

    const product =
      this.productService.findByBarcode(value) ?? this.productService.findBySku(value);

    if (!product) {
      return undefined;
    }

    return this.buildRow(product);
  }

  //########## Métodos Privados ##########

  private getSearchPriority(product: Product, query: string): number {
    if (!query) {
      return 0;
    }

    const normalizedQuery = normalizeSearch(query);
    const sku = normalizeSearch(product.sku);
    const name = normalizeSearch(product.name);

    if (product.barcodes.some((barcode) => barcode.code === query)) {
      return 0;
    }

    if (sku === normalizedQuery) {
      return 1;
    }

    if (name === normalizedQuery) {
      return 2;
    }

    if (sku.startsWith(normalizedQuery)) {
      return 3;
    }

    if (name.startsWith(normalizedQuery)) {
      return 4;
    }

    if (name.includes(normalizedQuery)) {
      return 5;
    }

    return 6;
  }

  private getStockStatus(productId: string): InventoryStockStatus {
    const inventory = this.productService.getInventory(productId);

    if (!inventory || inventory.quantity <= 0) {
      return 'out';
    }

    if (inventory.quantity <= inventory.minimumStock) {
      return 'low';
    }

    return 'available';
  }

  private matchesCompatibility(product: Product, filter: SaleCompatibilityFilter): boolean {
    const brand = normalizeSearch(filter.motorcycleBrand);

    const model = normalizeSearch(filter.motorcycleModel);

    const hasFilters =
      brand !== '' || model !== '' || filter.engineCapacity !== null || filter.year !== null;

    if (!hasFilters) {
      return true;
    }

    return product.compatibilities.some((item) => {
      if (brand && normalizeSearch(item.motorcycleBrand) !== brand) {
        return false;
      }

      if (model && normalizeSearch(item.motorcycleModel) !== model) {
        return false;
      }

      if (filter.engineCapacity !== null && item.engineCapacity !== filter.engineCapacity) {
        return false;
      }

      if (filter.year !== null) {
        if (item.yearFrom === null || item.yearTo === null) {
          return false;
        }

        if (filter.year < item.yearFrom || filter.year > item.yearTo) {
          return false;
        }
      }

      return true;
    });
  }

  private paginate(
    products: Product[],
    requestedPage: number,
    requestedPageSize: number,
  ): SaleCatalogPage {
    const allowedPageSizes = SALE_CATALOG_PAGE_SIZES;
    const pageSize = allowedPageSizes.includes(requestedPageSize) ? requestedPageSize : 20;
    const totalRecords = products.length;
    const totalPages = Math.ceil(totalRecords / pageSize);
    const validPage = Number.isSafeInteger(requestedPage) ? requestedPage : 0;
    const page = Math.max(
      0,

      Math.min(
        validPage,

        Math.max(0, totalPages - 1),
      ),
    );

    const start = page * pageSize;
    const end = start + pageSize;
    const rows = products

      .slice(start, end)

      .map((product) => this.buildRow(product));

    return {
      rows,
      totalRecords,
      totalPages,
      page,
      pageSize,
    };
  }

  private buildRow(product: Product): SaleCatalogRow {
    const inventory = this.productService.getInventory(product.id);

    const stockQuantity = inventory?.quantity ?? 0;

    const cartItem = this.cartByProductId().get(product.id);

    const cartQuantity = cartItem ? cartItem.quantity : 0;

    let remainingQuantity: number | null = null;

    if (cartQuantity !== null && isValidQuantity(cartQuantity, product.unit)) {
      remainingQuantity = Math.max(
        0,

        subtractQuantity(
          stockQuantity,

          cartQuantity,

          product.unit,
        ),
      );
    }

    const cartItemValid =
      !cartItem ||
      (cartQuantity !== null &&
        cartQuantity > 0 &&
        cartItem.unitPrice === product.salePrice &&
        cartItem.product.unit === product.unit);

    const canAdd =
      product.active &&
      this.isValidPrice(product.salePrice) &&
      inventory !== undefined &&
      remainingQuantity !== null &&
      remainingQuantity > 0 &&
      cartItemValid;

    return {
      product,
      stockQuantity,
      cartQuantity,
      remainingQuantity,
      stockStatus: this.getStockStatus(product.id),
      canAdd,
    };
  }

  private isValidPrice(price: number): boolean {
    try {
      return price > 0 && toCents(price) > 0;
    } catch {
      return false;
    }
  }
}
