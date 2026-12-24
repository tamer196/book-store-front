import {
  AuthService,
  HttpErrorReporterService,
  ListService,
  LocalizationService,
  PermissionService,
} from '@abp/ng.core';
import { Confirmation, ConfirmationService, ToasterService } from '@abp/ng.theme.shared';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthorService } from '@proxy/authors';
import { Observable, of, throwError } from 'rxjs';
import { AuthorsComponent } from './authors.component';

const mara = {
  id: 'a1',
  name: 'Mara Ellison',
  birthDate: '1975-03-14T00:00:00',
  shortBio: 'Rivers.',
};

const domainError = (code: string, message: string, data?: Record<string, unknown>) =>
  throwError(
    () => new HttpErrorResponse({ status: 409, error: { error: { code, message, data } } }),
  );

describe('AuthorsComponent', () => {
  let authors: {
    getList: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let confirmation: { warn: ReturnType<typeof vi.fn> };
  let toaster: { success: ReturnType<typeof vi.fn> };
  let reporter: { reportError: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let list: {
    hookToQuery: ReturnType<typeof vi.fn>;
    requestStatus$: Observable<string>;
    get: ReturnType<typeof vi.fn>;
    page: number;
    maxResultCount: number;
  };

  function create() {
    authors = {
      getList: vi.fn(() => of({ items: [mara], totalCount: 1 })),
      create: vi.fn(() => of({})),
      update: vi.fn(() => of({})),
      delete: vi.fn(() => of(undefined)),
    };
    confirmation = { warn: vi.fn(() => of(Confirmation.Status.confirm)) };
    toaster = { success: vi.fn() };
    reporter = { reportError: vi.fn() };
    router = { navigateByUrl: vi.fn() };
    list = {
      hookToQuery: vi.fn((cb: (q: object) => Observable<unknown>) => cb({})),
      requestStatus$: of('idle'),
      get: vi.fn(),
      page: 0,
      maxResultCount: 10,
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthorService, useValue: authors },
        { provide: ConfirmationService, useValue: confirmation },
        { provide: ToasterService, useValue: toaster },
        { provide: HttpErrorReporterService, useValue: reporter },
        { provide: Router, useValue: router },
        { provide: AuthService, useValue: { navigateToLogin: vi.fn() } },
        { provide: PermissionService, useValue: { getGrantedPolicy: () => true } },
        {
          provide: LocalizationService,
          useValue: { instant: (key: string, ...params: string[]) => [key, ...params].join('|') },
        },
      ],
    }).overrideComponent(AuthorsComponent, {
      set: { template: '', imports: [], providers: [{ provide: ListService, useValue: list }] },
    });

    const fixture = TestBed.createComponent(AuthorsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('loads the list and remembers the total for paging', () => {
    const component = create();

    expect(component.items()).toEqual([mara]);
    expect(component.totalCount()).toBe(1);
    expect(component.showEmpty()).toBe(false);
  });

  it('shows the empty state only when there is nothing and no error', () => {
    const component = create();
    component.items.set([]);
    component.totalCount.set(0);

    expect(component.showEmpty()).toBe(true);
  });

  it('does not call the API for an invalid form and flags every missing field', () => {
    const component = create();
    component.create();

    component.save();

    expect(authors.create).not.toHaveBeenCalled();
    expect(component.submitted()).toBe(true);
    expect(component.showError('name')).toBe(true);
    expect(component.showError('birthDate')).toBe(true);
    expect(component.showError('shortBio')).toBe(false); // optional
  });

  it('rejects a name that is only spaces', () => {
    const component = create();
    component.create();
    component.form.patchValue({ name: '   ', birthDate: '1980-01-01' });

    component.save();

    expect(authors.create).not.toHaveBeenCalled();
    expect(component.form.controls.name.hasError('blank')).toBe(true);
  });

  it('creates an author with trimmed values, closes the modal, toasts and reloads the list', () => {
    const component = create();
    component.create();
    component.form.setValue({
      name: '  Samir Okoye ',
      birthDate: '1980-02-03',
      shortBio: ' Poet. ',
    });

    component.save();

    expect(authors.create).toHaveBeenCalledWith(
      { name: 'Samir Okoye', birthDate: '1980-02-03', shortBio: 'Poet.' },
      { skipHandleError: true },
    );
    expect(component.modalOpen()).toBe(false);
    expect(toaster.success).toHaveBeenCalledWith('::Saved', undefined, {
      messageLocalizationParams: ['::Author'],
    });
    expect(list.get).toHaveBeenCalled();
  });

  it('updates the author being edited, with the date a date input understands', () => {
    const component = create();

    component.edit(mara);
    expect(component.form.getRawValue()).toEqual({
      name: 'Mara Ellison',
      birthDate: '1975-03-14',
      shortBio: 'Rivers.',
    });

    component.save();

    expect(authors.update).toHaveBeenCalledWith(
      'a1',
      { name: 'Mara Ellison', birthDate: '1975-03-14', shortBio: 'Rivers.' },
      { skipHandleError: true },
    );
  });

  it('shows the duplicate-name domain error inside the modal and keeps the values', () => {
    const component = create();
    authors.create.mockReturnValue(
      domainError('BookStore:00001', 'There is already an author with the same name: Mara Ellison'),
    );
    component.create();
    component.form.setValue({ name: 'Mara Ellison', birthDate: '1980-02-03', shortBio: '' });

    component.save();

    expect(component.conflict()).toBe(
      'There is already an author with the same name: Mara Ellison',
    );
    expect(component.form.controls.name.hasError('duplicate')).toBe(true);
    expect(component.modalOpen()).toBe(true);
    expect(component.form.getRawValue().name).toBe('Mara Ellison');
    expect(reporter.reportError).not.toHaveBeenCalled();
    expect(component.saving()).toBe(false);
  });

  it("hands any other save error to ABP's error handler", () => {
    const component = create();
    const failure = new HttpErrorResponse({ status: 500 });
    authors.create.mockReturnValue(throwError(() => failure));
    component.create();
    component.form.setValue({ name: 'Ines Varga', birthDate: '1980-02-03', shortBio: '' });

    component.save();

    expect(reporter.reportError).toHaveBeenCalledWith(failure);
    expect(component.conflict()).toBeNull();
  });

  it('asks before deleting, then deletes and reloads', () => {
    const component = create();

    component.remove(mara);

    expect(confirmation.warn).toHaveBeenCalledWith('::AuthorHasNoBooks', '::DeleteNamed', {
      titleLocalizationParams: ['Mara Ellison'],
      yesText: '::Delete',
      cancelText: '::Cancel',
    });
    expect(authors.delete).toHaveBeenCalledWith('a1', { skipHandleError: true });
    expect(list.get).toHaveBeenCalled();
  });

  it('does nothing when the delete is cancelled', () => {
    const component = create();
    confirmation.warn.mockReturnValue(of(Confirmation.Status.reject));

    component.remove(mara);

    expect(authors.delete).not.toHaveBeenCalled();
  });

  it('explains a refused delete and offers View books', () => {
    const component = create();
    authors.delete.mockReturnValue(
      domainError('BookStore:00002', 'refused', {
        name: 'Mara Ellison',
        bookCount: 3,
        titles: 'Low Tide Atlas, Salt and Signal, Tidewrack',
      }),
    );
    confirmation.warn
      .mockReturnValueOnce(of(Confirmation.Status.confirm)) // "Delete Mara Ellison?"
      .mockReturnValueOnce(of(Confirmation.Status.confirm)); // "View books"

    component.remove(mara);

    expect(confirmation.warn).toHaveBeenLastCalledWith(
      '::AuthorHasBooksTitles',
      '::AuthorHasBooks',
      {
        titleLocalizationParams: ['Mara Ellison'],
        messageLocalizationParams: [
          '::BookCountMany|3',
          'Low Tide Atlas, Salt and Signal, Tidewrack',
        ],
        yesText: '::ViewBooks',
        cancelText: '::OK',
      },
    );
    expect(router.navigateByUrl).toHaveBeenCalledWith('/books');
    expect(list.get).not.toHaveBeenCalled();
    expect(reporter.reportError).not.toHaveBeenCalled();
  });

  it('uses the short explanation when the API names no titles, and stays when OK is chosen', () => {
    const component = create();
    authors.delete.mockReturnValue(
      domainError('BookStore:00002', 'refused', { name: 'Mara Ellison' }),
    );
    confirmation.warn
      .mockReturnValueOnce(of(Confirmation.Status.confirm))
      .mockReturnValueOnce(of(Confirmation.Status.reject));

    component.remove(mara);

    expect(confirmation.warn).toHaveBeenLastCalledWith(
      '::AuthorHasBooksDetail',
      '::AuthorHasBooks',
      expect.objectContaining({ messageLocalizationParams: [] }),
    );
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
