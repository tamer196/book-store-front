# Design assets (PORT-77, wave 2)

Design source for the BookStore front end (PORT-36 Authors + Books, PORT-37 read-only role, PORT-38 demo mode). Not deployed and not part of the Angular build.
Spec: Paca Docs › 04 Design › Wave 2 › **UX Spec — BookStore** (and **UX Spec — App Kit** for the shared tokens and patterns).

The app keeps ABP's free **LeptonX Lite** theme (`@abp/ng.theme.lepton-x` 5.7.x → `@volo/ngx-lepton-x.lite`, LGPL-3.0) and ABP's own components (ngx-datatable, `abp-modal`, Confirmation, Toaster, ng-bootstrap). The look comes from one override sheet, so no theme file is copied or changed.

| Path | What |
|---|---|
| `theme/bookstore-theme.css` | **The deliverable for PORT-36**: maps the tokens onto LeptonX Lite (`--lpx-*` + the selectors it hard-codes) and Bootstrap 5.3 (`--bs-*`, per-button variables), light and dark. Add it to `angular.json` `styles` **after** the theme styles. |
| `tokens.json` → `tokens.css` | Same app-kit tokens as Employee and Bulky (built on the wave-1 portfolio tokens). `node design/tools/build-tokens.mjs tokens.json --check` checks contrast. |
| `prototype/` | Target look: `books.html` (list, book modal with the searchable author picker), `authors.html` (list, author modal, duplicate-name error, delete refused). The prototype uses the kit CSS to show the result; the app gets it from LeptonX Lite + the override sheet. |

View locally: `docker run --rm -p 4500:8080 -v "$PWD/design:/usr/share/nginx/html:ro" nginxinc/nginx-unprivileged:1.30.6-alpine3.24` → http://localhost:4500/prototype/

The amber pill bottom-left marks the demo badge placement (`placement="bottom-start"`, PORT-38), because ABP's toasts use the bottom-right corner.

Fonts: Inter and Space Grotesk (SIL OFL 1.1), self-hosted in `prototype/fonts/` with their licences. Icons are original SVGs drawn for this project. Names and books are invented.
