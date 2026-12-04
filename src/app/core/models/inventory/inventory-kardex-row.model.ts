import { InventoryMovement } from '@models/inventory/inventory-movement.model';
import { InventoryMovementDetail } from '@models/inventory/inventory-movement-detail.model';

export interface InventoryKardexRow {
  movement: InventoryMovement;
  detail: InventoryMovementDetail;
  variation: number;
  supplierName: string;
  saleUnitPrice: number | null;
}
