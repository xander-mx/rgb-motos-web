import { Component, computed, inject, OnInit, signal } from '@angular/core';

import { CurrencyPipe, DatePipe } from '@angular/common';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';

import { SaleHistoryService } from '@services/sale-history.service';
import { SaleHistoryFilter, SaleHistoryDateFilter } from '@models/sale/sale-history-filter.model';
import { SalePaymentMethod } from '@models/sale/sale-payment.model';
import { Sale } from '@models/sale/sale.model';
import { DialogModule } from 'primeng/dialog';
import { SaleDetails } from '@features/sales/components/sale-details/sale-details';

import { SALE_PAYMENT_METHODS, getSalePaymentLabel } from '@config/sale-catalogs';

@Component({
  selector: 'app-sale-history',
  imports: [
    CurrencyPipe,
    DatePipe,
    FormsModule,
    ButtonModule,
    SelectModule,
    TagModule,
    InputTextModule,
    DialogModule,
    SaleDetails,
  ],
  templateUrl: './sale-history.html',
  styleUrl: './sale-history.css',
})
export class SaleHistory implements OnInit {
  private readonly historyService = inject(SaleHistoryService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  // Filtros

  readonly query = signal('');
  readonly paymentMethod = signal<SalePaymentMethod | 'all'>('all');
  readonly dateFilter = signal<SaleHistoryDateFilter>('all');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly paymentOptions = [
    {
      label: 'Todos los métodos',
      value: 'all',
    },
    ...SALE_PAYMENT_METHODS,
  ];
  readonly dateOptions = [
    {
      label: 'Todas las fechas',
      value: 'all',
    },
    {
      label: 'Hoy',
      value: 'today',
    },
    {
      label: 'Ayer',
      value: 'yesterday',
    },
    {
      label: 'Últimos 7 días',
      value: 'last7',
    },
    {
      label: 'Últimos 30 días',
      value: 'last30',
    },
    {
      label: 'Rango personalizado',
      value: 'custom',
    },
  ];

  // Validación de fechas

  readonly dateRangeError = computed<string | null>(() => {
    if (this.dateFilter() !== 'custom') {
      return null;
    }

    if (!this.dateFrom() || !this.dateTo()) {
      return 'Selecciona la fecha inicial y final.';
    }

    const from = this.parseLocalDate(this.dateFrom());
    const to = this.parseLocalDate(this.dateTo());

    if (!from || !to) {
      return 'Las fechas seleccionadas no son válidas.';
    }

    if (from.getTime() > to.getTime()) {
      return 'La fecha inicial no puede ser posterior a la final.';
    }

    return null;
  });

  readonly activeFilterCount = computed(() => {
    let count = 0;

    if (this.query().trim()) {
      count++;
    }

    if (this.paymentMethod() !== 'all') {
      count++;
    }

    if (this.dateFilter() !== 'all') {
      count++;
    }

    return count;
  });

  // Consulta de ventas

  readonly totalSales = this.historyService.totalSales;

  readonly filteredSales = computed<Sale[]>(() => {
    if (this.dateRangeError() !== null) {
      return [];
    }

    const customRange = this.dateFilter() === 'custom';

    const filter: SaleHistoryFilter = {
      query: this.query().trim(),
      paymentMethod: this.paymentMethod(),
      dateFilter: this.dateFilter(),
      dateFrom: customRange ? this.parseLocalDate(this.dateFrom()) : null,
      dateTo: customRange ? this.parseLocalDate(this.dateTo()) : null,
    };

    return this.historyService.search(filter);
  });

  // Indicadores

  readonly todaySummary = computed(() => this.historyService.getTodaySummary());
  readonly filteredSummary = computed(() =>
    this.historyService.calculateSummary(this.filteredSales()),
  );

  // Paginación

  readonly page = signal(0);
  readonly pageSize = signal(10);
  readonly pageSizes = [10, 25, 50];
  readonly totalRecords = computed(() => this.filteredSales().length);
  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalRecords() / this.pageSize())),
  );
  readonly currentPage = computed(() => Math.min(this.page(), this.totalPages() - 1));
  readonly paginatedSales = computed(() => {
    const start = this.currentPage() * this.pageSize();

    return this.filteredSales().slice(start, start + this.pageSize());
  });
  readonly firstRecord = computed(() =>
    this.totalRecords() === 0 ? 0 : this.currentPage() * this.pageSize() + 1,
  );
  readonly lastRecord = computed(() =>
    Math.min((this.currentPage() + 1) * this.pageSize(), this.totalRecords()),
  );
  readonly selectedSale = signal<Sale | null>(null);
  readonly detailsVisible = signal(false);

  ngOnInit(): void {
    void this.loadData();
  }

  async loadData(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);

    try {
      await this.historyService.load();
    } catch (error) {
      this.loadError.set(
        error instanceof Error ? error.message : 'No se pudo cargar el historial de ventas.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  // Acciones de filtros

  updateQuery(query: string): void {
    this.query.set(query);
    this.page.set(0);
  }

  updatePaymentMethod(method: SalePaymentMethod | 'all'): void {
    this.paymentMethod.set(method);
    this.page.set(0);
  }

  updateDateFilter(filter: SaleHistoryDateFilter): void {
    this.dateFilter.set(filter);

    if (filter !== 'custom') {
      this.dateFrom.set('');
      this.dateTo.set('');
    }

    this.page.set(0);
  }

  updateDateFrom(value: string): void {
    this.dateFrom.set(value);
    this.page.set(0);
  }

  updateDateTo(value: string): void {
    this.dateTo.set(value);
    this.page.set(0);
  }

  clearFilters(): void {
    this.query.set('');
    this.paymentMethod.set('all');
    this.dateFilter.set('all');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.page.set(0);
  }

  // Navegación de páginas

  previousPage(): void {
    this.page.set(Math.max(0, this.currentPage() - 1));
  }

  nextPage(): void {
    this.page.set(Math.min(this.totalPages() - 1, this.currentPage() + 1));
  }

  updatePageSize(size: number): void {
    if (!this.pageSizes.includes(size)) {
      return;
    }

    this.pageSize.set(size);
    this.page.set(0);
  }

  // Información de ventas

  getPaymentLabel(method: SalePaymentMethod): string {
    return getSalePaymentLabel(method);
  }

  getPaymentIcon(method: SalePaymentMethod): string {
    switch (method) {
      case 'cash':
        return 'pi pi-money-bill';

      case 'card':
        return 'pi pi-credit-card';

      case 'transfer':
        return 'pi pi-building-columns';

      default:
        return 'pi pi-wallet';
    }
  }

  goToPos(): void {
    void this.router.navigate(['/sales']);
  }

  viewSale(sale: Sale): void {
    const currentSale = this.historyService.findById(sale.id);

    if (!currentSale) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Venta no encontrada',
        detail: 'No se pudo recuperar la información de la venta.',
      });

      return;
    }

    this.selectedSale.set(currentSale);
    this.detailsVisible.set(true);
  }

  closeDetails(): void {
    this.detailsVisible.set(false);
  }

  onDetailsVisibleChange(visible: boolean): void {
    this.detailsVisible.set(visible);
  }

  onDetailsHidden(): void {
    if (!this.detailsVisible()) {
      this.selectedSale.set(null);
    }
  }

  //##########Métodos Privados ##########

  private parseLocalDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }

    const [year, month, day] = value.split('-').map(Number);

    const date = new Date(year, month - 1, day);

    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null;
    }

    return date;
  }
}
