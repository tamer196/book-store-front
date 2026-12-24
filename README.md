# BookStore front end

The Angular front end of the BookStore sample: manage **authors** and **books**, and pick a book's author from a searchable list. It is built on the ABP Framework's Angular packages and ABP's free **LeptonX Lite** theme, re-skinned by one override sheet. The API is [tamer196/BookStore](https://github.com/tamer196/BookStore).

| | |
|---|---|
| Framework | ABP 10.7.1 (`@abp/ng.*` ~10.7.1, LGPL-3.0) on Angular 21 (ADR-017) |
| Theme | `@abp/ng.theme.lepton-x` 5.7.x = LeptonX **Lite** (free). No paid `@volosoft/*` package is used |
| UI | ng-bootstrap 20, ngx-datatable 22, Bootstrap 5.3, Font Awesome Free 6 |
| Look | `design/tokens.css` + `design/theme/bookstore-theme.css`, light and dark |
| Tests | Vitest (unit), Playwright + axe-core (E2E, API faked in the browser) |

## Screens

* **Books** (`/books`): paged, sortable list; new/edit modal with a searchable **author picker** (type to search, arrows + Enter to pick, free text is not accepted); delete with confirmation.
* **Authors** (`/authors`): paged, sortable list (name, birth date, short bio); new/edit modal; a duplicate name shows the domain error inside the modal; deleting an author who still has books is refused with an explanation and a **View books** shortcut.
* Buttons and the Actions column follow the signed-in user's permissions (`BookStore.Books.*`, `BookStore.Authors.*`).
* Light/dark toggle in the toolbar; the choice is stored under `book-store-front:theme`.

Design: Paca Docs › 04 Design › Wave 2 › *UX Spec — BookStore*. Prototypes: `design/prototype/`.

## Run it

You need the API first (`docker compose up` in [tamer196/BookStore](https://github.com/tamer196/BookStore), default API port 3051, front end expected on 3050). Then pick one of:

### Development (hot reload, Docker)

```bash
docker compose up                      # http://localhost:3050
# own stack on a shared machine:  COMPOSE_PROJECT_NAME=bookstore-front-me WEB_PORT=4905 docker compose up   # see the note on WEB_PORT below
```

The dev server uses the defaults in `src/environments/environment.ts` (API on `http://localhost:3051`). The BookStore stack registers the client `BookStore_App` with the redirect URI `WEB_PUBLIC_URL` (default `http://localhost:3050`), so keep `WEB_PORT=3050` or start the API stack with a matching `WEB_PUBLIC_URL`.

### Production-like (nginx)

```bash
cp .env.example .env                   # then set the four addresses
docker compose -f compose.prod.yaml up --build   # http://localhost:3050
```

The image contains **no address**: at start the container renders `/dynamic-env.json` from `APP_URL`, `API_URL`, `AUTH_ISSUER` and `AUTH_CLIENT_ID`, and the app merges it into its environment (`environment.remoteEnv`). A missing value stops the container with a clear message.

### Without Docker

```bash
nvm use                                # Node 24 (.nvmrc)
npm ci --ignore-scripts
npm start                              # http://localhost:3050
```

## Test

```bash
docker compose -f compose.test.yaml run --rm unit    # lint + unit tests + production build
docker compose -f compose.test.yaml run --rm e2e     # Playwright + axe, API faked in the browser
```

Or with Node: `npm run lint`, `npm run test:ci`, `npm run build:prod`, `npm run e2e`. CI (`.github/workflows/ci.yml`) runs the same on every pull request, plus a dependency audit and a Trivy scan of the repository and the image.

## How the pieces fit

* `src/app/app.config.ts` registers ABP core, OAuth, the account/identity/tenant/setting modules, the theme and the routes (standalone API, lazy routes).
* `src/app/books/`, `src/app/authors/`: the two pages. Lists use ABP's `ListService` with `ngx-datatable` (server paging and sorting); forms are reactive forms with explicit, localized messages.
* `src/app/proxy/`: the typed API client in ABP's generated style. The authors service was updated by hand for the create/update/delete endpoints; regenerate with `abp generate-proxy -t ng -u <api url>` when the ABP CLI is available (it will overwrite the folder).
* `src/app/shared/`: the theme service and toolbar toggle (sets `data-theme` and `data-bs-theme`), the `aria-sort` directive for the lists, API error helpers.
* Texts come from the API's localization resource (`Acme.BookStore.Domain.Shared/Localization/BookStore/en.json`): new keys are added there, not in this repo.
* Styles: `angular.json` lists the theme bundles, then `design/tokens.css`, then `design/theme/bookstore-theme.css`, then `src/styles.scss`. LeptonX inserts its own bundles before the app's `styles.css`, so the sheet wins without `!important`. LeptonX's `font-bundle.css` (Google Fonts) is replaced by `src/theme/font-bundle.css` with self-hosted Inter and Space Grotesk. No theme file is copied or edited.

## Dependency note

ABP 10.7.1 pins `@swimlane/ngx-datatable ~22.0.0`, whose peer range ends at Angular 20, while ABP's `@ng-bootstrap ~20` needs Angular 21. npm cannot satisfy both, so `.npmrc` sets `legacy-peer-deps=true` (and `ignore-scripts=true`). The lists are covered by the E2E tests on Angular 21. Dependabot is configured not to propose major updates (ADR-017: a move to ABP 11 / Angular 22 needs its own ADR).

## Licences and credits

* ABP Framework packages: LGPL-3.0. LeptonX **Lite**: the free theme shipped with ABP's open-source templates.
* Font Awesome Free: icons CC BY 4.0, fonts SIL OFL 1.1, code MIT. Credit: [Font Awesome](https://fontawesome.com/license/free).
* Inter and Space Grotesk fonts: SIL OFL 1.1 (`src/theme/fonts/`). Logo and mark: original.
* All names and books in the demo data are invented.
