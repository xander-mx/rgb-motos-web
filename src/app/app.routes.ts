import { Routes } from '@angular/router';
import { MainLayout } from '@layout/main-layout/main-layout';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard';
import { posDeactivateGuard } from '@core/guards/pos-deactivate.guard';

export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home',
      },
      {
        path: 'home',
        title: 'Inicio | RGB Motos',
        loadComponent: () => import('@features/home/pages/home/home').then((m) => m.Home),
      },
      {
        path: 'suppliers',
        title: 'Proveedores | RGB Motos',
        loadComponent: () =>
          import('@features/suppliers/pages/supplier-list/supplier-list').then(
            (m) => m.SupplierList,
          ),
      },
      {
        path: 'products',
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'Productos | RGB Motos',
            loadComponent: () =>
              import('@features/products/pages/product-list/product-list').then(
                (m) => m.ProductList,
              ),
          },
          {
            path: 'new',
            title: 'Nuevo producto | RGB Motos',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import('@features/products/pages/product-form/product-form').then(
                (m) => m.ProductForm,
              ),
          },
          {
            path: ':id/edit',
            title: 'Editar producto | RGB Motos',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import('@features/products/pages/product-form/product-form').then(
                (m) => m.ProductForm,
              ),
          },
        ],
      },
      {
        path: 'inventory',
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'Inventario | RGB Motos',
            loadComponent: () =>
              import('@features/inventory/pages/inventory-list/inventory-list').then(
                (m) => m.InventoryList,
              ),
          },
          {
            path: 'movements/new',
            title: 'Nuevo movimiento | RGB Motos',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import('@features/inventory/pages/inventory-movement-form/inventory-movement-form').then(
                (m) => m.InventoryMovementForm,
              ),
          },
        ],
      },
      {
        path: 'sales/history',
        loadComponent: () =>
          import('@features/sales/pages/sale-history/sale-history').then((m) => m.SaleHistory),
        title: 'Historial de ventas | RGB Motos',
      },
      {
        path: 'sales',
        title: 'Punto de venta | RGB Motos',
        canDeactivate: [posDeactivateGuard],
        loadComponent: () =>
          import('@features/sales/pages/point-of-sale/point-of-sale').then((m) => m.PointOfSale),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
