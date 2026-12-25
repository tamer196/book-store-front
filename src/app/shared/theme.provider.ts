import { NavItemsService } from '@abp/ng.theme.shared';
import { inject, provideAppInitializer } from '@angular/core';
import { ThemeService } from './theme.service';
import { ThemeToggleComponent } from './theme-toggle.component';

/** Puts the theme toggle into LeptonX Lite's toolbar (UX Spec — BookStore §2) and applies the stored theme at start. */
export const THEME_PROVIDER = provideAppInitializer(() => {
  inject(ThemeService);
  inject(NavItemsService).addItems([
    { id: 'BookStore.ThemeToggle', order: 90, component: ThemeToggleComponent },
  ]);
});
