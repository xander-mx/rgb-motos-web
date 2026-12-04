import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { UnsavedChanges } from '@core/interfaces/unsaved-changes.interface';
import { ConfirmationDialogService } from '@services/confirmation-dialog.service';

export const unsavedChangesGuard: CanDeactivateFn<UnsavedChanges> = (component) => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }

  return inject(ConfirmationDialogService).confirmUnsavedChanges();
};
