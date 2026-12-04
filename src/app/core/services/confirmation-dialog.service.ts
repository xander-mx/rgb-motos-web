import { inject, Injectable } from '@angular/core';

import { ConfirmationService } from 'primeng/api';

@Injectable({
  providedIn: 'root',
})
export class ConfirmationDialogService {
  private readonly confirmationService = inject(ConfirmationService);

  private pendingConfirmation: Promise<boolean> | null = null;

  private resolveConfirmation: ((result: boolean) => void) | null = null;

  confirmUnsavedChanges(): Promise<boolean> {
    if (this.pendingConfirmation) {
      return this.pendingConfirmation;
    }

    const confirmation = new Promise<boolean>((resolve) => {
      this.resolveConfirmation = resolve;
    });

    this.pendingConfirmation = confirmation;

    try {
      this.confirmationService.confirm({
        key: 'unsaved-changes',

        header: 'Cambios sin guardar',

        message:
          'Tienes información que aún no se ha guardado. ' +
          'Si abandonas esta pantalla, perderás los cambios realizados.',

        accept: () => this.finish(true),

        reject: () => this.finish(false),
      });
    } catch {
      this.finish(false);
    }

    return confirmation;
  }

  dismiss(): void {
    this.finish(false);
  }

  private finish(result: boolean): void {
    const resolve = this.resolveConfirmation;

    this.resolveConfirmation = null;

    this.pendingConfirmation = null;

    resolve?.(result);
  }
}
