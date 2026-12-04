import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DEMO_CONFIG } from '@config/demo.config';

import {
  LucideTruck,
  LucidePackage,
  LucideWarehouse,
  LucideShoppingCart,
  LucideArrowUpRight,
  LucideInfo,
  LucideCircleCheck,
  LucideReceiptText,
  LucideMessageSquare,
  LucideDatabase,
  LucideRotateCcw,
  LucideTriangleExclamationPoint,
  LucideX,
} from '@lucide/angular';

import { inject, signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ButtonModule } from 'primeng/button';
import { DemoService } from '@services/demo.service';

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    LucideTruck,
    LucidePackage,
    LucideWarehouse,
    LucideShoppingCart,
    LucideArrowUpRight,
    LucideInfo,
    LucideCircleCheck,
    LucideReceiptText,
    LucideMessageSquare,
    LucideDatabase,
    LucideRotateCcw,
    LucideTriangleExclamationPoint,
    LucideX,
    ConfirmDialogModule,
    ButtonModule,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly demoService = inject(DemoService);

  private readonly confirmationService = inject(ConfirmationService);

  private readonly messageService = inject(MessageService);

  readonly demoConfig = DEMO_CONFIG;

  readonly resetting = signal(false);

  readonly resetConfirmationVisible = signal(false);

  requestReset(): void {
    if (!this.demoConfig.enabled || this.resetting() || this.resetConfirmationVisible()) {
      return;
    }

    this.resetConfirmationVisible.set(true);

    this.confirmationService.confirm({
      key: 'reset-demo-data',

      header: 'Restablecer datos de demostración',

      message: 'Se eliminarán los cambios realizados durante ' + 'las pruebas en este navegador.',

      accept: () => {
        this.resetConfirmationVisible.set(false);

        this.resetDemoData();
      },

      reject: () => {
        this.resetConfirmationVisible.set(false);
      },
    });
  }

  private resetDemoData(): void {
    if (this.resetting()) {
      return;
    }

    this.resetting.set(true);

    try {
      this.demoService.resetData();
    } catch (error) {
      this.resetting.set(false);

      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo restablecer la demostración',
        detail: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
      });
    }
  }
}
