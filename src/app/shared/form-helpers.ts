import { AbstractControl, ValidationErrors } from '@angular/forms';

/** An error is shown once the user has been at the field, or tried to submit. */
export function showsError(control: AbstractControl | null, submitted: boolean): boolean {
  return !!control && control.invalid && (control.touched || control.dirty || submitted);
}

/** Whitespace only is not a name. */
export function notBlank(control: AbstractControl<string | null>): ValidationErrors | null {
  const value = control.value;
  return typeof value === 'string' && value.length > 0 && value.trim().length === 0
    ? { blank: true }
    : null;
}

/** Today as yyyy-mm-dd (local time), for the max attribute of a date input. */
export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** The API sends dates as 2021-05-11T00:00:00; a date input wants 2021-05-11. */
export function toDateInput(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '';
}

/** Move focus to the first control the user has to fix (WCAG 3.3.1 / 2.4.3). */
export function focusFirstInvalid(root: ParentNode | null): void {
  root?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
