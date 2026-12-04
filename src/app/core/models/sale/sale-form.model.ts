import { SalePaymentMethod } from '@models/sale/sale-payment.model';

export interface SaleItemData {
  productId: string;
  quantity: number;
  expectedUnitPrice: number;
}

export interface SalePaymentData {
  method: SalePaymentMethod;
  receivedAmount: number;
  reference: string;
}

export interface SaleFormData {
  items: SaleItemData[];
  payment: SalePaymentData;
  notes: string;
}
