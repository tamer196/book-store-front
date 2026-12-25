import type { Page, Route } from '@playwright/test';
import { EN_TEXTS } from './localization';

/**
 * An in-memory BookStore API for the browser tests: the ABP bootstrap endpoints (application configuration,
 * localization, OpenID discovery) and the authors/books endpoints with the same rules as the real API
 * (duplicate author names and refused deletes answer 409 with ABP's error body).
 */
export const API = 'http://localhost:3051';
const JSON_HEADERS = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

export interface FakeAuthor {
  id: string;
  name: string;
  birthDate: string;
  shortBio: string;
}
export interface FakeBook {
  id: string;
  authorId: string;
  name: string;
  type: number;
  publishDate: string;
  price: number;
}

export type Permissions = 'admin' | 'reader';

let counter = 0;
const nextId = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

export class FakeBackend {
  authors: FakeAuthor[] = [];
  books: FakeBook[] = [];
  unhandled: string[] = [];

  constructor(private readonly role: Permissions = 'admin') {}

  addAuthor(name: string, birthDate = '1975-03-14T00:00:00', shortBio = ''): FakeAuthor {
    const author = { id: nextId(), name, birthDate, shortBio };
    this.authors.push(author);
    return author;
  }

  addBook(
    authorId: string,
    name: string,
    type = 4,
    price = 12.5,
    publishDate = '2021-05-11T00:00:00',
  ): FakeBook {
    const book = { id: nextId(), authorId, name, type, publishDate, price };
    this.books.push(book);
    return book;
  }

  /**
   * Answers every API call. Call before page.goto().
   * ABP 10 keeps its tokens in memory, so they cannot be planted: the app runs the real authorization-code flow
   * against this fake server, which approves the sign-in at once (authorize redirects back with a code, the token
   * endpoint returns a token).
   */
  async install(page: Page): Promise<void> {
    await page.route(`${API}/**`, route => this.handle(route));
  }

  private json(route: Route, body: unknown, status = 200) {
    return route.fulfill({ status, headers: JSON_HEADERS, body: JSON.stringify(body) });
  }

  private domainError(route: Route, code: string, message: string, data?: object) {
    return this.json(route, { error: { code, message, data } }, 409);
  }

