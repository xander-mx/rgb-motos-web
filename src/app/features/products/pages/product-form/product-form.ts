import { Component, computed, inject, OnInit, signal, HostListener, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Product, ProductFormData, ProductType, ProductUnit } from '@models/product/product.model';
import { ProductBarcode } from '@models/product/product-barcode.model';
import { ProductSupplier } from '@models/product/product-supplier.model';
import { ProductCompatibility } from '@models/product/product-compatibility.model';
import { ProductService } from '@services/product.service';
import { SupplierService } from '@services/supplier.service';
import { ProductBarcodes } from '@features/products/components/product-barcodes/product-barcodes';
import { ProductCompatibilities } from '@features/products/components/product-compatibilities/product-compatibilities';
import { ProductSuppliers } from '@features/products/components/product-suppliers/product-suppliers';
import { UnsavedChanges } from '@core/interfaces/unsaved-changes.interface';
import { toSignal } from '@angular/core/rxjs-interop';
import { getQuantityDecimals } from '@utils/quantity.util';

import { PRODUCT_CATEGORIES, PRODUCT_TYPES, PRODUCT_UNITS } from '@config/product-catalogs';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TabsModule } from 'primeng/tabs';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

import {
  LucideArrowLeft,
  LucidePackage,
  LucideBarcode,
  LucideTruck,
  LucideWarehouse,
  LucideBike,
  LucideSave,
} from '@lucide/angular';

type ProductFormControl =
  | 'sku'
  | 'name'
  | 'description'
  | 'brand'
  | 'model'
  | 'manufacturerPartNumber'
  | 'categoryId'
  | 'subcategoryId'
  | 'unit'
  | 'type'
  | 'salePrice'
  | 'initialStock'
  | 'minimumStock'
  | 'location'
  | 'active';

@Component({
  selector: 'app-product-form',

  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    TextareaModule,
    ToggleSwitchModule,
    TabsModule,
    ToastModule,
    LucideArrowLeft,
    LucidePackage,
    LucideBarcode,
    LucideTruck,
    LucideWarehouse,
    LucideBike,
    LucideSave,
    ProductBarcodes,
    ProductCompatibilities,
    ProductSuppliers,
  ],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css',
})
export class ProductForm implements OnInit, UnsavedChanges {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  private readonly messageService = inject(MessageService);

  private readonly barcodeEditor = viewChild(ProductBarcodes);
  private readonly compatibilityEditor = viewChild(ProductCompatibilities);
  private readonly supplierEditor = viewChild(ProductSuppliers);

  private originalState: string | null = null;
  readonly productId = signal<string | null>(null);
  readonly selectedProduct = signal<Product | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal(false);
  readonly activeTab = signal('general');
  readonly selectedCategoryId = signal('');
  readonly barcodes = signal<ProductBarcode[]>([]);
  readonly suppliers = signal<ProductSupplier[]>([]);
  readonly compatibilities = signal<ProductCompatibility[]>([]);
  readonly isEdit = computed(() => this.productId() !== null);
  readonly pageTitle = computed(() => (this.isEdit() ? 'Editar producto' : 'Nuevo producto'));
  readonly categoryOptions = PRODUCT_CATEGORIES.map((category) => ({
    label: category.name,
    value: category.id,
  }));
  readonly unitOptions = PRODUCT_UNITS;
  readonly typeOptions = PRODUCT_TYPES;
  readonly subcategoryOptions = computed(() => {
    const category = PRODUCT_CATEGORIES.find((item) => item.id === this.selectedCategoryId());

    return (
      category?.subcategories.map((item) => ({
        label: item.name,
        value: item.id,
      })) ?? []
    );
  });

