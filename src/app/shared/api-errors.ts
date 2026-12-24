import { HttpErrorResponse } from '@angular/common/http';

/** Domain error codes of the BookStore API (Acme.BookStore.Domain.Shared/BookStoreDomainErrorCodes.cs). */
export const AUTHOR_ALREADY_EXISTS = 'BookStore:00001';
export const AUTHOR_HAS_BOOKS = 'BookStore:00002';

export interface DomainError {
  code?: string;
  message?: string;
  data?: Record<string, unknown>;
}

/**
 * The API answers a domain rule violation with 409 and ABP's error body ({ error: { code, message, data } }).
 * Returns null for anything else (network problem, validation, permission, server error): those keep ABP's own handler.
 */
export function toDomainError(err: unknown): DomainError | null {
  if (!(err instanceof HttpErrorResponse) || err.status !== 409) {
    return null;
  }
  const body = err.error?.error;
  if (!body || typeof body !== 'object') {
    return null;
  }
  return {
    code: typeof body.code === 'string' ? body.code : undefined,
    message: typeof body.message === 'string' ? body.message : undefined,
    data: body.data && typeof body.data === 'object' ? body.data : undefined,
  };
}
