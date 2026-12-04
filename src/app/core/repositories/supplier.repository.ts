import { Injectable } from '@angular/core';
import { Supplier } from '@models/supplier/supplier.model';

@Injectable({
  providedIn: 'root',
})
export class SupplierRepository {
  private readonly storageKey = 'rgb-motos.suppliers.v1';

  async findAll(): Promise<Supplier[]> {
    const stored = localStorage.getItem(this.storageKey);

    if (stored === null) {
      const suppliers = this.getInitialData();

      await this.saveAll(suppliers);

      return suppliers;
    }

    const suppliers: unknown = JSON.parse(stored);

    if (!Array.isArray(suppliers)) {
      throw new Error('Los datos de proveedores no son válidos.');
    }

    return suppliers as Supplier[];
  }

  async saveAll(suppliers: Supplier[]): Promise<void> {
    localStorage.setItem(this.storageKey, JSON.stringify(suppliers));
  }

  private getInitialData(): Supplier[] {
    const now = new Date().toISOString();

    return [
      {
        id: 'supplier-demo-001',
        name: 'Rogmar',
        contactName: '',
        phone: '',
        email: '',
        notes: 'Proveedor de demostración.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'supplier-demo-002',
        name: 'Roda',
        contactName: '',
        phone: '',
        email: '',
        notes: 'Proveedor de demostración.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'supplier-demo-003',
        name: 'BKR',
        contactName: '',
        phone: '',
        email: '',
        notes: 'Proveedor de demostración.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ];
  }
}
