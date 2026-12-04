import { SaleCartItem } from '@models/sale/sale-cart-item.model';

export interface SaleCartRow {
  item: SaleCartItem;
  availableQuantity: number;
  subtotal: number | null;
  error: string | null;
  priceChanged: boolean;
}
