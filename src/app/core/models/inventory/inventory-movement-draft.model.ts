import { Product } from '@models/product/product.model';

export interface InventoryMovementDraftItem {
  product: Product;
  quantity: number | null;
  unitCost: number | null;
}
