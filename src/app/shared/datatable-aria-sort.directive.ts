import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';

/**
 * ngx-datatable marks the sorted header with the classes `sort-asc` / `sort-desc` but exposes no `aria-sort`, and its
 * header cells cannot be reached from the keyboard. This directive mirrors the classes into `aria-sort`, makes the
 * sortable headers focusable and lets Enter or Space sort them (UX Spec — BookStore §6, a11y).
 */
@Directive({ selector: 'ngx-datatable[appAriaSort]' })
export class DatatableAriaSortDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: MutationObserver;

  ngAfterViewInit(): void {
    this.sync();
    this.host.addEventListener('keydown', this.onKeydown);
    this.observer = new MutationObserver(() => this.sync());
    this.observer.observe(this.host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.host.removeEventListener('keydown', this.onKeydown);
  }

  private sync(): void {
    this.host.querySelectorAll<HTMLElement>('.datatable-header-cell').forEach(cell => {
      if (!cell.classList.contains('sortable')) {
        cell.removeAttribute('aria-sort');
        return;
      }
      const sort = cell.classList.contains('sort-asc')
        ? 'ascending'
        : cell.classList.contains('sort-desc')
          ? 'descending'
          : 'none';
      if (cell.getAttribute('aria-sort') !== sort) {
        cell.setAttribute('aria-sort', sort);
      }
      if (!cell.hasAttribute('tabindex')) {
        cell.setAttribute('tabindex', '0');
      }
      if (cell.getAttribute('role') !== 'columnheader') {
        cell.setAttribute('role', 'columnheader');
      }
    });
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (
      (event.key === 'Enter' || event.key === ' ') &&
      target?.matches('.datatable-header-cell.sortable')
    ) {
      event.preventDefault();
      (
        (target.querySelector('.datatable-header-cell-label') as HTMLElement | null) ?? target
      ).click();
    }
  };
}
