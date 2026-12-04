import { InventoryMovementDetail } from '@models/inventory/inventory-movement-detail.model';

export type InventoryMovementType = 'initial' | 'entry' | 'exit' | 'adjustment' | 'sale';

export interface InventoryMovement {
  id: string;
  type: InventoryMovementType;
  supplierId: string | null;
  reference: string;
  notes: string;
  details: InventoryMovementDetail[];
  createdAt: string;
}
