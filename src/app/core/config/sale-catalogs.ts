import { SalePaymentMethod } from '@models/sale/sale-payment.model';

export const SALE_PAYMENT_METHODS: {
  value: SalePaymentMethod;
  label: string;
}[] = [
  {
    value: 'cash',
    label: 'Efectivo',
  },
  {
    value: 'card',
    label: 'Tarjeta',
  },
  {
    value: 'transfer',
    label: 'Transferencia',
  },
];

export function getSalePaymentLabel(method: SalePaymentMethod): string {
  return SALE_PAYMENT_METHODS.find((item) => item.value === method)?.label ?? 'Desconocido';
}
