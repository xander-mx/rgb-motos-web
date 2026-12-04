import { ProductType, ProductUnit } from '@models/product/product.model';

export interface CatalogOption<T = string> {
  label: string;

  value: T;
}

export interface ProductCategory {
  id: string;

  name: string;

  subcategories: {
    id: string;
    name: string;
  }[];
}

export const PRODUCT_UNITS: CatalogOption<ProductUnit>[] = [
  { label: 'Pieza', value: 'piece' },
  { label: 'Par', value: 'pair' },
  { label: 'Juego', value: 'set' },
  { label: 'Litro', value: 'liter' },
  { label: 'Metro', value: 'meter' },
  { label: 'Paquete', value: 'package' },
];

export const PRODUCT_TYPES: CatalogOption<ProductType>[] = [
  { label: 'Original', value: 'original' },
  { label: 'Alternativo', value: 'aftermarket' },
  { label: 'Por especificar', value: 'unspecified' },
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  {
    id: 'engine',
    name: 'Motor',
    subcategories: [
      { id: 'pistons', name: 'Pistones' },
      { id: 'cylinders', name: 'Cilindros' },
      { id: 'valves', name: 'Válvulas' },
      { id: 'gaskets', name: 'Empaques' },
      { id: 'engine-parts', name: 'Componentes de motor' },
    ],
  },

  {
    id: 'brakes',
    name: 'Frenos',
    subcategories: [
      { id: 'brake-pads', name: 'Balatas' },
      { id: 'brake-shoes', name: 'Zapatas' },
      { id: 'brake-discs', name: 'Discos' },
      { id: 'brake-pumps', name: 'Bombas de freno' },
    ],
  },

  {
    id: 'filters',
    name: 'Filtros',
    subcategories: [
      { id: 'oil-filters', name: 'Filtros de aceite' },
      { id: 'air-filters', name: 'Filtros de aire' },
      { id: 'fuel-filters', name: 'Filtros de combustible' },
    ],
  },

  {
    id: 'lubricants',
    name: 'Lubricantes y fluidos',
    subcategories: [
      { id: 'engine-oil', name: 'Aceite de motor' },
      { id: 'brake-fluid', name: 'Líquido de frenos' },
      { id: 'coolants', name: 'Refrigerantes' },
      { id: 'greases', name: 'Grasas' },
    ],
  },

  {
    id: 'transmission',
    name: 'Transmisión',
    subcategories: [
      { id: 'chains', name: 'Cadenas' },
      { id: 'rear-sprockets', name: 'Coronas' },
      { id: 'front-sprockets', name: 'Piñones' },
      { id: 'drive-kits', name: 'Kits de arrastre' },
      { id: 'clutches', name: 'Clutch' },
      { id: 'belts', name: 'Bandas' },
    ],
  },

  {
    id: 'electrical',
    name: 'Sistema eléctrico',
    subcategories: [
      { id: 'spark-plugs', name: 'Bujías' },
      { id: 'batteries', name: 'Baterías' },
      { id: 'coils', name: 'Bobinas' },
      { id: 'regulators', name: 'Reguladores' },
      { id: 'lighting', name: 'Iluminación' },
    ],
  },

  {
    id: 'wheels',
    name: 'Llantas y ruedas',
    subcategories: [
      { id: 'tires', name: 'Llantas' },
      { id: 'inner-tubes', name: 'Cámaras' },
      { id: 'rims', name: 'Rines' },
      { id: 'tire-valves', name: 'Válvulas' },
    ],
  },

  {
    id: 'suspension',
    name: 'Suspensión y dirección',
    subcategories: [
      { id: 'shock-absorbers', name: 'Amortiguadores' },
      { id: 'forks', name: 'Barras' },
      { id: 'bearings', name: 'Rodamientos' },
      { id: 'seals', name: 'Retenes' },
    ],
  },

  {
    id: 'fuel-system',
    name: 'Alimentación de combustible',
    subcategories: [
      { id: 'carburetors', name: 'Carburadores' },
      { id: 'injectors', name: 'Inyectores' },
      { id: 'fuel-pumps', name: 'Bombas de combustible' },
    ],
  },

  {
    id: 'accessories',
    name: 'Carrocería y accesorios',
    subcategories: [
      { id: 'mirrors', name: 'Espejos' },
      { id: 'levers', name: 'Manijas' },
      { id: 'body-panels', name: 'Plásticos' },
      { id: 'seats', name: 'Asientos' },
      { id: 'general-accessories', name: 'Accesorios' },
    ],
  },

  {
    id: 'other',
    name: 'Otros',
    subcategories: [{ id: 'unclassified', name: 'Sin clasificar' }],
  },
];
