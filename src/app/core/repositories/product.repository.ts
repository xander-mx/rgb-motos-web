import { Injectable } from '@angular/core';
import { BusinessStore } from '@models/storage/business-store.model';
import { createProductDemoData } from '@core/data/product-demo.data';
import { createInitialMovement } from '@utils/inventory-movement.util';
import { STORAGE_KEYS } from '@config/storage.config';

type LegacyBusinessStore = Pick<BusinessStore, 'products' | 'inventories'> &
  Partial<Pick<BusinessStore, 'movements' | 'sales'>>;

@Injectable({
  providedIn: 'root',
})
export class ProductRepository {
  private readonly storageKey = STORAGE_KEYS.products;

  async findAll(): Promise<BusinessStore> {
    const stored = localStorage.getItem(this.storageKey);

    if (stored === null) {
      const initialData = createProductDemoData();

      await this.saveAll(initialData);

      return initialData;
    }

    let data: unknown;

    try {
      data = JSON.parse(stored);
    } catch {
      throw new Error('No se pudo interpretar la información almacenada.');
    }

    if (this.isValidStore(data)) {
      return data;
    }

    if (this.isLegacyStore(data)) {
      const migrated = this.migrate(data);

      await this.saveAll(migrated);

      return migrated;
    }

    throw new Error('La información almacenada del negocio no es válida.');
  }

  async saveAll(data: BusinessStore): Promise<void> {
    localStorage.setItem(
      this.storageKey,

      JSON.stringify(data),
    );
  }

  private isValidStore(data: unknown): data is BusinessStore {
    if (typeof data !== 'object' || data === null) {
      return false;
    }

    const store = data as Partial<BusinessStore>;

    return (
      Array.isArray(store.products) &&
      Array.isArray(store.inventories) &&
      Array.isArray(store.movements) &&
      Array.isArray(store.sales)
    );
  }

  private isLegacyStore(data: unknown): data is LegacyBusinessStore {
    if (typeof data !== 'object' || data === null) {
      return false;
    }

    const store = data as Partial<BusinessStore>;

    return (
      Array.isArray(store.products) &&
      Array.isArray(store.inventories) &&
      (!('movements' in store) || Array.isArray(store.movements)) &&
      (!('sales' in store) || Array.isArray(store.sales)) &&
      (!('movements' in store) || !('sales' in store)) &&
      // No reconstruir un historial perdido
      // si ya existen ventas registradas.

      (Array.isArray(store.movements) || !store.sales?.length)
    );
  }

  private migrate(data: LegacyBusinessStore): BusinessStore {
    let movements = data.movements;

    if (movements === undefined) {
      const initialMovement = createInitialMovement(
        data.inventories,

        'Saldo de apertura registrado durante ' + 'la migración del catálogo de productos.',
      );

      movements = initialMovement ? [initialMovement] : [];
    }

    return {
      ...data,

      movements,

      sales: data.sales ?? [],
    };
  }
}
