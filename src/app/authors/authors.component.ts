import {
  AuthService,
  ListService,
  LocalizationPipe,
  LocalizationService,
  PermissionDirective,
  PermissionService,
  HttpErrorReporterService,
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
import { AuthorDto, AuthorService } from '@proxy/authors';
import { DOCUMENT, DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  NgbDropdown,
  NgbDropdownItem,
  NgbDropdownMenu,
  NgbDropdownToggle,
  NgbPagination,
} from '@ng-bootstrap/ng-bootstrap';
import {
  DataTableColumnCellDirective,
  DataTableColumnDirective,
  DatatableComponent,
} from '@swimlane/ngx-datatable';
import { finalize } from 'rxjs';
import { AUTHOR_ALREADY_EXISTS, AUTHOR_HAS_BOOKS, toDomainError } from '../shared/api-errors';
import { DatatableAriaSortDirective } from '../shared/datatable-aria-sort.directive';
import {
  focusFirstInvalid,
  notBlank,
  showsError,
  toDateInput,
  todayIso,
} from '../shared/form-helpers';

const NAME_MAX = 64;
const BIO_MAX = 512;

@Component({
  selector: 'app-authors',
  imports: [
    ReactiveFormsModule,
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
  ],
  providers: [ListService],
  templateUrl: './authors.component.html',
})
export class AuthorsComponent implements OnInit {
  readonly list = inject(ListService);
  private readonly authorService = inject(AuthorService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly confirmation = inject(ConfirmationService);
  private readonly toaster = inject(ToasterService);
  private readonly localization = inject(LocalizationService);
  private readonly permission = inject(PermissionService);
  private readonly errorReporter = inject(HttpErrorReporterService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly items = signal<AuthorDto[]>([]);
  readonly totalCount = signal(0);
  readonly loaded = signal(false);
  readonly status = toSignal(this.list.requestStatus$, { initialValue: 'idle' as const });
  readonly loading = computed(() => this.status() === 'loading');
  readonly showEmpty = computed(
    () => this.loaded() && this.totalCount() === 0 && this.status() !== 'error',
  );

  readonly canCreate = this.permission.getGrantedPolicy('BookStore.Authors.Create');
  readonly canEdit = this.permission.getGrantedPolicy('BookStore.Authors.Edit');
  readonly canDelete = this.permission.getGrantedPolicy('BookStore.Authors.Delete');
  readonly hasActions = this.canEdit || this.canDelete;

  readonly modalOpen = signal(false);
  readonly editing = signal<AuthorDto | null>(null);
  readonly saving = signal(false);
  readonly submitted = signal(false);
  /** The localized domain error shown inside the modal (duplicate name). */
  readonly conflict = signal<string | null>(null);

  readonly today = todayIso();
  readonly nameMax = NAME_MAX;
  readonly bioMax = BIO_MAX;

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(NAME_MAX), notBlank]],
    birthDate: ['', [Validators.required]],
    shortBio: ['', [Validators.maxLength(BIO_MAX)]],
  });

  ngOnInit(): void {
    this.list
      .hookToQuery(query => this.authorService.getList(query))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(result => {
        this.items.set(result.items ?? []);
        this.totalCount.set(result.totalCount ?? 0);
        this.loaded.set(true);
      });
  }

  showError(name: 'name' | 'birthDate' | 'shortBio'): boolean {
    return showsError(this.form.controls[name], this.submitted());
  }

  create(): void {
    this.openModal(null);
  }

  edit(author: AuthorDto): void {
    this.openModal(author);
  }

  private openModal(author: AuthorDto | null): void {
    this.editing.set(author);
    this.submitted.set(false);
    this.conflict.set(null);
    this.form.reset({
      name: author?.name ?? '',
      birthDate: toDateInput(author?.birthDate),
      shortBio: author?.shortBio ?? '',
    });
    this.modalOpen.set(true);
  }

  save(): void {
    this.submitted.set(true);
    this.conflict.set(null);
    if (this.form.invalid) {
      // aria-invalid is rendered by the next change detection: focus after it
      setTimeout(() => focusFirstInvalid(this.document.getElementById('author-form')));
      return;
    }

    const { name, birthDate, shortBio } = this.form.getRawValue();
    const body = { name: name.trim(), birthDate, shortBio: shortBio.trim() };
    const current = this.editing();
    const config = { skipHandleError: true };

    this.saving.set(true);
    const request = current
      ? this.authorService.update(current.id!, body, config)
      : this.authorService.create(body, config);

    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.toaster.success('::Saved', undefined, {
          messageLocalizationParams: [this.localization.instant('::Author')],
        });
        this.list.get();
      },
      error: err => this.onSaveError(err),
    });
  }

  private onSaveError(err: unknown): void {
    const domain = toDomainError(err);
    if (domain?.code === AUTHOR_ALREADY_EXISTS) {
      // Inside the modal, values kept (UX Spec — BookStore §4.2), not ABP's generic error popup.
      this.conflict.set(domain.message ?? this.localization.instant('::ChooseDifferentName'));
      this.form.controls.name.setErrors({ duplicate: true });
      this.form.controls.name.markAsTouched();
      // wait for the template to render aria-invalid before moving focus
      setTimeout(() => focusFirstInvalid(this.document.getElementById('author-form')));
      return;
    }
    this.errorReporter.reportError(err as never);
  }

  remove(author: AuthorDto): void {
    this.confirmation
      .warn('::AuthorHasNoBooks', '::DeleteNamed', {
        titleLocalizationParams: [author.name ?? ''],
        yesText: '::Delete',
        cancelText: '::Cancel',
      })
      .subscribe(status => {
        if (status !== Confirmation.Status.confirm) {
          return;
        }
        this.authorService.delete(author.id!, { skipHandleError: true }).subscribe({
          next: () => {
            this.toaster.success('::Deleted', undefined, {
              messageLocalizationParams: [this.localization.instant('::Author')],
            });
            this.list.get();
          },
          error: err => this.onDeleteError(err, author),
        });
      });
  }

  private onDeleteError(err: unknown, author: AuthorDto): void {
    const domain = toDomainError(err);
    if (domain?.code !== AUTHOR_HAS_BOOKS) {
      this.errorReporter.reportError(err as never);
      return;
    }

    const count = Number(domain.data?.['bookCount'] ?? 0);
    const titles = String(domain.data?.['titles'] ?? '');
    const hasDetail = count > 0 && titles.length > 0;
    const countText = this.localization.instant(
      count === 1 ? '::BookCountOne' : '::BookCountMany',
      String(count),
    );

    this.confirmation
      .warn(hasDetail ? '::AuthorHasBooksTitles' : '::AuthorHasBooksDetail', '::AuthorHasBooks', {
        titleLocalizationParams: [author.name ?? ''],
        messageLocalizationParams: hasDetail ? [countText, titles] : [],
        yesText: '::ViewBooks',
        cancelText: '::OK',
      })
      .subscribe(status => {
        if (status === Confirmation.Status.confirm) {
          void this.router.navigateByUrl('/books');
        }
      });
  }

  login(): void {
    this.authService.navigateToLogin();
  }

  onPage(page: number): void {
    this.list.page = page - 1;
  }
}
