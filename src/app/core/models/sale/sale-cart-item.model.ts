import { Product } from '@models/product/product.model';

export interface SaleCartItem {
  product: Product;
  quantity: number | null;
  unitPrice: number;
}
