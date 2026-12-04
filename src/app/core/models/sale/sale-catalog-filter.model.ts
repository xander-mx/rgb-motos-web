import { SaleCatalogRow } from '@models/sale/sale-catalog-row.model';

export type SaleCatalogStockFilter = 'all' | 'available' | 'low' | 'out';

export interface SaleCompatibilityFilter {
  motorcycleBrand: string;
  motorcycleModel: string;
  engineCapacity: number | null;
  year: number | null;
}

export interface SaleCatalogFilter {
  query: string;
  categoryId: string | null;
  stock: SaleCatalogStockFilter;
  compatibility: SaleCompatibilityFilter;
  page: number;
  pageSize: number;
}

export interface SaleCatalogPage {
  rows: SaleCatalogRow[];
  totalRecords: number;
  totalPages: number;
  page: number;
  pageSize: number;
}
