import { Sale } from '@models/sale/sale.model';
import { InventoryMovement } from '@models/inventory/inventory-movement.model';
import { InventoryUpdate } from '@models/inventory/inventory-update.model';

export interface SaleRegistration {
  sale: Sale;
  movement: InventoryMovement;
  updates: InventoryUpdate[];
}
