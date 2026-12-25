import { RoutesService } from '@abp/ng.core';
import type { eLayoutType } from '@abp/ng.core';
import { inject, provideAppInitializer } from '@angular/core';

/** eLayoutType is an ambient const enum, which the application builder (isolatedModules) cannot import as a value. */
const APPLICATION_LAYOUT = 'application' as eLayoutType;

export const APP_ROUTE_PROVIDER = [provideAppInitializer(() => configureRoutes())];

function configureRoutes() {
  const routes = inject(RoutesService);
  routes.add([
    {
      path: '/',
      name: '::Menu:Home',
      iconClass: 'fas fa-home',
      order: 1,
      layout: APPLICATION_LAYOUT,
    },
    {
      path: '/book-store',
      name: '::Menu:BookStore',
      iconClass: 'fas fa-book',
      order: 2,
      layout: APPLICATION_LAYOUT,
    },
    {
      path: '/books',
      name: '::Menu:Books',
      parentName: '::Menu:BookStore',
      layout: APPLICATION_LAYOUT,
      requiredPolicy: 'BookStore.Books',
    },
    {
      path: '/authors',
      name: '::Menu:Authors',
      parentName: '::Menu:BookStore',
      layout: APPLICATION_LAYOUT,
      requiredPolicy: 'BookStore.Authors',
    },
  ]);
}
