import { ProductUnit } from '@models/product/product.model';

export interface SaleDetail {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  unit: ProductUnit;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}