  private async handle(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: JSON_HEADERS });
    }
    if (path === '/.well-known/openid-configuration') {
      return this.json(route, {
        issuer: `${API}/`,
        authorization_endpoint: `${API}/connect/authorize`,
        token_endpoint: `${API}/connect/token`,
        userinfo_endpoint: `${API}/connect/userinfo`,
        end_session_endpoint: `${API}/connect/logout`,
        jwks_uri: `${API}/.well-known/jwks`,
      });
    }
    if (path === '/connect/authorize') {
      const redirect = new URL(url.searchParams.get('redirect_uri') ?? '/');
      redirect.searchParams.set('code', 'fake-code');
      redirect.searchParams.set('state', url.searchParams.get('state') ?? '');
      return route.fulfill({ status: 302, headers: { location: redirect.toString() } });
    }
    if (path === '/connect/token') {
      return this.json(route, {
        access_token: 'fake-access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'fake-refresh-token',
        scope: 'offline_access BookStore',
      });
    }
    if (path === '/.well-known/jwks') {
      return this.json(route, { keys: [] });
    }
    if (path === '/api/abp/application-configuration') {
      return this.json(route, this.applicationConfiguration());
    }
    if (path === '/api/abp/application-localization') {
      return this.json(route, {
        resources: {
          BookStore: { texts: EN_TEXTS, baseResources: [] },
          // ABP's own resources: empty here, the real API serves their texts
          AbpAccount: { texts: {}, baseResources: [] },
          AbpIdentity: { texts: {}, baseResources: [] },
          AbpTenantManagement: { texts: {}, baseResources: [] },
          AbpSettingManagement: { texts: {}, baseResources: [] },
          AbpFeatureManagement: { texts: {}, baseResources: [] },
          AbpUi: { texts: {}, baseResources: [] },
          AbpValidation: { texts: {}, baseResources: [] },
        },
        currentCulture: this.currentCulture(),
      });
    }
    if (path === '/api/app/book/author-lookup') {
      const items = this.authors.map(({ id, name }) => ({ id, name }));
      return this.json(route, { items });
    }
    if (path === '/api/app/book' && method === 'GET') {
      return this.json(
        route,
        this.page(
          this.books.map(b => this.bookDto(b)),
          url,
        ),
      );
    }
    if (path === '/api/app/book' && method === 'POST') {
      const body = request.postDataJSON();
      const book = this.addBook(body.authorId, body.name, body.type, body.price, body.publishDate);
      return this.json(route, this.bookDto(book));
    }
    const bookId = path.match(/^\/api\/app\/book\/([^/]+)$/)?.[1];
    if (bookId) {
      const book = this.books.find(b => b.id === bookId);
      if (!book) return this.json(route, { error: { message: 'Not found' } }, 404);
      if (method === 'GET') return this.json(route, this.bookDto(book));
      if (method === 'PUT') {
        Object.assign(book, request.postDataJSON());
        return this.json(route, this.bookDto(book));
      }
      if (method === 'DELETE') {
        this.books = this.books.filter(b => b !== book);
        return route.fulfill({ status: 204, headers: JSON_HEADERS });
      }
    }
    if (path === '/api/app/author' && method === 'GET') {
      return this.json(route, this.page([...this.authors], url, true));
    }
    if (path === '/api/app/author' && method === 'POST') {
      const body = request.postDataJSON();
      if (this.authors.some(a => a.name.toLowerCase() === String(body.name).toLowerCase())) {
        return this.domainError(
          route,
          'BookStore:00001',
          `There is already an author with the same name: ${body.name}`,
          { name: body.name },
        );
      }
      return this.json(route, this.addAuthor(body.name, body.birthDate, body.shortBio ?? ''));
    }
    const authorId = path.match(/^\/api\/app\/author\/([^/]+)$/)?.[1];
    if (authorId) {
      const author = this.authors.find(a => a.id === authorId);
      if (!author) return this.json(route, { error: { message: 'Not found' } }, 404);
      if (method === 'GET') return this.json(route, author);
      if (method === 'PUT') {
        const body = request.postDataJSON();
        if (
          this.authors.some(
            a => a !== author && a.name.toLowerCase() === String(body.name).toLowerCase(),
          )
        ) {
          return this.domainError(
            route,
            'BookStore:00001',
            `There is already an author with the same name: ${body.name}`,
            { name: body.name },
          );
        }
        Object.assign(author, body);
        return this.json(route, author);
      }
      if (method === 'DELETE') {
        const owned = this.books.filter(b => b.authorId === author.id);
        if (owned.length) {
          const titles = owned
            .map(b => b.name)
            .sort()
            .slice(0, 5)
            .join(', ');
          return this.domainError(
            route,
            'BookStore:00002',
            `${author.name} can't be deleted: ${owned.length} book(s) still list this author (${titles}).`,
            { name: author.name, bookCount: owned.length, titles },
          );
        }
        this.authors = this.authors.filter(a => a !== author);
        return route.fulfill({ status: 204, headers: JSON_HEADERS });
      }
    }

    this.unhandled.push(`${method} ${path}`);
    return this.json(
      route,
      { error: { message: `Unhandled by the fake backend: ${method} ${path}` } },
      404,
    );
  }

  private bookDto(book: FakeBook) {
    const author = this.authors.find(a => a.id === book.authorId);
    return { ...book, authorName: author?.name };
  }

  /** Applies ABP's paging and sorting parameters. */
  private page<T extends Record<string, unknown>>(rows: T[], url: URL, caseInsensitive = false) {
    const skip = Number(url.searchParams.get('skipCount') ?? 0);
    const max = Number(url.searchParams.get('maxResultCount') ?? 10);
    const sorting = url.searchParams.get('sorting') ?? (caseInsensitive ? 'name asc' : null);
    if (sorting) {
      const [key, direction] = sorting.split(' ');
      const factor = direction === 'desc' ? -1 : 1;
      rows.sort((a, b) => {
        const x = caseInsensitive ? String(a[key]).toLowerCase() : a[key];
        const y = caseInsensitive ? String(b[key]).toLowerCase() : b[key];
        return (x! > y! ? 1 : x! < y! ? -1 : 0) * factor;
      });
    }
    return { totalCount: rows.length, items: rows.slice(skip, skip + max) };
  }

  private currentCulture() {
    return {
      displayName: 'English',
      englishName: 'English',
      threeLetterIsoLanguageName: 'eng',
      twoLetterIsoLanguageName: 'en',
      isRightToLeft: false,
      cultureName: 'en',
      name: 'en',
      nativeName: 'English',
      dateTimeFormat: {
        calendarAlgorithmType: 'SolarCalendar',
        dateTimeFormatLong: 'dddd, MMMM d, yyyy',
        shortDatePattern: 'M/d/yyyy',
        fullDateTimePattern: 'dddd, MMMM d, yyyy h:mm:ss tt',
        dateSeparator: '/',
        shortTimePattern: 'h:mm tt',
        longTimePattern: 'h:mm:ss tt',
      },
    };
  }

  private applicationConfiguration() {
    const full = this.role === 'admin';
    const policies: Record<string, boolean> = {
      'BookStore.Books': true,
      'BookStore.Books.Create': full,
      'BookStore.Books.Edit': full,
      'BookStore.Books.Delete': full,
      'BookStore.Authors': true,
      'BookStore.Authors.Create': full,
      'BookStore.Authors.Edit': full,
      'BookStore.Authors.Delete': full,
    };
    return {
      localization: {
        values: {},
        resources: {},
        languages: [
          {
            cultureName: 'en',
            uiCultureName: 'en',
            displayName: 'English',
            twoLetterISOLanguageName: 'en',
          },
        ],
        currentCulture: this.currentCulture(),
        defaultResourceName: 'BookStore',
        languagesMap: {},
        languageFilesMap: {},
        useRouteBasedCulture: false,
      },
      auth: { grantedPolicies: policies },
      setting: { values: { 'Abp.Account.IsSelfRegistrationEnabled': 'false' } },
      currentUser: {
        isAuthenticated: true,
        id: 'u1',
        userName: this.role,
        name: this.role,
        email: `${this.role}@example.com`,
        emailVerified: true,
        phoneNumberVerified: false,
        roles: [this.role],
      },
      features: { values: { 'SettingManagement.Enable': 'true' } },
      globalFeatures: { enabledFeatures: [] },
      multiTenancy: { isEnabled: false },
      currentTenant: { isAvailable: false },
      timing: { timeZone: { iana: { timeZoneName: 'UTC' }, windows: { timeZoneId: 'UTC' } } },
      clock: { kind: 'Utc' },
      objectExtensions: { modules: {}, enums: {} },
      extraProperties: {},
    };
  }
}