  readonly form = this.fb.nonNullable.group({
    sku: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(/\S/)]],
    name: ['', [Validators.required, Validators.maxLength(150), Validators.pattern(/\S/)]],
    description: ['', Validators.maxLength(1000)],
    brand: ['', Validators.maxLength(100)],
    model: ['', Validators.maxLength(100)],
    manufacturerPartNumber: ['', Validators.maxLength(100)],
    categoryId: ['', Validators.required],
    subcategoryId: [''],
    unit: this.fb.nonNullable.control<ProductUnit>('piece', Validators.required),
    type: this.fb.nonNullable.control<ProductType>('unspecified', Validators.required),
    salePrice: [0, [Validators.required, Validators.min(0.01)]],
    initialStock: [0, [Validators.required, Validators.min(0)]],
    minimumStock: [0, [Validators.required, Validators.min(0)]],
    location: ['', Validators.maxLength(150)],
    active: [true],
  });

  readonly selectedUnit = toSignal(this.form.controls.unit.valueChanges, {
    initialValue: this.form.controls.unit.value,
  });
  readonly quantityDecimals = computed(() => getQuantityDecimals(this.selectedUnit()));
  readonly allowsDecimals = computed(() => this.quantityDecimals() > 0);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.productId.set(id);
    void this.loadData();
  }

  async loadData(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(false);

    try {
      await Promise.all([this.productService.load(), this.supplierService.load()]);

      if (!this.productService.initialized() || !this.supplierService.initialized()) {
        throw new Error('No se pudieron cargar los catálogos.');
      }

      const id = this.productId();

      if (id !== null) {
        this.loadProduct(id);
      }
      this.markAsSaved();
    } catch (error) {
      this.loadError.set(true);

      this.showError(error);
    } finally {
      this.loading.set(false);
    }
  }

  private loadProduct(id: string): void {
    const product = this.productService.findById(id);

    if (!product) {
      throw new Error('El producto solicitado no existe.');
    }

    const inventory = this.productService.getInventory(id);

    if (!inventory) {
      throw new Error('No se encontró el inventario del producto.');
    }

    this.selectedProduct.set(product);

    this.selectedCategoryId.set(product.categoryId);

    this.form.patchValue({
      sku: product.sku,
      name: product.name,
      description: product.description,
      brand: product.brand,
      model: product.model,
      manufacturerPartNumber: product.manufacturerPartNumber,
      categoryId: product.categoryId,
      subcategoryId: product.subcategoryId,
      unit: product.unit,
      type: product.type,
      salePrice: product.salePrice,
      initialStock: inventory.quantity,
      minimumStock: inventory.minimumStock,
      location: inventory.location,
      active: product.active,
    });

    this.barcodes.set(product.barcodes.map((item) => ({ ...item })));
    this.suppliers.set(product.suppliers.map((item) => ({ ...item })));
    this.compatibilities.set(product.compatibilities.map((item) => ({ ...item })));
    this.form.controls.initialStock.disable();
    this.form.markAsPristine();
  }

  onCategoryChange(categoryId: string | null): void {
    const value = categoryId ?? '';

    this.selectedCategoryId.set(value);
    this.form.controls.categoryId.setValue(value);
    this.form.controls.subcategoryId.setValue('');
  }

  isInvalid(control: ProductFormControl): boolean {
    const field = this.form.controls[control];
    return field.invalid && field.touched;
  }

  async save(): Promise<void> {
    if (this.loading() || this.saving() || this.loadError()) {
      return;
    }

    const pendingTab = this.getPendingTab();

    if (pendingTab !== null) {
      this.activeTab.set(pendingTab);

      const sectionNames: Record<string, string> = {
        identifiers: 'Códigos de barras',

        compatibilities: 'Compatibilidad',

        suppliers: 'Proveedores',
      };

      this.messageService.add({
        severity: 'warn',

        summary: 'Información pendiente',

        detail: `Tienes información sin confirmar en ${
          sectionNames[pendingTab]
        }. Agrégala, actualízala o descarta la captura antes de guardar.`,

        life: 5000,
      });

      return;
    }

    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.selectInvalidTab();

      this.messageService.add({
        severity: 'warn',
        summary: 'Información incompleta',
        detail: 'Revisa los campos obligatorios del producto.',
      });

      return;
    }

    this.saving.set(true);

    try {
      const values = this.form.getRawValue();

      const product: ProductFormData = {
        sku: values.sku,
        name: values.name,
        description: values.description,
        brand: values.brand,
        model: values.model,
        manufacturerPartNumber: values.manufacturerPartNumber,
        categoryId: values.categoryId,
        subcategoryId: values.subcategoryId ?? '',
        unit: values.unit,
        type: values.type,
        salePrice: values.salePrice,
        active: values.active,
        barcodes: this.barcodes(),
        suppliers: this.suppliers(),
        compatibilities: this.compatibilities(),
      };

      const id = this.productId();

      if (id !== null) {
        await this.productService.update(id, {
          product,
          minimumStock: values.minimumStock,
          location: values.location,
        });
      } else {
        await this.productService.create({
          product,
          initialStock: values.initialStock,
          minimumStock: values.minimumStock,
          location: values.location,
        });
      }

      this.markAsSaved();

      this.messageService.add({
        severity: 'success',
        summary: id !== null ? 'Producto actualizado' : 'Producto registrado',
        detail:
          id !== null
            ? 'Los cambios se guardaron correctamente.'
            : 'La refacción fue registrada correctamente.',
        life: 3500,
      });

      await this.router.navigate(['/products']);
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving.set(false);
    }
  }

  private selectInvalidTab(): void {
    const generalControls: ProductFormControl[] = [
      'name',
      'brand',
      'model',
      'description',
      'categoryId',
      'subcategoryId',
      'unit',
      'type',
      'active',
    ];

    const identifierControls: ProductFormControl[] = ['sku', 'manufacturerPartNumber'];

    if (generalControls.some((name) => this.form.controls[name].invalid)) {
      this.activeTab.set('general');
      return;
    }

    if (identifierControls.some((name) => this.form.controls[name].invalid)) {
      this.activeTab.set('identifiers');
      return;
    }

    this.activeTab.set('inventory');
  }

  cancel(): void {
    if (this.saving()) {
      return;
    }

    void this.router.navigate(['/products']);
  }

  onTabChange(value: string | number | undefined): void {
    if (typeof value === 'string') {
      this.activeTab.set(value);
    }
  }

  private getCurrentState(): string {
    return JSON.stringify({
      form: this.form.getRawValue(),
      barcodes: this.barcodes(),
      suppliers: this.suppliers(),
      compatibilities: this.compatibilities(),
    });
  }

  hasUnsavedChanges(): boolean {
    if (this.originalState === null) {
      return false;
    }

    return this.originalState !== this.getCurrentState() || this.getPendingTab() !== null;
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  private markAsSaved(): void {
    this.originalState = this.getCurrentState();
    this.form.markAsPristine();
  }

  private showError(error: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: 'No se pudo completar la operación',
      detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
    });
  }

  private getPendingTab(): string | null {
    if (this.barcodeEditor()?.hasPendingChanges()) {
      return 'identifiers';
    }

    if (this.compatibilityEditor()?.hasPendingChanges()) {
      return 'compatibilities';
    }

    if (this.supplierEditor()?.hasPendingChanges()) {
      return 'suppliers';
    }

    return null;
  }
}
