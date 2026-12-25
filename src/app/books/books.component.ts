import {
  ListService,
  LocalizationPipe,
  LocalizationService,
  PermissionDirective,
  PermissionService,
} from '@abp/ng.core';
import {
  ButtonComponent,
  Confirmation,
  ConfirmationService,
  ModalCloseDirective,
  ModalComponent,
  NgxDatatableDefaultDirective,
  NgxDatatableListDirective,
  ToasterService,
} from '@abp/ng.theme.shared';
import { AuthorLookupDto, BookDto, BookService, BookType, bookTypeOptions } from '@proxy/books';
import { CurrencyPipe, DOCUMENT, DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  NgbDropdown,
  NgbDropdownItem,
  NgbDropdownMenu,
  NgbDropdownToggle,
  NgbPagination,
  NgbTypeahead,
} from '@ng-bootstrap/ng-bootstrap';
import {
  DataTableColumnCellDirective,
  DataTableColumnDirective,
  DatatableComponent,
} from '@swimlane/ngx-datatable';
import {
  Observable,
  Subject,
  debounceTime,
  distinctUntilChanged,
  finalize,
  forkJoin,
  map,
  merge,
  tap,
} from 'rxjs';
import { DatatableAriaSortDirective } from '../shared/datatable-aria-sort.directive';
import { focusFirstInvalid, notBlank, showsError, toDateInput } from '../shared/form-helpers';

const NAME_MAX = 128;
const MAX_SUGGESTIONS = 8;

/** The author must be one picked from the list: free text never validates (FR-71). */
function pickedAuthor(control: AbstractControl): ValidationErrors | null {
  const value = control.value as AuthorLookupDto | string | null;
  return value && typeof value === 'object' && value.id ? null : { author: true };
}

