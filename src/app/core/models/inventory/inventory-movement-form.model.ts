import { InventoryMovementType } from '@models/inventory/inventory-movement.model';

export interface InventoryMovementItemData {
  productId: string;
  quantity: number;
  unitCost: number | null;
}

export interface InventoryMovementFormData {
  type: Extract<InventoryMovementType, 'entry' | 'exit' | 'adjustment'>;

  supplierId: string | null;
  reference: string;
  notes: string;
  items: InventoryMovementItemData[];
}
