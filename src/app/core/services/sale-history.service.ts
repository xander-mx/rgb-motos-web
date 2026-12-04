import { computed, inject, Injectable } from '@angular/core';

import { SaleService } from '@services/sale.service';

import { Sale } from '@models/sale/sale.model';

import { SaleHistoryFilter } from '@models/sale/sale-history-filter.model';

import { SaleHistorySummary } from '@models/sale/sale-history-summary.model';

import { toCents, fromCents, addCents } from '@utils/money.util';

import { matchesSearch } from '@utils/search.util';

import { getSalePaymentLabel } from '@config/sale-catalogs';

@Injectable({
  providedIn: 'root',
})
export class SaleHistoryService {
  private readonly saleService = inject(SaleService);

  readonly sales = this.saleService.sortedSales;

  readonly totalSales = this.saleService.totalSales;

  readonly allTimeSummary = computed(() => this.calculateSummary(this.sales()));

  async load(): Promise<void> {
    await this.saleService.load();
  }

  findById(id: string): Sale | undefined {
    return this.saleService.findById(id);
  }

  search(filter: SaleHistoryFilter): Sale[] {
    const range = this.getDateRange(filter);

    return this.sales().filter((sale) => {
      if (filter.paymentMethod !== 'all' && sale.payment.method !== filter.paymentMethod) {
        return false;
      }

      if (range !== null) {
        const timestamp = new Date(sale.createdAt).getTime();

        if (!Number.isFinite(timestamp) || timestamp < range.from || timestamp >= range.to) {
          return false;
        }
      }

      return this.matchesSale(sale, filter.query);
    });
  }

  getTodaySummary(): SaleHistorySummary {
    const sales = this.search({
      query: '',
      paymentMethod: 'all',
      dateFilter: 'today',
      dateFrom: null,
      dateTo: null,
    });

    return this.calculateSummary(sales);
  }

  calculateSummary(sales: Sale[]): SaleHistorySummary {
    let total = 0;
    let cash = 0;
    let card = 0;
    let transfer = 0;
    let itemCount = 0;

    for (const sale of sales) {
      const cents = toCents(sale.total);

      total = addCents(total, cents);

      itemCount += sale.details.length;

      switch (sale.payment.method) {
        case 'cash':
          cash = addCents(cash, cents);
          break;

        case 'card':
          card = addCents(card, cents);
          break;

        case 'transfer':
          transfer = addCents(transfer, cents);
          break;
      }
    }

    const averageTicket = sales.length > 0 ? Math.round(total / sales.length) : 0;

    return {
      saleCount: sales.length,
      totalRevenue: fromCents(total),
      averageTicket: fromCents(averageTicket),
      itemCount,
      cashRevenue: fromCents(cash),
      cardRevenue: fromCents(card),
      transferRevenue: fromCents(transfer),
    };
  }

  private matchesSale(sale: Sale, query: string): boolean {
    const values = [
      sale.folio,
      sale.payment.reference,
      getSalePaymentLabel(sale.payment.method),
      sale.notes,
      ...sale.details.flatMap((detail) => [detail.sku, detail.productName]),
    ];

    return matchesSearch(query, values);
  }

  private getDateRange(filter: SaleHistoryFilter): { from: number; to: number } | null {
    if (filter.dateFilter === 'all') {
      return null;
    }

    const from = new Date();

    from.setHours(0, 0, 0, 0);

    const to = new Date(from);

    to.setDate(to.getDate() + 1);

    switch (filter.dateFilter) {
      case 'today':
        break;

      case 'yesterday':
        from.setDate(from.getDate() - 1);
        to.setDate(to.getDate() - 1);

        break;

      case 'last7':
        from.setDate(from.getDate() - 6);

        break;

      case 'last30':
        from.setDate(from.getDate() - 29);

        break;

      case 'custom': {
        if (!filter.dateFrom || !filter.dateTo) {
          throw new Error('Selecciona el rango completo de fechas.');
        }

        const customFrom = new Date(filter.dateFrom);

        customFrom.setHours(0, 0, 0, 0);

        const customTo = new Date(filter.dateTo);

        customTo.setHours(0, 0, 0, 0);
        customTo.setDate(customTo.getDate() + 1);

        if (
          !Number.isFinite(customFrom.getTime()) ||
          !Number.isFinite(customTo.getTime()) ||
          customFrom.getTime() >= customTo.getTime()
        ) {
          throw new Error('El rango de fechas no es válido.');
        }

        return {
          from: customFrom.getTime(),
          to: customTo.getTime(),
        };
      }
    }

    return {
      from: from.getTime(),
      to: to.getTime(),
    };
  }
}
