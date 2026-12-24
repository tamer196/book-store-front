import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DatatableAriaSortDirective } from './datatable-aria-sort.directive';

/** A stand-in for ngx-datatable's header markup: the directive only reads its classes. */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector -- must carry the real element name
  selector: 'ngx-datatable',
  template: '',
})
class FakeDatatableComponent {}

@Component({
  imports: [FakeDatatableComponent, DatatableAriaSortDirective],
  template: '<ngx-datatable appAriaSort></ngx-datatable>',
})
class HostComponent {}

describe('DatatableAriaSortDirective', () => {
  async function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const table = fixture.nativeElement.querySelector('ngx-datatable') as HTMLElement;
    table.innerHTML = `
      <div class="datatable-header-cell sortable sort-asc" id="h1"><span class="datatable-header-cell-label">Name</span></div>
      <div class="datatable-header-cell sortable" id="h2"><span class="datatable-header-cell-label">Birth</span></div>
      <div class="datatable-header-cell" id="h3">Bio</div>`;
    await Promise.resolve(); // MutationObserver callbacks run as microtasks
    return { fixture, table, cell: (id: string) => table.querySelector<HTMLElement>('#' + id)! };
  }

  it('mirrors the sort classes into aria-sort', async () => {
    const { cell } = await setup();

    expect(cell('h1').getAttribute('aria-sort')).toBe('ascending');
    expect(cell('h2').getAttribute('aria-sort')).toBe('none');
  });

  it('follows a change of direction', async () => {
    const { cell } = await setup();

    cell('h1').classList.replace('sort-asc', 'sort-desc');
    await Promise.resolve();

    expect(cell('h1').getAttribute('aria-sort')).toBe('descending');
  });

  it('leaves non-sortable headers without aria-sort and makes sortable ones focusable', async () => {
    const { cell } = await setup();

    expect(cell('h3').hasAttribute('aria-sort')).toBe(false);
    expect(cell('h3').hasAttribute('tabindex')).toBe(false);
    expect(cell('h2').getAttribute('tabindex')).toBe('0');
  });

  it('sorts from the keyboard: Enter and Space click the header label', async () => {
    const { cell } = await setup();
    const label = cell('h2').querySelector('.datatable-header-cell-label') as HTMLElement;
    const click = vi.fn();
    label.addEventListener('click', click);

    cell('h2').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    cell('h2').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    cell('h2').dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));

    expect(click).toHaveBeenCalledTimes(2);
  });
});
