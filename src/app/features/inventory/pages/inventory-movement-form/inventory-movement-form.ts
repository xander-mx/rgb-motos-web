import {
  Component,
  computed,
  HostListener,
  inject,
  OnInit,
  signal,
  ElementRef,
  viewChild,
} from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { CurrencyPipe, DecimalPipe } from '@angular/common';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { QuantityInput } from '@components/quantity-input/quantity-input';

import {
  LucideArrowLeft,
  LucideSearch,
  LucidePackage,
  LucidePlus,
  LucideTrash,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';

import { Product } from '@models/product/product.model';
import { InventoryMovementFormData } from '@models/inventory/inventory-movement-form.model';
import { InventoryMovementDraftItem } from '@models/inventory/inventory-movement-draft.model';
import { ProductService } from '@services/product.service';
import { SupplierService } from '@services/supplier.service';
import { InventoryService } from '@services/inventory.service';
import { MANUAL_MOVEMENT_TYPES } from '@config/inventory-catalogs';
import { PRODUCT_UNITS } from '@config/product-catalogs';

import {
  getQuantityDecimals,
  isValidQuantity,
  addQuantity,
  subtractQuantity,
} from '@utils/quantity.util';

import { UnsavedChanges } from '@core/interfaces/unsaved-changes.interface';

type ManualMovementType = InventoryMovementFormData['type'];

@Component({
  selector: 'app-inventory-movement-form',

  imports: [
    FormsModule,
    ReactiveFormsModule,

    CurrencyPipe,
    DecimalPipe,

    ButtonModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    TextareaModule,
    TagModule,
    ConfirmDialogModule,

    LucideArrowLeft,
    LucideSearch,
    LucidePackage,
    LucidePlus,
    LucideTrash,
    LucideTriangleExclamationPoint,
    QuantityInput,
  ],
  providers: [ConfirmationService],
  templateUrl: './inventory-movement-form.html',
  styleUrl: './inventory-movement-form.css',
})
export class InventoryMovementForm implements OnInit, UnsavedChanges {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  private readonly inventoryService = inject(InventoryService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly saving = this.inventoryService.saving;
  readonly search = signal('');
  readonly items = signal<InventoryMovementDraftItem[]>([]);
  readonly movementTypes = MANUAL_MOVEMENT_TYPES;
  private originalState = '';
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  readonly form = this.fb.group({
    type: this.fb.nonNullable.control<ManualMovementType>('entry', Validators.required),
    supplierId: this.fb.control<string | null>(null),
    reference: this.fb.nonNullable.control('', Validators.maxLength(100)),
    notes: this.fb.nonNullable.control('', Validators.maxLength(1000)),
  });

  readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  readonly movementType = computed(() => this.formValue().type ?? 'entry');
  readonly supplierOptions = computed(() =>
    this.supplierService
      .suppliers()
      .filter((supplier) => supplier.active)
      .map((supplier) => ({
        label: supplier.name,
        value: supplier.id,
      })),
  );
  readonly selectedProductIds = computed(
    () => new Set(this.items().map((item) => item.product.id)),
  );
  readonly searchResults = computed(() => {
    const query = this.search().trim();

    if (!query) {
      return [];
    }

    return this.productService
      .search(query)
      .filter((product) => this.canAddProduct(product))
      .slice(0, 10);
  });
  readonly itemCount = computed(() => this.items().length);
  readonly estimatedTotal = computed(() =>
    this.items().reduce((total, item) => total + (item.quantity ?? 0) * (item.unitCost ?? 0), 0),
  );
  readonly missingCostCount = computed(
    () => this.items().filter((item) => item.unitCost === null).length,
  );
  readonly invalidItemCount = computed(
    () => this.items().filter((item) => this.getItemError(item) !== null).length,
  );
  readonly hasStockChanges = computed(() =>
    this.items().some((item) => {
      const resulting = this.getResultingQuantity(item);
      return resulting !== null && resulting !== this.getCurrentQuantity(item.product.id);
    }),
  );

  ngOnInit(): void {
    void this.loadData();
  }

  focusSearch(): void {
    this.searchInput()?.nativeElement.focus();
  }

  async loadData(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);

    this.loadError.set(false);

    try {
      await this.inventoryService.load();

      const productId = this.route.snapshot.queryParamMap.get('productId');

      const product = productId ? this.productService.findById(productId) : undefined;

      if (product && !product.active) {
        this.form.controls.type.setValue('adjustment');

        this.configureMovementType('adjustment');
      } else {
        this.configureMovementType(this.movementType());
      }

      this.markAsSaved();

      if (product) {
        this.addProduct(product);
      }
    } catch (error) {
      this.loadError.set(true);

      this.messageService.add({
        severity: 'error',

        summary: 'Error al cargar información',

        detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
      });
    } finally {
      this.loading.set(false);
    }
  }

  onMovementTypeChange(type: ManualMovementType): void {
    const current = this.movementType();

    if (current === type) {
      return;
    }

    if (this.items().length === 0) {
      this.applyMovementType(type);

      return;
    }

    this.confirmationService.confirm({
      header: 'Cambiar tipo de movimiento',

      message: 'Se eliminarán los productos agregados. ' + '¿Deseas continuar?',

      icon: 'pi pi-exclamation-triangle',

      acceptLabel: 'Cambiar',

      rejectLabel: 'Cancelar',

      accept: () => {
        this.items.set([]);

        this.applyMovementType(type);
      },
    });
  }

  private applyMovementType(type: ManualMovementType): void {
    this.form.controls.type.setValue(type);
    this.configureMovementType(type);
    this.search.set('');
  }

  private configureMovementType(type: ManualMovementType): void {
    const notes = this.form.controls.notes;

    if (type === 'entry') {
      notes.setValidators([Validators.maxLength(1000)]);
    } else {
      this.form.controls.supplierId.setValue(null);

      notes.setValidators([
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(1000),
      ]);
    }

    notes.updateValueAndValidity();
  }

  canAddProduct(product: Product): boolean {
    if (this.movementType() === 'entry' && !product.active) {
      return false;
    }

    return this.productService.getInventory(product.id) !== undefined;
  }

  getCurrentQuantity(productId: string): number {
    return this.productService.getInventory(productId)?.quantity ?? 0;
  }

  addProduct(product: Product): void {
    if (this.saving()) {
      return;
    }

    if (!this.canAddProduct(product)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Producto no disponible',
        detail: 'El producto no puede utilizarse ' + 'en este tipo de movimiento.',
      });

      return;
    }

    const existing = this.items().find((item) => item.product.id === product.id);

    if (existing) {
      if (this.movementType() !== 'adjustment') {
        this.updateQuantity(
          product.id,

          addQuantity(existing.quantity ?? 0, 1, product.unit),
        );
      } else {
        this.messageService.add({
          severity: 'info',
          summary: 'Producto agregado',
          detail: 'Modifica directamente la cantidad ' + 'del conteo físico.',
        });
      }

      this.search.set('');
      this.focusSearch();
      return;
    }

    const quantity = this.movementType() === 'adjustment' ? this.getCurrentQuantity(product.id) : 1;
    const item: InventoryMovementDraftItem = {
      product,
      quantity,
      unitCost: null,
    };

    this.items.update((items) => [...items, item]);
    this.search.set('');
    this.focusSearch();
  }

  updateQuantity(productId: string, quantity: number | null): void {
    this.items.update((items) =>
      items.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity,
            }
          : item,
      ),
    );
  }

  updateUnitCost(productId: string, unitCost: number | null): void {
    this.items.update((items) =>
      items.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              unitCost,
            }
          : item,
      ),
    );
  }

  removeProduct(productId: string): void {
    this.items.update((items) => items.filter((item) => item.product.id !== productId));
  }

  onSearchEnter(event: Event): void {
    event.preventDefault();

    event.stopPropagation();

    if (this.saving() || this.loading()) {
      return;
    }

    const query = this.search().trim();

    if (!query) {
      return;
    }

    const exactProduct =
      this.productService.findByBarcode(query) ?? this.productService.findBySku(query);

    if (exactProduct) {
      this.addProduct(exactProduct);
      return;
    }

    const results = this.searchResults();

    if (results.length === 1) {
      this.addProduct(results[0]);
      return;
    }

    if (results.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Producto no encontrado',
        detail: 'No se encontró un producto disponible ' + 'con el código o término capturado.',
      });
    }
  }

  getUnitLabel(product: Product): string {
    return PRODUCT_UNITS.find((unit) => unit.value === product.unit)?.label ?? '';
  }

  getDecimals(product: Product): number {
    return getQuantityDecimals(product.unit);
  }

  getResultingQuantity(item: InventoryMovementDraftItem): number | null {
    if (item.quantity === null) {
      return null;
    }

    const current = this.getCurrentQuantity(item.product.id);

    switch (this.movementType()) {
      case 'entry':
        return addQuantity(
          current,

          item.quantity,

          item.product.unit,
        );

      case 'exit':
        return subtractQuantity(
          current,

          item.quantity,

          item.product.unit,
        );

      case 'adjustment':
        return item.quantity;
    }
  }

  getLineTotal(item: InventoryMovementDraftItem): number | null {
    if (item.quantity === null || item.unitCost === null) {
      return null;
    }

    return item.quantity * item.unitCost;
  }

  getItemError(item: InventoryMovementDraftItem): string | null {
    const product = this.productService.findById(item.product.id);

    if (!product) {
      return 'El producto ya no existe.';
    }

    if (!this.canAddProduct(product)) {
      return 'Producto no disponible para esta operación.';
    }

    if (item.quantity === null) {
      return 'Captura una cantidad.';
    }

    if (!isValidQuantity(item.quantity, product.unit)) {
      return 'La cantidad capturada no es válida.';
    }

    if (this.movementType() !== 'adjustment' && item.quantity <= 0) {
      return 'La cantidad debe ser mayor a cero.';
    }

    const resulting = this.getResultingQuantity(item);

    if (resulting === null || !isValidQuantity(resulting, product.unit)) {
      return 'Existencia resultante no válida.';
    }

    if (
      this.movementType() === 'entry' &&
      item.unitCost !== null &&
      (!Number.isFinite(item.unitCost) || item.unitCost < 0)
    ) {
      return 'El costo unitario no es válido.';
    }

    return null;
  }

  private getStateSnapshot(): string {
    return JSON.stringify({
      form: this.form.getRawValue(),

      items: this.items().map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
        unitCost: item.unitCost,
      })),
    });
  }

  private markAsSaved(): void {
    this.originalState = this.getStateSnapshot();
    this.form.markAsPristine();
  }

  hasUnsavedChanges(): boolean {
    if (!this.originalState) {
      return false;
    }

    return this.originalState !== this.getStateSnapshot();
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  cancel(): void {
    if (this.saving()) {
      return;
    }

    void this.router.navigate(['/inventory']);
  }

  confirmMovement(): void {
    if (this.saving() || this.loading() || this.loadError()) {
      return;
    }

    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Información incompleta',
        detail: 'Revisa los campos obligatorios ' + 'del movimiento.',
      });

      return;
    }

    if (this.items().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Sin productos',
        detail: 'Agrega al menos un producto.',
      });

      return;
    }

    if (this.invalidItemCount() > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Partidas incorrectas',
        detail: 'Corrige las cantidades o costos ' + 'de los productos agregados.',
      });

      return;
    }

    this.confirmationService.confirm({
      header: 'Confirmar movimiento',
      message:
        'Se actualizarán las existencias de los ' +
        'productos. Una vez registrado, el ' +
        'movimiento no podrá modificarse. ' +
        '¿Deseas continuar?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Confirmar',
      rejectLabel: 'Cancelar',
      accept: () => {
        void this.save();
      },
    });
  }

  private async save(): Promise<void> {
    if (this.saving()) {
      return;
    }

    if (this.form.invalid || this.items().length === 0 || this.invalidItemCount() > 0) {
      return;
    }

    try {
      const formData = this.form.getRawValue();

      const data: InventoryMovementFormData = {
        type: formData.type,

        supplierId: formData.type === 'entry' ? formData.supplierId : null,

        reference: formData.reference.trim(),

        notes: formData.notes.trim(),

        items: this.items().map((item) => {
          if (item.quantity === null) {
            throw new Error('Existe una cantidad sin capturar.');
          }

          return {
            productId: item.product.id,
            quantity: item.quantity,
            unitCost: formData.type === 'entry' ? item.unitCost : null,
          };
        }),
      };

      await this.inventoryService.createMovement(data);
      this.markAsSaved();

      this.messageService.add({
        severity: 'success',
        summary: 'Movimiento registrado',
        detail: 'Las existencias se actualizaron correctamente.',
      });

      await this.router.navigate(['/inventory']);
    } catch (error) {
      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo registrar el movimiento',
        detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
      });
    }
  }
}
