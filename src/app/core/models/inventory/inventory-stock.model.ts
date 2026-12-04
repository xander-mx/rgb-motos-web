import { Product } from '@models/product/product.model';
import { Inventory } from '@models/inventory/inventory.model';

export type InventoryStockStatus = 'available' | 'low' | 'out';

export interface InventoryStock {
  product: Product;
  inventory: Inventory;
  status: InventoryStockStatus;
}
