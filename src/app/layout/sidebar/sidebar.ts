import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import {
  LucideHouse,
  LucideTruck,
  LucidePackage,
  LucideWarehouse,
  LucideShoppingCart,
  LucideReceiptText,
} from '@lucide/angular';

@Component({
  selector: 'app-sidebar',
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideHouse,
    LucideTruck,
    LucidePackage,
    LucideWarehouse,
    LucideShoppingCart,
    LucideReceiptText,
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  readonly collapsed = input(false);
  readonly navigated = output<void>();
  readonly drawerMode = input(false);
}
