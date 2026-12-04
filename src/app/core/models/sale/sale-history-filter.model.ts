import { SalePaymentMethod } from './sale-payment.model';

export type SaleHistoryDateFilter = 'all' | 'today' | 'yesterday' | 'last7' | 'last30' | 'custom';

export interface SaleHistoryFilter {
  query: string;
  paymentMethod: SalePaymentMethod | 'all';
  dateFilter: SaleHistoryDateFilter;
  dateFrom: Date | null;
  dateTo: Date | null;
}
