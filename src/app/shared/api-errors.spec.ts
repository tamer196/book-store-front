import { HttpErrorResponse } from '@angular/common/http';
import { AUTHOR_ALREADY_EXISTS, AUTHOR_HAS_BOOKS, toDomainError } from './api-errors';

const conflict = (error: unknown) => new HttpErrorResponse({ status: 409, error });

describe('toDomainError', () => {
  it("reads the code, message and data of ABP's error body from a 409", () => {
    const result = toDomainError(
      conflict({
        error: {
          code: AUTHOR_HAS_BOOKS,
          message: "Mara Ellison can't be deleted",
          data: { name: 'Mara Ellison', bookCount: 3, titles: 'A, B, C' },
        },
      }),
    );

    expect(result).toEqual({
      code: AUTHOR_HAS_BOOKS,
      message: "Mara Ellison can't be deleted",
      data: { name: 'Mara Ellison', bookCount: 3, titles: 'A, B, C' },
    });
  });

  it('recognises the duplicate-name error', () => {
    const result = toDomainError(
      conflict({ error: { code: AUTHOR_ALREADY_EXISTS, message: 'There is already an author' } }),
    );

    expect(result?.code).toBe(AUTHOR_ALREADY_EXISTS);
    expect(result?.data).toBeUndefined();
  });

  it.each([400, 401, 403, 404, 500])("leaves a %i to ABP's own handler", status => {
    expect(
      toDomainError(new HttpErrorResponse({ status, error: { error: { code: 'x' } } })),
    ).toBeNull();
  });

  it("returns null for a 409 without ABP's body and for non-HTTP errors", () => {
    expect(toDomainError(conflict(null))).toBeNull();
    expect(toDomainError(conflict('plain text'))).toBeNull();
    expect(toDomainError(new Error('boom'))).toBeNull();
  });
});
