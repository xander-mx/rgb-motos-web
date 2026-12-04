import { Product } from '@models/product/product.model';
import { Inventory } from '@models/inventory/inventory.model';
import { BusinessStore } from '@models/storage/business-store.model';
import { createInitialMovement } from '@utils/inventory-movement.util';

type DemoProduct = Omit<Product, 'createdAt' | 'updatedAt'> & {
  quantity: number;
  minimumStock: number;
  location: string;
};

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: 'product-demo-001',
    sku: 'RGB-000001',
    name: 'Filtro de aceite',
    brand: 'Roda',
    model: 'KN-155',
    description: 'Filtro de aceite de demostración.',
    manufacturerPartNumber: 'KN-155',
    categoryId: 'filters',
    subcategoryId: 'oil-filters',
    unit: 'piece',
    type: 'aftermarket',
    salePrice: 90,
    active: true,

    barcodes: [
      {
        id: 'barcode-demo-001',
        code: 'DEMO-000001',
      },
      {
        id: 'barcode-demo-002',
        code: 'DEMO-000001-B',
      },
    ],

    suppliers: [
      {
        id: 'relation-demo-001',
        supplierId: 'supplier-demo-001',
        supplierPartNumber: 'REF-DEMO-001',
        purchaseCost: 350,
        unitsPerPackage: 10,
        notes: 'Costo de demostración.',
      },
      {
        id: 'relation-demo-002',
        supplierId: 'supplier-demo-002',
        supplierPartNumber: 'REF-DEMO-002',
        purchaseCost: 32,
        unitsPerPackage: 1,
        notes: '',
      },
    ],

    compatibilities: [
      {
        id: 'compatibility-demo-001',
        motorcycleBrand: 'Bajaj',
        motorcycleModel: 'Pulsar NS 200',
        engineCapacity: 200,
        yearFrom: 2013,
        yearTo: 2023,
        notes: 'Compatibilidad de demostración.',
      },
      {
        id: 'compatibility-demo-002',
        motorcycleBrand: 'Bajaj',
        motorcycleModel: 'Pulsar N 250',
        engineCapacity: 250,
        yearFrom: 2021,
        yearTo: 2026,
        notes: 'Compatibilidad de demostración.',
      },
    ],

    quantity: 15,
    minimumStock: 5,
    location: 'Estante A-01',
  },

  {
    id: 'product-demo-002',
    sku: 'RGB-000002',
    name: 'Balatas delanteras',
    brand: 'Motools',
    model: '135',
    description: 'Juego de balatas delanteras.',
    manufacturerPartNumber: '',
    categoryId: 'brakes',
    subcategoryId: 'brake-pads',
    unit: 'set',
    type: 'aftermarket',
    salePrice: 95,
    active: true,

    barcodes: [
      {
        id: 'barcode-demo-003',
        code: 'DEMO-000002',
      },
    ],

    suppliers: [],
    compatibilities: [],

    quantity: 3,
    minimumStock: 5,
    location: 'Estante A-02',
  },

  {
    id: 'product-demo-003',
    sku: 'RGB-000003',
    name: 'Bujía',
    brand: 'NGK',
    model: 'CPR8EA-9',
    description: 'Bujía para motocicleta.',
    manufacturerPartNumber: 'CPR8EA-9',
    categoryId: 'electrical',
    subcategoryId: 'spark-plugs',
    unit: 'piece',
    type: 'unspecified',
    salePrice: 85,
    active: true,

    barcodes: [
      {
        id: 'barcode-demo-004',
        code: 'DEMO-000003',
      },
    ],

    suppliers: [],
    compatibilities: [],

    quantity: 20,
    minimumStock: 5,
    location: 'Estante B-01',
  },

  {
    id: 'product-demo-004',
    sku: 'RGB-000004',
    name: 'Aceite de motor 4T',
    brand: 'Motul',
    model: '5100 20W50',
    description: 'Aceite para motor de cuatro tiempos.',
    manufacturerPartNumber: '',
    categoryId: 'lubricants',
    subcategoryId: 'engine-oil',
    unit: 'piece',
    type: 'unspecified',
    salePrice: 260,
    active: true,

    barcodes: [
      {
        id: 'barcode-demo-005',
        code: 'DEMO-000004',
      },
    ],

    suppliers: [],
    compatibilities: [],

    quantity: 12,
    minimumStock: 4,
    location: 'Estante C-01',
  },

  {
    id: 'product-demo-005',
    sku: 'RGB-000005',
    name: 'Cadena de transmisión',
    brand: '',
    model: '428H-120L',
    description: 'Cadena de transmisión de demostración.',
    manufacturerPartNumber: '',
    categoryId: 'transmission',
    subcategoryId: 'chains',
    unit: 'piece',
    type: 'aftermarket',
    salePrice: 320,
    active: true,

    barcodes: [
      {
        id: 'barcode-demo-006',
        code: 'DEMO-000005',
      },
    ],

    suppliers: [],
    compatibilities: [],

    quantity: 5,
    minimumStock: 2,
    location: 'Estante D-01',
  },

  {
    id: 'product-demo-006',
    sku: 'RGB-000006',
    name: 'Batería para motocicleta',
    brand: 'Yuasa',
    model: 'YTX7L-BS',
    description: 'Batería de demostración.',
    manufacturerPartNumber: 'YTX7L-BS',
    categoryId: 'electrical',
    subcategoryId: 'batteries',
    unit: 'piece',
    type: 'unspecified',
    salePrice: 850,
    active: true,

    barcodes: [
      {
        id: 'barcode-demo-007',
        code: 'DEMO-000006',
      },
    ],

    suppliers: [],
    compatibilities: [],

    quantity: 0,
    minimumStock: 2,
    location: 'Estante B-02',
  },

  {
    id: 'product-demo-007',
    sku: 'RGB-000007',
    name: 'Filtro de aire',
    brand: 'Roda',
    model: '',
    description: 'Filtro de aire de demostración.',
    manufacturerPartNumber: '',
    categoryId: 'filters',
    subcategoryId: 'air-filters',
    unit: 'piece',
    type: 'aftermarket',
    salePrice: 120,
    active: true,
    barcodes: [],
    suppliers: [],
    compatibilities: [],
    quantity: 8,
    minimumStock: 3,
    location: 'Estante A-03',
  },

  {
    id: 'product-demo-008',
    sku: 'RGB-000008',
    name: 'Cámara para llanta',
    brand: '',
    model: '2.75-17',
    description: 'Cámara para motocicleta.',
    manufacturerPartNumber: '',
    categoryId: 'wheels',
    subcategoryId: 'inner-tubes',
    unit: 'piece',
    type: 'aftermarket',
    salePrice: 95,
    active: true,
    barcodes: [],
    suppliers: [],
    compatibilities: [],
    quantity: 18,
    minimumStock: 5,
    location: 'Estante E-01',
  },

  {
    id: 'product-demo-009',
    sku: 'RGB-000009',
    name: 'Chicote de clutch',
    brand: '',
    model: '',
    description: 'Chicote de clutch de demostración.',
    manufacturerPartNumber: '',
    categoryId: 'transmission',
    subcategoryId: 'clutches',
    unit: 'piece',
    type: 'aftermarket',
    salePrice: 75,
    active: true,
    barcodes: [],
    suppliers: [],
    compatibilities: [],
    quantity: 2,
    minimumStock: 3,
    location: 'Estante D-02',
  },

  {
    id: 'product-demo-010',
    sku: 'RGB-000010',
    name: 'Espejos universales',
    brand: '',
    model: '10 mm',
    description: 'Par de espejos para motocicleta.',
    manufacturerPartNumber: '',
    categoryId: 'accessories',
    subcategoryId: 'mirrors',
    unit: 'pair',
    type: 'aftermarket',
    salePrice: 180,
    active: true,
    barcodes: [],
    suppliers: [],
    compatibilities: [],
    quantity: 6,
    minimumStock: 2,
    location: 'Estante F-01',
  },

  {
    id: 'product-demo-011',
    sku: 'RGB-000011',
    name: 'Líquido de frenos',
    brand: '',
    model: 'DOT 4',
    description: 'Líquido de frenos de demostración.',
    manufacturerPartNumber: '',
    categoryId: 'lubricants',
    subcategoryId: 'brake-fluid',
    unit: 'piece',
    type: 'unspecified',
    salePrice: 110,
    active: false,
    barcodes: [],
    suppliers: [],
    compatibilities: [],
    quantity: 10,
    minimumStock: 3,
    location: 'Estante C-02',
  },

  {
    id: 'product-demo-012',
    sku: 'RGB-000012',
    name: 'Manguera de combustible',
    brand: '',
    model: '6 mm',
    description: 'Manguera vendida por metro.',
    manufacturerPartNumber: '',
    categoryId: 'fuel-system',
    subcategoryId: '',
    unit: 'meter',
    type: 'aftermarket',
    salePrice: 45,
    active: true,
    barcodes: [],
    suppliers: [],
    compatibilities: [],
    quantity: 8.5,
    minimumStock: 2,
    location: 'Estante G-01',
  },
];

export function createProductDemoData(): BusinessStore {
  const now = new Date().toISOString();
  const products: Product[] = [];
  const inventories: Inventory[] = [];

  for (const item of DEMO_PRODUCTS) {
    const { quantity, minimumStock, location, ...product } = item;

    products.push({
      ...structuredClone(product),
      createdAt: now,
      updatedAt: now,
    });

    inventories.push({
      productId: product.id,
      quantity,
      minimumStock,
      location,
      updatedAt: now,
    });
  }

  const initialMovement = createInitialMovement(
    inventories,
    'Saldo inicial del catálogo de demostración.',
  );

  return {
    products,
    inventories,
    movements: initialMovement ? [initialMovement] : [],
    sales: [],
  };
}
