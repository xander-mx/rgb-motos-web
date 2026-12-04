import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { DrawerModule } from 'primeng/drawer';

import { Header } from '../header/header';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, DrawerModule, Header, Sidebar],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.css',
})
export class MainLayout {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly sidebarCollapsed = signal(false);
  readonly mobileMenuVisible = signal(false);
  readonly pageTitle = signal('Inicio');
  readonly isPosPage = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.updatePageTitle();

        this.mobileMenuVisible.set(false);
      });
    this.updatePageTitle();
  }

  toggleMenu(): void {
    if (window.matchMedia('(max-width: 1023px)').matches) {
      this.mobileMenuVisible.update((value) => !value);
    } else {
      this.sidebarCollapsed.update((value) => !value);
    }
  }

  private updatePageTitle(): void {
    let route = this.router.routerState.snapshot.root;

    while (route.firstChild) {
      route = route.firstChild;
    }

    const title = route.title ?? 'Inicio';
    this.pageTitle.set(title.split('|')[0].trim());

    const urlTree = this.router.parseUrl(this.router.url);
    const segments = urlTree.root.children['primary']?.segments ?? [];

    this.isPosPage.set(segments.length === 1 && segments[0].path === 'sales');
  }
}
