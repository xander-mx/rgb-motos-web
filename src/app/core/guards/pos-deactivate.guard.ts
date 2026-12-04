import { inject } from '@angular/core';

import { CanDeactivateFn } from '@angular/router';

import { MessageService } from 'primeng/api';

import type { PointOfSale } from '@features/sales/pages/point-of-sale/point-of-sale';

import { unsavedChangesGuard } from './unsaved-changes.guard';

export const posDeactivateGuard: CanDeactivateFn<PointOfSale> = (
  component,
  currentRoute,
  currentState,
  nextState,
) => {
  if (component.isSaleProcessing()) {
    inject(MessageService).add({
      severity: 'warn',
      summary: 'Venta en proceso',
      detail: 'Espera a que termine el registro de la venta.',
    });

    return false;
  }

  return unsavedChangesGuard(component, currentRoute, currentState, nextState);
};
