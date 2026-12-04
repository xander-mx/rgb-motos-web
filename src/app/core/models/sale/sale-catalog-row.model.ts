import { Product } from '@models/product/product.model';
import { InventoryStockStatus } from '@models/inventory/inventory-stock.model';

export interface SaleCatalogRow {
  product: Product;
  stockQuantity: number;
  cartQuantity: number | null;
  remainingQuantity: number | null;
  stockStatus: InventoryStockStatus;
  canAdd: boolean;
}
