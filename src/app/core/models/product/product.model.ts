import { ProductBarcode } from './product-barcode.model';
import { ProductSupplier } from './product-supplier.model';
import { ProductCompatibility } from './product-compatibility.model';

export type ProductType = 'original' | 'aftermarket' | 'unspecified';
export type ProductUnit = 'piece' | 'pair' | 'set' | 'liter' | 'meter' | 'package';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  brand: string;
  model: string;
  manufacturerPartNumber: string;
  categoryId: string;
  subcategoryId: string;
  unit: ProductUnit;
  type: ProductType;
  salePrice: number;
  active: boolean;
  barcodes: ProductBarcode[];
  suppliers: ProductSupplier[];
  compatibilities: ProductCompatibility[];
  createdAt: string;
  updatedAt: string;
}

export type ProductFormData = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

export interface ProductRegistrationData {
  product: ProductFormData;
  initialStock: number;
  minimumStock: number;
  location: string;
}

export interface ProductUpdateData {
  product: ProductFormData;
  minimumStock: number;
  location: string;
}
