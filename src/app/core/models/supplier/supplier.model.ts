export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  notes: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SupplierFormData = Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>;
