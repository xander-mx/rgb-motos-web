import { InventoryMovementType } from '@models/inventory/inventory-movement.model';

export type MovementSeverity = 'success' | 'danger' | 'warn' | 'info' | 'secondary';

export interface InventoryMovementOption {
  label: string;

  value: InventoryMovementType;

  severity: MovementSeverity;
}

export const INVENTORY_MOVEMENT_TYPES: InventoryMovementOption[] = [
  {
    label: 'Saldo inicial',
    value: 'initial',
    severity: 'secondary',
  },

  {
    label: 'Entrada de mercancía',
    value: 'entry',
    severity: 'success',
  },

  {
    label: 'Salida manual',
    value: 'exit',
    severity: 'danger',
  },

  {
    label: 'Ajuste de inventario',
    value: 'adjustment',
    severity: 'warn',
  },

  {
    label: 'Salida por venta',
    value: 'sale',
    severity: 'info',
  },
];

type ManualMovementType = Extract<InventoryMovementType, 'entry' | 'exit' | 'adjustment'>;
type ManualMovementOption = Omit<InventoryMovementOption, 'value'> & {
  value: ManualMovementType;
};

export const MANUAL_MOVEMENT_TYPES = INVENTORY_MOVEMENT_TYPES.filter(
  (item): item is ManualMovementOption =>
    item.value === 'entry' || item.value === 'exit' || item.value === 'adjustment',
);
