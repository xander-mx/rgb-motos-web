export type SalePaymentMethod = 'cash' | 'card' | 'transfer';

export interface SalePayment {
  method: SalePaymentMethod;
  amount: number;
  receivedAmount: number;
  change: number;
  reference: string;
}
