export interface InventoryMovementDetail {
  id: string;
  productId: string;
  quantity: number;
  previousQuantity: number;
  resultingQuantity: number;
  unitCost: number | null;
}
