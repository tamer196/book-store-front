import { AfterViewInit, Directive, ElementRef, NgZone, OnDestroy, inject } from '@angular/core';

/**
 * ngx-datatable marks the sorted header with the classes `sort-asc` / `sort-desc` but exposes no `aria-sort`, and its
 * sortable header cells react to Enter but not to Space. This directive mirrors the classes into `aria-sort` and lets
 * Space sort too (UX Spec — BookStore §6, a11y). The cells are already focusable (tabindex) and Enter works natively.
 */
@Directive({ selector: 'ngx-datatable[appAriaSort]' })
export class DatatableAriaSortDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private observer?: MutationObserver;
  private frame = 0;

  ngAfterViewInit(): void {
    this.sync();
    this.host.addEventListener('keydown', this.onKeydown);
    // Outside Angular's zone: zone.js patches MutationObserver, and ngx-datatable re-applies classes on every change
    // detection, so an observer inside the zone would trigger the next change detection forever and freeze the page.
    this.zone.runOutsideAngular(() => {
      this.observer = new MutationObserver(() => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.sync());
      });
      this.observer.observe(this.host, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class'],
      });
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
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
    });
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (event.key === ' ' && target?.matches('.datatable-header-cell.sortable')) {
      event.preventDefault();
      (
        (target.querySelector('.datatable-header-cell-label') as HTMLElement | null) ?? target
      ).click();
    }
  };
}