@Component({
  selector: 'app-books',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    LocalizationPipe,
    PermissionDirective,
    ModalComponent,
    ModalCloseDirective,
    ButtonComponent,
    DatatableComponent,
    DataTableColumnDirective,
    DataTableColumnCellDirective,
    NgxDatatableDefaultDirective,
    NgxDatatableListDirective,
    DatatableAriaSortDirective,
    NgbDropdown,
    NgbDropdownToggle,
    NgbDropdownMenu,
    NgbDropdownItem,
    NgbPagination,
    NgbTypeahead,
  ],
  providers: [ListService],
  templateUrl: './books.component.html',
})
export class BooksComponent implements OnInit {
  readonly list = inject(ListService);
  private readonly bookService = inject(BookService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly confirmation = inject(ConfirmationService);
  private readonly toaster = inject(ToasterService);
  private readonly localization = inject(LocalizationService);
  private readonly permission = inject(PermissionService);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly items = signal<BookDto[]>([]);
  readonly totalCount = signal(0);
  readonly loaded = signal(false);
  readonly status = toSignal(this.list.requestStatus$, { initialValue: 'idle' as const });
  readonly loading = computed(() => this.status() === 'loading');
  readonly showEmpty = computed(
    () => this.loaded() && this.totalCount() === 0 && this.status() !== 'error',
  );

  readonly canEdit = this.permission.getGrantedPolicy('BookStore.Books.Edit');
  readonly canDelete = this.permission.getGrantedPolicy('BookStore.Books.Delete');
  readonly hasActions = this.canEdit || this.canDelete;

  /** Every type except "Undefined" (UX Spec — BookStore §4.1). */
  readonly bookTypes = bookTypeOptions.filter(option => option.value !== BookType.Undefined);

  readonly modalOpen = signal(false);
  readonly editing = signal<BookDto | null>(null);
  readonly saving = signal(false);
  readonly submitted = signal(false);
  readonly nameMax = NAME_MAX;

  // ---- author picker (NgbTypeahead over the author lookup) ----
  private authors: AuthorLookupDto[] = [];
  /** What the typeahead last searched for and how many authors matched: drives the "no match" message. */
  readonly search = signal<{ term: string; matches: number }>({ term: '', matches: 0 });
  readonly noMatch = computed(() => {
    const { term, matches } = this.search();
    return term.trim().length > 0 && matches === 0;
  });
  private readonly typeahead = viewChild(NgbTypeahead);
  private readonly authorInput = viewChild<ElementRef<HTMLInputElement>>('authorInput');
  private readonly focus$ = new Subject<string>();
  private readonly click$ = new Subject<string>();

  readonly form = this.fb.group({
    author: this.fb.control<AuthorLookupDto | string | null>(null, [pickedAuthor]),
    name: ['', [Validators.required, Validators.maxLength(NAME_MAX), notBlank]],
    type: this.fb.control<BookType | null>(null, [Validators.required]),
    publishDate: ['', [Validators.required]],
    price: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
  });

  readonly searchAuthors = (text$: Observable<string>): Observable<AuthorLookupDto[]> =>
    merge(
      text$.pipe(debounceTime(150), distinctUntilChanged()),
      this.focus$,
      this.click$.pipe(map(() => this.authorInput()?.nativeElement.value ?? '')),
    ).pipe(
      map(term => {
        const needle = term.trim().toLowerCase();
        const matches = needle
          ? this.authors.filter(a => (a.name ?? '').toLowerCase().includes(needle))
          : this.authors;
        this.search.set({ term, matches: matches.length });
        return matches.slice(0, MAX_SUGGESTIONS);
      }),
    );

  readonly formatAuthor = (author: AuthorLookupDto | string | null): string =>
    typeof author === 'string' ? author : (author?.name ?? '');

  onAuthorFocus(): void {
    this.focus$.next(this.authorInput()?.nativeElement.value ?? '');
  }

  onAuthorClick(): void {
    if (!this.typeahead()?.isPopupOpen()) {
      this.click$.next('');
    }
  }

  ngOnInit(): void {
    this.list
      .hookToQuery(query => this.bookService.getList(query))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(result => {
        this.items.set(result.items ?? []);
        this.totalCount.set(result.totalCount ?? 0);
        this.loaded.set(true);
      });
  }

  typeLabelKey(type: BookType): string {
    return `::Enum:BookType:${type}`;
  }

  showError(name: 'author' | 'name' | 'type' | 'publishDate' | 'price'): boolean {
    return showsError(this.form.controls[name], this.submitted());
  }

  // ---- create / edit ----
  create(): void {
    this.bookService
      .getAuthorLookup()
      .pipe(map(result => result.items ?? []))
      .subscribe(authors => {
        this.authors = authors;
        this.openModal(null);
      });
  }

  edit(book: BookDto): void {
    forkJoin([this.bookService.get(book.id!), this.bookService.getAuthorLookup()]).subscribe(
      ([fresh, lookup]) => {
        this.authors = lookup.items ?? [];
        this.openModal(fresh);
      },
    );
  }

  private openModal(book: BookDto | null): void {
    this.editing.set(book);
    this.submitted.set(false);
    this.search.set({ term: '', matches: 0 });
    const author = book?.authorId
      ? (this.authors.find(a => a.id === book.authorId) ?? {
          id: book.authorId,
          name: book.authorName,
        })
      : null;
    this.form.reset({
      author,
      name: book?.name ?? '',
      type: book?.type ?? null,
      publishDate: toDateInput(book?.publishDate),
      price: book?.price ?? null,
    });
    this.modalOpen.set(true);
  }

  save(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      // aria-invalid is rendered by the next change detection: focus after it
      setTimeout(() => focusFirstInvalid(this.document.getElementById('book-form')));
      return;
    }

    const { author, name, type, publishDate, price } = this.form.getRawValue();
    const body = {
      authorId: (author as AuthorLookupDto).id!,
      name: name.trim(),
      type: type as BookType,
      publishDate,
      price: Number(price),
    };
    const current = this.editing();

    this.saving.set(true);
    const request = current
      ? this.bookService.update(current.id!, body)
      : this.bookService.create(body);

    request
      .pipe(
        tap(() => this.modalOpen.set(false)),
        finalize(() => this.saving.set(false)),
      )
      .subscribe(() => {
        this.toaster.success('::Saved', undefined, {
          messageLocalizationParams: [this.localization.instant('::Book')],
        });
        this.list.get();
      });
  }

  // ---- delete ----
  remove(book: BookDto): void {
    this.confirmation
      .warn('::CantBeUndone', '::DeleteNamed', {
        titleLocalizationParams: [`“${book.name}”`],
        yesText: '::Delete',
        cancelText: '::Cancel',
      })
      .subscribe(status => {
        if (status !== Confirmation.Status.confirm) {
          return;
        }
        this.bookService.delete(book.id!).subscribe(() => {
          this.toaster.success('::Deleted', undefined, {
            messageLocalizationParams: [this.localization.instant('::Book')],
          });
          this.list.get();
        });
      });
  }

  onPage(page: number): void {
    this.list.page = page - 1;
  }
}
