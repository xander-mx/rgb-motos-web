import { v4 as uuidv4 } from 'uuid';
import { Inventory } from '@models/inventory/inventory.model';
import { InventoryMovement } from '@models/inventory/inventory-movement.model';

export function createInitialMovement(
  inventories: Inventory[],
  notes: string,
): InventoryMovement | null {
  const details = inventories
    .filter((inventory) => inventory.quantity > 0)
    .map((inventory) => ({
      id: uuidv4(),
      productId: inventory.productId,
      quantity: inventory.quantity,
      previousQuantity: 0,
      resultingQuantity: inventory.quantity,
      unitCost: null,
    }));

  if (details.length === 0) {
    return null;
  }

  return {
    id: uuidv4(),
    type: 'initial',
    supplierId: null,
    reference: '',
    notes,
    details,
    createdAt: new Date().toISOString(),
  };
}
