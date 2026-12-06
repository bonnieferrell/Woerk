# OpsDesk

OpsDesk is an internal tool for a support team: tickets linked to customer orders,
with triage, bulk actions, comments, a full change history and a dashboard of what
needs attention.

It has two parts:

- a **React web app** (repository root), which runs on its own as a demo with
  in-memory data, and
- an optional **Flask + SQLite API** (`server/`) that adds accounts, roles and
  persistent data. Point the web app at it with `VITE_API_URL`.

[![CI](https://github.com/bonnieferrell/Woerk/actions/workflows/ci.yml/badge.svg)](https://github.com/bonnieferrell/Woerk/actions/workflows/ci.yml)
[![Security](https://github.com/bonnieferrell/Woerk/actions/workflows/security.yml/badge.svg)](https://github.com/bonnieferrell/Woerk/actions/workflows/security.yml)

## Features

**Tickets**

- Search (subject, ID, assignee) and filter by status, priority and assignee,
  including "Unassigned".
- Sort by any column; the default is most recently updated first.
- The current view lives in the URL, so it survives a reload and can be shared.
- Multi-select with bulk status changes. Selections survive filtering and paging,
  and the bulk bar says how many selected tickets the filters hide.
- Detail panel: change status, priority and assignee, see the linked order, read
  and add comments, and see the full history ("Ana changed priority from Low to
  Urgent").
- Export the filtered list as CSV.
- Admins (server mode) can delete a ticket after confirming.

**Orders**: search by ID, customer or email; filter by status; create orders
(totals are computed from the items); change status; see the tickets about each
order.

**Dashboard**: tickets per status, urgent and unassigned open work, open tickets by
priority, the tickets waiting longest and the most recently updated.

**Accounts (server mode)**: sign-in, sign-out, password change (which signs out
other sessions), and a Team page where admins add people, change roles and remove
accounts. The last admin is always protected.

**Quality**

- Accessibility: keyboard navigation throughout, a skip link, focus-managed
  dialogs, sortable headers with `aria-sort`, errors announced as alerts, and status
  never conveyed by colour alone.
- Security: validation on both sides with the same rules, a strict
  Content-Security-Policy, rate-limited sign-in, security headers, an exact-match
  CORS allow-list, and CSV formula-injection protection.

## Technology

| Part    | Stack                                                                                        |
| ------- | -------------------------------------------------------------------------------------------- |
| Web app | React 18, TypeScript (strict), Vite 5; tested with Vitest 2, Testing Library and jsdom       |
| API     | Python 3.11+, Flask 3, SQLite, pydantic 2, PyJWT; tested with pytest; ruff and mypy --strict |
| Tooling | ESLint 9, Prettier, GitHub Actions, CodeQL, Dependabot, npm audit, pip-audit                 |

## Quick start: demo (web app only)

Requires Node.js 20 or newer (22 LTS recommended; see `.nvmrc`).

```sh
git clone https://github.com/bonnieferrell/Woerk.git
cd Woerk
npm ci
npm run dev        # open the printed URL
```

There is no sign-in. Data is generated in the browser and resets on reload.

## Quick start: with the API

In one terminal:

```sh
cd server
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
flask --app opsdesk_api seed --password demo-password-123
flask --app opsdesk_api run --port 5000
```

In another, from the repository root:

```sh
cp .env.example .env.local     # sets VITE_API_URL=/ (the dev server proxies /api to port 5000)
npm run dev
```

Sign in as `admin@opsdesk.example`, `dalia@opsdesk.example` or `gus@opsdesk.example`
with the password you chose.

## Configuration

| Variable                   | Where                | Meaning                                                                                                                                 |
| -------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL`             | web app (build time) | Unset: in-memory demo. `/`: API on the same origin. Or an absolute API URL.                                                             |
| `OPSDESK_API_PROXY_TARGET` | `npm run dev`        | Where the dev server forwards `/api` (default `http://localhost:5000`).                                                                 |
| `OPSDESK_*`                | API                  | Database path, secret key, CORS origins, token lifetime, rate limit, log level: see [server/README.md](server/README.md#configuration). |

`.env` files are git-ignored; `.env.example` documents the web app's variables.

## Scripts (web app)

| Command                           | What it does                                                |
| --------------------------------- | ----------------------------------------------------------- |
| `npm run dev`                     | Dev server with hot reload (and the `/api` proxy)           |
| `npm run build`                   | Type-check, then build into `dist/` with the production CSP |
| `npm run preview`                 | Serve the production build locally                          |
| `npm test`                        | Run the test suite once                                     |
| `npm run test:watch`              | Tests in watch mode                                         |
| `npm run lint`                    | ESLint, including the React hooks rules                     |
| `npm run typecheck`               | `tsc --noEmit`                                              |
| `npm run format` / `format:check` | Prettier (pinned through `npx prettier@3.8.1`)              |
| `npm run verify`                  | Everything CI runs for the web app                          |

The API's commands and checks are in [server/README.md](server/README.md).

## Testing

```sh
npm test                          # web app
cd server && python -m pytest     # API
```

The web app is tested at three levels: pure functions, components through the DOM,
and whole pages and app flows with the real providers (including sign-in flows
against a stand-in server). The API is tested through HTTP with a fresh SQLite
database per test. See [docs/TESTING.md](docs/TESTING.md).

## Project structure

```
src/                 web app
  api/               OpsDeskApi, in-memory store, HTTP client, errors, session
  components/        tables, rows, forms, panels, dialog, nav, toasts, badges
  context/           AuthContext, AppDataContext, ToastContext
  pages/             Dashboard, Tickets, Orders, Team, Login
  utils/             validation, labels, sorting, filtering, stats, CSV, URL state, dates
  build/             CSP used by vite.config.ts
server/              Flask API (see server/README.md), with openapi.yaml
docs/                architecture, backend interface, testing, deployment
.github/             CI and security workflows, Dependabot, templates
```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit and why
- [docs/API.md](docs/API.md): the backend interface the web app uses
- [server/openapi.yaml](server/openapi.yaml): the REST API (OpenAPI 3.1)
- [docs/TESTING.md](docs/TESTING.md): running and writing tests
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): running it for real
- [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CHANGELOG.md](CHANGELOG.md)

## Licence

No licence has been chosen for this repository yet, so default copyright applies.
The owner should add a `LICENSE` file before others reuse the code.
