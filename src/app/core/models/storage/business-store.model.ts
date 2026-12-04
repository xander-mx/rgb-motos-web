import { Product } from '@models/product/product.model';
import { Inventory } from '@models/inventory/inventory.model';
import { InventoryMovement } from '@models/inventory/inventory-movement.model';
import { Sale } from '@models/sale/sale.model';

export interface BusinessStore {
  products: Product[];
  inventories: Inventory[];
  movements: InventoryMovement[];
  sales: Sale[];
}
