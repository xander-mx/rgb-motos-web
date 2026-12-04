import { computed, inject, Injectable, signal } from '@angular/core';
import { v4 as uuidv4 } from 'uuid';
import {
  Product,
  ProductFormData,
  ProductRegistrationData,
  ProductUnit,
  ProductUpdateData,
} from '@models/product/product.model';

import { Inventory } from '@models/inventory/inventory.model';
import { ProductRepository } from '@repositories/product.repository';
import { SupplierService } from './supplier.service';
import { PRODUCT_CATEGORIES, PRODUCT_TYPES, PRODUCT_UNITS } from '@config/product-catalogs';
import { BusinessStore } from '@models/storage/business-store.model';
import { Sale } from '@models/sale/sale.model';
import { matchesSearch } from '@utils/search.util';
import { isValidQuantity, allowsFractionalQuantity } from '@utils/quantity.util';
import { normalizeSearch } from '@utils/search.util';
import { InventoryMovement } from '@models/inventory/inventory-movement.model';
import { createInitialMovement } from '@utils/inventory-movement.util';
import { InventoryUpdate } from '@models/inventory/inventory-update.model';
import { toCents } from '@utils/money.util';
import { SaleRegistration } from '@models/sale/sale-registration.model';
import { subtractQuantity } from '@utils/quantity.util';

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly repository = inject(ProductRepository);
  private readonly supplierService = inject(SupplierService);
  private readonly state = signal<BusinessStore>({
    products: [],
    inventories: [],
    movements: [],
    sales: [],
  });

  private readonly loaded = signal(false);
  readonly initialized = this.loaded.asReadonly();
  readonly loading = signal(false);
  readonly products = computed(() => this.state().products);
  readonly inventories = computed(() => this.state().inventories);
  readonly movements = computed<InventoryMovement[]>(() => this.state().movements);
  readonly sales = computed<Sale[]>(() => this.state().sales);
  readonly total = computed(() => this.products().length);
  readonly activeCount = computed(() => this.products().filter((product) => product.active).length);
  readonly inactiveCount = computed(() => this.total() - this.activeCount());
  readonly inventoryByProductId = computed(
    () => new Map(this.inventories().map((inventory) => [inventory.productId, inventory])),
  );

  readonly outOfStockCount = computed(
    () =>
      this.products().filter(
        (product) => product.active && this.inventoryByProductId().get(product.id)?.quantity === 0,
      ).length,
  );

  readonly lowStockCount = computed(
    () =>
      this.products().filter((product) => {
        const inventory = this.inventoryByProductId().get(product.id);

        return (
          product.active &&
          inventory !== undefined &&
          inventory.quantity > 0 &&
          inventory.quantity <= inventory.minimumStock
        );
      }).length,
  );

  private pendingLoad: Promise<void> | null = null;
  private readonly writing = signal(false);
  readonly saving = this.writing.asReadonly();

  load(): Promise<void> {
    if (this.initialized()) {
      return Promise.resolve();
    }

    if (this.pendingLoad) {
      return this.pendingLoad;
    }

    this.loading.set(true);

    this.pendingLoad = this.loadStore().finally(() => {
      this.loading.set(false);
      this.pendingLoad = null;
    });

    return this.pendingLoad;
  }

  private async loadStore(): Promise<void> {
    const data = await this.repository.findAll();

    this.state.set(data);

    this.loaded.set(true);
  }

  private async createInternal(data: ProductRegistrationData): Promise<Product> {
    const normalized = this.normalize(data.product);
    const now = new Date().toISOString();
    const product: Product = {
      ...normalized,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };

    const inventory: Inventory = {
      productId: product.id,
      quantity: data.initialStock,
      minimumStock: data.minimumStock,
      location: data.location.trim(),
      updatedAt: now,
    };

    await this.validate(normalized);
    this.validateInventory(data.initialStock, data.minimumStock, normalized.unit);

    const initialMovement = createInitialMovement(
      [inventory],

      'Existencia inicial registrada al crear el producto.',
    );

    await this.persist({
      ...this.state(),
      products: [...this.products(), product],
      inventories: [...this.inventories(), inventory],
      movements: initialMovement ? [...this.movements(), initialMovement] : this.movements(),
    });

    return product;
  }

  private async updateInternal(id: string, data: ProductUpdateData): Promise<void> {
    const current = this.findById(id);

    if (!current) {
      throw new Error('El producto no existe.');
    }

    const inventory = this.getInventory(id);

    if (!inventory) {
      throw new Error('No se encontró el inventario del producto.');
    }

    const normalized = this.normalize(data.product);

    await this.validate(normalized, id);
    this.validateInventory(inventory.quantity, data.minimumStock, normalized.unit);

    const now = new Date().toISOString();

    const updated: Product = {
      ...current,
      ...normalized,
      updatedAt: now,
    };

    if (current.unit !== normalized.unit) {
      if (inventory.quantity > 0) {
        throw new Error(
          'No puedes cambiar la unidad de venta ' + 'mientras el producto tenga existencias.',
        );
      }

      const hasHistory = this.movements().some((movement) =>
        movement.details.some((detail) => detail.productId === id),
      );

      if (hasHistory) {
        throw new Error(
          'No puedes cambiar la unidad de venta ' + 'de un producto con movimientos históricos.',
        );
      }
    }

    await this.persist({
      ...this.state(),
      products: this.products().map((product) => (product.id === id ? updated : product)),
      inventories: this.inventories().map((item) =>
        item.productId === id
          ? {
              ...item,
              minimumStock: data.minimumStock,
              location: data.location.trim(),
              updatedAt: now,
            }
          : item,
      ),
    });
  }

  update(id: string, data: ProductUpdateData): Promise<void> {
    return this.executeWrite(() => this.updateInternal(id, data));
  }

  private async setActiveInternal(id: string, active: boolean): Promise<void> {
    if (!this.findById(id)) {
      throw new Error('El producto no existe.');
    }

    await this.persist({
      ...this.state(),
      products: this.products().map((product) =>
        product.id === id
          ? {
              ...product,
              active,
              updatedAt: new Date().toISOString(),
            }
          : product,
      ),
      inventories: this.inventories(),
    });
  }

  setActive(id: string, active: boolean): Promise<void> {
    return this.executeWrite(() => this.setActiveInternal(id, active));
  }

  findById(id: string): Product | undefined {
    return this.products().find((product) => product.id === id);
  }

  findBySku(sku: string): Product | undefined {
    const normalized = sku.trim().toUpperCase();

    if (!normalized) {
      return undefined;
    }

    return this.products().find((product) => product.sku === normalized);
  }

  findByBarcode(code: string): Product | undefined {
    const normalized = code.trim();

    if (!normalized) {
      return undefined;
    }

    return this.products().find((product) =>
      product.barcodes.some((barcode) => barcode.code === normalized),
    );
  }

  getInventory(productId: string): Inventory | undefined {
    return this.inventoryByProductId().get(productId);
  }

  private async persist(data: BusinessStore): Promise<void> {
    await this.repository.saveAll(data);
    this.state.set(data);
  }

  search(query: string): Product[] {
    return this.products().filter((product) => this.matchesProduct(product, query));
  }

  matchesProduct(product: Product, query: string): boolean {
    const category = PRODUCT_CATEGORIES.find((item) => item.id === product.categoryId);

    const subcategory = category?.subcategories.find((item) => item.id === product.subcategoryId);

    const inventory = this.getInventory(product.id);

    const values: (string | number | null | undefined)[] = [
      product.sku,
      product.name,
      product.description,
      product.brand,
      product.model,
      product.manufacturerPartNumber,
      category?.name,
      subcategory?.name,
      inventory?.location,
      ...product.barcodes.map((barcode) => barcode.code),
      ...product.suppliers.flatMap((relation) => [
        relation.supplierPartNumber,
        this.supplierService.findById(relation.supplierId)?.name,
      ]),
      ...product.compatibilities.flatMap((item) => [
        item.motorcycleBrand,
        item.motorcycleModel,
        item.engineCapacity,
        item.yearFrom,
        item.yearTo,
        item.notes,
      ]),
    ];

    return matchesSearch(query, values);
  }

  create(data: ProductRegistrationData): Promise<Product> {
    return this.executeWrite(() => this.createInternal(data));
  }

  registerSale(prepare: () => SaleRegistration): Promise<Sale> {
    return this.executeWrite(async () => {
      const registration = prepare();
      const { sale, movement, updates } = registration;

      this.validateSaleRegistration(registration);

      const inventories = this.prepareInventoryMovement(movement, updates);

      await this.persist({
        ...this.state(),
        inventories,
        movements: [...this.movements(), movement],
        sales: [...this.sales(), sale],
      });

      return sale;
    });
  }

  private validateSaleRegistration(registration: SaleRegistration): void {
    const { sale, movement, updates } = registration;

    if (sale.status !== 'completed') {
      throw new Error('El estado de la venta no es válido.');
    }

    if (
      movement.type !== 'sale' ||
      sale.inventoryMovementId !== movement.id ||
      movement.reference !== sale.folio ||
      movement.supplierId !== null
    ) {
      throw new Error('El movimiento de inventario no corresponde a la venta.');
    }

    const duplicatedSale = this.sales().some(
      (item) => item.id === sale.id || item.folio === sale.folio,
    );

    if (duplicatedSale) {
      throw new Error('La venta ya se encuentra registrada.');
    }

    if (
      sale.details.length === 0 ||
      sale.details.length !== movement.details.length ||
      sale.details.length !== updates.length
    ) {
      throw new Error('Las partidas de la venta son inconsistentes.');
    }

    const registeredProducts = new Set<string>();

    for (const detail of sale.details) {
      if (registeredProducts.has(detail.productId)) {
        throw new Error('Existen productos repetidos en la venta.');
      }

      registeredProducts.add(detail.productId);

      const product = this.findById(detail.productId);

      if (!product || !product.active) {
        throw new Error('Uno de los productos no está disponible para venta.');
      }

      if (
        detail.unit !== product.unit ||
        detail.unitPrice !== product.salePrice ||
        !isValidQuantity(detail.quantity, product.unit) ||
        detail.quantity <= 0
      ) {
        throw new Error(`La información de "${product.name}" no es válida.`);
      }

      const update = updates.find((item) => item.productId === detail.productId);
      const movementDetail = movement.details.find((item) => item.productId === detail.productId);

      if (!update || !movementDetail) {
        throw new Error('No se encontró la actualización de inventario.');
      }

      const expectedQuantity = subtractQuantity(
        update.previousQuantity,
        detail.quantity,
        product.unit,
      );

      if (
        detail.quantity > update.previousQuantity ||
        movementDetail.quantity !== detail.quantity ||
        update.quantity !== expectedQuantity ||
        movementDetail.unitCost !== null
      ) {
        throw new Error('El descuento de existencias no coincide con la venta.');
      }
    }
  }

  private prepareInventoryMovement(
    movement: InventoryMovement,
    updates: InventoryUpdate[],
  ): Inventory[] {
    if (updates.length === 0) {
      throw new Error('El movimiento no contiene productos.');
    }

    if (this.movements().some((item) => item.id === movement.id)) {
      throw new Error('El movimiento ya está registrado.');
    }

    const updatesByProductId = new Map<string, InventoryUpdate>();

    for (const update of updates) {
      const product = this.findById(update.productId);

      const inventory = this.getInventory(update.productId);

      if (!product || !inventory) {
        throw new Error('No se encontró el producto o su inventario.');
      }

      if (updatesByProductId.has(update.productId)) {
        throw new Error('Existen productos repetidos en el movimiento.');
      }

      if (inventory.quantity !== update.previousQuantity) {
        throw new Error(
          `Las existencias de "${product.name}" ` +
            'cambiaron durante la operación. ' +
            'Consulta nuevamente el inventario.',
        );
      }

      if (!isValidQuantity(update.quantity, product.unit)) {
        throw new Error(`La existencia resultante de ` + `"${product.name}" no es válida.`);
      }

      updatesByProductId.set(update.productId, update);
    }

    if (movement.details.length !== updates.length) {
      throw new Error('Las partidas del movimiento son inconsistentes.');
    }

    const detailProductIds = new Set<string>();

    for (const detail of movement.details) {
      const update = updatesByProductId.get(detail.productId);

      if (
        !update ||
        detailProductIds.has(detail.productId) ||
        detail.previousQuantity !== update.previousQuantity ||
        detail.resultingQuantity !== update.quantity
      ) {
        throw new Error('El detalle del movimiento no coincide con las existencias.');
      }

      detailProductIds.add(detail.productId);
    }

    const now = new Date().toISOString();

    const inventories = this.inventories().map((inventory) => {
      const update = updatesByProductId.get(inventory.productId);

      if (!update) {
        return inventory;
      }

      return {
        ...inventory,
        quantity: update.quantity,
        updatedAt: now,
      };
    });

    return inventories;
  }

  private async applyInventoryMovementInternal(
    movement: InventoryMovement,
    updates: InventoryUpdate[],
  ): Promise<void> {
    const inventories = this.prepareInventoryMovement(movement, updates);

    await this.persist({
      ...this.state(),
      inventories,
      movements: [...this.movements(), movement],
    });
  }

  applyInventoryMovement(movement: InventoryMovement, updates: InventoryUpdate[]): Promise<void> {
    return this.executeWrite(() => {
      if (movement.type === 'sale') {
        throw new Error(
          'Los movimientos de venta deben registrarse ' + 'junto con su operación de venta.',
        );
      }

      return this.applyInventoryMovementInternal(movement, updates);
    });
  }

  private normalize(data: ProductFormData): ProductFormData {
    return {
      ...data,
      sku: data.sku.trim().toUpperCase(),
      name: data.name.trim(),
      description: data.description.trim(),
      brand: data.brand.trim(),
      model: data.model.trim(),
      manufacturerPartNumber: data.manufacturerPartNumber.trim(),
      categoryId: data.categoryId.trim(),
      subcategoryId: data.subcategoryId.trim(),
      barcodes: data.barcodes.map((barcode) => ({
        ...barcode,
        code: barcode.code.trim(),
      })),
      suppliers: data.suppliers.map((supplier) => ({
        ...supplier,
        supplierPartNumber: supplier.supplierPartNumber.trim(),
        notes: supplier.notes.trim(),
      })),
      compatibilities: data.compatibilities.map((compatibility) => ({
        ...compatibility,
        motorcycleBrand: compatibility.motorcycleBrand.trim(),
        motorcycleModel: compatibility.motorcycleModel.trim(),
        notes: compatibility.notes.trim(),
      })),
    };
  }

  private async validate(data: ProductFormData, excludeId?: string): Promise<void> {
    this.validateGeneral(data, excludeId);
    this.validateBarcodes(data, excludeId);
    this.validateCompatibilities(data);
    await this.validateSuppliers(data, excludeId);
  }

  private validateGeneral(data: ProductFormData, excludeId?: string): void {
    if (!data.name) {
      throw new Error('El nombre del producto es obligatorio.');
    }

    if (!data.sku) {
      throw new Error('El código interno es obligatorio.');
    }

    const duplicatedSku = this.products().some(
      (product) => product.id !== excludeId && product.sku.toUpperCase() === data.sku,
    );

    if (duplicatedSku) {
      throw new Error('Ya existe un producto con ese código interno.');
    }

    if (!Number.isFinite(data.salePrice) || data.salePrice <= 0) {
      throw new Error('El precio de venta debe ser mayor a cero.');
    }

    toCents(data.salePrice);

    const category = PRODUCT_CATEGORIES.find((item) => item.id === data.categoryId);

    if (!category) {
      throw new Error('Selecciona una categoría válida.');
    }

    if (
      data.subcategoryId &&
      !category.subcategories.some((item) => item.id === data.subcategoryId)
    ) {
      throw new Error('La subcategoría no pertenece a la categoría seleccionada.');
    }

    if (!PRODUCT_UNITS.some((item) => item.value === data.unit)) {
      throw new Error('Selecciona una unidad de venta válida.');
    }

    if (!PRODUCT_TYPES.some((item) => item.value === data.type)) {
      throw new Error('Selecciona un tipo de producto válido.');
    }
  }

  private validateBarcodes(data: ProductFormData, excludeId?: string): void {
    const codes = new Set<string>();

    for (const barcode of data.barcodes) {
      if (!barcode.code) {
        throw new Error('No se permiten códigos de barras vacíos.');
      }

      if (codes.has(barcode.code)) {
        throw new Error(`El código ${barcode.code} está repetido.`);
      }

      codes.add(barcode.code);

      const duplicated = this.products().some(
        (product) =>
          product.id !== excludeId && product.barcodes.some((item) => item.code === barcode.code),
      );

      if (duplicated) {
        throw new Error(`El código de barras ${barcode.code} ya pertenece a otro producto.`);
      }
    }
  }

  private async validateSuppliers(data: ProductFormData, excludeId?: string): Promise<void> {
    if (!this.supplierService.initialized()) {
      await this.supplierService.load();
    }

    if (!this.supplierService.initialized()) {
      throw new Error('No se pudo cargar el catálogo de proveedores.');
    }

    const supplierIds = new Set<string>();

    const current = excludeId ? this.findById(excludeId) : undefined;

    for (const relation of data.suppliers) {
      const supplier = this.supplierService.findById(relation.supplierId);

      if (!supplier) {
        throw new Error('Uno de los proveedores seleccionados no existe.');
      }

      const alreadyAssociated =
        current?.suppliers.some((item) => item.supplierId === relation.supplierId) ?? false;

      if (!supplier.active && !alreadyAssociated) {
        throw new Error(`El proveedor ${supplier.name} está inactivo.`);
      }

      if (supplierIds.has(relation.supplierId)) {
        throw new Error(`El proveedor ${supplier.name} está repetido.`);
      }

      supplierIds.add(relation.supplierId);

      if (!Number.isFinite(relation.purchaseCost) || relation.purchaseCost < 0) {
        throw new Error('El costo de compra no puede ser negativo.');
      }

      if (!Number.isInteger(relation.unitsPerPackage) || relation.unitsPerPackage < 1) {
        throw new Error('Las unidades por empaque deben ser un entero mayor a cero.');
      }
    }
  }

  private validateCompatibilities(data: ProductFormData): void {
    const registered = new Set<string>();

    for (const compatibility of data.compatibilities) {
      if (!compatibility.motorcycleBrand || !compatibility.motorcycleModel) {
        throw new Error('La marca y modelo de motocicleta son obligatorios.');
      }

      const { engineCapacity, yearFrom, yearTo } = compatibility;

      if (engineCapacity !== null && (!Number.isFinite(engineCapacity) || engineCapacity <= 0)) {
        throw new Error('La cilindrada debe ser mayor a cero.');
      }

      if (yearFrom !== null && !this.isValidYear(yearFrom)) {
        throw new Error('El año inicial no es válido.');
      }

      if (yearTo !== null && !this.isValidYear(yearTo)) {
        throw new Error('El año final no es válido.');
      }

      if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
        throw new Error('El año inicial no puede ser mayor al año final.');
      }

      const key = JSON.stringify([
        normalizeSearch(compatibility.motorcycleBrand),
        normalizeSearch(compatibility.motorcycleModel),
        engineCapacity,
        yearFrom,
        yearTo,
      ]);

      if (registered.has(key)) {
        throw new Error('Existe una compatibilidad repetida.');
      }

      registered.add(key);
    }
  }

  private isValidYear(year: number): boolean {
    const maxYear = new Date().getFullYear() + 2;

    return Number.isInteger(year) && year >= 1900 && year <= maxYear;
  }

  private validateInventory(quantity: number, minimumStock: number, unit: ProductUnit): void {
    const quantityRule = allowsFractionalQuantity(unit)
      ? 'hasta tres decimales'
      : 'únicamente cantidades enteras';

    if (!isValidQuantity(quantity, unit)) {
      throw new Error(
        `La existencia debe ser una cantidad no negativa ` + `y permitir ${quantityRule}.`,
      );
    }

    if (!isValidQuantity(minimumStock, unit)) {
      throw new Error(
        `El stock mínimo debe ser una cantidad no negativa ` + `y permitir ${quantityRule}.`,
      );
    }
  }

  private async executeWrite<T>(operation: () => Promise<T>): Promise<T> {
    if (this.writing()) {
      throw new Error('Existe otra operación de escritura en proceso. ' + 'Intenta nuevamente.');
    }

    this.writing.set(true);

    try {
      await this.load();

      return await operation();
    } finally {
      this.writing.set(false);
    }
  }
}
