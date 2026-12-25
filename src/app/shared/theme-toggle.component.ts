import { LocalizationPipe } from '@abp/ng.core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from './theme.service';

/** Toolbar button: aria-pressed is "dark theme is on". */
@Component({
  selector: 'app-theme-toggle',
  imports: [LocalizationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn-link theme-toggle"
      [attr.aria-pressed]="theme.theme() === 'dark'"
      [attr.aria-label]="'::DarkTheme' | abpLocalization"
      (click)="theme.toggle()"
    >
      <i
        class="fa"
        [class.fa-moon]="theme.theme() === 'light'"
        [class.fa-sun]="theme.theme() === 'dark'"
        aria-hidden="true"
      ></i>
    </button>
  `,
  styles: `
    .theme-toggle {
      color: var(--color-text);
      font-size: 1.1rem;
    }
  `,
})
export class ThemeToggleComponent {
  readonly theme = inject(ThemeService);
}
