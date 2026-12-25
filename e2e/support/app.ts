import { expect, type Page } from '@playwright/test';
import { FakeBackend, type Permissions } from './fake-backend';

/** Signs in against a fake backend, opens a route and waits for the page heading. */
export async function openApp(
  page: Page,
  path: string,
  seed: (backend: FakeBackend) => void = () => undefined,
  role: Permissions = 'admin',
): Promise<FakeBackend> {
  const backend = new FakeBackend(role);
  seed(backend);
  await backend.install(page);
  // The app signs in through redirects (authorize -> back with a code), which abort the first navigation:
  // only wait for it to commit, the tests wait for the page content.
  await page.goto(path, { waitUntil: 'commit' });
  return backend;
}

export const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

export async function expectNoUnhandledCalls(backend: FakeBackend) {
  expect(backend.unhandled, 'API calls the fake backend does not know').toEqual([]);
}

/** Seeds 12 invented authors, the first with three books. */
export function seedCatalogue(backend: FakeBackend) {
  const names = [
    'Mara Ellison',
    'Samir Okoye',
    'Ines Varga',
    'Tomas Berg',
    'Lena Moreau',
    'Anil Rao',
    'Bea Quist',
    'Cora Lind',
    'Dara Finch',
    'Eli Strand',
    'Fay Hollis',
    'Gus Arden',
  ];
  const authors = names.map((name, i) =>
    backend.addAuthor(name, `19${60 + i}-0${(i % 9) + 1}-1${i % 9}T00:00:00`, `Bio of ${name}.`),
  );
  backend.addBook(authors[0].id, 'Salt and Signal', 4, 12.5, '2021-05-11T00:00:00');
  backend.addBook(authors[0].id, 'Low Tide Atlas', 6, 9, '2019-02-03T00:00:00');
  backend.addBook(authors[0].id, 'Tidewrack', 1, 15.25, '2023-11-30T00:00:00');
  backend.addBook(authors[1].id, 'The Quiet Engine', 7, 18, '2020-08-08T00:00:00');
}
