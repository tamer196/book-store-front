import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;

  beforeEach(() => {
    localStorage.clear();
    root.removeAttribute('data-theme');
    root.removeAttribute('data-bs-theme');
  });

  const create = () => TestBed.inject(ThemeService);

  it('sets both data-theme and data-bs-theme (tokens and Bootstrap colour mode)', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const service = create();

    expect(service.theme()).toBe('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-bs-theme')).toBe('dark');
  });

  it('toggles, applies and remembers the choice under the repo-prefixed key', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const service = create();

    service.toggle();

    expect(service.theme()).toBe('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-bs-theme')).toBe('dark');
    expect(localStorage.getItem('book-store-front:theme')).toBe('dark');

    service.toggle();
    expect(root.getAttribute('data-bs-theme')).toBe('light');
  });

  it('ignores a stored value outside the allow-list', () => {
    localStorage.setItem(THEME_STORAGE_KEY, '<script>alert(1)</script>');

    const service = create();

    expect(['light', 'dark']).toContain(service.theme());
    expect(['light', 'dark']).toContain(root.getAttribute('data-theme'));
  });
});
