import { SaleDetail } from '@models/sale/sale-detail.model';
import { SalePayment } from '@models/sale/sale-payment.model';

export type SaleStatus = 'completed';

export interface Sale {
  id: string;
  folio: string;
  status: SaleStatus;
  details: SaleDetail[];
  subtotal: number;
  total: number;
  payment: SalePayment;
  inventoryMovementId: string;
  notes: string;
  createdAt: string;
}
