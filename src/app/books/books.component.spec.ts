import { ListService, LocalizationService, PermissionService } from '@abp/ng.core';
import { Confirmation, ConfirmationService, ToasterService } from '@abp/ng.theme.shared';
import { TestBed } from '@angular/core/testing';
import { BookService, BookType } from '@proxy/books';
import { Observable, firstValueFrom, of } from 'rxjs';
import { BooksComponent } from './books.component';

const lookup = Array.from({ length: 12 }, (_, i) => ({
  id: `a${i}`,
  name: `Author ${String.fromCharCode(65 + i)}`,
}));
lookup.push({ id: 'm1', name: 'Mara Ellison' });

const salt = {
  id: 'b1',
  name: 'Salt and Signal',
  authorId: 'm1',
  authorName: 'Mara Ellison',
  type: BookType.Fantastic,
  publishDate: '2021-05-11T00:00:00',
  price: 12.5,
};

describe('BooksComponent', () => {
  let books: Record<
    'getList' | 'get' | 'create' | 'update' | 'delete' | 'getAuthorLookup',
    ReturnType<typeof vi.fn>
  >;
  let confirmation: { warn: ReturnType<typeof vi.fn> };
  let toaster: { success: ReturnType<typeof vi.fn> };
  let list: {
    hookToQuery: ReturnType<typeof vi.fn>;
    requestStatus$: Observable<string>;
    get: ReturnType<typeof vi.fn>;
    page: number;
    maxResultCount: number;
  };

  function create() {
    books = {
      getList: vi.fn(() => of({ items: [salt], totalCount: 1 })),
      get: vi.fn(() => of(salt)),
      create: vi.fn(() => of(salt)),
      update: vi.fn(() => of(salt)),
      delete: vi.fn(() => of(undefined)),
      getAuthorLookup: vi.fn(() => of({ items: lookup })),
    };
    confirmation = { warn: vi.fn(() => of(Confirmation.Status.confirm)) };
    toaster = { success: vi.fn() };
    list = {
      hookToQuery: vi.fn((cb: (q: object) => Observable<unknown>) => cb({})),
      requestStatus$: of('idle'),
      get: vi.fn(),
      page: 0,
      maxResultCount: 10,
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: BookService, useValue: books },
        { provide: ConfirmationService, useValue: confirmation },
        { provide: ToasterService, useValue: toaster },
        { provide: PermissionService, useValue: { getGrantedPolicy: () => true } },
        { provide: LocalizationService, useValue: { instant: (key: string) => key } },
      ],
    }).overrideComponent(BooksComponent, {
      set: { template: '', imports: [], providers: [{ provide: ListService, useValue: list }] },
    });
    const fixture = TestBed.createComponent(BooksComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const suggestions = (component: BooksComponent, term: string) =>
    firstValueFrom(component.searchAuthors(of(term)));

  it('offers every type except Undefined', () => {
    const component = create();

    expect(component.bookTypes.map(t => t.value)).not.toContain(BookType.Undefined);
    expect(component.bookTypes.length).toBe(8);
  });

  it('suggests at most 8 matching authors, ignoring case', async () => {
    const component = create();
    component.create();

    expect((await suggestions(component, 'author')).length).toBe(8);
    expect((await suggestions(component, 'MARA')).map(a => a.name)).toEqual(['Mara Ellison']);
  });

  it('says so when no author matches, and clears the message for a match', async () => {
    const component = create();
    component.create();

    await suggestions(component, 'Zed');
    expect(component.noMatch()).toBe(true);
    expect(component.search().term).toBe('Zed');

    await suggestions(component, 'Mara');
    expect(component.noMatch()).toBe(false);
  });

  it('does not accept free text as an author', () => {
    const component = create();
    component.create();

    component.form.controls.author.setValue('Mara Ellison');
    expect(component.form.controls.author.hasError('author')).toBe(true);

    component.form.controls.author.setValue({ id: 'm1', name: 'Mara Ellison' });
    expect(component.form.controls.author.valid).toBe(true);
  });

  it('validates name, type, publish date and price', () => {
    const component = create();
    component.create();

    component.save();

    expect(books.create).not.toHaveBeenCalled();
    for (const field of ['author', 'name', 'type', 'publishDate', 'price'] as const) {
      expect(component.showError(field)).toBe(true);
    }

    component.form.controls.price.setValue(0);
    expect(component.form.controls.price.hasError('min')).toBe(true);
    component.form.controls.price.setValue(0.01);
    expect(component.form.controls.price.valid).toBe(true);
  });

  it("sends the picked author's id and reloads the list", () => {
    const component = create();
    component.create();
    component.form.setValue({
      author: { id: 'm1', name: 'Mara Ellison' },
      name: ' Salt and Signal ',
      type: BookType.Fantastic,
      publishDate: '2021-05-11',
      price: 12.5,
    });

    component.save();

    expect(books.create).toHaveBeenCalledWith({
      authorId: 'm1',
      name: 'Salt and Signal',
      type: BookType.Fantastic,
      publishDate: '2021-05-11',
      price: 12.5,
    });
    expect(component.modalOpen()).toBe(false);
    expect(toaster.success).toHaveBeenCalledWith('::Saved', undefined, {
      messageLocalizationParams: ['::Book'],
    });
    expect(list.get).toHaveBeenCalled();
  });

  it("opens the editor with the book's author selected and the date a date input understands", () => {
    const component = create();

    component.edit(salt);

    const value = component.form.getRawValue();
    expect(value.author).toEqual({ id: 'm1', name: 'Mara Ellison' });
    expect(value.publishDate).toBe('2021-05-11');
    expect(component.editing()?.id).toBe('b1');

    component.save();
    expect(books.update).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ authorId: 'm1', price: 12.5 }),
    );
  });

  it('names the book in the delete confirmation and deletes on confirm', () => {
    const component = create();

    component.remove(salt);

    expect(confirmation.warn).toHaveBeenCalledWith('::CantBeUndone', '::DeleteNamed', {
      titleLocalizationParams: ['“Salt and Signal”'],
      yesText: '::Delete',
      cancelText: '::Cancel',
    });
    expect(books.delete).toHaveBeenCalledWith('b1');
    expect(list.get).toHaveBeenCalled();
  });
});
