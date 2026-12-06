# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/). The version in `package.json` is
still `0.1.0`; the changes below have not been released under a new version.

## [Unreleased]

### Added: OpsDesk API (`server/`)

- Flask + SQLite REST API with request validation matching the web app, consistent
  JSON errors, foreign keys and CHECK constraints, money in integer cents, ids that
  are never reused, and versioned schema migrations.
- Accounts: bearer-token sign-in with agent and admin roles, rate-limited sign-in,
  password changes that sign out other sessions, and admin user management that
  protects the last admin.
- Tickets with filtering, search, sorting, pagination, partial and all-or-nothing
  bulk updates, comments, an append-only change history, CSV export (with formula
  neutralisation) and admin deletion; orders with server-computed totals; dashboard
  statistics.
- Security headers, an exact-match CORS allow-list, request IDs and an access log.
- `flask seed`, `flask create-user` and `flask init-db` commands; `wsgi.py` for
  production servers.
- An OpenAPI 3.1 specification, kept in step with the routes by a test.
- 151 pytest tests; ruff, mypy --strict and pip-audit in CI on Python 3.11 to 3.13.

### Added: web app

- Server mode: set `VITE_API_URL` to use the API, with a sign-in page, sign-out,
  automatic sign-out when a session expires, and a password-change dialog. Without
  it, the in-memory demo works exactly as before.
- Ticket detail panel: change priority and assignee; comments; a readable history
  of every change.
- Ticket list: assignee filter (including Unassigned), sortable columns, CSV export,
  and the view (tab, filters, sort) kept in the URL.
- Orders: search, status filter, and the tickets linked to each order.
- Dashboard: unassigned open work, open tickets by priority, tickets waiting longest.
- Team page for admins: add people, change roles, remove accounts.
- Admins can delete tickets after confirming.
- Dev server proxy for `/api` and `.env.example`; production builds allow a separate
  API origin in the CSP.

### Fixed

- The API's access log was silent because nothing configured Python logging; it now
  logs at `OPSDESK_LOG_LEVEL`.

### Documentation

- New `server/README.md` and `docs/DEPLOYMENT.md`; architecture, backend interface,
  testing, contributing and security guides updated for the API.

## Earlier in [Unreleased]

### Fixed

- The repository now contains the application source. Previously `src/` existed
  only inside `opsdesk-repo.zip`, so a clean clone could not run, build or test.
- Keyboard users could not reach the Orders tab: arrow keys changed the page but
  left focus on the old tab.
- Pressing Space on a ticket's checkbox opened the ticket instead of selecting
  it.
- Focus jumped out of the field being typed in when the New ticket or New order
  dialog's parent re-rendered (for example when a toast expired).
- Double-clicking Create order or Create ticket created duplicate records.
- Failed status changes, bulk updates and creates produced unhandled promise
  rejections and no feedback; failed initial loads showed an empty page.
- Newly created tickets and orders could receive an id that was already in use.
- Relative times showed negative values ("-5760m ago"), "0m ago" and "NaN";
  invalid dates showed "Invalid Date".
- Mock tickets were dated in the future, and mock orders repeated SKUs, causing
  React duplicate-key errors in the order detail panel.
- Mock data depended on how many times the generator had been called before.
- Clearing the price field silently created a free item; fractional quantities
  were accepted.
- The page scrolled sideways on narrow screens (582px of overflow at 390px).
- Callers could mutate the store's data through returned objects.

### Added

- Validation in the data store (shared with the forms) with typed
  `ValidationError` and `NotFoundError`; order totals computed by the store.
- Error toasts announced as alerts, dismiss buttons on toasts, and a load-error
  screen with Try again.
- Indeterminate select-all checkbox and a count of selected tickets hidden by
  the current filters.
- Skip link, visible focus ring, Home/End keys in the tab bar, and a tab panel
  linked to the tabs.
- Content-Security-Policy for production builds.
- Favicon, page description and a `<noscript>` notice.
- Tests for validation, formatting, labels, totals, mock data, the store's new
  guarantees, the toast context and container, navigation, table rows and the
  select-all box, both forms, the order detail panel, all three pages and the
  app shell.
- GitHub Actions CI (lint, typecheck, format check, tests and build on Node 20,
  22 and 24), dependency review, npm audit, CodeQL, Dependabot, issue forms, a
  pull request template and CODEOWNERS.
- `.editorconfig`, Prettier configuration, `.nvmrc`, `npm run verify`.
- README rewrite, CONTRIBUTING, SECURITY, and architecture, data store API and
  testing guides.

### Changed

- Node.js 20 or newer is supported (previously exactly 20.x, which is now
  end-of-life).
- Statuses and priorities use one set of labels everywhere ("Waiting on
  customer" instead of "Waiting" in badges, "In progress" instead of
  "in progress" in selects).
- `NewOrderInput` no longer includes `total`.
- The active table row is marked with `aria-current` instead of `aria-selected`.
- Order lines read "2 × Wireless Mouse at $18.50 each".
