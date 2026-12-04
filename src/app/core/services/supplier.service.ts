import { computed, inject, Injectable, signal } from '@angular/core';
import { Supplier, SupplierFormData } from '@models/supplier/supplier.model';
import { SupplierRepository } from '../repositories/supplier.repository';
import { v4 as uuidv4 } from 'uuid';

@Injectable({
  providedIn: 'root',
})
export class SupplierService {
  private readonly repository = inject(SupplierRepository);
  private readonly state = signal<Supplier[]>([]);
  private readonly loaded = signal(false);
  readonly suppliers = this.state.asReadonly();
  readonly initialized = this.loaded.asReadonly();
  readonly loading = signal(false);
  readonly total = computed(() => this.suppliers().length);
  readonly activeCount = computed(
    () => this.suppliers().filter((supplier) => supplier.active).length,
  );
  readonly inactiveCount = computed(() => this.total() - this.activeCount());

  async load(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);

    try {
      const suppliers = await this.repository.findAll();

      this.state.set(suppliers);
      this.loaded.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  async create(data: SupplierFormData): Promise<Supplier> {
    this.ensureInitialized();

    const normalized = this.normalize(data);

    this.validate(normalized);

    const now = new Date().toISOString();

    const supplier: Supplier = {
      ...normalized,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };

    await this.persist([...this.suppliers(), supplier]);

    return supplier;
  }

  async update(id: string, data: SupplierFormData): Promise<void> {
    this.ensureInitialized();

    const current = this.findById(id);

    if (!current) {
      throw new Error('El proveedor no existe.');
    }

    const normalized = this.normalize(data);

    this.validate(normalized, id);

    const updated: Supplier = {
      ...current,
      ...normalized,
      updatedAt: new Date().toISOString(),
    };

    const suppliers = this.suppliers().map((supplier) => (supplier.id === id ? updated : supplier));

    await this.persist(suppliers);
  }

  async setActive(id: string, active: boolean): Promise<void> {
    this.ensureInitialized();

    if (!this.findById(id)) {
      throw new Error('El proveedor no existe.');
    }

    const suppliers = this.suppliers().map((supplier) =>
      supplier.id === id
        ? {
            ...supplier,
            active,
            updatedAt: new Date().toISOString(),
          }
        : supplier,
    );

    await this.persist(suppliers);
  }

  findById(id: string): Supplier | undefined {
    return this.suppliers().find((supplier) => supplier.id === id);
  }

  private ensureInitialized(): void {
    if (!this.initialized()) {
      throw new Error('No se ha cargado el catálogo de proveedores.');
    }
  }

  private async persist(suppliers: Supplier[]): Promise<void> {
    await this.repository.saveAll(suppliers);

    this.state.set(suppliers);
  }

  private normalize(data: SupplierFormData): SupplierFormData {
    return {
      name: data.name.trim(),
      contactName: data.contactName.trim(),
      phone: data.phone.trim(),
      email: data.email.trim().toLowerCase(),
      notes: data.notes.trim(),
      active: data.active,
    };
  }

  private validate(data: SupplierFormData, excludeId?: string): void {
    if (!data.name) {
      throw new Error('El nombre del proveedor es obligatorio.');
    }

    const duplicated = this.suppliers().some(
      (supplier) =>
        supplier.id !== excludeId && supplier.name.trim().toLowerCase() === data.name.toLowerCase(),
    );

    if (duplicated) {
      throw new Error('Ya existe un proveedor con ese nombre.');
    }
  }
}
