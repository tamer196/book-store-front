import { FormControl } from '@angular/forms';
import { focusFirstInvalid, notBlank, showsError, toDateInput, todayIso } from './form-helpers';

describe('form helpers', () => {
  it('shows an error only after the field was visited, edited or the form submitted', () => {
    const control = new FormControl('', { nonNullable: true, validators: [() => ({ bad: true })] });

    expect(showsError(control, false)).toBe(false);
    expect(showsError(control, true)).toBe(true);
    control.markAsTouched();
    expect(showsError(control, false)).toBe(true);
    expect(showsError(null, true)).toBe(false);
  });

  it('treats whitespace only as blank, but not an empty value (required covers that)', () => {
    expect(notBlank(new FormControl('   '))).toEqual({ blank: true });
    expect(notBlank(new FormControl(''))).toBeNull();
    expect(notBlank(new FormControl(' Mara '))).toBeNull();
  });

  it('formats dates for a date input', () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toDateInput('2021-05-11T00:00:00')).toBe('2021-05-11');
    expect(toDateInput(undefined)).toBe('');
  });

  it('moves focus to the first invalid control', () => {
    document.body.innerHTML =
      '<form id="f"><input id="a"><input id="b" aria-invalid="true"><input id="c" aria-invalid="true"></form>';

    focusFirstInvalid(document.getElementById('f'));

    expect(document.activeElement?.id).toBe('b');
  });
});
