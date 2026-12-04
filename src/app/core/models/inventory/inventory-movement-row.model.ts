import { InventoryMovement } from '@models/inventory/inventory-movement.model';

export interface InventoryMovementRow {
  movement: InventoryMovement;
  supplierName: string;
  productCount: number;
}
