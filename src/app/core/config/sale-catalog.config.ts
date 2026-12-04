import { SaleCatalogFilter } from '@models/sale/sale-catalog-filter.model';

export const SALE_CATALOG_PAGE_SIZES = [
  10,
  20,
  50,
];

export const SALE_SEARCH_DEBOUNCE_MS = 200;

export function createDefaultSaleCatalogFilter(): SaleCatalogFilter {
  return {
    query: '',
    categoryId: null,
    stock: 'all',
    compatibility: {
      motorcycleBrand: '',
      motorcycleModel: '',
      engineCapacity: null,
      year: null,
    },
    page: 0,
    pageSize: 20,
  };
}
